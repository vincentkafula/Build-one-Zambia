/**
 * Content library: ready-made messages the website publishes by itself, without
 * a writing assistant. Built for 100,000 messages and more.
 *
 *   ready  = has a source and may go out
 *   held   = waits for a person (no source, or a judgement nobody confirmed)
 *   paused = taken out by an administrator
 *
 * The same text can never be stored twice, and a text that is nearly the same as
 * a stored one is refused.
 */
import { createHash, randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import { kv, librarySql } from '../db.js';
import { siteUrl } from './media.js';
import { catalogue } from '../stock.js';

export const TOPICS = {
  economy: 'Economic development', jobs: 'Employment and job creation', living: 'Cost of living', fuel: 'Fuel prices', power: 'Electricity and load shedding', agriculture: 'Agriculture and food security',
  mining: 'Mining and natural resources', education: 'Education', health: 'Healthcare', housing: 'Housing development', roads: 'Road and transport infrastructure', industry: 'Industrialisation', youth: 'Youth empowerment',
  debt: 'Public debt', spending: 'Government expenditure', corruption: 'Corruption prevention', services: 'Public service delivery', business: 'Business development', plans: 'National development plans',
};
export const KINDS = { long: 'Long message', plan: 'Our plans', promise: 'Manifesto promise', check: 'Promise check', correction: 'Correction', data: 'Official figure', news: 'News', message: 'Own message', local: 'Question to a place', shop: 'Shop' };
/** The kind of post each topic becomes in the existing post list. */
export const POST_CATEGORY = { economy: 'economy', jobs: 'economy', living: 'economy', fuel: 'economy', power: 'infrastructure', agriculture: 'agriculture', mining: 'mining', education: 'education', health: 'policy', housing: 'housing', roads: 'infrastructure', industry: 'mining', youth: 'education', debt: 'economy', spending: 'economy', corruption: 'policy', services: 'policy', business: 'economy', plans: 'policy' };
export const REPEAT_DAYS = 365;

// ─── Sorting by subject (rules, no writing assistant) ────────────────────────
const WORDS = {
  fuel: /\b(fuel|petrol|diesel|pump price|tazama|indeni|oil marketing)/i,
  power: /\b(zesco|electricity|load.?shedding|load management|megawatt|\d+ ?mw|solar|hydro|kariba|power (plant|supply|station|cut|outage)|energy)/i,
  mining: /\b(mines?|mining|miners?|copper|cobalt|kagem|emerald|gemstone|lithium|manganese|konkola|mopani|lumwana|kansanshi)\b/i,
  agriculture: /\b(farm\w*|agricultur\w*|maize|fertili[sz]er|crops?|harvest|livestock|cattle|fisp|food reserve|fra|irrigation|mealie)\b/i,
  health: /\b(health\w*|hospitals?|clinics?|medicines?|drugs? shortage|doctors?|nurses?|cholera|malaria|patients?|zammsa|nhima)\b/i,
  education: /\b(schools?|teachers?|education|pupils?|learners?|universit\w+|unza|bursar\w+|examinations?|ecz results)\b/i,
  housing: /\b(housing|houses?|settlements?|land|titles? deeds?|squatters?|evict\w+)\b/i,
  roads: /\b(roads?|highway|carriageway|bridges?|railways?|tazara|airports?|lobito|transport|toll)\b/i,
  corruption: /\b(corrupt\w*|anti.corruption|acc\b|bribe\w*|embezzl\w*|money laundering|forfeit\w*|fraud)/i,
  debt: /\b(debt|eurobonds?|creditors?|borrow\w*|imf|loans?)\b/i,
  spending: /\b(budget|expenditure|treasury|auditor.general|public funds|supplementary|cdf|constituency development)\b/i,
  living: /\b(cost of living|inflation|mealie meal prices?|basic needs basket|food prices?|prices? (rise|rises|increase|hike)|pensions?|napsa|kwacha)\b/i,
  jobs: /\b(jobs?|employment|unemploy\w*|recruit\w*|workers?|salar\w+|wages?|retrench\w*|labour)\b/i,
  youth: /\b(youths?|young people|skills training|graduates?)\b/i,
  industry: /\b(manufactur\w*|industrial\w*|factor(y|ies)|value.addition|processing plant)\b/i,
  business: /\b(business\w*|smes?|msmes?|entrepreneur\w*|invest\w*|traders?|trade)\b/i,
  economy: /\b(economy|economic|gdp|growth|bank of zambia|exports?|tourism)\b/i,
  services: /\b(water|sanitation|council|passport|public service|parliament|ministry|ministers?|commission|court|police|constitution\w*|boards?)\b/i,
  plans: /\b(national development plan|vision 2030|climate|infrastructure)\b/i,
};
/** The best topic for a text: the title counts three times. */
export function topicOf(title, text = '') {
  let best = null, top = 0;
  for (const [k, re] of Object.entries(WORDS)) {
    const g = new RegExp(re.source, 'gi'), n = (String(title).match(g) || []).length * 3 + Math.min(3, (String(text).match(g) || []).length);
    if (n > top) { top = n; best = k; }
  }
  return best;
}

// ─── Finding repeats ─────────────────────────────────────────────────────────
const plain = (s) => String(s).toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const fingerprint = (body) => createHash('sha256').update(plain(body)).digest('hex');
/** 64 bits that change little when a text changes little, as four numbers. Two texts at most 3 bits apart always share one of the four. */
export function bands(body) {
  const w = plain(body).split(' '), sum = new Array(64).fill(0);
  for (let i = 0; i < w.length; i++) for (const s of [w[i], `${w[i]} ${w[i + 1] || ''}`]) { const h = createHash('md5').update(s).digest(); for (let b = 0; b < 64; b++) sum[b] += (h[b >> 3] >> (b & 7)) & 1 ? 1 : -1; }
  return [0, 1, 2, 3].map(k => { let n = 0; for (let b = 0; b < 16; b++) if (sum[k * 16 + b] > 0) n |= 1 << b; return n; });
}
const ones = (n) => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
const apart = (a, b) => a.reduce((t, x, i) => t + ones(x ^ b[i]), 0);

// ─── Storage: PostgreSQL, or memory when there is no database ────────────────
const FILE = 'boz:library:file';
let mem = null;
const rowsInMemory = () => { mem ||= (kv.get(FILE) || []); return mem; };
export const forget = () => { mem = null; }; // for tests
const COLS = ['id', 'kind', 'topic', 'status', 'title', 'body', 'link', 'sources', 'ref', 'reason', 'fingerprint', 'b0', 'b1', 'b2', 'b3', 'priority', 'valid_from', 'valid_until', 'used', 'last_used', 'created_at', 'created_by'];
/** A day in Zambian time (UTC+2, no summer time). */
const dayOf = (d) => new Date(Date.parse(new Date(d)) + 2 * 3_600_000).toISOString().slice(0, 10);
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d));
const out = (r) => r && ({ id: r.id, kind: r.kind, topic: r.topic, status: r.status, title: r.title, body: r.body, link: r.link, sources: r.sources, ref: r.ref, reason: r.reason, priority: r.priority, date: r.valid_from ? dayOf(r.valid_from) : null, validUntil: r.valid_until && new Date(r.valid_until).toISOString(), used: r.used, lastUsed: r.last_used && new Date(r.last_used).toISOString(), createdAt: new Date(r.created_at).toISOString(), createdBy: r.created_by });

const str = (v, n) => String(v ?? '').trim().slice(0, n);
function prepare(x, by) {
  const body = str(x.body, 4000).replace(/\r/g, ''), b = bands(body);
  const sources = (Array.isArray(x.sources) ? x.sources : []).map(s => ({ name: str(s?.name, 200), url: /^https:\/\/\S+$/.test(str(s?.url, 600)) ? str(s.url, 600) : '' })).filter(s => s.name).slice(0, 8);
  const row = {
    id: x.id || `lib-${randomBytes(9).toString('hex')}`, kind: KINDS[x.kind] ? x.kind : 'message', topic: TOPICS[x.topic] ? x.topic : topicOf(x.title, body) || 'plans',
    status: x.status === 'ready' && sources.length ? 'ready' : x.status === 'paused' ? 'paused' : 'held', title: str(x.title, 160) || body.slice(0, 80), body, link: /^https?:\/\/\S+$/.test(str(x.link, 600)) ? str(x.link, 600) : '',
    sources, ref: str(x.ref, 120), reason: str(x.reason, 300), fingerprint: fingerprint(body), b0: b[0], b1: b[1], b2: b[2], b3: b[3],
    priority: Number(x.priority) || 0,
    valid_from: isDay(x.date) ? new Date(`${x.date}T00:00:00+02:00`).toISOString() : null, valid_until: isDay(x.date) ? new Date(`${x.date}T23:59:59+02:00`).toISOString() : x.validUntil || null, used: 0, last_used: null, created_at: new Date().toISOString(), created_by: by || '',
  };
  if (row.status === 'held' && !row.reason) row.reason = sources.length ? 'Waits for a person to read it.' : 'No source is given.';
  return row;
}

/** Adds messages. Returns how many were stored and why others were not. */
export async function add(items, by) {
  const res = { added: 0, same: 0, alike: 0, short: 0 }, sql = librarySql(), good = [], seen = [], prints = new Set();
  for (const x of items) {
    const r = prepare(x, by);
    if (r.body.length < 15) { res.short++; continue; }
    if (prints.has(r.fingerprint)) { res.same++; continue; }
    prints.add(r.fingerprint); good.push(r);
  }
  // Large imports: compare within the batch by shared band, not every pair.
  const inBatch = new Map();
  for (let at = 0; at < good.length; at += 500) {
    const part = good.slice(at, at + 500);
    const near = sql
      ? (await sql('SELECT fingerprint, b0, b1, b2, b3 FROM boz_library WHERE b0 = ANY($1) OR b1 = ANY($2) OR b2 = ANY($3) OR b3 = ANY($4)', [0, 1, 2, 3].map(k => part.map(r => r[`b${k}`])))).rows
      : rowsInMemory();
    const known = new Set(near.map(r => r.fingerprint)), byBand = new Map();
    for (const r of near) for (let k = 0; k < 4; k++) { const key = `${k}:${r[`b${k}`]}`; if (!byBand.has(key)) byBand.set(key, []); byBand.get(key).push(r); }
    const fresh = [];
    for (const r of part) {
      if (known.has(r.fingerprint)) { res.same++; continue; }
      const me = [r.b0, r.b1, r.b2, r.b3], keys = me.map((n, k) => `${k}:${n}`);
      // The same question to two places is not a repeat. The place makes the difference.
      if (!['local', 'shop'].includes(r.kind) && keys.some(key => [...(byBand.get(key) || []), ...(inBatch.get(key) || [])].some(o => apart(me, [o.b0, o.b1, o.b2, o.b3]) <= 3))) { res.alike++; continue; }
      for (const key of keys) { if (!inBatch.has(key)) inBatch.set(key, []); inBatch.get(key).push(r); }
      fresh.push(r);
    }
    if (!fresh.length) continue;
    if (sql) {
      const values = [], marks = fresh.map(r => `(${COLS.map(c => { values.push(c === 'sources' ? JSON.stringify(r[c]) : r[c]); return `$${values.length}`; }).join(',')})`);
      res.added += (await sql(`INSERT INTO boz_library (${COLS.join(',')}) VALUES ${marks.join(',')} ON CONFLICT DO NOTHING`, values)).rowCount;
    } else { rowsInMemory().push(...fresh); kv.set(FILE, mem); res.added += fresh.length; }
    seen.push(...fresh);
  }
  return { ...res, ids: seen.slice(0, 50).map(r => r.id) };
}

const has = (r, q) => `${r.title} ${r.body}`.toLowerCase().includes(q);
export async function list({ kind = '', topic = '', status = '', search = '', page = 1 } = {}) {
  const size = 30, from = (Math.max(1, Number(page) || 1) - 1) * size, sql = librarySql();
  if (!sql) {
    const q = String(search).toLowerCase(), rows = rowsInMemory().filter(r => (!kind || r.kind === kind) && (!topic || r.topic === topic) && (!status || r.status === status) && (!q || has(r, q))).reverse();
    return { total: rows.length, pages: Math.ceil(rows.length / size), items: rows.slice(from, from + size).map(out) };
  }
  const w = [], v = [], put = (s, x) => { v.push(x); w.push(s.replaceAll('?', `$${v.length}`)); };
  if (kind) put('kind = ?', kind);
  if (topic) put('topic = ?', topic);
  if (status) put('status = ?', status);
  if (search) put('(title ILIKE ? OR body ILIKE ?)', `%${String(search).slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`);
  const where = w.length ? `WHERE ${w.join(' AND ')}` : '';
  const total = Number((await sql(`SELECT COUNT(*) n FROM boz_library ${where}`, v)).rows[0].n);
  const { rows } = await sql(`SELECT * FROM boz_library ${where} ORDER BY created_at DESC, id LIMIT ${size} OFFSET ${from}`, v);
  return { total, pages: Math.ceil(total / size), items: rows.map(out) };
}
export async function get(id) {
  const sql = librarySql();
  return out(sql ? (await sql('SELECT * FROM boz_library WHERE id = $1', [id])).rows[0] : rowsInMemory().find(r => r.id === id));
}
async function patch(ids, set) {
  const sql = librarySql(), keys = Object.keys(set);
  if (sql) return (await sql(`UPDATE boz_library SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = ANY($1)`, [ids, ...keys.map(k => set[k])])).rowCount;
  let n = 0;
  for (const r of rowsInMemory()) if (ids.includes(r.id)) { Object.assign(r, set); n++; }
  kv.set(FILE, mem);
  return n;
}
/** A person decides. Text without a source can be released only by saying where it comes from. */
export async function setStatus(ids, status, by) {
  if (!['ready', 'paused', 'held'].includes(status)) throw new Error('Unknown state.');
  let n = 0;
  for (const id of ids.slice(0, 200)) {
    const r = await get(id);
    if (!r) continue;
    if (status === 'ready' && !r.sources.length) throw new Error(`"${r.title}" has no source. Open it and add one first.`);
    n += await patch([id], { status, reason: status === 'ready' ? `Released by ${by}` : status === 'paused' ? `Paused by ${by}` : r.reason });
  }
  return n;
}
export const hold = (id, reason) => patch([id], { status: 'held', reason: str(reason, 300) });
export async function save(id, x, by) {
  const old = await get(id);
  if (!old) throw new Error('This message no longer exists.');
  const r = prepare({ ...old, ...x, status: 'ready' }, by), sql = librarySql();
  if (r.body.length < 15) throw new Error('Please write the message.');
  if (r.fingerprint !== fingerprint(old.body) && (sql ? (await sql('SELECT 1 FROM boz_library WHERE fingerprint = $1', [r.fingerprint])).rowCount : rowsInMemory().some(o => o.fingerprint === r.fingerprint))) throw new Error('This exact text is already in the library.');
  await patch([id], { title: r.title, body: r.body, topic: r.topic, link: r.link, sources: sql ? JSON.stringify(r.sources) : r.sources, status: r.status, reason: r.status === 'ready' ? `Checked by ${by}` : r.reason, fingerprint: r.fingerprint, b0: r.b0, b1: r.b1, b2: r.b2, b3: r.b3 });
  return get(id);
}
export async function remove(ids) {
  const sql = librarySql();
  if (sql) return (await sql('DELETE FROM boz_library WHERE id = ANY($1)', [ids])).rowCount;
  const n = rowsInMemory().length; mem = mem.filter(r => !ids.includes(r.id)); kv.set(FILE, mem);
  return n - mem.length;
}
/** Takes back messages made from something that changed, for example an old promise check. */
export async function removeByRef(ref, kinds) {
  const sql = librarySql();
  if (sql) return (await sql('DELETE FROM boz_library WHERE ref = $1 AND kind = ANY($2)', [ref, kinds])).rowCount;
  mem = rowsInMemory().filter(r => !(r.ref === ref && kinds.includes(r.kind))); kv.set(FILE, mem);
}
export async function usedByRef(ref, kind) {
  const sql = librarySql();
  return sql ? (await sql('SELECT 1 FROM boz_library WHERE ref = $1 AND kind = $2 AND used > 0 LIMIT 1', [ref, kind])).rowCount > 0 : rowsInMemory().some(r => r.ref === ref && r.kind === kind && r.used > 0);
}

/** The next message: allowed kinds, a topic not used lately, never used first, and nothing again within 90 days. */
export async function next({ kinds, avoidTopics = [], topics = [], dated = false, at = Date.now() }) {
  const sql = librarySql(), limit = new Date(at - REPEAT_DAYS * 86_400_000).toISOString(), now = new Date(at).toISOString();
  if (sql) return out((await sql(`SELECT * FROM boz_library WHERE status = 'ready' AND kind = ANY($1) AND NOT (topic = ANY($2)) AND (cardinality($3::text[]) = 0 OR topic = ANY($3)) AND (last_used IS NULL OR last_used < $4) AND (valid_until IS NULL OR valid_until > $5) AND ${dated ? 'valid_from <= $5' : 'valid_from IS NULL'} ORDER BY priority DESC, last_used NULLS FIRST, fingerprint LIMIT 1`, [kinds, avoidTopics, topics, limit, now])).rows[0]);
  return out(rowsInMemory().filter(r => r.status === 'ready' && kinds.includes(r.kind) && !avoidTopics.includes(r.topic) && (!topics.length || topics.includes(r.topic)) && (!r.last_used || r.last_used < limit) && (!r.valid_until || r.valid_until > now) && (dated ? r.valid_from && r.valid_from <= now : !r.valid_from))
    .sort((a, b) => b.priority - a.priority || String(a.last_used || '').localeCompare(String(b.last_used || '')) || a.fingerprint.localeCompare(b.fingerprint))[0]);
}
export async function markUsed(id) { const r = await get(id); if (r) await patch([id], { used: r.used + 1, last_used: new Date().toISOString(), priority: 0 }); }

export async function stats() {
  const sql = librarySql(), limit = new Date(Date.now() - REPEAT_DAYS * 86_400_000).toISOString(), now = new Date().toISOString();
  const rows = sql ? (await sql(`SELECT kind, topic, status, COUNT(*)::int n, COUNT(*) FILTER (WHERE status = 'ready' AND (last_used IS NULL OR last_used < $1) AND (valid_until IS NULL OR valid_until > $2) AND valid_from IS NULL)::int fresh FROM boz_library GROUP BY 1, 2, 3`, [limit, now])).rows
    : rowsInMemory().map(r => ({ kind: r.kind, topic: r.topic, status: r.status, n: 1, fresh: r.status === 'ready' && (!r.last_used || r.last_used < limit) && (!r.valid_until || r.valid_until > now) && !r.valid_from ? 1 : 0 }));
  const s = { total: 0, fresh: 0, ready: 0, held: 0, paused: 0, kinds: {}, freshKinds: {}, topics: {} };
  for (const r of rows) { s.total += r.n; s.fresh += r.fresh; s[r.status] += r.n; s.kinds[r.kind] = (s.kinds[r.kind] || 0) + r.n; s.freshKinds[r.kind] = (s.freshKinds[r.kind] || 0) + r.fresh; s.topics[r.topic] = (s.topics[r.topic] || 0) + r.n; }
  return s;
}

/** Reads a spreadsheet saved as CSV: title, text, topic, link, source, source address. */
export function fromCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const s = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase()), at = (n) => head.indexOf(n);
  if (at('text') < 0) throw new Error('The first line must name the columns. At least "text" is needed. Also possible: title, topic, date, link, source, source_url.');
  const topics = Object.fromEntries(Object.entries(TOPICS).flatMap(([k, l]) => [[k, k], [l.toLowerCase(), k]]));
  const wrong = at('date') < 0 ? null : rows.find(r => (r[at('date')] || '').trim() && !isDay(r[at('date')].trim()));
  if (wrong) throw new Error(`Please write dates like 2027-12-25. This one is different: ${wrong[at('date')]}`);
  return rows.filter(r => r.some(c => c.trim())).map(r => { const v = (n) => (at(n) < 0 ? '' : (r[at(n)] || '').trim()); return { kind: 'message', title: v('title'), body: v('text'), topic: topics[v('topic').toLowerCase()], date: v('date'), link: v('link'), sources: v('source') ? [{ name: v('source'), url: v('source_url') }] : [], status: 'ready' }; });
}

/** The party's own published plans, one message for each point. Runs once for each new text. */
export async function seed() {
  const items = JSON.parse(readFileSync(new URL('../data/partyMessages.json', import.meta.url), 'utf8'));
  const link = `${siteUrl()}/campaign`;
  const year = JSON.parse(readFileSync(new URL('../data/yearMessages.json', import.meta.url), 'utf8'));
  await add(year.map(m => ({ kind: 'message', topic: m.topic, title: m.title, body: m.date ? m.text : `${m.title}\n\n${m.text}`, date: m.date, link: m.link ? siteUrl() + m.link : '', sources: m.sources, status: 'ready' })), 'website');
  const local = JSON.parse(readFileSync(new URL('../data/localMessages.json', import.meta.url), 'utf8'));
  await add(local.map(m => ({ kind: 'local', topic: m.topic, title: m.title, body: m.text, sources: m.sources, status: 'ready' })), 'website');
  // Long messages: what was promised, what happened, and the party's own plan. The sources stand under the text.
  const long = JSON.parse(readFileSync(new URL('../data/longMessages.json', import.meta.url), 'utf8'));
  await add(long.map(m => ({ kind: 'long', topic: m.topic, title: m.title, body: `${m.title}\n\n${m.text}\n\nSources: ${m.sources.map(s => s.name).join('; ')}.`, link: siteUrl() + m.link, sources: m.sources, priority: m.priority, validUntil: m.until ? new Date(`${m.until}T23:59:59+02:00`).toISOString() : null, status: 'ready' })), 'website');
  const SAY = [n => `In our official shop: ${n}.\n\nSee the picture and today's price on our website. We deliver in all ten provinces.`, n => `${n}\n\nShow your colours. You find it in the official Build One Zambia shop.`, n => `Looking for a gift for a friend who loves Zambia?\n\n${n}, in the official Build One Zambia shop.`];
  await add(catalogue().map((p, i) => ({ kind: 'shop', topic: 'business', title: `Shop: ${p.name}`, body: SAY[i % 3](p.name), link: `${siteUrl()}/shop?product=${p.slug}`, sources: [{ name: 'Build One Zambia shop', url: `${siteUrl()}/shop` }], status: 'ready' })), 'website');
  return add(items.map(m => ({ kind: 'plan', topic: m.topic, title: m.title, body: `${m.title}\n\n${m.text}`, link: m.topic === 'plans' ? `${siteUrl()}/register/member` : link, sources: [{ name: 'Build One Zambia, published plans', url: link }], status: 'ready' })), 'website');
}
