/**
 * Approved information: the only material the writing assistant and the website
 * assistant may use. Text comes from the party's own pages or is typed in, and
 * counts only after an administrator approves it. Prices, stock and events are
 * read live, so they are never out of date.
 */
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import { kv } from '../db.js';
import * as news from '../news.js';
import * as press from '../press.js';
import * as documents from '../documents.js';
import { catalogue } from '../stock.js';
import { siteUrl } from './media.js';

export const CATEGORIES = {
  policy: 'Party policy', education: 'Educational', economy: 'Economic development', agriculture: 'Agriculture', housing: 'Housing',
  infrastructure: 'Infrastructure', mining: 'Industry and mining', leadership: 'Leadership announcement', event: 'Event',
  merchandise: 'Merchandise', membership: 'Membership', faq: 'Questions and answers', statement: 'Statement or press release',
};
const KEY = (id) => `boz:facts:${id}`;
const index = () => kv.get('boz:facts:index') || [];
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const now = () => new Date().toISOString();

export const get = (id) => kv.get(KEY(id));
export function list({ status = '', search = '' } = {}) {
  const q = search.toLowerCase();
  return index().map(get).filter(f => f && (!status || f.status === status) && (!q || `${f.title} ${f.text}`.toLowerCase().includes(q)));
}
function insert(f) {
  const fact = { id: `fact-${randomBytes(6).toString('hex')}`, status: 'waiting', createdAt: now(), ...f };
  kv.set(KEY(fact.id), fact);
  kv.set('boz:facts:index', [...index(), fact.id]);
  return fact;
}
/** New and changed information always waits for approval. */
export function save(id, { title, category, text, url }, by) {
  const f = { title: str(title, 160), category: CATEGORIES[category] ? category : 'policy', text: str(text, 8000), url: /^https:\/\//.test(str(url, 400)) ? str(url, 400) : '' };
  if (!f.title || !f.text) throw new Error('Please write a title and the information itself.');
  if (!id) return insert({ ...f, source: 'typed in', createdBy: by });
  const old = get(id);
  if (!old) throw new Error('This entry no longer exists.');
  const u = { ...old, ...f, status: 'waiting', approvedBy: null, approvedAt: null, updatedAt: now(), createdBy: by };
  kv.set(KEY(id), u);
  return u;
}
export function approve(ids, by) {
  const done = ids.map(get).filter(Boolean);
  for (const f of done) kv.set(KEY(f.id), { ...f, status: 'approved', approvedBy: by, approvedAt: now() });
  return done.length;
}
export function remove(id) {
  kv.del(KEY(id));
  kv.set('boz:facts:index', index().filter(x => x !== id));
}

/** Copies published website content that is not here yet. Everything arrives as "waiting for approval". */
export function importFromWebsite() {
  const have = new Set(index().map(id => get(id)?.importKey).filter(Boolean));
  let added = 0;
  const add = (importKey, f) => { if (!have.has(importKey) && str(f.text, 10)) { insert({ ...f, title: str(f.title, 160), text: str(f.text, 8000), importKey }); added++; } };
  const page = JSON.parse(readFileSync(new URL('../data/campaignFacts.json', import.meta.url), 'utf8'));
  for (const f of page) add(`campaign:${f.title}`, { ...f, source: 'Campaign page', url: `${siteUrl()}/campaign` });
  const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  // The articles about problems and solutions stay on the website. They are not material for automatic posts.
  for (const p of news.listPosts().filter(x => x.category !== 'PROBLEMS')) add(`news:${p.id}`, { title: p.title, category: 'statement', text: plain(p.body || p.summary), source: 'News page', url: `${siteUrl()}/news/latest` });
  for (const s of press.listStatements()) add(`press:${s.id}`, { title: s.title, category: 'statement', text: plain(s.summary), source: 'Press statement', url: `${siteUrl()}/news/press-statements` });
  for (const d of documents.listDocuments()) if (d.published !== false) add(`doc:${d.id}`, { title: d.title, category: 'policy', text: plain(d.description), source: 'Party document', url: `${siteUrl()}/news/documents` });
  return added;
}

/** What is true right now, straight from the website's own records. */
export function live() {
  const today = new Date().toISOString().slice(0, 10);
  const events = (kv.get('events') || []).filter(e => e.status !== 'cancelled' && String(e.date || '') >= today);
  return [
    { id: 'live-contact', title: 'Contact details', category: 'faq', text: 'Email info@bozplans.org. Telephone +260 571 224 074. Office: Plot 3456, Independence Avenue, Lusaka, Zambia. Website www.bozplans.org.' },
    { id: 'live-join', title: 'How to join', category: 'membership', text: `Anyone aged 18 or older can apply for membership at ${siteUrl()}/register/member or through the assistant on the website. The office reviews each application. After approval the member gets a membership number and a digital membership card.` },
    { id: 'live-election', title: 'Next general election', category: 'policy', text: 'The next general election in Zambia is on 14 August 2031.' },
    ...events.map(e => ({ id: `live-event-${e.id}`, title: `Event: ${e.title}`, category: 'event', text: [e.title, e.date, e.time, e.location || e.venue, e.description].filter(Boolean).join('. ') })),
    ...catalogue().map(p => ({ id: `live-product-${p.slug}`, title: `Shop: ${p.name}`, category: 'merchandise', text: `${p.name} costs K${p.price}. ${p.stock === null ? 'It can be ordered.' : p.stock > 0 ? `${p.stock} in stock.` : 'It is sold out.'} Order at ${siteUrl()}/shop?product=${p.slug}` })),
  ];
}

const STOP = new Set('the a an and or of to in on for is are be will with our we you your it that this from at by as how what who when where can do does i my me about boz build one zambia party please tell want know'.split(' '));
const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ies|es|s)$/, ''));

/** The approved entries that fit a topic best. */
export function find(topic, { category = '', limit = 8 } = {}) {
  const q = new Set(words(topic));
  return [...list({ status: 'approved' }), ...live()]
    .map(f => {
      const t = words(f.title), b = new Set(words(f.text));
      let score = category && f.category === category ? 1.5 : 0;
      for (const w of q) score += (t.includes(w) ? 3 : 0) + (b.has(w) ? 1 : 0);
      return { f, score };
    })
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.f);
}
export const byIds = (ids) => { const l = live(); return ids.map(id => get(id) || l.find(x => x.id === id)).filter(f => f && (f.status === 'approved' || f.id.startsWith('live-'))); };
