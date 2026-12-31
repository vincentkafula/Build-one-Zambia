import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'boz-social-'));
Object.assign(process.env, { SECRETS_KEY: 'k', META_APP_ID: '1', META_APP_SECRET: 's', THREADS_APP_ID: '2', THREADS_APP_SECRET: 't', ANTHROPIC_API_KEY: 'a' });
for (const k of ['DATABASE_URL', 'RESEND_API_KEY']) delete process.env[k];
const { kv } = await import('../db.js');
const posts = await import('../social/posts.js');
const platforms = await import('../social/platforms.js');
const media = await import('../social/media.js');
const facts = await import('../social/facts.js');
const ai = await import('../social/ai.js');
const autopilot = await import('../social/autopilot.js');
const stock = await import('../stock.js');
const shop = await import('../shop.js');

let calls, reply;
const ok = (body) => ({ status: 200, body });
beforeEach(() => {
  for (const k of kv.getKeysByPrefix('boz:')) kv.del(k);
  calls = []; reply = () => ok({ id: '99' });
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url), body = o.body ? (typeof o.body === 'string' ? JSON.parse(o.body) : Object.fromEntries(o.body)) : {};
    const c = { method: o.method || 'GET', url: u, path: u.replace(/^https:\/\/[^/]+(\/v[\d.]+)?/, '').split('?')[0], body }; calls.push(c);
    const r = reply(c); if (r === 'drop') throw new Error('network'); return { ok: r.status < 300, status: r.status, json: async () => r.body };
  };
});
async function connect() {
  reply = (c) => (c.path === '/me/accounts' ? ok({ data: [{ id: 'P1', name: 'BOZ', access_token: 'page-token', instagram_business_account: { id: 'I1', username: 'boz' } }] }) : c.path === '/me' ? ok({ id: 'T1', username: 'boz' }) : ok({ access_token: 'user-token', expires_in: 5000000 }));
  for (const p of ['meta', 'threads']) await platforms.finishConnect(p, { code: 'x', state: new URL(platforms.connectUrl(p, 'admin')).searchParams.get('state') });
  calls = [];
}
const jpg = () => media.add(Buffer.from([0xff, 0xd8, 1, 2]), 'image/jpeg', { name: 'p' }, 'a');
const T = (s) => ({ facebook: s, instagram: s, threads: s, tiktok: s });
const approve = (id) => { posts.submit(id, 'a'); return posts.decide(id, { approve: true, checked: true }, 'b'); };
const now = (p) => { const x = kv.get(`boz:post:${p.id}`); for (const t of Object.values(x.targets)) delete t.notBefore; kv.set(`boz:post:${p.id}`, x); };

test('tokens are stored encrypted and never listed', async () => {
  await connect();
  assert.equal(platforms.listAccounts().length, 3);
  assert.ok(!JSON.stringify(platforms.listAccounts()).includes('token"'));
  assert.ok(!JSON.stringify(kv.get('boz:social:accounts')).includes('page-token'));
  await assert.rejects(platforms.finishConnect('meta', { code: 'x', state: 'made-up' }), /expired/);
});

test('with approval switched on, nothing goes out without it, and a change cancels the approval', async () => {
  await connect(); posts.saveSettings({ approval: 'one' });
  const p = posts.create({ title: 'A', platforms: ['facebook'], texts: T('Hello Zambia') }, 'a');
  assert.throws(() => posts.release(p.id, null, 'a'), /need approval/);
  assert.throws(() => posts.schedule(p.id, null, 'a'), /approved/);
  posts.submit(p.id, 'a');
  assert.throws(() => posts.decide(p.id, { approve: true }, 'b'), /confirm/);
  posts.decide(p.id, { approve: true, checked: true }, 'b');
  posts.update(p.id, { texts: T('Changed') }, 'a');
  assert.equal(posts.get(p.id).status, 'draft');
  assert.throws(() => posts.schedule(p.id, null, 'a'), /approved/);
  await posts.tick();
  assert.equal(calls.length, 0);
});

test('second person rule', () => {
  posts.saveSettings({ approval: 'two' });
  const p = posts.create({ title: 'A', platforms: ['facebook'], texts: T('Hello') }, 'a');
  posts.submit(p.id, 'a');
  assert.throws(() => posts.decide(p.id, { approve: true, checked: true }, 'a'), /second person/);
  assert.equal(posts.decide(p.id, { approve: true, checked: true }, 'b').status, 'approved');
});

test('publishes on Facebook, Instagram and Threads once each', async () => {
  await connect();
  const m = await jpg();
  const p = posts.create({ title: 'A', platforms: ['facebook', 'instagram', 'threads'], texts: T('Hello'), mediaIds: [m.id], link: 'https://www.bozplans.org/shop' }, 'a');
  approve(p.id); posts.schedule(p.id, null, 'a');
  reply = (c) => (c.path.endsWith('/photos') ? ok({ id: '5', post_id: 'P1_5' }) : c.method === 'GET' && c.url.includes('status_code') ? ok({ status_code: 'FINISHED' }) : c.method === 'GET' && c.url.includes('permalink') ? ok({ permalink: 'https://x.y/z' }) : c.method === 'GET' ? ok({ status: 'FINISHED' }) : ok({ id: 'C1' }));
  for (let i = 0; i < 4; i++) { await posts.tick(); if (posts.get(p.id).targets) now(p); }
  assert.equal(posts.get(p.id).status, 'published');
  const count = (x) => calls.filter(c => c.path.endsWith(x)).length;
  assert.deepEqual([count('/photos'), count('/media_publish'), count('/threads_publish')], [1, 1, 1]);
  assert.match(calls.find(c => c.path.endsWith('/photos')).body.message, /bozplans\.org\/shop/);
  assert.ok(calls.find(c => c.path.endsWith('/photos')).body.appsecret_proof);
});

test('a lost answer is never repeated by itself', async () => {
  await connect();
  const p = posts.create({ title: 'A', platforms: ['facebook'], texts: T('Hello') }, 'a');
  approve(p.id); posts.schedule(p.id, null, 'a');
  reply = () => 'drop';
  await posts.tick(); now(p); await posts.tick();
  assert.equal(calls.length, 1);
  assert.equal(posts.get(p.id).targets.facebook.status, 'unsure');
  assert.equal(posts.markTarget(p.id, 'facebook', { posted: true }, 'a').status, 'published');
});

test('a crash while sending asks a person', async () => {
  await connect();
  const p = posts.create({ title: 'A', platforms: ['facebook'], texts: T('Hello') }, 'a');
  approve(p.id); posts.schedule(p.id, null, 'a');
  const x = kv.get(`boz:post:${p.id}`); kv.set(`boz:post:${p.id}`, { ...x, targets: { facebook: { ...x.targets.facebook, sending: true } } });
  await posts.tick();
  assert.equal(calls.length, 0);
  assert.equal(posts.get(p.id).status, 'problem');
});

test('slow-down answers are tried again later, refusals are not', async () => {
  await connect();
  const p = posts.create({ title: 'A', platforms: ['facebook'], texts: T('Hello') }, 'a');
  approve(p.id); posts.schedule(p.id, null, 'a');
  reply = () => ({ status: 400, body: { error: { code: 4, message: 'limit' } } });
  await posts.tick(); await posts.tick();
  assert.equal(calls.length, 1);
  now(p);
  reply = () => ({ status: 400, body: { error: { code: 100, message: 'bad' } } });
  await posts.tick(); now(p); await posts.tick();
  assert.equal(calls.length, 2);
  assert.equal(posts.get(p.id).targets.facebook.status, 'failed');
});

test('TikTok is posted by hand, planned posts wait for their time', async () => {
  const m = await jpg();
  const p = posts.create({ title: 'A', platforms: ['tiktok'], texts: T('Hello'), mediaIds: [m.id] }, 'a');
  approve(p.id); posts.schedule(p.id, new Date(Date.now() + 60_000).toISOString(), 'a');
  await posts.tick();
  assert.equal(posts.get(p.id).status, 'scheduled');
  kv.set(`boz:post:${p.id}`, { ...posts.get(p.id), scheduledAt: '2020-01-01T00:00:00Z' });
  await posts.tick();
  assert.equal(calls.length, 0);
  assert.equal(posts.markTarget(p.id, 'tiktok', { posted: true }, 'a').status, 'published');
});

test('checks: numbers, repeats, limits', () => {
  const f = facts.save(null, { title: 'Farms', text: 'Cooperatives of 20 members.', category: 'agriculture' }, 'a');
  facts.approve([f.id], 'a');
  const mk = (s, x = {}) => posts.create({ title: 'A', platforms: ['facebook'], texts: T(s), factIds: [f.id], ...x }, 'a');
  assert.equal(mk('We will set up cooperatives of 20 members each.').checks.look.length, 0);
  assert.match(mk('It will bring 45% growth for everyone.').checks.look.join(), /45/);
  const long = 'We will bring clean water to every home in every province of our country.';
  const a = mk(long); approve(a.id);
  assert.match(mk(long).checks.stop.join(), /same text/);
  assert.match(mk('x'.repeat(600), { platforms: ['threads'] }).checks.stop.join(), /limit is 500/);
  assert.match(mk('Hi', { platforms: ['instagram'] }).checks.stop.join(), /picture/);
  assert.throws(() => mk('x', { link: 'javascript:alert(1)' }), /https/);
});

test('the assistant writes drafts only, from approved information only', async () => {
  await assert.rejects(posts.generate({ topic: 'tractors for farmers', platforms: ['facebook'] }, 'a'), /approved information/);
  const f = facts.save(null, { title: 'Tractors for farmers', text: 'Cooperatives will receive tractors.', category: 'agriculture' }, 'a');
  await assert.rejects(posts.generate({ topic: 'tractors for farmers', platforms: ['facebook'] }, 'a'), /approved information/);
  facts.approve([f.id], 'a');
  reply = () => ok({ content: [{ type: 'text', text: `Here: [{"title":"T","facebook":"Cooperatives will receive tractors.","infoIds":["${f.id}","made-up"]}]` }] });
  const [p] = await posts.generate({ topic: 'tractors for farmers', platforms: ['facebook'], count: 1 }, 'a');
  assert.equal(p.status, 'draft'); assert.equal(p.byAi, true); assert.deepEqual(p.factIds, [f.id]);
  assert.equal(ai.usedToday(), 1);
  facts.save(f.id, { title: 'Tractors for farmers', text: 'Changed' }, 'a');
  assert.equal(facts.get(f.id).status, 'waiting');
});

test('website import waits for approval and does not repeat itself', () => {
  assert.ok(facts.importFromWebsite() > 20);
  assert.equal(facts.importFromWebsite(), 0);
  assert.equal(facts.list({ status: 'approved' }).length, 0);
});

test('files are checked by their content', async () => {
  await assert.rejects(media.add(Buffer.from('<svg onload=alert(1)>'), 'image/jpeg', {}, 'a'), /damaged/);
  await assert.rejects(media.add(Buffer.from('<svg>'), 'image/svg+xml', {}, 'a'), /JPG/);
});

test('stock goes down once when paid, and back when cancelled', () => {
  stock.setStock('Campaign Mug', 3);
  const items = [{ name: 'Campaign Mug', qty: 2, priceNum: 80 }];
  const o = shop.createOrder(stock.checkStock({ items }));
  const left = () => stock.catalogue().find(p => p.name === 'Campaign Mug').stock;
  assert.equal(left(), 3);
  shop.updateOrder(o.id, { status: 'paid' }); shop.updateOrder(o.id, { status: 'shipped' });
  assert.equal(left(), 1);
  assert.throws(() => stock.checkStock({ items }), /only 1/);
  shop.updateOrder(o.id, { status: 'cancelled' }); shop.updateOrder(o.id, { status: 'cancelled' });
  assert.equal(left(), 3);
});

test('without approval a draft goes out in one step, but the hard checks stay', async () => {
  await connect();
  const p = posts.create({ title: 'A', platforms: ['facebook'], texts: T('Hello') }, 'a');
  assert.equal(posts.release(p.id, null, 'a').status, 'scheduled');
  const q = posts.create({ title: 'B', platforms: ['instagram'], texts: T('No picture') }, 'a');
  assert.throws(() => posts.release(q.id, null, 'a'), /picture/);
  assert.equal(posts.get(q.id).status, 'draft');
});

async function auto(text) {
  await connect();
  const f = facts.save(null, { title: 'Tractors for farmers', text: 'Cooperatives of 20 members will receive tractors.', category: 'agriculture' }, 'a');
  facts.approve([f.id], 'a');
  const m = await jpg();
  reply = (c) => (c.url.includes('/v1/messages') ? ok({ content: [{ type: 'text', text: JSON.stringify([{ title: 'T', facebook: text, instagram: text, threads: text, infoIds: [] }]) }] }) : ok({ id: '1' }));
  await autopilot.save({ on: true, source: 'ai', times: ['08:00'], platforms: ['facebook', 'instagram', 'threads'], pictures: { agriculture: [m.id] } });
  calls = [];
  const day = new Date(Date.now() + 86_400_000 + 7_200_000).toISOString().slice(0, 10), at = Date.parse(`${day}T08:00:00+02:00`);
  await autopilot.tick(at - 3 * 3_600_000);
  assert.equal(posts.list().total, 0);
  await autopilot.tick(at - 1_800_000); await autopilot.tick(at - 1_700_000);
  return { at, p: posts.list({ all: true }).posts };
}
test('automatic posting plans one clean post for its time', async () => {
  const { at, p } = await auto('Cooperatives of 20 members will receive tractors.');
  assert.equal(p.length, 1);
  assert.equal(p[0].status, 'scheduled'); assert.equal(Date.parse(p[0].scheduledAt), at); assert.equal(p[0].mediaIds.length, 1);
  assert.deepEqual(Object.keys(p[0].targets), ['facebook', 'instagram', 'threads']);
});
test('automatic posting keeps back anything with a warning', async () => {
  const { p } = await auto('Harvests will grow by 45% for cooperatives of 20 members.');
  assert.equal(p.length, 1); assert.equal(p[0].status, 'draft');
  assert.match(`${(await autopilot.status()).last.note}${(await autopilot.status()).last.text}`, /library/);
});
test('automatic posting cannot be switched on before everything is ready', async () => {
  await assert.rejects(autopilot.save({ on: true, times: ['08:00'], platforms: ['facebook'] }), /not switched on/);
  assert.equal((await autopilot.status()).settings.on, false);
});
