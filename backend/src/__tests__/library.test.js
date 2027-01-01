import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'boz-library-'));
Object.assign(process.env, { NODE_ENV: 'test', SECRETS_KEY: 'k', META_APP_ID: '1', META_APP_SECRET: 's' });
for (const k of ['DATABASE_URL', 'RESEND_API_KEY', 'ANTHROPIC_API_KEY']) delete process.env[k];
const { kv } = await import('../db.js');
const library = await import('../social/library.js');
const manifesto = await import('../social/manifesto.js');
const monitor = await import('../social/monitor.js');
const autopilot = await import('../social/autopilot.js');
const posts = await import('../social/posts.js');
const platforms = await import('../social/platforms.js');
const ai = await import('../social/ai.js');

const src = [{ name: 'Test source', url: 'https://example.org/a' }];
const ok = (body, status = 200) => ({ ok: status < 300, status, headers: new Headers(), json: async () => body, body: (async function* () { yield Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)); })() });
let calls, reply;
beforeEach(() => {
  for (const k of kv.getKeysByPrefix('boz:')) kv.del(k);
  library.forget(); calls = []; reply = () => ok({ id: '9', post_id: 'P_9' });
  globalThis.fetch = async (url, o = {}) => { const c = { url: String(url), method: o.method || 'GET', body: o.body instanceof URLSearchParams ? Object.fromEntries(o.body) : {} }; calls.push(c); return reply(c); };
});
async function connect(pages = [{ id: 'P1', name: 'Build One Zambia', access_token: 't' }]) {
  const was = reply; reply = (c) => ok(c.url.includes('/me/accounts') ? { data: pages } : { access_token: 'u' });
  await platforms.finishConnect('meta', { code: 'x', state: new URL(platforms.connectUrl('meta', 'a')).searchParams.get('state') });
  reply = was; calls = [];
}
const HOUR = 3_600_000;
const slot = () => { const d = new Date(Date.now() + 2 * HOUR); const next = Math.ceil((d.getUTCHours() + d.getUTCMinutes() / 60 + 0.001) / 2) * 2; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), next - 2); };

test('the same and nearly the same text is refused, and text without a source is held', async () => {
  const a = 'Farmers need good roads to bring their maize to the market before the rains start in November.';
  assert.equal((await library.add([{ title: 'A', body: a, sources: src, status: 'ready' }], 'a')).added, 1);
  assert.equal((await library.add([{ title: 'B', body: a.toUpperCase() + '!!', sources: src }], 'a')).same, 1);
  await library.add([{ title: 'C', body: 'A clinic in every ward would shorten the walk for mothers.', status: 'ready' }], 'a');
  const held = (await library.list({ status: 'held' })).items[0];
  assert.match(held.reason, /No source/);
  await assert.rejects(library.setStatus([held.id], 'ready', 'a'), /no source/);
  assert.equal((await library.stats()).fresh, 1);
});

test('a spreadsheet with quotes, commas and line breaks is read correctly', () => {
  const r = library.fromCsv('title,text,topic,source,source_url\r\n"One, two","He said ""yes"".\nNext line",Agriculture and food security,ZamStats,https://zamstats.gov.zm\r\n');
  assert.deepEqual([r[0].title, r[0].body, r[0].topic, r[0].sources[0].url], ['One, two', 'He said "yes".\nNext line', 'agriculture', 'https://zamstats.gov.zm']);
  assert.throws(() => library.fromCsv('a,b\n1,2'), /text/);
});

test('subjects are recognised by rules', () => {
  for (const [t, k] of [['ZESCO announces new load shedding hours', 'power'], ['ERB cuts petrol price', 'fuel'], ['Government recruits 4,000 teachers for schools', 'education'], ['Copper production rises at Mopani mine', 'mining'], ['Council repairs road to Chongwe', 'roads'], ['Nice weather today', null]]) assert.equal(library.topicOf(t), k, t);
});

test('every shipped promise has its page, and every approved check has its proof', async () => {
  // The live site holds checks from an earlier version that nobody confirmed, and one that a person judged.
  const shipped = JSON.parse(fs.readFileSync(new URL('../data/upndManifesto.json', import.meta.url), 'utf8')).commitments, judged = shipped.filter(c => c.assessment), [old, own] = judged;
  kv.set('boz:promise:index', [old.id, own.id]);
  kv.set(`boz:promise:${old.id}`, { ...old, docId: 'upnd21', assessment: { ...old.assessment, found: 'An old text with an old figure.', confirmedBy: null }, history: [] });
  kv.set(`boz:promise:${own.id}`, { ...own, docId: 'upnd21', assessment: { ...own.assessment, status: 'partial', found: 'The office decided this by itself.', confirmedBy: 'admin' }, history: [] });
  await autopilot.prepare();
  const c = manifesto.counts();
  assert.equal(c.total, 144); assert.equal(c.toConfirm, 0); assert.equal(c.outstanding + c.partial + c.fulfilled + c.unverifiable, judged.length);
  assert.ok(manifesto.list({ docId: 'upnd21' }).every(p => p.page >= 1 && p.page <= 20 && p.quote));
  assert.equal(manifesto.get(old.id).assessment.found, old.assessment.found);
  assert.equal(manifesto.get(own.id).assessment.found, 'The office decided this by itself.');
  for (const x of judged) { assert.ok(x.assessment.sources.length && x.assessment.sources.every(q => q.url.startsWith('https://')), x.id); }
  const checks = (await library.list({ kind: 'check' })).items;
  assert.equal(checks.length, judged.length - 1);
  for (const x of checks) { assert.match(x.body, /page \d+/); assert.match(x.body, /assessment on \d+ \w+ \d{4}/); assert.match(x.body, /Sources: /); assert.ok(x.sources.length >= 2); }
  const n = (await library.stats()).total; await autopilot.prepare();
  assert.equal((await library.stats()).total, n, 'a restart adds nothing twice');
});

test('a judgement needs evidence, an old one stops counting, and a changed one is corrected in public', async () => {
  await autopilot.prepare();
  const id = manifesto.list({ search: 'lifestyle audits' })[0].id;
  await assert.rejects(manifesto.assess(id, { status: 'outstanding', found: 'We heard that nothing happened here.' }, 'a'), /source/);
  await manifesto.assess(id, { status: 'outstanding', found: 'We found no published audit in the annual report.', sources: src, date: '2020-01-01' }, 'a');
  assert.equal((await library.list({ kind: 'check', search: 'lifestyle audits' })).total, 0, 'older than 180 days');
  const today = new Date().toISOString().slice(0, 10);
  await manifesto.assess(id, { status: 'outstanding', found: 'We found no published audit in the annual report.', sources: src, date: today }, 'a');
  await library.markUsed((await library.list({ kind: 'check', search: 'lifestyle audits' })).items[0].id);
  await manifesto.assess(id, { status: 'partial', found: 'A first report about ten audits was published this week.', sources: src, date: today }, 'a');
  const fix = await library.next({ kinds: ['correction'] });
  assert.match(fix.body, /we said about this promise: failed/); assert.match(fix.body, /now: only partly kept/);
  assert.equal(manifesto.forPublic().promises.find(p => p.id === id).earlier.length, 2);
});

test('news is sorted, allegations are marked, sport is left out, and nothing goes out without a person', async () => {
  await autopilot.prepare();
  const now = new Date().toUTCString(), item = (t, d = '') => `<item><title><![CDATA[${t}]]></title><link>https://news.example/${t.length}</link><pubDate>${now}</pubDate><description>${d}</description></item>`;
  reply = () => ok(`<rss><channel>${item('ZESCO restores electricity supply in Ndola')}${item('Director accused of corruption at the council &amp; ministry')}${item('Nkana win Super League football game')}</channel></rss>`);
  await monitor.refresh();
  const l = monitor.list().items;
  assert.equal(l.length, 2);
  assert.equal(l.find(i => /accused/.test(i.title)).label, 'allegation');
  assert.equal((await library.list({ kind: 'news' })).total, 0);
  await monitor.release(l.find(i => /accused/.test(i.title)).id, 'admin');
  assert.match((await library.list({ kind: 'news' })).items[0].body, /not proven/);
  await monitor.refresh(); assert.equal(monitor.list().total, 2, 'the same story is not added again');
});

test('World Bank figures become messages with year and source, once', async () => {
  reply = () => ok([{}, [{ date: '2023', value: 5.4 }, { date: String(new Date().getFullYear() - 1), value: 3.82 }]]);
  assert.ok(await monitor.refreshFigures() > 10);
  assert.match((await library.list({ search: 'Growth of Zambia' })).items[0].body, /3\.8 percent in \d{4}\. It was 5\.4 percent in 2023/);
  assert.equal(await monitor.refreshFigures(), 0);
});

test('without a writing assistant one post goes out every two hours, never twice, with source and picture note', async () => {
  await connect(); await autopilot.prepare();
  await autopilot.save({ on: true, times: autopilot.EVERY_TWO_HOURS, platforms: ['facebook'] });
  const at = slot();
  await autopilot.tick(at - 1000); await autopilot.tick(at);
  assert.equal(posts.list({ all: true }).total, 1);
  for (let i = 1; i < 12; i++) await autopilot.tick(at + i * 2 * HOUR);
  const all = posts.list({ all: true }).posts;
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map(p => p.texts.facebook)).size, 12);
  assert.ok(new Set(all.map(p => p.library.kind)).size >= 2);
  assert.ok(all.every(p => p.library.sources.length && p.status === 'scheduled'));
  assert.ok(all.filter(p => p.mediaIds.length).every(p => /illustration/.test(p.texts.facebook)));
  assert.ok(new Set(all.flatMap(p => p.mediaIds)).size === all.flatMap(p => p.mediaIds).length, 'no picture twice in two days');
});

test('the emergency stop holds everything, and late posts do not all go out afterwards', async () => {
  await connect(); await autopilot.prepare();
  await autopilot.save({ on: true, times: autopilot.EVERY_TWO_HOURS, platforms: ['facebook'] });
  await autopilot.tick(slot()); posts.pause('admin', 'test');
  const p = posts.list({ all: true }).posts[0]; kv.set(`boz:post:${p.id}`, { ...kv.get(`boz:post:${p.id}`), scheduledAt: new Date(Date.now() - HOUR).toISOString() });
  await posts.tick(); await autopilot.tick(slot() + 2 * HOUR);
  assert.equal(calls.length, 0); assert.equal(posts.list({ all: true }).total, 1);
  assert.equal(posts.resume('admin'), 1);
  await posts.tick(); assert.equal(calls.length, 0);
});

test('with several Pages nobody is chosen for you', async () => {
  await connect([{ id: 'A', name: 'Shop', access_token: 't' }, { id: 'B', name: 'Party', access_token: 't' }]);
  assert.equal(platforms.accountFor('facebook'), undefined);
  await autopilot.prepare();
  await assert.rejects(autopilot.save({ on: true, times: ['08:00'], platforms: ['facebook'] }), /no account is chosen/);
});

test('the monthly budget stops the writing assistant', async () => {
  process.env.ANTHROPIC_API_KEY = 'a';
  try {
    ai.setBudget(0.01);
    reply = () => ok({ content: [{ type: 'text', text: '{"facebook":"Mwaiseni"}' }], usage: { input_tokens: 2000, output_tokens: 1000 } });
    await ai.translate({ facebook: 'Welcome' }, 'bem');
    assert.ok(Math.abs(ai.spending().spent - 0.021) < 1e-9);
    await assert.rejects(ai.translate({ facebook: 'Welcome' }, 'bem'), /budget/);
  } finally { delete process.env.ANTHROPIC_API_KEY; }
});

test('promises are found in a new document with page and deadline', () => {
  const f = manifesto.findPromises(['Welcome to our plan.', 'We commit to:\n• Build 120 second-\nary schools by 2027;\n• Our values\n• Increase the health budget to 15 percent of spending.']);
  assert.deepEqual(f.map(x => [x.page, x.quote, x.topic, x.target]), [[2, 'Build 120 secondary schools by 2027', 'education', 'by 2027'], [2, 'Increase the health budget to 15 percent of spending', 'health', '15 percent']]);
});

test('a message for a special day goes out first on that day, and never on another', async () => {
  await library.add([{ title: 'Christmas', body: 'Merry Christmas to every family in Zambia.', date: '2027-12-25', sources: src, status: 'ready' }, { title: 'Any day', body: 'A message that fits on any day of the year.', sources: src, status: 'ready' }], 'a');
  const on = (t) => library.next({ kinds: ['message'], dated: true, at: Date.parse(t) }), t = async (x) => (await on(x))?.title;
  assert.deepEqual([await t('2027-12-24T23:59:00+02:00'), await t('2027-12-25T00:00:00+02:00'), await t('2027-12-25T22:00:00+02:00'), await t('2027-12-26T00:00:00+02:00')], [undefined, 'Christmas', 'Christmas', undefined]);
  assert.equal((await library.next({ kinds: ['message'] })).title, 'Any day');
  assert.equal((await library.stats()).fresh, 1);
  assert.throws(() => library.fromCsv('text,date\nHello Zambia,25/12/2027'), /2027-12-25/);
});

test('a whole year: 1,825 different messages at five a day, none twice', async () => {
  await autopilot.prepare();
  const n = await library.stats(), dated = JSON.parse(fs.readFileSync(new URL('../data/yearMessages.json', import.meta.url), 'utf8')).filter(m => m.date).length;
  assert.equal(n.kinds.message, 795); assert.equal(n.kinds.local, 806); assert.equal(n.kinds.shop, 45);
  assert.ok(n.fresh + dated >= 1825, `${n.fresh + dated}`);
  const seen = new Set(), times = []; let topic = [];
  for (let i = 0; i < 1825 - dated; i++) {
    const m = await library.next({ kinds: ['plan', 'promise', 'message', 'local', 'shop'], avoidTopics: topic.slice(-1) }) || await library.next({ kinds: ['plan', 'promise', 'message', 'local', 'shop'] });
    assert.ok(m, `empty after ${i}`); assert.ok(!seen.has(m.body)); seen.add(m.body); times.push(m.topic); topic = times;
    await library.markUsed(m.id);
  }
  assert.equal(seen.size, 1825 - dated);
});

test('long messages go out at the best reading hours, each with its sources, and expire when they grow old', async () => {
  await connect(); await autopilot.prepare();
  const long = JSON.parse(fs.readFileSync(new URL('../data/longMessages.json', import.meta.url), 'utf8'));
  assert.equal((await library.stats()).kinds.long, long.length);
  for (const m of long) { assert.ok(m.text.split(/\s+/).length >= 130, m.title); assert.ok(m.sources.length, m.title); assert.doesNotMatch(m.text, /[–—]/, m.title); }
  assert.deepEqual(autopilot.longTimes({ times: autopilot.EVERY_TWO_HOURS, long: 4 }), ['06:00', '12:00', '18:00', '20:00']);
  assert.equal(autopilot.longTimes({ times: ['07:00', '19:00'], long: 4 }).length, 2);
  // Settings saved before long messages existed do not name them.
  kv.set('boz:autopilot', { on: true, source: 'library', times: autopilot.EVERY_TWO_HOURS, platforms: ['facebook'], kinds: ['plan', 'message', 'local'], topics: [] });
  // A greeting for a special day goes before a long message, so this test looks at two ordinary days.
  const special = new Set(JSON.parse(fs.readFileSync(new URL('../data/yearMessages.json', import.meta.url), 'utf8')).map(m => m.date).filter(Boolean)), day = (t) => new Date(t + 2 * HOUR).toISOString().slice(0, 10);
  let at = slot(); while (special.has(day(at)) || special.has(day(at + 24 * HOUR))) at += 24 * HOUR;
  for (let i = 0; i < 12; i++) await autopilot.tick(at + i * 2 * HOUR);
  const all = posts.list({ all: true }).posts;
  assert.equal(all.length, 12);
  for (const p of all) { const t = new Date(Date.parse(p.scheduledAt) + 2 * HOUR).toISOString().slice(11, 16); assert.equal(p.library.kind === 'long', ['06:00', '12:00', '18:00', '20:00'].includes(t), t); }
  assert.ok(all.filter(p => p.library.kind === 'long').every(p => /Sources: /.test(p.texts.facebook)));
  assert.equal((await library.stats()).held, 0);
  const late = await library.next({ kinds: ['long'], at: Date.parse('2027-12-01') });
  assert.ok(late && !/22 December 2026/.test(late.body));
});

test('the new manifesto is in the tracker, without a judgement and without posts of its own', async () => {
  await autopilot.prepare();
  const n = manifesto.list({ docId: 'upnd26' });
  assert.equal(n.length, 29); assert.ok(n.every(p => !p.assessment));
  assert.equal((await library.list({ kind: 'promise', search: '2026 to 2031' })).total, 0);
});
