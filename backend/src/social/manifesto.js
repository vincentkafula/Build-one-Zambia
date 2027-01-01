/**
 * Promise tracker: what a manifesto promised, and what can be shown about it.
 *
 * Rules that keep it fair:
 *  - every promise keeps its exact words and page
 *  - a judgement needs what was found, a source with an address, and a date
 *  - missing information is "cannot be verified", never "broken"
 *  - a judgement counts only after a person confirmed it, and for 180 days
 *  - when a published judgement changes, a correction goes out
 */
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { kv } from '../db.js';
import * as library from './library.js';
import { siteUrl } from './media.js';

export const STATUS = { unchecked: 'Not checked yet', fulfilled: 'Kept', partial: 'Only partly kept', outstanding: 'Failed', unverifiable: 'Cannot be verified yet' };
const KEY = (id) => `boz:promise:${id}`, INDEX = 'boz:promise:index', DOCS = 'boz:promise:docs';
export const FRESH_DAYS = 180;
const index = () => kv.get(INDEX) || [];
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lusaka' });
export const documents = () => kv.get(DOCS) || [];
export const get = (id) => kv.get(KEY(id));
const docOf = (p) => documents().find(d => d.id === p.docId) || { name: 'Manifesto' };
const where = (p) => `${docOf(p).name}, page ${p.page}`;
const fresh = (a) => !!a?.confirmedBy && Date.parse(a.date) > Date.now() - FRESH_DAYS * 86_400_000;
const pageLink = (p) => `${siteUrl()}/promises?id=${p.id}`;

export function list({ topic = '', status = '', search = '', docId = '' } = {}) {
  const q = String(search).toLowerCase();
  return index().map(get).filter(p => p && (!topic || p.topic === topic) && (!docId || p.docId === docId) && (!status || (status === 'toconfirm' ? p.assessment && !p.assessment.confirmedBy : (p.assessment?.status || 'unchecked') === status)) && (!q || `${p.quote} ${p.assessment?.found || ''}`.toLowerCase().includes(q)));
}
export function counts() {
  const c = Object.fromEntries(Object.keys(STATUS).map(k => [k, 0]));
  let toConfirm = 0, old = 0;
  for (const p of index().map(get)) if (p) { const a = p.assessment; c[a?.confirmedBy ? a.status : 'unchecked']++; if (a && !a.confirmedBy) toConfirm++; if (a?.confirmedBy && !fresh(a)) old++; }
  return { ...c, total: index().length, toConfirm, old };
}

// ─── Messages made from promises ─────────────────────────────────────────────
const CLOSE = ['Has this changed in your area? Tell us what you see.', 'We are looking for evidence before we judge this promise. If you have an official source, please share it.', 'What progress have you seen since then?', 'What would keeping this promise change for your family?'];
const source = (p) => ({ name: where(p), url: docOf(p).url || '' });
const promisePost = (p) => ({
  kind: 'promise', topic: p.topic, ref: p.id, status: 'ready', title: `Promise: ${p.quote}`.slice(0, 150), link: pageLink(p), sources: [source(p)],
  body: `What was promised? ${library.TOPICS[p.topic]}.\n\n"${p.quote}"\n\nThis is from the ${where(p)}.\n\n${CLOSE[createHash('md5').update(p.id).digest()[0] % CLOSE.length]}`,
});
const checkPost = (p) => ({
  kind: 'check', topic: p.topic, ref: p.id, status: 'ready', title: `Promise check: ${p.quote}`.slice(0, 150), link: pageLink(p), sources: [source(p), ...p.assessment.sources], validUntil: new Date(Date.parse(p.assessment.date) + FRESH_DAYS * 86_400_000).toISOString(),
  body: `Promise check: ${library.TOPICS[p.topic]}\n\nThe promise: "${p.quote}" (${where(p)})\n\nWhat we found: ${p.assessment.found}\n\nOur assessment on ${day(p.assessment.date)}: ${STATUS[p.assessment.status].toLowerCase()}.\n\nSources: ${p.assessment.sources.map(s => s.name).join('; ')}.`,
});
async function refresh(p) {
  await library.removeByRef(p.id, ['check']);
  if (fresh(p.assessment) && p.assessment.status !== 'unchecked') await library.add([checkPost(p)], 'promise tracker');
}

export async function seed() {
  for (const file of ['upndManifesto.json', 'upndManifesto2026.json']) await seedOne(JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8')));
  await library.add(index().map(get).filter(p => p && posted(p)).map(promisePost), 'promise tracker');
}
// Promises for 2026 to 2031 are too young to ask what became of them, so the tracker lists them without a post of their own.
const posted = (p) => p.docId !== 'upnd26';
async function seedOne(data) {
  const d = data.document, have = new Set(index()), fresh_ = [];
  if (!documents().some(x => x.id === d.id)) kv.set(DOCS, [...documents(), d]);
  for (const c of data.commitments) {
    if (have.has(c.id)) continue;
    kv.set(KEY(c.id), { ...c, docId: d.id, assessment: c.assessment ? { ...c.assessment, by: 'Prepared from public sources', confirmedBy: null } : null, history: [] });
    fresh_.push(c.id);
  }
  if (fresh_.length) kv.set(INDEX, [...index(), ...fresh_]);
  // Checks the party approved with the website count at once. What a person judged in the dashboard is never changed.
  if (data.confirmed) for (const c of data.commitments) {
    const p = c.assessment && get(c.id);
    if (!p || p.assessment?.confirmedBy || p.history?.length) continue;
    const u = { ...p, assessment: { ...c.assessment, by: 'Prepared from public sources', confirmedBy: 'Build One Zambia', confirmedAt: new Date().toISOString() } };
    kv.set(KEY(c.id), u); await refresh(u);
  }
}

// ─── Changes by a person ─────────────────────────────────────────────────────
export async function save(id, { quote, page, topic, target, docId }) {
  const old = id && get(id);
  if (id && !old) throw new Error('This promise no longer exists.');
  const p = { ...(old || { history: [], assessment: null }), quote: str(quote ?? old?.quote, 600), page: Number(page ?? old?.page) || 0, topic: library.TOPICS[topic] ? topic : old?.topic || library.topicOf(quote) || 'plans', target: str(target ?? old?.target, 200), docId: old?.docId || (documents().some(d => d.id === docId) ? docId : documents()[0]?.id) };
  if (!p.quote || p.page < 1) throw new Error('Please give the exact words and the page.');
  if (!old) {
    p.id = `${p.docId}-p${String(p.page).padStart(2, '0')}-${createHash('md5').update(p.quote.toLowerCase()).digest('hex').slice(0, 10)}`;
    if (get(p.id)) throw new Error('This promise is already in the list.');
    kv.set(INDEX, [...index(), p.id]);
  }
  kv.set(KEY(p.id), p);
  if (!old || old.quote !== p.quote || old.page !== p.page || old.topic !== p.topic) { await library.removeByRef(p.id, ['promise']); if (posted(p)) await library.add([promisePost(p)], 'promise tracker'); await refresh(p); }
  return p;
}
export async function assess(id, { status, found, sources, date }, by) {
  const p = get(id);
  if (!p) throw new Error('This promise no longer exists.');
  if (!STATUS[status]) throw new Error('Please choose a result.');
  const list_ = (Array.isArray(sources) ? sources : []).map(s => ({ name: str(s?.name, 200), url: str(s?.url, 600) })).filter(s => s.name && /^https:\/\/\S+$/.test(s.url)).slice(0, 8);
  const when = /^\d{4}-\d\d-\d\d$/.test(date || '') ? date : new Date().toISOString().slice(0, 10);
  if (when > new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) throw new Error('The date cannot be in the future.');
  if (status !== 'unchecked' && str(found, 1200).length < 20) throw new Error('Please write what you found.');
  if (status !== 'unchecked' && !list_.length) throw new Error('Please add at least one source with its https address. Without evidence, a promise stays "Not checked yet".');
  const was = p.assessment, a = status === 'unchecked' ? null : { status, found: str(found, 1200), sources: list_, date: when, by, confirmedBy: by, confirmedAt: new Date().toISOString() };
  const u = { ...p, assessment: a, history: was?.confirmedBy ? [...(p.history || []), { status: was.status, found: was.found, sources: was.sources, date: was.date, until: new Date().toISOString() }].slice(-20) : p.history || [] };
  const published = await library.usedByRef(id, 'check');
  kv.set(KEY(id), u);
  await refresh(u);
  if (published && was?.confirmedBy && a && was.status !== a.status) await library.add([{
    kind: 'correction', topic: p.topic, ref: id, status: 'ready', priority: 10, title: `Correction: ${p.quote}`.slice(0, 150), link: pageLink(p), sources: [source(p), ...a.sources],
    body: `Correction\n\nOn ${day(was.date)} we said about this promise: ${STATUS[was.status].toLowerCase()}.\n\n"${p.quote}" (${where(p)})\n\nNew information: ${a.found}\n\nOur assessment is now: ${STATUS[a.status].toLowerCase()}.\n\nSources: ${a.sources.map(s => s.name).join('; ')}.`,
  }], by);
  return u;
}
/** Confirms prepared judgements after a person has read them. */
export async function confirm(ids, by) {
  let n = 0;
  for (const id of ids.slice(0, 200)) {
    const p = get(id);
    if (!p?.assessment || p.assessment.confirmedBy) continue;
    const u = { ...p, assessment: { ...p.assessment, confirmedBy: by, confirmedAt: new Date().toISOString() } };
    kv.set(KEY(id), u); await refresh(u); n++;
  }
  return n;
}
export async function remove(id) {
  kv.del(KEY(id)); kv.set(INDEX, index().filter(x => x !== id));
  await library.removeByRef(id, ['promise', 'check', 'correction']);
}

/** What visitors see: only confirmed judgements. */
export const forPublic = () => ({
  documents: documents().map(({ id, name, party, pages }) => ({ id, name, party, pages })), statuses: STATUS, topics: library.TOPICS,
  promises: index().map(get).filter(Boolean).map(p => ({ id: p.id, docId: p.docId, page: p.page, topic: p.topic, quote: p.quote, target: p.target || '', status: p.assessment?.confirmedBy ? p.assessment.status : 'unchecked', ...(p.assessment?.confirmedBy ? { found: p.assessment.found, sources: p.assessment.sources, date: p.assessment.date } : {}), earlier: (p.history || []).map(h => ({ status: h.status, found: h.found, date: h.date })) })),
});

// ─── Reading a new document ──────────────────────────────────────────────────
const START = /^(to |we will |we shall |will |shall )?(establish|create|increase|reduce|improve|ensure|ensuring|provide|promote|build|construct|develop|review|reform|strengthen|introduce|implement|eradicate|end|lower|expand|restructure|revive|support|enhance|put in place|set up|recruit|employ|invest|modernize|modernise|enact|abolish|remove|guarantee|deliver|upgrade|rehabilitate|complete|double|pay|partner|encourage|open|scale.?up|address|enforce|prioriti[sz]e|diversify|minimi[sz]e|protect|domesticate|depoliticize)\b/i;
/** Finds sentences that look like promises, with page, figures and deadline. A person chooses which ones to keep. */
export function findPromises(pages) {
  const found = [], have = new Set();
  pages.forEach((text, i) => {
    const joined = String(text).replace(/(\p{L})-\s*\n\s*(\p{Ll})/gu, '$1$2').replace(/\r/g, '');
    for (const part of joined.split(/\n\s*[•●▪◦*]\s*|\n\s*\d{1,2}[.)]\s+|(?<=[.;:])\s*\n|(?<=\.)\s+(?=[A-Z])/)) {
      const s = part.replace(/^[•●▪◦*\s]+/, '').replace(/\s+/g, ' ').replace(/[;,.\s]+(and)?$/, '').trim();
      if (s.length < 25 || s.length > 500 || (!START.test(s) && !/\b(we|government) (will|shall|commit)/i.test(s))) continue;
      const k = s.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (have.has(k)) continue;
      have.add(k);
      found.push({ page: i + 1, quote: s, topic: library.topicOf(s) || 'plans', target: [...new Set([...(s.match(/\b\d[\d,.]*\s*(percent|per cent|%|million|billion)/gi) || []), ...(s.match(/\bby (20\d\d)\b/gi) || []), ...(s.match(/\bwithin [\w ]{2,20}(days?|months?|years?|decade)\b/gi) || [])])].join(', ') });
    }
  });
  return found;
}
export async function readPdf(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error('Please choose a PDF file.');
  const { getDocumentProxy, extractText } = await import('unpdf');
  let pages;
  try { pages = (await extractText(await getDocumentProxy(new Uint8Array(buffer)), { mergePages: false })).text; } catch { throw new Error('This PDF could not be read.'); }
  if (pages.length > 400) throw new Error('This document has more than 400 pages. Please split it.');
  if (pages.join('').trim().length < 200) throw new Error('This PDF holds pictures of pages, not text, so it cannot be read automatically.');
  return { pages: pages.length, found: findPromises(pages) };
}
export async function importFound({ name, party, url, items }, by) {
  const n = str(name, 120);
  if (!n || !Array.isArray(items) || !items.length) throw new Error('Please name the document and choose at least one promise.');
  const id = `doc${createHash('md5').update(n.toLowerCase()).digest('hex').slice(0, 8)}`;
  if (!documents().some(d => d.id === id)) kv.set(DOCS, [...documents(), { id, name: n, party: str(party, 120), url: /^https:\/\/\S+$/.test(url || '') ? url : '', addedBy: by }]);
  let added = 0;
  for (const x of items.slice(0, 500)) try { await save(null, { ...x, docId: id }); added++; } catch { /* already there */ }
  return { added };
}
