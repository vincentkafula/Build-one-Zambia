/**
 * Answers that were written from the party's plans and recorded in the voice of
 * Vincent Kafula (made with a computer, with his permission). They say what is
 * possible for Zambia and never speak against anybody.
 *
 * The sound files are in frontend/public/voice. Their name holds a mark of the
 * text, so a changed text never plays an old recording.
 */
import { readFileSync } from 'fs';
import { words } from './knowledge.js';

const LIST = JSON.parse(readFileSync(new URL('../data/talkAnswers.json', import.meta.url), 'utf8'));
const PAGES = { '/campaign': 'Our plans for Zambia', '/vincent-kafula': 'Vincent Kafula', '/about': 'About the party', '/contact': 'Contact', '/register/member': 'Become a member', '/register/cooperative': 'Register a cooperative', '/join': 'Join the party', '/donate': 'Donate', '/shop': 'Our shop', '/privacy': 'Privacy Policy' };
const sound = (a) => ({ ...a, audio: `/voice/${a.audio}.mp3`, page: PAGES[a.url] || '' });
const byId = new Map(LIST.map(a => [a.id, sound(a)]));
export const get = (id) => byId.get(id);
export const all = () => [...byId.values()].map(({ id, ask, text, audio, url }) => ({ id, ask, text, audio, url }));
export const soundOf = (text) => [...byId.values()].find(a => a.text === text)?.audio || null;

const ROWS = LIST.flatMap(a => a.ask.map(q => ({ id: a.id, w: new Set(words(q)) }))).filter(r => r.w.size);
const seen = new Map();
for (const r of ROWS) for (const w of r.w) seen.set(w, (seen.get(w) || 0) + 1);
const weight = (w) => Math.log(1 + ROWS.length / ((seen.get(w) || 0) + 0.7));

// Names of places say where somebody lives, not what he asks about.
const PLACES = new Set(words('Chavuma Chililabombwe Chingola Chipata Choma Chinsali Kabwe Kalabo Kalulushi Kaoma Kapiri Mposhi Kasama Kitwe Livingstone Luanshya Lundazi Lusaka Mansa Mazabuka Mbala Mkushi Mongu Monze Mpika Mufulira Mumbwa Mwinilunga Nakonde Ndola Petauke Samfya Senanga Serenje Sesheke Siavonga Solwezi Copperbelt Luapula Muchinga Northern Eastern Southern Western Central province village district town'));

// Short questions such as "What is BOZ?" have only words that the search leaves out. They are compared as they are.
const plain = (t) => t.toLowerCase().replace(/’/g, "'").replace(/what's/g, 'what is').replace(/[^a-z0-9' ]+/g, ' ').replace(/^\s*(please|so|ok|okay|and|hello|hi|hey|sir)\s+/, '').replace(/\s+please\s*$/, '').replace(/\s+/g, ' ').trim();
const EXACT = new Map(LIST.flatMap(a => a.ask.map(q => [plain(q), a.id])));

/** The recorded answer whose questions are most like this one. `like` goes from 0 to 1. */
export function match(question) {
  const same = EXACT.get(plain(question));
  if (same) return { ...byId.get(same), like: 1 };
  const said = words(question), topic = said.filter(w => !PLACES.has(w)), why = /\b(why|reason|wrong|benefit|advantage)\b/i.test(question);
  const q = new Set(topic.length ? topic : said), sum = (s) => [...s].reduce((n, w) => n + weight(w), 0), all_ = sum(q);
  if (!q.size) return null;
  let best = null;
  for (const r of ROWS) {
    if (why !== (r.id === 'tenderwhy') && /^tender(why)?$/.test(r.id)) continue;
    const both = [...r.w].filter(w => q.has(w));
    if (!both.length) continue;
    const like = 2 * sum(both) / (all_ + sum(r.w));
    // "Is there a plan for …" shares only the word plan with the general answer. That is not enough.
    if (r.id === 'vision' && like < 0.75) continue;
    if (!best || like > best.like) best = { id: r.id, like };
  }
  return best && { ...byId.get(best.id), like: best.like };
}
