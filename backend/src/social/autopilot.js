/**
 * Automatic posting: at fixed times, with nobody looking first.
 *
 * Two ways to get a text:
 *   library  = ready messages with a source (works without a writing assistant)
 *   ai       = the writing assistant writes from approved information; if it is
 *              not connected, over budget or unsure, the library takes over
 *
 * Because nobody looks, a message with any warning is held back and the next one
 * is tried. Each post is planned up to an hour ahead, so it can still be stopped.
 */
import { createHash } from 'crypto';
import { kv } from '../db.js';
import * as posts from './posts.js';
import * as facts from './facts.js';
import * as media from './media.js';
import * as ai from './ai.js';
import * as platforms from './platforms.js';
import * as library from './library.js';
import * as images from './images.js';
import { alertOffice } from '../campaigns.js';

const KEY = 'boz:autopilot', STATE = 'boz:autopilot:state', BY = 'automatic posting';
export const EVERY_TWO_HOURS = Array.from({ length: 12 }, (_, i) => `${String(i * 2).padStart(2, '0')}:00`);
const DEFAULTS = () => ({ on: false, source: 'library', times: FIVE, platforms: ['facebook'], kinds: Object.keys(library.KINDS), topics: [], categories: [], pictures: {}, withPictures: true, long: 4 });
const AHEAD = 60 * 60_000, LATE = 60 * 60_000, MAX_A_DAY = 12;
const FIVE = ['06:00', '10:00', '13:00', '17:00', '20:00'];
// News and promise checks grow old, so they go out sooner than their number alone would say.
const HURRY = { news: 40, check: 6 };
// People read long texts in the morning, at lunch and in the evening.
const READING = ['18:00', '06:00', '12:00', '20:00', '08:00', '16:00', '10:00', '14:00', '22:00', '04:00', '02:00', '00:00'];
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
/** The times of the day that carry a long message: the ones nearest to the best reading hours. */
export function longTimes({ times, long }) {
  const left = [...times], out = [];
  for (const best of READING) if (out.length < long && left.length) out.push(...left.splice(left.reduce((b, t, i) => (Math.abs(minutes(t) - minutes(best)) < Math.abs(minutes(left[b]) - minutes(best)) ? i : b), 0), 1));
  return out.sort();
}
const settings = () => ({ ...DEFAULTS(), ...(kv.get(KEY) || {}) });
const state = () => ({ done: [], used: {}, turns: {}, topics: [], ...(kv.get(STATE) || {}) });
const setState = (part) => kv.set(STATE, { ...state(), ...part });

const usable = () => { const { categories } = settings(); return facts.list({ status: 'approved' }).filter(f => !categories.length || categories.includes(f.category)); };
const connected = () => settings().platforms.filter(p => { const a = platforms.accountFor(p); return a && !a.problem; });
async function missing() {
  const out = [], s = settings();
  if (!connected().length) out.push('None of the chosen platforms is connected, or no account is chosen for posts.');
  if (posts.settings().approval !== 'none') out.push('Posts need approval. Choose "No approval" under Accounts and setup.');
  if (s.source === 'ai' && !ai.ready()) out.push('The writing assistant is not connected. Choose the content library, which works without it.');
  if (s.source === 'ai' && ai.ready() && !usable().length) out.push('No approved information of the chosen kinds.');
  if (s.source === 'library' && !(await library.stats()).fresh) out.push('The content library has no new messages.');
  return out;
}
const slots = (nowMs) => { const d = (n) => new Date(nowMs + 2 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10); return [0, 1].flatMap(n => settings().times.map(t => ({ id: `${d(n)} ${t}`, at: Date.parse(`${d(n)}T${t}:00+02:00`) }))); }; // Zambian time, no summer time
export async function status(nowMs = Date.now()) {
  const s = state(), set = settings(), lib = await library.stats(), today = new Date(nowMs + 2 * 3_600_000).toISOString().slice(0, 10);
  const all = posts.list({ status: 'scheduled,publishing,published,problem', all: true }).posts, auto = all.filter(p => p.createdBy === BY), planned = auto.filter(p => p.status === 'scheduled').sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  const nextSlot = slots(nowMs).filter(x => x.at > nowMs && !s.done.includes(x.id)).sort((a, b) => a.at - b.at)[0];
  return {
    longTimes: longTimes(set), longLeft: lib.freshKinds.long || 0, settings: set, missing: await missing(), last: s.last || null, information: usable().length, connected: connected(), paused: posts.pausedState(), library: lib, daysLeft: Math.floor(lib.fresh / set.times.length),
    next: planned ? { at: planned.scheduledAt, title: planned.title, id: planned.id } : set.on && nextSlot ? { at: new Date(nextSlot.at).toISOString() } : null,
    today: auto.filter(p => p.publishedAt && new Date(Date.parse(p.publishedAt) + 2 * 3_600_000).toISOString().startsWith(today)).length, published: auto.filter(p => p.status === 'published').length, problems: all.filter(p => p.status === 'problem').length,
    accounts: platforms.listAccounts().filter(a => a.selected).map(({ platform, name, problem }) => ({ platform, name, problem })), kinds: library.KINDS, topics: library.TOPICS, ai: ai.spending(),
  };
}

export async function save(input) {
  const times = [...new Set((input.times || []).filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
  if (!times.length || times.length > MAX_A_DAY) throw new Error(`Please choose 1 to ${MAX_A_DAY} times a day.`);
  const chosen = (input.platforms || []).filter(p => platforms.PLATFORMS[p]?.auto);
  if (!chosen.length) throw new Error('Please choose at least one platform.');
  const pictures = {};
  for (const [c, ids] of Object.entries(input.pictures || {})) if (facts.CATEGORIES[c]) pictures[c] = (Array.isArray(ids) ? ids : []).filter(id => media.get(id)?.mime === 'image/jpeg').slice(0, 30);
  const kinds = (input.kinds || DEFAULTS().kinds).filter(k => library.KINDS[k] && k !== 'long');
  if (!kinds.length) throw new Error('Please choose at least one kind of message.');
  kv.set(KEY, { on: !!input.on, source: input.source === 'ai' ? 'ai' : 'library', times, platforms: chosen, kinds, topics: (input.topics || []).filter(t => library.TOPICS[t]), categories: (input.categories || []).filter(c => facts.CATEGORIES[c]), pictures, withPictures: input.withPictures !== false, long: Math.min(MAX_A_DAY, Math.max(0, Math.round(Number(input.long ?? settings().long)) || 0)) });
  if (input.on) { const m = await missing(); if (m.length) { kv.set(KEY, { ...settings(), on: false }); throw new Error(`Saved, but not switched on. ${m.join(' ')}`); } }
  return status();
}

function dueSlot(nowMs) { const { done } = state(); return slots(nowMs).find(x => !done.includes(x.id) && x.at - nowMs < AHEAD && nowMs - x.at < LATE) || null; }
/** At most one email a day about the same kind of trouble. */
function tell(subject, text) {
  const today = new Date().toISOString().slice(0, 10), told = state().told || {};
  if (told[subject] === today) return;
  setState({ told: { ...told, [subject]: today } });
  alertOffice(subject, `${text}\n\nOpen the dashboard, Admin Panel, Social Media.`).catch(() => {});
}

/** Shortens a text at the end of a sentence for platforms with a small limit. */
export function fit(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('?'), cut.lastIndexOf('"\n'));
  return end > max * 0.4 ? cut.slice(0, end + 1).trim() : `${cut.slice(0, cut.lastIndexOf(' ')).trim()}...`;
}
async function choose(at) {
  const { kinds, topics } = settings(), s = state(), ask = (k, avoid) => library.next({ kinds: k, avoidTopics: avoid, topics, at });
  if (kinds.includes('correction')) { const c = await library.next({ kinds: ['correction'] }); if (c) return c; }
  // A message for today, such as Christmas, goes before everything else.
  if (kinds.includes('message')) { const d = await library.next({ kinds: ['message'], dated: true, at }); if (d) return d; }
  if (longTimes(settings()).includes(new Date(at + 2 * 3_600_000).toISOString().slice(11, 16))) {
    for (const avoid of [s.topics.slice(-4), s.topics.slice(-1), []]) { const m = await ask(['long'], avoid); if (m) return m; }
  }
  // Each kind gets its share by how many messages it has left, so all of them last until the end of the year.
  const left = (await library.stats()).freshKinds, order = [];
  const pool = kinds.filter(k => k !== 'long').map(k => [k, (left[k] || 0) * (HURRY[k] || 1)]).filter(([, n]) => n > 0);
  for (let i = 0; pool.length; i++) {
    let x = (createHash('md5').update(`${at}:${i}`).digest().readUInt32BE(0) / 2 ** 32) * pool.reduce((t, [, n]) => t + n, 0), j = 0;
    while (j < pool.length - 1 && (x -= pool[j][1]) > 0) j++;
    order.push(pool.splice(j, 1)[0][0]);
  }
  for (const avoid of [s.topics.slice(-4), s.topics.slice(-1), []]) for (const k of order) { const m = await ask([k], avoid); if (m) return m; }
  return null;
}
async function fromLibrary(nowMs, at) {
  for (let i = 0; i < 10; i++) {
    const item = await choose(at);
    if (!item) throw new Error(`The content library has no new messages. Nothing is repeated within ${library.REPEAT_DAYS} days. Add messages, or check more promises.`);
    const picture = settings().withPictures ? images.pick(item.topic, nowMs) : null;
    const targets = connected().filter(p => picture || !platforms.PLATFORMS[p].needsMedia);
    if (!targets.length) throw new Error('Instagram needs a picture, and no fitting picture is free. Add pictures for more subjects.');
    const body = picture?.illustration ? `${item.body}\n\n${images.NOTE}` : item.body;
    const texts = Object.fromEntries(targets.map(p => [p, fit(body, platforms.PLATFORMS[p].max - (item.link.length + 4))]));
    const post = posts.create({ title: item.title, category: library.POST_CATEGORY[item.topic], platforms: targets, texts, mediaIds: picture ? [picture.id] : [], link: item.link.startsWith('https://') ? item.link : '' }, BY, { library: { id: item.id, kind: item.kind, topic: item.topic, sources: item.sources, support: `${item.title} ${item.body}` } });
    const { stop, look } = post.checks;
    if (stop.length || look.length) { await library.hold(item.id, [...stop, ...look].join(' ')); posts.remove(post.id); continue; }
    return { post, after: async () => {
      await library.markUsed(item.id);
      if (picture) images.markUsed(picture.id, nowMs);
      setState({ topics: [...state().topics, item.topic].slice(-6) });
    } };
  }
  throw new Error('Ten messages in a row had a warning. They are now held in the content library. Please look at them.');
}
async function fromAssistant(nowMs) {
  const { used, turns } = state(), fact = usable().sort((a, b) => String(used[a.id] || '').localeCompare(String(used[b.id] || '')))[0];
  if (!fact) throw new Error('No approved information of the chosen kinds.');
  const turn = turns[fact.category] || 0;
  setState({ used: { ...used, [fact.id]: new Date(nowMs).toISOString() }, turns: { ...turns, [fact.category]: turn + 1 } });
  const files = (settings().pictures[fact.category] || []).filter(media.get), picture = files.length ? files[turn % files.length] : null;
  const targets = connected().filter(p => picture || !platforms.PLATFORMS[p].needsMedia);
  if (!targets.length) throw new Error(`Instagram needs a picture. Choose pictures for "${facts.CATEGORIES[fact.category]}".`);
  let [post] = await posts.generate({ topic: fact.title, category: fact.category, factIds: [fact.id], platforms: targets, count: 1, link: /^https:/.test(fact.url || '') ? fact.url : '' }, BY);
  post = posts.update(post.id, { factIds: [fact.id], mediaIds: picture ? [picture] : [] }, BY);
  const { stop, look } = post.checks;
  if (stop.length || look.length) throw new Error(`"${post.title}" stays a draft. ${[...stop, ...look].join(' ')}`);
  return { post, after: async () => {} };
}

let busy = false;
export async function tick(nowMs = Date.now()) {
  if (busy || !settings().on || posts.pausedState()) return;
  const slot = dueSlot(nowMs);
  if (!slot) return;
  busy = true;
  // Marked before the work starts, so one time can never give two posts.
  setState({ done: [...state().done, slot.id].slice(-60) });
  try {
    if (!connected().length) throw new Error('None of the chosen platforms is connected.');
    let made, note = '';
    if (settings().source === 'ai') {
      try { made = await fromAssistant(nowMs); }
      catch (e) { note = ` The writing assistant could not be used: ${e.message}`; tell('The content library took over from the writing assistant', e.message); }
    }
    made ||= await fromLibrary(nowMs, slot.at);
    if (!settings().on || posts.pausedState()) { if (made.post.library) posts.remove(made.post.id); throw new Error('Automatic posting was switched off.'); }
    posts.release(made.post.id, slot.at > Date.now() ? new Date(slot.at).toISOString() : null, BY, 'Planned by automatic posting. Nobody read it first.');
    await made.after();
    setState({ last: { at: new Date(nowMs).toISOString(), ok: true, text: made.post.title, note } });
    const left = (await library.stats()).fresh / settings().times.length;
    if (settings().source === 'library' && left < 3) tell('The content library is running low', `There are new messages for about ${Math.max(0, Math.floor(left))} more days. After that, automatic posting stops until you add more.`);
  } catch (e) {
    setState({ last: { at: new Date(nowMs).toISOString(), ok: false, text: e.message } });
    tell('An automatic post did not go out', e.message);
  } finally { busy = false; }
}
/** Fills the library from what ships with the website. Safe to run at every start. */
export async function prepare() { const m = await import('./manifesto.js'); await library.seed(); await m.seed(); await images.seed(); }
export function start() {
  prepare().catch(e => console.error('[library]', e.message));
  setInterval(() => tick().catch(e => console.error('[autopilot]', e.message)), 60_000).unref();
}
