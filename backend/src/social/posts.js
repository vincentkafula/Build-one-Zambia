/**
 * Posts: draft, review, approval, schedule, publishing and history.
 *
 *   draft → review → approved → scheduled → publishing → published
 *                  ↘ rejected                          ↘ problem
 *
 * How much approval a post needs is a setting: none, one person, or a second
 * person. Changing an approved post makes it a draft again.
 */
import { randomBytes } from 'crypto';
import { kv } from '../db.js';
import * as media from './media.js';
import * as facts from './facts.js';
import * as ai from './ai.js';
import * as platforms from './platforms.js';
import { alertOffice } from '../campaigns.js';

const { PLATFORMS } = platforms;
const KEY = (id) => `boz:post:${id}`;
const index = () => kv.get('boz:post:index') || [];
const now = () => new Date().toISOString();
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const FORMATS = ['feed', 'story'];
const MAX_TRIES = 4;

export const get = (id) => kv.get(KEY(id));
const put = (p) => { const u = { ...p, updatedAt: now() }; kv.set(KEY(p.id), u); return u; };
const log = (p, what, by, note = '') => ({ ...p, history: [...(p.history || []), { at: now(), what, by, ...(note ? { note } : {}) }].slice(-60) });
const need = (id) => { const p = get(id); if (!p) throw new Error('This post no longer exists.'); return p; };

// approval: 'none' (the one who writes a post may publish it), 'one' or 'two' people.
const DEFAULTS = { approval: 'none' };
export const settings = () => ({ ...DEFAULTS, ...(kv.get('boz:post:settings') || {}) });
export const saveSettings = (s) => kv.set('boz:post:settings', { approval: ['none', 'one', 'two'].includes(s.approval) ? s.approval : 'one' });

// ─── Checks ──────────────────────────────────────────────────────────────────

const NUMBER = /(?:K|\$|£|€)?\d[\d,.]*\d|\d/g;
const numbers = (t) => (String(t).replace(/https?:\/\/\S+/g, ' ').match(NUMBER) || []).map(n => n.replace(/[^\d.]/g, '').replace(/\.$/, '').replace(/\.0+$/, ''));
const shingles = (t) => { const w = String(t).toLowerCase().replace(/https?:\/\/\S+/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean); const s = new Set(); for (let i = 0; i < Math.max(1, w.length - 2); i++) s.add(w.slice(i, i + 3).join(' ')); return s; };
function likeness(a, b) { let same = 0; for (const x of a) if (b.has(x)) same++; return same / (a.size + b.size - same || 1); }
/** Threads counts an emoji by its bytes, everything else by character. */
const lengthOn = (platform, t) => (platform === 'threads' ? [...t].reduce((n, c) => n + (/\p{Extended_Pictographic}/u.test(c) ? Buffer.byteLength(c) : 1), 0) : t.length);

/** Problems that stop approval, and points the reviewer has to look at. */
export function check(p) {
  const stop = [], look = [];
  const files = p.mediaIds.map(media.get);
  if (!p.platforms.length) stop.push('Choose at least one platform.');
  if (files.some(f => !f)) stop.push('A picture or video is no longer in the library.');
  const known = facts.byIds(p.factIds || []);
  const support = new Set(numbers([...known.map(f => `${f.title} ${f.text}`), p.library?.support || '', '2031 14 2026'].join(' ')));
  const unknown = new Set();
  for (const pl of p.platforms) {
    const rule = PLATFORMS[pl], text = p.texts[pl] || '', full = p.link && !text.includes(p.link) ? `${text}\n\n${p.link}` : text;
    if (!text && !(p.format === 'story' && files.length)) stop.push(`${rule.label}: the text is empty.`);
    if (lengthOn(pl, full) > rule.max) stop.push(`${rule.label}: ${lengthOn(pl, full)} characters, the limit is ${rule.max}.`);
    if (rule.needsMedia && !files.length) stop.push(`${rule.label} needs a picture or a video.`);
    if (pl === 'instagram' && files.some(f => f && !['image/jpeg', 'video/mp4'].includes(f.mime))) stop.push('Instagram accepts only JPG pictures and MP4 videos.');
    if (['facebook', 'threads'].includes(pl) && files.some(f => f?.mime === 'video/webm')) stop.push(`${rule.label} needs an MP4 video.`);
    if (rule.maxTags && (text.match(/#[\p{L}\p{N}_]+/gu) || []).length > rule.maxTags) stop.push(`${rule.label} allows ${rule.maxTags} hashtags.`);
    if (rule.maxLinks && new Set(full.match(/https?:\/\/\S+/g)).size > rule.maxLinks) stop.push(`${rule.label} allows ${rule.maxLinks} links.`);
    for (const n of numbers(text)) if (!support.has(n)) unknown.add(n);
  }
  if (p.platforms.includes('threads') && p.format === 'story') stop.push('Threads has no stories. Remove Threads or choose a normal post.');
  if (p.format === 'story' && files.length !== 1) stop.push('A story needs exactly one picture or video.');
  if (p.format === 'story' && p.platforms.includes('facebook') && media.isVideo(files[0])) stop.push('Video stories on Facebook have to be posted by hand. Use a picture, or remove Facebook.');
  if (files.length > 1 && files.some(media.isVideo) && p.platforms.includes('facebook')) stop.push('Facebook: use several pictures or one video, not both.');
  if (files.length > 10) stop.push('Use at most 10 pictures.');
  if (unknown.size) look.push(`Not in the approved information you linked: ${[...unknown].slice(0, 8).join(', ')}. Check ${unknown.size > 1 ? 'these numbers' : 'this number'}.`);
  if (!known.length && !p.library) look.push('No approved information is linked, so the facts could not be checked for you.');
  if (p.language !== 'en') look.push(`This is in ${ai.LANGUAGES[p.language]}. Someone who speaks it well must read it.`);

  // Repeats: the same text again within 30 days is refused, a similar one is pointed out.
  const mine = p.platforms.map(pl => p.texts[pl]).find(Boolean) || '', set = shingles(mine);
  if (mine.length > 40) for (const id of index().slice(0, 3000)) {
    const o = get(id);
    if (!o || o.id === p.id || ['rejected', 'archived'].includes(o.status)) continue;
    const alike = Math.max(...Object.values(o.texts).filter(Boolean).map(t => likeness(set, shingles(t))), 0);
    if (alike < 0.6) continue;
    const out = o.publishedAt && Date.parse(o.publishedAt) > Date.now() - 30 * 86_400_000;
    if (alike > 0.95 && (out || ['approved', 'scheduled', 'publishing'].includes(o.status))) stop.push(`The same text is already ${out ? 'published' : 'planned'}: "${o.title}".`);
    else if (!p.library) look.push(`Very similar to "${o.title}".`); // the library has its own search for repeats
    break;
  }
  return { stop, look };
}
const view = (p) => ({ ...p, checks: ['published', 'archived', 'publishing'].includes(p.status) ? { stop: [], look: [] } : check(p), media: p.mediaIds.map(media.get).filter(Boolean).map(m => ({ ...m, url: media.mediaUrl(m) })), facts: facts.byIds(p.factIds || []).map(f => ({ id: f.id, title: f.title, text: f.text })) });
export const open = (id) => view(need(id));

// ─── Writing ─────────────────────────────────────────────────────────────────

function clean(input) {
  const pls = (Array.isArray(input.platforms) ? input.platforms : []).filter(p => PLATFORMS[p]);
  const link = str(input.link, 500);
  if (link && !/^https:\/\/\S+$/.test(link)) throw new Error('The link must start with https://');
  return {
    title: str(input.title, 120) || 'Untitled post', category: facts.CATEGORIES[input.category] ? input.category : 'policy', platforms: [...new Set(pls)],
    texts: Object.fromEntries(Object.keys(PLATFORMS).map(p => [p, String(input.texts?.[p] ?? '').slice(0, 6000)])),
    mediaIds: (Array.isArray(input.mediaIds) ? input.mediaIds : []).filter(id => typeof id === 'string').slice(0, 10), link,
    format: FORMATS.includes(input.format) ? input.format : 'feed', language: ai.LANGUAGES[input.language] ? input.language : 'en',
    factIds: (Array.isArray(input.factIds) ? input.factIds : []).filter(id => typeof id === 'string').slice(0, 20),
  };
}
export function create(input, by, extra = {}) {
  const p = put(log({ id: `post-${Date.now().toString(36)}${randomBytes(4).toString('hex')}`, status: 'draft', createdAt: now(), createdBy: by, byAi: false, ...clean(input), ...extra }, extra.byAi ? 'Written by the assistant' : 'Created', by));
  kv.set('boz:post:index', [p.id, ...index()]);
  return view(p);
}
const LOCKED = ['publishing', 'published', 'problem', 'archived'];
export function update(id, input, by) {
  const p = need(id);
  if (LOCKED.includes(p.status)) throw new Error('This post is already being published, so it cannot be changed. Make a copy instead.');
  const was = p.status;
  return view(put(log({ ...p, ...clean({ ...p, ...input }), status: 'draft', scheduledAt: null, approvedBy: null, approvedAt: null }, ['approved', 'scheduled'].includes(was) ? 'Changed, so it needs approval again' : 'Changed', by)));
}
export function submit(id, by) {
  const p = need(id);
  if (!['draft', 'rejected'].includes(p.status)) throw new Error('This post is not a draft.');
  const { stop } = check(p);
  if (stop.length) throw new Error(stop[0]);
  return view(put(log({ ...p, status: 'review', submittedBy: by }, 'Sent for approval', by)));
}
export function decide(id, { approve, note, checked, languageChecked }, by) {
  const p = need(id);
  if (p.status !== 'review') throw new Error('This post is not waiting for approval.');
  if (!approve) return view(put(log({ ...p, status: 'rejected' }, 'Sent back', by, str(note, 500))));
  const { stop, look } = check(p);
  if (stop.length) throw new Error(stop[0]);
  if (!checked) throw new Error('Please confirm that you read the post and checked its facts and pictures.');
  if (p.language !== 'en' && !languageChecked) throw new Error('Please confirm that someone who speaks the language has read it.');
  if (settings().approval === 'two' && [p.createdBy, p.submittedBy].includes(by)) throw new Error('A second person must approve this post, because you wrote it or sent it for approval.');
  return view(put(log({ ...p, status: 'approved', approvedBy: by, approvedAt: now(), notedAtApproval: look }, 'Approved', by, str(note, 500))));
}
/** Publishes or plans a draft in one step, when the office works without a separate approval. The checks that stop a post still stop it. */
export function release(id, at, by, how = 'Published without a separate approval') {
  const p = need(id);
  if (settings().approval !== 'none') throw new Error('Posts need approval. Change this under Accounts and setup.');
  if (!['draft', 'rejected', 'review'].includes(p.status)) throw new Error('This post is not a draft.');
  const { stop, look } = check(p);
  if (stop.length) throw new Error(stop[0]);
  put(log({ ...p, status: 'approved', approvedBy: null, approvedAt: now(), notedAtApproval: look }, how, by));
  try { return schedule(id, at, by); } catch (e) { put(p); throw e; }
}
export function schedule(id, at, by) {
  const p = need(id);
  if (!['approved', 'scheduled'].includes(p.status)) throw new Error('Only approved posts can be published.');
  const when = at ? new Date(at) : new Date();
  if (Number.isNaN(when.getTime()) || (at && when.getTime() < Date.now() - 60_000)) throw new Error('Please choose a time in the future.');
  const { stop } = check(p);
  if (stop.length) throw new Error(stop[0]);
  const targets = {};
  for (const pl of p.platforms) {
    if (!PLATFORMS[pl].auto) { targets[pl] = { status: 'byhand' }; continue; }
    const a = platforms.accountFor(pl);
    if (!a || a.problem) throw new Error(`${PLATFORMS[pl].label} is not connected. Connect it under Accounts, or remove it from this post.`);
    targets[pl] = { status: 'waiting', accountId: a.id };
  }
  return view(put(log({ ...p, status: 'scheduled', scheduledAt: when.toISOString(), targets }, at ? `Planned for ${when.toISOString()}` : 'Publish now', by)));
}
export function unschedule(id, by) {
  const p = need(id);
  if (p.status !== 'scheduled') throw new Error('This post is not planned.');
  return view(put(log({ ...p, status: 'approved', scheduledAt: null, targets: null }, 'Taken off the calendar', by)));
}
/** For posts made by hand (TikTok), and for posts whose result we could not see. */
export function markTarget(id, platform, { posted, url }, by) {
  const p = need(id), t = p.targets?.[platform];
  if (!t || !['byhand', 'unsure', 'failed'].includes(t.status)) throw new Error('Nothing to mark here.');
  if (!['publishing', 'problem', 'published', 'scheduled'].includes(p.status)) throw new Error('This post is not being published.');
  const next = posted ? { ...t, status: 'published', byHand: true, at: now(), url: /^https:\/\/\S+$/.test(url || '') ? url : '', error: null } : { status: 'waiting', accountId: t.accountId, tries: 0 };
  if (!posted && t.status === 'byhand') throw new Error('This platform is posted by hand.');
  return view(settle(log({ ...p, targets: { ...p.targets, [platform]: next } }, posted ? `Marked as posted on ${PLATFORMS[platform].label}` : `Trying ${PLATFORMS[platform].label} again`, by)));
}
export function archive(id, by) {
  const p = need(id);
  if (p.status === 'publishing') throw new Error('This post is being published right now.');
  return view(put(log({ ...p, status: 'archived', scheduledAt: null }, 'Moved to the archive', by)));
}
export function remove(id) {
  const p = need(id);
  if (!['draft', 'review', 'rejected', 'archived'].includes(p.status) || p.publishedAt) throw new Error('Only drafts can be deleted. Published posts stay as a record.');
  kv.del(KEY(id));
  kv.set('boz:post:index', index().filter(x => x !== id));
}
export async function generate(input, by) {
  const pls = (input.platforms || []).filter(p => PLATFORMS[p]);
  if (!str(input.topic, 400) || !pls.length) throw new Error('Please write a topic and choose at least one platform.');
  const recent = index().slice(0, 40).map(id => get(id)?.title).filter(Boolean);
  const drafts = await ai.writeDrafts({ ...input, platforms: pls }, recent);
  if (!drafts.length) throw new Error('The writing assistant found nothing to write from the approved information.');
  return drafts.map(d => create({ ...d, category: input.category, platforms: pls, link: input.link }, by, { byAi: true }));
}
export async function translated(id, language, by) {
  const p = need(id);
  if (p.language !== 'en') throw new Error('Please translate from the English post.');
  const texts = Object.fromEntries(p.platforms.map(pl => [pl, p.texts[pl]]).filter(([, t]) => t));
  return create({ ...p, title: `${p.title} (${ai.LANGUAGES[language] || ''})`, texts: await ai.translate(texts, language), language }, by, { byAi: true, translatedFrom: id });
}

/** A merchandise post with the real price and stock of today. */
export function productPost(slug, by) {
  const f = facts.live().find(x => x.id === `live-product-${slug}`);
  if (!f) throw new Error('This product is not in the shop.');
  const [, name, price] = /^(.+) costs K([\d.]+)\./.exec(f.text);
  if (/sold out/.test(f.text)) throw new Error('This product is sold out.');
  const text = `${name}: K${price}.\n\nOrder in the official Build One Zambia shop. We deliver in all ten provinces.`;
  return create({ title: `Shop: ${name}`, category: 'merchandise', platforms: ['facebook', 'instagram', 'threads'], texts: { facebook: text, instagram: text, threads: text, tiktok: text }, link: `${media.siteUrl()}/shop?product=${slug}`, factIds: [f.id] }, by);
}

export function list({ status = '', category = '', platform = '', search = '', language = '', from = '', to = '', page = 1, all = false } = {}) {
  const q = search.toLowerCase(), states = status ? status.split(',') : [];
  const rows = index().map(get).filter(p => p && (states.length ? states.includes(p.status) : p.status !== 'archived') && (!category || p.category === category) && (!platform || p.platforms.includes(platform)) && (!language || p.language === language)
    && (!q || `${p.title} ${Object.values(p.texts).join(' ')}`.toLowerCase().includes(q)) && (!from || (p.publishedAt || p.scheduledAt || '') >= from) && (!to || (p.publishedAt || p.scheduledAt || 'z') < to));
  const size = all === true ? 1e6 : from ? 500 : 30;
  const brief = ({ history: _h, ...p }) => ({ ...p, cover: p.mediaIds.map(media.get).filter(Boolean).slice(0, 1).map(m => ({ url: media.mediaUrl(m), mime: m.mime }))[0] || null });
  return { total: rows.length, pages: Math.ceil(rows.length / size), posts: rows.slice((page - 1) * size, page * size).map(brief) };
}
export function counts() {
  const c = {};
  for (const id of index()) { const s = get(id)?.status; if (s) c[s] = (c[s] || 0) + 1; }
  return c;
}

// ─── Emergency stop ──────────────────────────────────────────────────────────
const PAUSE = 'boz:social:paused';
export const pausedState = () => kv.get(PAUSE);
/** Stops everything that has not gone out yet, by hand or automatic. */
export function pause(by, reason = '') { kv.set(PAUSE, { at: now(), by, reason: str(reason, 200) }); return pausedState(); }
/** Starts again. Posts whose time passed meanwhile are taken off the calendar, so they do not all go out at once. */
export function resume(by) {
  kv.del(PAUSE);
  let late = 0;
  for (const id of index()) { const p = get(id); if (p?.status === 'scheduled' && p.scheduledAt <= now()) { unschedule(id, by); late++; } }
  return late;
}

// ─── The publishing queue ────────────────────────────────────────────────────

/** Works out the state of the whole post from its platforms. */
function settle(p) {
  const s = Object.values(p.targets).map(t => t.status);
  if (s.some(x => x === 'waiting')) return put({ ...p, status: p.status === 'scheduled' && Date.parse(p.scheduledAt) > Date.now() ? 'scheduled' : 'publishing' });
  const bad = s.some(x => x === 'failed' || x === 'unsure');
  const publishedAt = p.publishedAt || (s.includes('published') ? now() : null);
  if (bad) return put({ ...p, status: 'problem', publishedAt });
  if (s.includes('byhand')) return put({ ...p, status: 'publishing', publishedAt });
  return put({ ...p, status: 'published', publishedAt });
}
const sentKey = (accountId) => `boz:social:sent:${accountId}`;
const recent = (accountId) => (kv.get(sentKey(accountId)) || []).filter(t => t > Date.now() - 86_400_000);

async function work(p, pl) {
  const t = p.targets[pl];
  if (t.status !== 'waiting' || (t.notBefore && t.notBefore > now())) return;
  const save = (patch) => { const cur = get(p.id); return settle({ ...cur, targets: { ...cur.targets, [pl]: { ...cur.targets[pl], ...patch } } }); };
  const account = platforms.getAccount(t.accountId);
  const fail = (status, error) => {
    const u = save({ status, error });
    put(log(u, `${PLATFORMS[pl].label}: ${error}`, 'system'));
    alertOffice(`A post on ${PLATFORMS[pl].label} needs your attention`, `"${p.title}": ${error}\n\nOpen the dashboard, Admin Panel, Social Media, to fix it.`).catch(() => {});
  };
  if (!account) return fail('failed', 'This account is no longer connected.');
  if (recent(account.id).length >= PLATFORMS[pl].daily) return void save({ notBefore: new Date(Date.now() + 1_800_000).toISOString(), error: `Today's limit of ${PLATFORMS[pl].daily} posts is reached. It will go out later.` });
  // A crash in the middle of the last step leaves this mark, and then a person decides.
  if (t.sending) return fail('unsure', 'The server restarted while this was going out. Please look at the account, then mark it as posted or try again.');
  try {
    save({ sending: true });
    const r = await platforms.advance(pl, account, t, { text: p.texts[pl], link: p.link, media: p.mediaIds.map(media.get).filter(Boolean), format: p.format });
    const { done, waitSeconds, ...rest } = r;
    if (!done) return void save({ ...rest, sending: false, error: null, notBefore: new Date(Date.now() + waitSeconds * 1000).toISOString() });
    kv.set(sentKey(account.id), [...recent(account.id), Date.now()]);
    put(log(save({ ...rest, sending: false, status: 'published', at: now(), error: null, notBefore: null }), `Published on ${PLATFORMS[pl].label}`, 'system'));
  } catch (e) {
    save({ sending: false });
    if (e.login) platforms.markBroken(account.id, e.message);
    const tries = (t.tries || 0) + 1;
    if (e.unsure) return fail('unsure', `${e.message} The post may or may not be out. Please look at the account, then mark it as posted or try again.`);
    if (e.retry && tries < MAX_TRIES) return void save({ tries, error: e.message, notBefore: new Date(Date.now() + tries * 180_000).toISOString() });
    fail('failed', e.message || 'Unknown error');
  }
}

let busy = false;
export async function tick() {
  if (busy || pausedState()) return;
  busy = true;
  try {
    for (const id of index()) {
      if (pausedState()) break;
      let p = get(id);
      if (p?.status === 'scheduled' && p.scheduledAt <= now()) {
        p = settle(p);
        if (p.targets.tiktok?.status === 'byhand') alertOffice('Time to post on TikTok', `"${p.title}" is ready. Open the dashboard, Admin Panel, Social Media, copy the text and the video, and post it in the TikTok app.`).catch(() => {});
      }
      if (p?.status !== 'publishing') continue;
      for (const pl of Object.keys(p.targets)) await work(get(id), pl);
    }
  } catch (e) { console.error('[social] publishing failed:', e.message); }
  finally { busy = false; }
}

/** Refreshes the numbers of posts from the last 30 days. */
export async function refreshInsights() {
  for (const id of index()) {
    const p = get(id);
    if (!p?.publishedAt || Date.parse(p.publishedAt) < Date.now() - 30 * 86_400_000) continue;
    for (const [pl, t] of Object.entries(p.targets || {})) {
      const a = t.postId && platforms.getAccount(t.accountId);
      if (!a || a.problem) continue;
      try { const n = await platforms.insights(pl, a, t.postId); const c = get(id); kv.set(KEY(id), { ...c, targets: { ...c.targets, [pl]: { ...c.targets[pl], numbers: n, numbersAt: now() } } }); }
      catch (e) { if (e.login) platforms.markBroken(a.id, e.message); }
    }
  }
}
export function start() {
  setInterval(tick, 10_000).unref();
  setInterval(() => { refreshInsights().catch(() => {}); platforms.refreshTokens().catch(() => {}); }, 6 * 3_600_000).unref();
}
