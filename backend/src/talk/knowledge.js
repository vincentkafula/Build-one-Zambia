/**
 * What the AI assistant knows: the published pages of this website, the facts
 * the office approved, documents an administrator uploaded and approved, and
 * ready answers written by the office. It is read again every few minutes, so
 * new and changed pages are known without any work.
 *
 * Texts are found with BM25, the method search engines use. The whole site is
 * a few hundred short texts, so this takes a few milliseconds and needs no
 * vector database. To change that later, replace only `search`.
 */
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import * as training from './training.js';
import { kv } from '../db.js';
import * as news from '../news.js';
import * as press from '../press.js';
import * as facts from '../social/facts.js';
import { siteUrl } from '../social/media.js';
import { textOf } from './extract.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const PERSON = read('personFacts'), CAMPAIGN = read('campaignFacts');
const DOCS = 'boz:talk:docs', ANSWERS = 'boz:talk:answers', now = () => new Date().toISOString();
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const id = (p) => `${p}-${randomBytes(6).toString('hex')}`;

// ─── Documents and ready answers ─────────────────────────────────────────────

export const documents = () => (kv.get(DOCS) || []).map(d => ({ ...d, start: (kv.get(`${DOCS}:${d.id}`) || '').slice(0, 600) }));
export async function addDocument(buffer, name, by) {
  const text = await textOf(buffer, name);
  if ((kv.get(DOCS) || []).length >= 100) throw new Error('There are already 100 documents. Please remove one first.');
  const d = { id: id('doc'), name: str(name.replace(/[^\p{L}\p{N} ._()-]/gu, ''), 120), length: text.length, approved: false, addedBy: by, addedAt: now() };
  kv.set(`${DOCS}:${d.id}`, text);
  kv.set(DOCS, [d, ...(kv.get(DOCS) || [])]);
  return d;
}
export function approveDocument(docId, approved, by) { kv.set(DOCS, (kv.get(DOCS) || []).map(d => (d.id === docId ? { ...d, approved: !!approved, approvedBy: approved ? by : null } : d))); forget(); }
export function removeDocument(docId) { kv.del(`${DOCS}:${docId}`); kv.set(DOCS, (kv.get(DOCS) || []).filter(d => d.id !== docId)); forget(); }

export const answers = () => kv.get(ANSWERS) || [];
export function saveAnswer({ id: old, question, answer }, by) {
  const a = { id: old || id('answer'), question: str(question, 200), answer: str(answer, 900), by, at: now() };
  if (!a.question || !a.answer) throw new Error('Please write the question and the answer.');
  kv.set(ANSWERS, old ? answers().map(x => (x.id === old ? a : x)) : [a, ...answers()].slice(0, 300));
  forget();
}
export function removeAnswer(x) { kv.set(ANSWERS, answers().filter(a => a.id !== x)); forget(); }

// ─── The index ───────────────────────────────────────────────────────────────

export const OTHERS = /\b(upnd|pf|patriotic front|mmd|unip|socialist party|ruling party|hakainde|hichilema|hh|edgar|lungu|sata|chiluba|mwanawasa|rupiah|m'?membe|mundubile|kalaba)\b/i;
const STOP = new Set('a an and are as at be but by can do does for from give had has have he her his how i in into is it its me my of on or our please she so tell than that the their them there they this to us was we were what when where which who why will with would you your about boz build one zambia zambian party own say something thing things bring fix solve improve number give get make know want need think please kindly going could should must much many some any more about really explain more information detail details'.split(' '));
const SAME = { youth: 'young', youths: 'young', people: 'people', blackout: 'power', blackouts: 'power', call: 'contact',  farmers: 'farm', farmer: 'farm', farming: 'farm', agriculture: 'farm', agricultural: 'farm', houses: 'house', housing: 'house', home: 'house', homes: 'house', roads: 'road', highway: 'road', railways: 'rail', railway: 'rail', train: 'rail', trains: 'rail', jobs: 'job', work: 'job', employment: 'job', unemployment: 'job', schools: 'school', education: 'school', hospitals: 'clinic', hospital: 'clinic', clinics: 'clinic', health: 'clinic', healthcare: 'clinic', medicine: 'clinic', electricity: 'power', loadshedding: 'power', energy: 'power', stealing: 'corruption', corrupt: 'corruption', theft: 'corruption', member: 'join', membership: 'join', mines: 'mine', mining: 'mine', minerals: 'mine', founder: 'founded', born: 'birth', birthplace: 'birth', telephone: 'contact', phone: 'contact', email: 'contact', address: 'contact', office: 'contact', vision: 'vision', mission: 'vision', donate: 'donation', partners: 'partnership', partner: 'partnership', partnerships: 'partnership', invest: 'investment', investors: 'investment', leader: 'leadership', leaders: 'leadership', leads: 'leadership' };
export const words = (s) => String(s).toLowerCase().replace(/load[ -]shedding/g, 'loadshedding').replace(/['’]s\b/g, '').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 && !STOP.has(w)).map(w => SAME[w]?.replace(/(?<=\w{3})e$/, '') || w.replace(/(?<=\w{3})(ing|ies|es|ed|s)$/, '').replace(/(?<=\w{3})e$/, ''));

/** The other countries that a text names. An answer about one country is never an answer about another one. */
const LANDS = [['china', /\b(china|chinese)\b/i], ['korea', /\bkoreans?\b|\bkorea\b/i], ['singapore', /\bsingapore(an)?s?\b/i], ['japan', /\bjapan(ese)?\b/i], ['america', /\b(america|americans?|united states|usa)\b|\bUS\b/], ['germany', /\bgerman[sy]?\b/i], ['botswana', /\bbotswana\b/i], ['rwanda', /\brwandan?s?\b/i], ['malaysia', /\bmalaysian?s?\b/i], ['vietnam', /\bvietnam(ese)?\b/i], ['norway', /\bnorw(ay|egians?)\b/i], ['chile', /\bchilean?s?\b/i], ['dubai', /\b(dubai|emirates|uae)\b/i], ['ethiopia', /\bethiopian?s?\b/i], ['mauritius', /\bmaurit(ius|ians?)\b/i], ['southafrica', /\bsouth africans?\b|\bsouth africa\b/i], ['taiwan', /\btaiwan(ese)?\b/i], ['india', /\bindian?s?\b/i], ['britain', /\b(britain|british|england)\b/i], ['france', /\b(france|french)\b/i], ['russia', /\brussian?s?\b/i], ['brazil', /\bbrazil(ian)?s?\b/i], ['turkey', /\bturk(ey|ish)\b/i], ['indonesia', /\bindonesian?s?\b/i], ['kenya', /\bkenyan?s?\b/i], ['tanzania', /\btanzanian?s?\b/i], ['zimbabwe', /\bzimbabwe(an)?s?\b/i], ['congo', /\bcongo(lese)?\b/i], ['angola', /\bangolan?s?\b/i], ['namibia', /\bnamibian?s?\b/i], ['nigeria', /\bnigerian?s?\b/i], ['ghana', /\bghana(ian)?s?\b/i], ['finland', /\b(finland|finnish)\b/i], ['netherlands', /\b(netherlands|dutch|holland)\b/i], ['israel', /\bisraeli?s?\b/i], ['switzerland', /\b(switzerland|swiss)\b/i], ['canada', /\bcanad(a|ians?)\b/i], ['australia', /\baustralian?s?\b/i]];
export const lands = (t) => LANDS.filter(([, re]) => re.test(t)).map(([n]) => n);
/** Does a text with these questions speak about every country that the visitor names, and does it not need another one? */
export const sameLand = (question, asks, text) => { const q = lands(question), a = lands(asks), all = lands(`${asks} ${text}`); return q.every(x => all.includes(x)) && (!a.length || a.some(x => q.includes(x))); };

const data = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const ARTICLES = new Set(data('newsArticles').map(a => a.id)), PROMISES = data('upndManifesto').commitments.filter(c => c.assessment && c.assessment.status !== 'unverifiable').map(c => ({ ...c, year: 2021 }));
const STATUS = { outstanding: 'It was not kept.', fulfilled: 'It was kept.', partial: 'It was kept only in part.' };

/** Long texts are cut at the end of a paragraph, so each piece says one thing. */
function pieces(text, max = 900) {
  const out = [];
  let now = '';
  for (const p of String(text).split(/\n+/).flatMap(p => (p.length > max ? p.match(/[^.!?]+[.!?]*\s*/g) || [p] : [p]))) {
    if (now && now.length + p.length > max) { out.push(now.trim()); now = ''; }
    now += `${p}\n`;
  }
  if (now.trim()) out.push(now.trim());
  return out;
}
function collect() {
  const list = [], site = siteUrl();
  const add = (kind, title, text, url, weight = 1) => pieces(text).forEach(t => list.push({ kind, title, text: t, url, weight }));
  const plain = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ');
  for (const a of answers()) list.push({ kind: 'answer', title: a.question, text: a.answer, url: '', weight: 1.6 });
  for (const a of training.approved()) list.push({ kind: 'lesson', title: a.ask.join(' '), text: a.text, url: '', weight: 1.4 });
  for (const f of PERSON) add('fact', f.title, f.text, site + f.url, 1.25);
  for (const f of CAMPAIGN) add('plan', f.title, f.text, `${site}/campaign`, 1.1);
  const copied = new Set(CAMPAIGN.map(f => f.title));
  for (const f of facts.list({ status: 'approved' })) if (!copied.has(f.title) && !f.importKey?.startsWith('news:')) add('fact', f.title, f.text, f.url || '');
  for (const f of facts.live()) add(f.id.startsWith('live-product') ? 'shop' : 'fact', f.title, f.text, site + (f.id.startsWith('live-product') ? '/shop' : f.id === 'live-join' ? '/register/member' : f.id.startsWith('live-event') ? '/about/events' : f.id === 'live-contact' ? '/contact' : '/campaign'), f.id.startsWith('live-product') ? 0.8 : 1.3);
  for (const p of news.listPosts().filter(x => x.status === undefined || x.status === 'published')) {
    // The last part of an article says what the party would do. The part before it is the record: what happened under each government, checked and with sources.
    const url = `${site}/news/latest/${p.id}`, body = plain(p.body), at = body.lastIndexOf('\n## '), last = at > 0 && /\b(boz|we|our|build one zambia)\b/i.test(body.slice(at + 4).split('\n')[0]);
    if (last) add('plan', p.title, body.slice(body.indexOf('\n', at + 4)), url, 1);
    if (ARTICLES.has(p.id)) add('record', p.title, last ? body.slice(0, at) : body, url, 0.85);
  }
  for (const c of PROMISES) add('record', `Promise of the UPND in ${c.year}: ${c.quote}`, `In its manifesto of ${c.year} the UPND promised: "${c.quote}". ${STATUS[c.assessment.status] || ''} ${c.assessment.found}`, `${site}/promises`, 1);
  for (const s of press.listStatements()) if (s.published !== false) add('article', s.title, plain(s.summary), `${site}/news/press-statements`, 0.9);
  for (const d of kv.get(DOCS) || []) if (d.approved) add('document', d.name, kv.get(`${DOCS}:${d.id}`) || '', '');
  return list;
}
let index = null;
export function forget() { index = null; }
function build() {
  const docs = collect().map((d, i) => { const t = words(d.title), w = [...t, ...t, ...words(d.text)], tf = new Map(); for (const x of w) tf.set(x, (tf.get(x) || 0) + 1); return { ...d, id: `k${i}`, tf, len: w.length, head: new Set(t) }; });
  const df = new Map();
  for (const d of docs) for (const w of d.tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  return { at: Date.now(), docs, df, mean: docs.reduce((n, d) => n + d.len, 0) / Math.max(1, docs.length) };
}
const ready = () => (index && Date.now() - index.at < 300_000 ? index : (index = build()));
export const size = () => { const n = {}; for (const d of ready().docs) n[d.kind] = (n[d.kind] || 0) + 1; return { texts: ready().docs.length, kinds: n, at: new Date(ready().at).toISOString() }; };

/** The texts that fit a question best. `cover` says how much of the question a text talks about, from 0 to 1. */
export function search(question, limit = 6) {
  const q = [...new Set(words(question))], { docs, df, mean } = ready();
  if (!q.length) return [];
  const idf = (w) => Math.log(1 + (docs.length - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5));
  const all = q.reduce((n, w) => n + idf(w), 0);
  return docs.map(d => {
    let score = 0, hit = 0;
    for (const w of q) { const f = d.tf.get(w); if (f) { score += idf(w) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / mean)) * (d.head.has(w) ? 1.5 : 1); hit += idf(w); } }
    return { kind: d.kind, title: d.title, text: d.text, url: d.url, score: score * d.weight, cover: hit / all, head: q.filter(w => d.head.has(w)).length / q.length, hits: q.filter(w => d.tf.has(w)).length };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}
