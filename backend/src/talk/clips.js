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
  greeting: 'Hello, I am Vincent Kafula. Welcome to Build One Zambia. I recorded my answers for you myself, so I am not here live. A computer listens to your question and chooses my answer. Ask me what is possible for Zambia.',
  ai: 'You are watching me, Vincent Kafula, in recordings that I made myself. I am not here live. An AI, a computer program, listens to your question and chooses the recording that fits.',
  unknown: 'I have not recorded an answer to that yet, and I do not want a computer to guess for me. Please write to our office or call us. You find the details on our contact page.',
  limit: 'We have reached the limit for today. Please come back later, or write to our office. Thank you for your time.',
  kafula: 'I am the founder of Build One Zambia, a registered political party, and its presidential candidate for the general election in twenty thirty-one. I am a politician and a businessman.',
  born: 'I was born in Ndola into a working-class family. I studied economics at the University of South Africa. I co-founded Vink Group and helped it to grow from a small start into a business in services, logistics and trading.',
  privacy: 'This website does not record your voice. Your conversation is not kept, unless you agreed to that before we started. Please do not tell us your identity number, a password or a bank number.',
  languages: 'For now my answers here are in English. We want to add our own languages when somebody who speaks them well has checked every answer. If you prefer your language, please write to our office.',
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
