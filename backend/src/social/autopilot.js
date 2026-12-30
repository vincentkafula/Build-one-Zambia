/**
 * Automatic posting: writes a post from approved information and publishes it at
 * the chosen times, with nobody looking at it first.
 *
 * Because nobody looks, only a post without a single warning goes out: no number
 * that is missing in the approved information, no repeat, no translation. Any
 * other post stays a draft and the office gets an email. Each post is planned up
 * to an hour before its time, so it can still be taken off the calendar.
 */
import { kv } from '../db.js';
import * as posts from './posts.js';
import * as facts from './facts.js';
import * as media from './media.js';
import * as ai from './ai.js';
import * as platforms from './platforms.js';
import { alertOffice } from '../campaigns.js';

const KEY = 'boz:autopilot', STATE = 'boz:autopilot:state';
const DEFAULTS = { on: false, times: ['08:00', '17:00'], platforms: ['facebook', 'instagram', 'threads'], categories: [], pictures: {} };
const AHEAD = 60 * 60_000, LATE = 2 * 60 * 60_000, MAX_A_DAY = 6;
const settings = () => ({ ...DEFAULTS, ...(kv.get(KEY) || {}) });
const state = () => ({ done: [], used: {}, turns: {}, ...(kv.get(STATE) || {}) });
const setState = (part) => kv.set(STATE, { ...state(), ...part });

const usable = () => { const { categories } = settings(); return facts.list({ status: 'approved' }).filter(f => !categories.length || categories.includes(f.category)); };
const connected = () => settings().platforms.filter(p => { const a = platforms.accountFor(p); return a && !a.problem; });
function missing() {
  const out = [];
  if (!ai.ready()) out.push('The writing assistant is not connected.');
  if (!connected().length) out.push('None of the chosen platforms is connected.');
  if (!usable().length) out.push('No approved information of the chosen kinds.');
  if (posts.settings().approval !== 'none') out.push('Posts need approval. Choose "No approval" under Accounts and setup.');
  return out;
}
export const status = () => { const s = state(); return { settings: settings(), missing: missing(), last: s.last || null, information: usable().length, connected: connected() }; };

export function save(input) {
  const times = [...new Set((input.times || []).filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
  if (!times.length || times.length > MAX_A_DAY) throw new Error(`Please choose 1 to ${MAX_A_DAY} times a day.`);
  const chosen = (input.platforms || []).filter(p => platforms.PLATFORMS[p]?.auto);
  if (!chosen.length) throw new Error('Please choose at least one platform.');
  const pictures = {};
  for (const [c, ids] of Object.entries(input.pictures || {})) if (facts.CATEGORIES[c]) pictures[c] = (Array.isArray(ids) ? ids : []).filter(id => media.get(id)?.mime === 'image/jpeg').slice(0, 30);
  kv.set(KEY, { on: !!input.on, times, platforms: chosen, categories: (input.categories || []).filter(c => facts.CATEGORIES[c]), pictures });
  if (input.on) { const m = missing(); if (m.length) { kv.set(KEY, { ...settings(), on: false }); throw new Error(`Saved, but not switched on. ${m.join(' ')}`); } }
  return status();
}

/** Times are Zambian time (UTC+2, no summer time). */
function dueSlot(nowMs = Date.now()) {
  const day = new Date(nowMs + 2 * 3_600_000).toISOString().slice(0, 10), { done } = state();
  for (const d of [day, new Date(nowMs + 26 * 3_600_000).toISOString().slice(0, 10)]) for (const t of settings().times) {
    const at = Date.parse(`${d}T${t}:00+02:00`), id = `${d} ${t}`;
    if (!done.includes(id) && at - nowMs < AHEAD && nowMs - at < LATE) return { id, at };
  }
  return null;
}

let busy = false;
export async function tick(nowMs = Date.now()) {
  if (busy || !settings().on) return;
  const slot = dueSlot(nowMs);
  if (!slot) return;
  busy = true;
  // Marked before the work starts, so one time can never give two posts.
  setState({ done: [...state().done, slot.id].slice(-60) });
  let fact, post;
  try {
    const m = missing();
    if (m.length) throw new Error(m.join(' '));
    const { used, turns } = state();
    fact = usable().sort((a, b) => String(used[a.id] || '').localeCompare(String(used[b.id] || '')))[0];
    const turn = turns[fact.category] || 0;
    setState({ used: { ...used, [fact.id]: new Date(nowMs).toISOString() }, turns: { ...turns, [fact.category]: turn + 1 } });
    const files = (settings().pictures[fact.category] || []).filter(media.get);
    const picture = files.length ? files[turn % files.length] : null;
    const targets = connected().filter(p => picture || !platforms.PLATFORMS[p].needsMedia);
    if (!targets.length) throw new Error(`Instagram needs a picture. Choose pictures for "${facts.CATEGORIES[fact.category]}".`);
    [post] = await posts.generate({ topic: fact.title, category: fact.category, factIds: [fact.id], platforms: targets, count: 1, link: /^https:/.test(fact.url || '') ? fact.url : '' }, 'automatic posting');
    post = posts.update(post.id, { factIds: [fact.id], mediaIds: picture ? [picture] : [] }, 'automatic posting');
    const { stop, look } = post.checks;
    if (stop.length || look.length) throw new Error([...stop, ...look].join(' '));
    if (!settings().on) throw new Error('Automatic posting was switched off.');
    posts.release(post.id, slot.at > Date.now() ? new Date(slot.at).toISOString() : null, 'automatic posting', 'Planned by automatic posting. Nobody read it first.');
    setState({ last: { at: new Date(nowMs).toISOString(), ok: true, text: post.title } });
  } catch (e) {
    setState({ last: { at: new Date(nowMs).toISOString(), ok: false, text: e.message } });
    alertOffice('An automatic post did not go out', `${post ? `"${post.title}" stays a draft. ` : ''}${e.message}\n\nOpen the dashboard, Admin Panel, Social Media.`).catch(() => {});
  } finally { busy = false; }
}
export function start() { setInterval(() => tick().catch(e => console.error('[autopilot]', e.message)), 60_000).unref(); }
