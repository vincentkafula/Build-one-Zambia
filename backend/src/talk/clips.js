/**
 * The video conversation with real recordings. Vincent Kafula records his
 * answers himself in the dashboard. The assistant chooses the recording that
 * fits a question. No other company is needed, and nothing in the picture or
 * in the sound is made by a computer.
 */
import { randomBytes } from 'crypto';
import { kv, blobs } from '../db.js';
import { send } from '../social/media.js';
import * as library from './library.js';
import * as training from './training.js';

const LIST = 'boz:talk:clips', MB = 1024 * 1024, MAX = 30 * MB, ALL = 1500 * MB, BASE = '/make-server-8fca9621/talk/clip/';
const TYPES = { 'video/mp4': { ext: 'mp4', is: (b) => b.subarray(4, 8).toString() === 'ftyp' && b.subarray(8, 10).toString() !== 'qt' }, 'video/webm': { ext: 'webm', is: (b) => b.subarray(0, 4).toString('hex') === '1a45dfa3' } };
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// In the recordings he speaks himself. These answers need other words than those of the copied voice.
const OWN = {
  greeting: "Hello, I'm Vincent Kafula. Welcome to Build One Zambia. I recorded my answers for you myself, so I'm not here live. A computer listens to your question and chooses my answer. So, what would you like to talk about?",
  ai: "Well, yes and no. This is really me, Vincent Kafula, but you're watching recordings. I'm not here live. An AI, a computer program, listens to your question and chooses the recording that fits.",
  unknown: "Well, I haven't recorded an answer to that one yet, and I don't want a computer to guess for me. Please write to our office or call us. You'll find the details on our contact page.",
  limit: "Well, we've reached the limit for today. Please come back a bit later, or write to our office. Thank you for your time.",
  kafula: "Well, I'm the founder of Build One Zambia, and our presidential candidate for twenty thirty-one. I was born in Ndola, I studied economics, and I'm a businessman as well as a politician.",
  born: "I was born in Ndola, into a working-class family. Money was tight, but I studied economics at the University of South Africa. Later I co-founded Vink Group, and it grew from a small start into a business in services, logistics and trading.",
  privacy: "Good question. No, this website doesn't record your voice. And your conversation isn't kept, unless you agreed to that before we started. But please, don't tell us your identity number, a password or a bank number.",
  languages: "Well, for now my answers here are in English. We want to add our own languages, but first somebody who speaks them well has to check every answer. If you'd like to use your own language, please write to our office.",
};
const NEEDED = ['idle', 'greeting'];
const all = () => kv.get(LIST) || {};
const url = (c) => `${BASE}${c.file}.${TYPES[c.mime].ext}`;

const asked = (q) => q && `${q[0].toUpperCase()}${q.slice(1)}`.replace(/\bi\b/g, 'I').replace(/\bboz\b/gi, 'BOZ') + (/^(what|who|where|when|why|how|are|is|will|can|do|does|did)\b/i.test(q) && !q.endsWith('?') ? '?' : '');
/** Everything that can be recorded: a quiet picture for listening, the recorded answers and the approved lessons. */
function scripts() {
  return [
    { id: 'idle', title: 'Listening quietly', of: 'idle', script: '', hint: 'Sit still, look into the camera and listen friendly for 15 to 20 seconds. Do not speak. This picture is shown while a visitor speaks.' },
    ...library.all().map(a => ({ id: a.id, title: a.id === 'greeting' ? 'Your welcome' : asked(a.ask[0]) || { unknown: 'When there is no answer', written: 'When the answer is only in writing', limit: 'When the limit is reached', others: 'About other parties' }[a.id] || a.id, of: a.text, script: OWN[a.id] || a.text })),
    ...training.approved().map(a => ({ id: a.id, title: a.ask[0], of: a.text, script: a.text, lesson: true })),
  ];
}
export function list() { const c = all(); return scripts().map(({ of, ...s }) => ({ ...s, needed: NEEDED.includes(s.id), clip: c[s.id] ? { url: url(c[s.id]), at: c[s.id].at, size: c[s.id].size, text: c[s.id].text, old: c[s.id].of !== of } : null })); }
export const size = () => Object.values(all()).reduce((n, c) => n + c.size, 0);
/** The recording of an answer, if its words are still the approved ones. */
export function find(id, text) { const c = all()[id]; return c && c.of === text ? { url: url(c), text: c.text } : null; }
export const idle = () => find('idle', 'idle')?.url || null;
export const greeting = () => find('greeting', library.get('greeting').text);
export const ready = () => !!idle() && !!greeting();

export async function add(id, buffer, mime, text, by) {
  const s = scripts().find(x => x.id === id), type = TYPES[mime];
  if (!s) throw new Error('This answer was not found. A lesson must be approved first.');
  if (!type || !Buffer.isBuffer(buffer) || !type.is(buffer)) throw new Error('Please record it here, or choose an MP4 video.');
  if (buffer.length > MAX) throw new Error('This video is bigger than 30 MB. Please make it shorter.');
  const old = all()[id];
  if (size() - (old?.size || 0) + buffer.length > ALL) throw new Error('Your videos already use 1.5 GB. Please delete some first.');
  const words = id === 'idle' ? '' : str(text, 900);
  if (id !== 'idle' && words.length < 2) throw new Error('Please write what you say in the video. Visitors read it as subtitles.');
  if (['greeting', 'ai'].includes(id) && !(/\bnot\b.*\blive\b/i.test(words) && /\b(AI|computer)\b/i.test(words))) throw new Error('These words must say that you are not live and that a computer chooses the answers.');
  const file = randomBytes(16).toString('hex');
  await blobs.put(file, mime, buffer);
  kv.set(LIST, { ...all(), [id]: { file, mime, size: buffer.length, of: s.of, text: words, by, at: new Date().toISOString() } });
  if (old) await blobs.del(old.file);
}
export async function remove(id) { const { [id]: old, ...rest } = all(); if (!old) return; kv.set(LIST, rest); await blobs.del(old.file); }

// Phones ask for a video in many small parts. The last ones stay in memory, so the database is not read each time.
const near = new Map();
export async function serve(req, res) {
  const file = String(req.params.file).split('.')[0], c = Object.values(all()).find(x => x.file === file);
  if (!c) return void res.status(404).json({ error: 'Not found' });
  const data = near.get(file) || await blobs.get(file);
  if (!data) return void res.status(404).json({ error: 'Not found' });
  near.delete(file); near.set(file, data);
  for (let n = [...near.values()].reduce((a, b) => a + b.length, 0); n > 60 * MB && near.size > 1;) { const [k, v] = near.entries().next().value; near.delete(k); n -= v.length; }
  send(req, res, c.mime, data);
}
