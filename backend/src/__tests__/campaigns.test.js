import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'boz-mail-'));
process.env.RESEND_API_KEY = 'test';
delete process.env.DATABASE_URL;
const { kv } = await import('../db.js');
const m = await import('../campaigns.js');

let calls, reply;
beforeEach(() => {
  for (const k of kv.getKeysByPrefix('boz:')) kv.del(k);
  calls = []; reply = () => ({ status: 200, body: { data: [] } });
  globalThis.fetch = async (url, o) => { const c = { url, body: JSON.parse(o.body), key: o.headers['Idempotency-Key'] }; calls.push(c); const r = reply(c); return { ok: r.status < 300, status: r.status, json: async () => r.body }; };
});
const people = (n) => m.addSubscribers(Array.from({ length: n }, (_, i) => `Person${i} p${i}@example.com`).join('\n'), { how: 'paper form', by: 'office' });
const draft = (x = {}) => m.saveCampaign(null, { kind: 'news', subject: 'Hello {name}', body: 'Hi {name}\n\n- one\n- **two**\n\n<script>x</script>', ...x }, 'office');
const stateOf = (id) => m.listCampaigns().find(c => c.id === id);
const sentTo = () => calls.flatMap(c => c.body.map(e => e.to[0]));

test('sends everyone one email, in batches, within the daily limit', async () => {
  people(120);
  const c = draft();
  m.startCampaign(c.id, { expected: 120 }, 'office');
  await m.tick(); await m.tick(); await m.tick();
  assert.equal(sentTo().length, 80); // the limit
  assert.match(stateOf(c.id).note, /tomorrow/);
  m.setDailyLimit(500);
  kv.set(`boz:mail:campaign:${c.id}`, { ...kv.get(`boz:mail:campaign:${c.id}`), notBefore: null });
  await m.tick();
  assert.equal(stateOf(c.id).status, 'sent');
  assert.equal(new Set(sentTo()).size, 120);
  assert.equal(sentTo().length, 120);
  assert.equal(new Set(calls.map(x => x.key)).size, calls.length);
});

test('personal, safe HTML with a working unsubscribe link', async () => {
  people(1);
  const c = draft();
  m.startCampaign(c.id, { expected: 1 }, 'office');
  await m.tick();
  const mail = calls[0].body[0];
  assert.equal(mail.subject, 'Hello Person0');
  assert.ok(!mail.html.includes('<script>') && mail.html.includes('<strong>two</strong>') && mail.html.includes('<li'));
  const token = mail.html.match(/unsubscribe=([\w-]+)/)[1];
  assert.ok(mail.headers['List-Unsubscribe'].includes(token));
  assert.equal(m.unsubscribe(token), true);
  assert.equal(m.unsubscribe('wrong-token-wrong-token-wrong'), false);
  assert.equal(m.recipientsFor({ kind: 'news' }).length, 0);
  assert.equal(people(1).unsubscribed, 1); // the office cannot add them back
  assert.equal(m.recipientsFor({ kind: 'news' }).length, 0);
});

test('someone who unsubscribes while it is being sent is skipped', async () => {
  people(60);
  const c = draft();
  m.startCampaign(c.id, { expected: 60 }, 'office');
  await m.tick();
  m.removeSubscriber('p59@example.com');
  await m.tick();
  assert.ok(!sentTo().includes('p59@example.com'));
  assert.equal(stateOf(c.id).skipped, 1);
  assert.equal(stateOf(c.id).sent, 59);
});

test('after a failure the same batch is repeated with the same key', async () => {
  people(3);
  const c = draft();
  m.startCampaign(c.id, { expected: 3 }, 'office');
  reply = () => ({ status: 500, body: { message: 'down' } });
  await m.tick();
  kv.set(`boz:mail:campaign:${c.id}`, { ...kv.get(`boz:mail:campaign:${c.id}`), notBefore: null });
  reply = () => ({ status: 200, body: { data: [] } });
  await m.tick();
  assert.equal(calls[0].key, calls[1].key);
  assert.deepEqual(calls[0].body, calls[1].body);
  assert.equal(stateOf(c.id).status, 'sent');
});

test('a refused key pauses it, stop ends it, and a second send is refused', async () => {
  people(2);
  const c = draft();
  m.startCampaign(c.id, { expected: 2 }, 'office');
  assert.throws(() => m.startCampaign(c.id, { expected: 2 }, 'office'), /already/);
  reply = () => ({ status: 403, body: { message: 'domain not verified' } });
  await m.tick();
  assert.equal(stateOf(c.id).status, 'paused');
  assert.match(stateOf(c.id).note, /domain/);
  m.stopCampaign(c.id);
  await m.tick();
  assert.equal(calls.length, 1);
});

test('stopping during a batch stops the rest', async () => {
  people(70);
  const c = draft();
  m.startCampaign(c.id, { expected: 70 }, 'office');
  reply = () => { m.stopCampaign(c.id); return { status: 200, body: {} }; };
  await m.tick(); await m.tick();
  assert.equal(stateOf(c.id).status, 'stopped');
  assert.equal(sentTo().length, 50);
});

test('notices go to approved people only, once each, and need confirming', () => {
  const add = (id, o) => { kv.set(`boz:reg:member:${id}`, { id, ...o }); kv.set('boz:reg:member:index', [...(kv.get('boz:reg:member:index') || []), id]); };
  add('a', { email: 'A@x.com', status: 'approved', province: 'Lusaka', firstName: 'Ann' });
  add('b', { email: 'a@x.com', status: 'approved', province: 'Lusaka' });
  add('c', { email: 'c@x.com', status: 'pending', province: 'Lusaka' });
  add('d', { email: 'd@x.com', status: 'approved', province: 'Eastern' });
  const all = m.recipientsFor({ kind: 'notice', groups: ['members'] }).map(p => p.email).sort();
  assert.deepEqual(all, ['a@x.com', 'd@x.com']);
  assert.equal(m.recipientsFor({ kind: 'notice', groups: ['members'], province: 'Lusaka' }).length, 1);
  assert.equal(m.recipientsFor({ kind: 'news' }).length, 0);
  const c = draft({ kind: 'notice', groups: ['members'] });
  assert.throws(() => m.startCampaign(c.id, { expected: 2 }, 'o'), /confirm/);
  assert.throws(() => m.startCampaign(c.id, { expected: 5, confirmNotice: true }, 'o'), /changed to 2/);
});

test('website sign-up needs a click in the email', async () => {
  await m.requestSubscription({ email: 'New@x.com', name: 'New Person' });
  assert.equal(m.recipientsFor({ kind: 'news' }).length, 0);
  const token = calls[0].body.html.match(/confirm=([\w-]+)/)[1];
  assert.equal(m.confirmSubscription(token), true);
  assert.equal(m.recipientsFor({ kind: 'news' })[0].email, 'new@x.com');
});
