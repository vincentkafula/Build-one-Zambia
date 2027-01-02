/**
 * Answers that were written from the party's plans and recorded in the voice of
 * Vincent Kafula (made with a computer, with his permission). Those about other
 * governments name only facts with a source on this website. `say` holds the same
 * words the way the voice has to read them.
 *
 * The sound files are in frontend/public/voice. Their name holds a mark of the
 * text, so a changed text never plays an old recording.
 */
import { readFileSync } from 'fs';
import { lands, sameLand, words } from './knowledge.js';
import * as training from './training.js';

const LIST = JSON.parse(readFileSync(new URL('../data/talkAnswers.json', import.meta.url), 'utf8'));
const PAGES = { '/campaign': 'Our plans for Zambia', '/vincent-kafula': 'Vincent Kafula', '/about': 'About the party', '/contact': 'Contact', '/register/member': 'Become a member', '/register/cooperative': 'Register a cooperative', '/join': 'Join the party', '/donate': 'Donate', '/shop': 'Our shop', '/privacy': 'Privacy Policy', '/promises': 'Promise Tracker', '/news/latest/the-day-we-could-not-pay': 'The day Zambia could not pay', '/news/latest/when-the-companies-were-sold': 'When our companies were sold', '/news/latest/now-we-borrow-at-home': 'Now we borrow at home' };
const sound = (a) => ({ ...a, audio: `/voice/${a.audio}.mp3`, page: PAGES[a.url] || '' });
const byId = new Map(LIST.map(a => [a.id, sound(a)]));
export const get = (id) => byId.get(id);
export const all = () => [...byId.values()].map(({ id, ask, text, audio, url }) => ({ id, ask, text, audio, url }));
export const soundOf = (text) => [...byId.values()].find(a => a.text === text)?.audio || null;

// Names of places say where somebody lives, not what he asks about.
const PLACES = new Set(words('Chavuma Chililabombwe Chingola Chipata Choma Chinsali Kabwe Kalabo Kalulushi Kaoma Kapiri Mposhi Kasama Kitwe Livingstone Luanshya Lundazi Lusaka Mansa Mazabuka Mbala Mkushi Mongu Monze Mpika Mufulira Mumbwa Mwinilunga Nakonde Ndola Petauke Samfya Senanga Serenje Sesheke Siavonga Solwezi Copperbelt Luapula Muchinga Northern Eastern Southern Western Central province village district town'));

// Short questions such as "What is BOZ?" have only words that the search leaves out. They are compared as they are.
const plain = (t) => t.toLowerCase().replace(/’/g, "'").replace(/what's/g, 'what is').replace(/[^a-z0-9' ]+/g, ' ').replace(/^\s*(please|so|ok|okay|and|hello|hi|hey|sir)\s+/, '').replace(/\s+please\s*$/, '').replace(/\s+/g, ' ').trim();
function prepare(list) {
  const rows = list.flatMap(a => a.ask.map(q => ({ id: a.id, w: new Set(words(q)), ok: (v) => sameLand(v, q, a.text) }))).filter(r => r.w.size), seen = new Map();
  for (const r of rows) for (const w of r.w) seen.set(w, (seen.get(w) || 0) + 1);
  return { rows, weight: (w) => Math.log(1 + rows.length / ((seen.get(w) || 0) + 0.7)), exact: new Map(list.flatMap(a => a.ask.map(q => [plain(q), a.id]))) };
}
function find(question, { rows, weight, exact }) {
  const same = exact.get(plain(question));
  if (same) return { id: same, like: 1 };
  const said = words(question), topic = said.filter(w => !PLACES.has(w)), why = /\b(why|reason|wrong|benefit|advantage)\b/i.test(question);
  const q = new Set(topic.length ? topic : said), sum = (s) => [...s].reduce((n, w) => n + weight(w), 0), all_ = sum(q);
  let best = null;
  for (const r of q.size ? rows : []) {
    if (why !== (r.id === 'tenderwhy') && /^tender(why)?$/.test(r.id)) continue;
    const both = [...r.w].filter(w => q.has(w));
    // The name of a country alone is not a subject.
    if (!both.some(w => !lands(w).length) || !r.ok(question)) continue;
    const like = 2 * sum(both) / (all_ + sum(r.w));
    // "Is there a plan for …" shares only the word plan with the general answer. That is not enough.
    if (r.id === 'vision' && like < 0.75) continue;
    if (!best || like > best.like) best = { id: r.id, like };
  }
  return best;
}
const RECORDED = prepare(LIST);
/** The recorded answer whose questions are most like this one. `like` goes from 0 to 1. */
export function match(question) { const b = find(question, RECORDED); return b && { ...byId.get(b.id), like: b.like }; }

// The approved lessons. They are prepared again after each decision.
let lessons = null;
export const forget = () => { lessons = null; };
export function learned(question) {
  if (!lessons) { const list = training.approved(); lessons = { ...prepare(list), byId: new Map(list.map(a => [a.id, a])) }; }
  const b = find(question, lessons);
  return b && { ...lessons.byId.get(b.id), like: b.like };
}
