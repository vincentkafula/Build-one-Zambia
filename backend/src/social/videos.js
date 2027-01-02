/**
 * Two videos a day: films with a voice that ship with the website (assets/videos,
 * data/videos.json) go out on the Facebook page at fixed times. Each one goes out
 * once. They follow the main switch of automatic posting and the emergency stop.
 */
import { createHash } from 'crypto';
import { readFileSync, existsSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { kv } from '../db.js';
import * as media from './media.js';
import * as posts from './posts.js';
import * as platforms from './platforms.js';
import { alertOffice } from '../campaigns.js';

const LIST = JSON.parse(readFileSync(new URL('../data/videos.json', import.meta.url), 'utf8'));
const KEY = 'boz:videos', BY = 'automatic posting', HOUR = 3_600_000;
const idOf = (slug) => createHash('md5').update(`boz-video:${slug}`).digest('hex');
const fileOf = (slug) => fileURLToPath(new URL(`../../assets/videos/${slug}.mp4`, import.meta.url));
const state = () => ({ on: true, times: ['09:00', '19:00'], done: [], used: {}, held: [], last: null, ...(kv.get(KEY) || {}) });
const set = (part) => kv.set(KEY, { ...state(), ...part });
const waiting = (s = state()) => LIST.filter(v => !s.used[v.slug] && !s.held.includes(v.slug) && media.get(idOf(v.slug)));
const ready = () => { const a = platforms.accountFor('facebook'); return !!a && !a.problem && posts.settings().approval === 'none'; };
const running = () => state().on && !!kv.get('boz:autopilot')?.on && !posts.pausedState();
// Zambian time has no summer time.
const slots = (now) => [0, 1].flatMap(n => { const d = new Date(now + 2 * HOUR + n * 24 * HOUR).toISOString().slice(0, 10); return state().times.map(t => ({ id: `${d} ${t}`, at: Date.parse(`${d}T${t}:00+02:00`) })); });

/** Lists the films in the media library. The files themselves stay on the disk of the server. */
export function seed() {
  for (const v of LIST) if (!media.get(idOf(v.slug)) && existsSync(fileOf(v.slug))) media.ship(idOf(v.slug), { file: fileOf(v.slug), name: `Video: ${v.title}`, size: statSync(fileOf(v.slug)).size, width: 1080, height: 1920, seconds: v.seconds });
}

/** The videos for the page Media, Videos. Only the sentences that describe the video. */
export const published = () => LIST.filter(v => media.get(idOf(v.slug))).map(v => ({ slug: v.slug, title: v.title, text: v.text.split('\n\n').slice(1, -1).join(' '), seconds: v.seconds, link: v.link, file: `${idOf(v.slug)}.mp4` }));

export function status(now = Date.now()) {
  const s = state(), next = slots(now).filter(x => x.at > now && !s.done.includes(x.id)).sort((a, b) => a.at - b.at)[0], left = waiting(s);
  return {
    on: s.on, times: s.times, last: s.last, running: running() && ready(), left: left.length, days: Math.floor(left.length / s.times.length), next: running() && ready() && left.length && next ? new Date(next.at).toISOString() : null,
    videos: LIST.filter(v => media.get(idOf(v.slug))).map(v => ({ slug: v.slug, title: v.title, text: v.text, seconds: v.seconds, url: media.mediaUrl(media.get(idOf(v.slug))), usedAt: s.used[v.slug] || null, held: s.held.includes(v.slug) })),
  };
}
export function save({ on, times, held }) {
  const t = times === undefined ? state().times : [...new Set([].concat(times).filter(x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)))].sort();
  if (!t.length || t.length > 4) throw new Error('Please choose 1 to 4 times a day for videos.');
  set({ times: t, ...(on === undefined ? {} : { on: !!on }), ...(Array.isArray(held) ? { held: held.filter(x => LIST.some(v => v.slug === x)) } : {}) });
  return status();
}

export async function tick(now = Date.now()) {
  if (!running()) return;
  const s = state(), slot = slots(now).find(x => !s.done.includes(x.id) && x.at - now < HOUR / 2 && now - x.at < HOUR);
  if (!slot) return;
  // Marked first, so one time can never give two posts.
  set({ done: [...s.done, slot.id].slice(-40) });
  const v = waiting()[0], tell = (subject, text) => alertOffice(subject, `${text}\n\nOpen the dashboard, Admin Panel, Social Media, Automatic posting.`).catch(() => {});
  try {
    if (!v) throw new Error('All videos have been posted. New ones are needed.');
    if (!ready()) throw new Error('Facebook is not connected, or posts need approval.');
    const p = posts.create({ title: `Video: ${v.title}`, category: 'policy', platforms: ['facebook'], texts: { facebook: v.text }, mediaIds: [idOf(v.slug)], link: media.siteUrl() + v.link }, BY, { library: { id: `video-${v.slug}`, kind: 'video', sources: [], support: v.text } });
    if (p.checks.stop.length) { posts.remove(p.id); set({ held: [...state().held, v.slug] }); throw new Error(`"${v.title}" was held back. ${p.checks.stop.join(' ')}`); }
    posts.release(p.id, slot.at > Date.now() ? new Date(slot.at).toISOString() : null, BY, 'Planned by automatic posting: daily video.');
    set({ used: { ...state().used, [v.slug]: new Date(slot.at).toISOString() }, last: { at: new Date(now).toISOString(), ok: true, text: v.title } });
    const left = waiting().length;
    if (left && left <= state().times.length * 2 && left % state().times.length === 0) tell('The videos are running low', `There are ${left} videos left, enough for ${left / state().times.length} more days.`);
  } catch (e) {
    set({ last: { at: new Date(now).toISOString(), ok: false, text: e.message } });
    if (now - Date.parse(state().told || 0) > 20 * HOUR) { set({ told: new Date(now).toISOString() }); tell('A video did not go out', e.message); }
  }
}
export function start() {
  seed();
  setInterval(() => tick().catch(e => console.error('[videos]', e.message)), 60_000).unref();
}
