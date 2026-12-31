/**
 * News watch: reads public news feeds and official figures about Zambia.
 *
 * A headline is what a newspaper reports, not a fact we have checked. So news
 * never goes out by itself: it waits until a person releases it. Only sources an
 * administrator marks as official, and World Bank figures, may go out directly.
 */
import { createHash } from 'crypto';
import { lookup } from 'dns/promises';
import { isIP } from 'net';
import { kv } from '../db.js';
import * as library from './library.js';
import * as manifesto from './manifesto.js';

const SOURCES = 'boz:monitor:sources', ITEMS = 'boz:monitor:items', KEEP = 600;
const FIRST = [
  { id: 'lusakatimes', name: 'Lusaka Times', url: 'https://www.lusakatimes.com/feed/', official: false },
  { id: 'diggers', name: 'News Diggers', url: 'https://diggers.news/feed', official: false },
  { id: 'zambiamonitor', name: 'Zambia Monitor', url: 'https://www.zambiamonitor.com/feed/', official: false },
];
export const LABELS = { official: 'Official source', report: 'News report', allegation: 'Allegation, not proven', complaint: 'Public complaint', opinion: 'Opinion or statement' };
export const sources = () => kv.get(SOURCES) || FIRST;
const items = () => kv.get(ITEMS) || [];
const str = (v, n) => String(v ?? '').trim().slice(0, n);

// ─── Safe download: public https addresses only ──────────────────────────────
const inside = (ip) => /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip) || /^(::1?$|f[cde]|::ffff:)/i.test(ip);
async function safe(url) {
  let u; try { u = new URL(url); } catch { throw new Error('This address is not valid.'); }
  if (u.protocol !== 'https:' || u.username || u.port) throw new Error('Please use an address that starts with https://');
  if (process.env.NODE_ENV === 'test') return u;
  const host = u.hostname.replace(/^\[|\]$/g, ''), ips = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => { throw new Error('This website was not found.'); })).map(a => a.address);
  if (!ips.length || ips.some(inside)) throw new Error('This address cannot be used.');
  return u;
}
async function download(url, max = 3_000_000) {
  for (let hop = 0; hop < 4; hop++) {
    const r = await fetch(await safe(url), { redirect: 'manual', signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'BuildOneZambia-NewsWatch/1.0 (+https://www.bozplans.org)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.5' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location'), url).href; continue; }
    if (!r.ok) throw new Error(`The website answered with error ${r.status}.`);
    const parts = []; let size = 0;
    for await (const c of r.body) { size += c.length; if (size > max) throw new Error('This feed is too big.'); parts.push(c); }
    return Buffer.concat(parts.map(c => Buffer.from(c))).toString('utf8');
  }
  throw new Error('This address sends us in circles.');
}

// ─── Reading a feed ──────────────────────────────────────────────────────────
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '...', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: '-', mdash: '-' };
const decode = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => { if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' '; });
const clean = (s) => decode(decode(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
export function parseFeed(xml) {
  const blocks = String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  return blocks.slice(0, 60).map(b => {
    const tag = (n) => clean((new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i').exec(b) || [])[1]);
    const link = tag('link') || clean((/<link[^>]*href="([^"]+)"/i.exec(b) || [])[1]), at = Date.parse(tag('pubDate') || tag('published') || tag('updated') || '');
    return { title: tag('title'), link, text: (tag('description') || tag('summary')).replace(/This content is for members only.*$/i, ''), tags: [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map(m => clean(m[1])), at: at ? new Date(at).toISOString() : null };
  }).filter(i => i.title && /^https:\/\//.test(i.link));
}

// ─── Sorting ─────────────────────────────────────────────────────────────────
const SKIP = /\b(sports?|football|afcon|super league|chipolopolo|premier league|nkana|zesco united|power dynamos|faz\b|goal|coach|striker|music|celebrit\w+|entertainment|horoscope|betting|casino|gambling|1x\w+|lifestyle|obituar\w+)\b/i;
export function labelOf(title, text = '', official = false) {
  if (official) return 'official';
  const t = `${title} ${text}`;
  if (/\b(alleg\w*|accus\w*|suspect\w*|charged|arrest\w*|probe[sd]?|under investigation|claims? that|claimed|denies|denied|leaked|rumou?rs?|purported)\b/i.test(t)) return 'allegation';
  if (/\b(residents|villagers|traders|farmers|patients|students|parents|commuters|public) (\w+ )?(complain|cry|lament|demand|protest|bemoan|worried|appeal)\w*/i.test(t)) return 'complaint';
  if (/\b(opinion|columns?|editorial|guest|commentary|analysis)\b/i.test(t) || /\b(says|urges|calls for|calls on|warns|hails|slams|blasts|advises|commends|lauds|faults)\b/i.test(title)) return 'opinion';
  return 'report';
}
const STOP = new Set('the a an and or of to in on for with our will that this from at by as is are be all such their they them who which through government zambia zambian zambians ensure improve promote increase upnd new says has have not was were into over more'.split(' '));
const words = (s) => new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)).map(w => w.replace(/(ing|ies|es|s)$/, '')));
/** The promise a story is about: same subject and at least two shared words. */
export function promiseFor(title, text, topic, promises = manifesto.list({ topic })) {
  const w = words(`${title} ${text}`);
  let best = null, top = 1;
  for (const p of promises) { let n = 0; for (const x of words(p.quote)) if (w.has(x)) n++; if (n > top) { top = n; best = p.id; } }
  return best;
}

async function read(source) {
  const known = new Set(items().map(i => i.id)), out = [];
  for (const f of parseFeed(await download(source.url))) {
    const id = createHash('sha1').update(f.link.split('?')[0]).digest('hex').slice(0, 16);
    if (known.has(id) || SKIP.test(`${f.title} ${f.tags.join(' ')}`) || (f.at && Date.parse(f.at) < Date.now() - 14 * 86_400_000)) continue;
    const topic = library.topicOf(f.title, f.text);
    if (!topic) continue;
    known.add(id);
    out.push({ id, title: f.title.slice(0, 250), link: f.link, text: f.text.slice(0, 300), source: source.name, at: f.at || new Date().toISOString(), topic, label: labelOf(f.title, `${f.text} ${f.tags.join(' ')}`, source.official), promiseId: promiseFor(f.title, f.text, topic), official: !!source.official });
  }
  return out;
}
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lusaka' });
function newsPost(i) {
  const p = i.promiseId && manifesto.get(i.promiseId);
  const note = i.official ? '' : { allegation: '\n\nThis is an allegation. It is not proven.', complaint: '\n\nThis is what people told the newspaper.', opinion: '\n\nThis is an opinion or a statement by the people named in the report.' }[i.label] || '';
  return { kind: 'news', topic: i.topic, ref: `news-${i.id}`, title: `News: ${i.title}`.slice(0, 150), link: i.link, sources: [{ name: i.source, url: i.link }], validUntil: new Date(Date.parse(i.at) + 7 * 86_400_000).toISOString(), status: i.official ? 'ready' : 'held', reason: 'News waits for a person.',
    body: `In the news: ${library.TOPICS[i.topic]}\n\n"${i.title}"\n\n${i.official ? 'Published' : 'Reported'} by ${i.source} on ${day(i.at)}.${note}${p ? `\n\nA related promise from the ${(manifesto.documents().find(d => d.id === p.docId) || {}).name}, page ${p.page}: "${p.quote}"` : ''}` };
}
/** A person turns a story into a message that may go out. */
export async function release(id, by) {
  const i = items().find(x => x.id === id);
  if (!i) throw new Error('This story is no longer in the list.');
  await library.removeByRef(`news-${id}`, ['news']);
  const r = await library.add([{ ...newsPost(i), status: 'ready', priority: 5, reason: '' }], by);
  if (!r.added) throw new Error('A message like this is already in the library.');
  kv.set(ITEMS, items().map(x => (x.id === id ? { ...x, released: by } : x)));
}

let busy = false;
export async function refresh() {
  if (busy) throw new Error('The news is being read right now.');
  busy = true;
  const report = [];
  try {
    for (const s of sources()) {
      if (s.off) { report.push(s); continue; }
      try {
        const got = await read(s);
        kv.set(ITEMS, [...got, ...items()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, KEEP));
        if (got.some(i => i.official)) await library.add(got.filter(i => i.official).map(newsPost), s.name);
        report.push({ ...s, last: new Date().toISOString(), ok: true, message: `${got.length} new` });
      } catch (e) { report.push({ ...s, last: new Date().toISOString(), ok: false, message: str(e.message, 200) }); }
    }
    const now = sources();
    kv.set(SOURCES, now.map(s => report.find(r => r.id === s.id) || s));
  } finally { busy = false; }
  return status();
}
export function list({ topic = '', label = '', search = '', page = 1 } = {}) {
  const q = String(search).toLowerCase(), rows = items().filter(i => (!topic || i.topic === topic) && (!label || i.label === label) && (!q || i.title.toLowerCase().includes(q))), n = Math.max(1, Number(page) || 1);
  return { total: rows.length, pages: Math.ceil(rows.length / 25), items: rows.slice((n - 1) * 25, n * 25).map(i => { const p = i.promiseId && manifesto.get(i.promiseId); return { ...i, promise: p ? { id: p.id, quote: p.quote, page: p.page } : null }; }) };
}
export const status = () => ({ sources: sources(), labels: LABELS, total: items().length, figures: kv.get(FIGURES)?.at || null, figuresError: kv.get(FIGURES)?.error || null });
export async function saveSource({ id, name, url, official, off }) {
  const old = sources().find(s => s.id === id), s = { ...(old || {}), name: str(name ?? old?.name, 80), url: str(url ?? old?.url, 400), official: !!official, off: !!off };
  if (!s.name) throw new Error('Please give the source a name.');
  if (!old || old.url !== s.url) { if (!parseFeed(await download((await safe(s.url)).href)).length) throw new Error('No news feed was found at this address.'); }
  if (!old) s.id = createHash('md5').update(s.url).digest('hex').slice(0, 10);
  if (!old && sources().some(x => x.id === s.id)) throw new Error('This source is already in the list.');
  if (!old && sources().length >= 30) throw new Error('At most 30 sources.');
  kv.set(SOURCES, old ? sources().map(x => (x.id === id ? s : x)) : [...sources(), s]);
  return status();
}
export const removeSource = (id) => { kv.set(SOURCES, sources().filter(s => s.id !== id)); return status(); };

// ─── Official figures (World Bank, World Development Indicators, CC BY 4.0) ──
const FIGURES = 'boz:monitor:figures';
const pct = (v) => `${v.toFixed(1)} percent`;
const SERIES = [
  ['NY.GDP.MKTP.KD.ZG', 'economy', "Growth of Zambia's economy", pct], ['FP.CPI.TOTL.ZG', 'living', 'Inflation, the yearly rise in prices', pct], ['EG.ELC.ACCS.ZS', 'power', 'People with access to electricity', pct],
  ['SH.H2O.BASW.ZS', 'services', 'People with at least basic drinking water', pct], ['SH.STA.BASS.ZS', 'health', 'People with at least basic sanitation', pct], ['SE.XPD.TOTL.GB.ZS', 'education', 'Share of government spending that goes to education', pct],
  ['SP.DYN.LE00.IN', 'health', 'Life expectancy at birth', v => `${v.toFixed(1)} years`], ['SH.DYN.MORT', 'health', 'Children who die before the age of five, for every 1,000 births', v => v.toFixed(1)], ['NV.IND.MANF.ZS', 'industry', "Manufacturing's share of the economy", pct],
  ['NV.AGR.TOTL.ZS', 'agriculture', "Farming, forestry and fishing's share of the economy", pct], ['SL.UEM.TOTL.ZS', 'jobs', 'Unemployment, estimated by the International Labour Organization', pct], ['IT.NET.USER.ZS', 'plans', 'People who use the internet', pct], ['EG.ELC.LOSS.ZS', 'power', 'Electricity lost on the way to users', pct],
];
export async function refreshFigures() {
  const seen = { ...(kv.get(FIGURES)?.seen || {}) };
  let error = null, n = 0;
  for (const [code, topic, label, show] of SERIES) {
    try {
      const [, rows] = JSON.parse(await download(`https://api.worldbank.org/v2/country/ZMB/indicator/${code}?format=json&per_page=60`));
      const have = (rows || []).filter(r => r.value !== null).sort((a, b) => b.date.localeCompare(a.date)), [a, b] = have;
      if (!a || Number(a.date) < new Date().getFullYear() - 6) continue; // too old to be useful
      const body = `Zambia in numbers: ${library.TOPICS[topic]}\n\n${label}: ${show(a.value)} in ${a.date}.${b ? ` It was ${show(b.value)} in ${b.date}.` : ''}\n\nSource: World Bank, World Development Indicators.`, print = library.fingerprint(body);
      if (seen[code] === print) continue;
      await library.removeByRef(`wb-${code}`, ['data']);
      await library.add([{ kind: 'data', topic, ref: `wb-${code}`, title: `${label}, ${a.date}`, body, status: 'ready', link: `https://data.worldbank.org/indicator/${code}?locations=ZM`, sources: [{ name: 'World Bank, World Development Indicators', url: `https://data.worldbank.org/indicator/${code}?locations=ZM` }] }], 'World Bank');
      seen[code] = print; n++;
    } catch (e) { error = str(e.message, 200); }
  }
  kv.set(FIGURES, { at: new Date().toISOString(), seen, error });
  return n;
}
export function start() {
  const news = () => refresh().catch(e => console.error('[news watch]', e.message)), figures = () => refreshFigures().catch(e => console.error('[figures]', e.message));
  setTimeout(news, 60_000).unref(); setInterval(news, 2 * 3_600_000).unref();
  setTimeout(() => { if (!(Date.parse(kv.get(FIGURES)?.at) > Date.now() - 6 * 86_400_000) || kv.get(FIGURES)?.error) figures(); }, 90_000).unref(); setInterval(figures, 7 * 86_400_000).unref();
}
