import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'boz-chat-'));
process.env.SECRETS_KEY = 'k';
for (const k of ['DATABASE_URL', 'RESEND_API_KEY', 'ANTHROPIC_API_KEY']) delete process.env[k];
const { kv } = await import('../db.js');
const a = await import('../assistant.js');
const registrations = await import('../registrations.js');
const reports = await import('../reports.js');
const mfa = await import('../mfa.js');

beforeEach(() => { for (const k of kv.getKeysByPrefix('boz:')) kv.del(k); });
const last = (c) => c.messages.at(-1);
async function talk(token, ...lines) { let c; for (const l of lines) c = await a.visitorSays(token, l); return c; }
async function apply(phone = '0971234567') {
  const { token } = a.start();
  let c = await talk(token, 'Join the party', 'Yes, I agree', 'Mary Banda', phone);
  for (let i = 0; i < 4; i++) c = await talk(token, last(c).options[0]);
  return { token, c };
}

test('a full application lands in the membership list as pending', async () => {
  const { token, c } = await apply();
  assert.match(last(c).text, /18 or older/);
  const d = await talk(token, 'Yes, I confirm', 'Send my application');
  const [m] = registrations.listMembers();
  assert.equal(m.status, 'pending'); assert.equal(m.phone, '+260971234567'); assert.ok(m.consentAt && m.ward && m.province);
  assert.match(last(d).text, new RegExp(m.applicationRef));
});

test('no consent means nothing is kept, and a phone number applies once', async () => {
  const { token } = a.start();
  await talk(token, 'Join the party', 'No, stop');
  assert.equal(registrations.listMembers().length, 0);
  const one = await apply(); await talk(one.token, 'Yes, I confirm', 'Send my application');
  const two = a.start();
  const c = await talk(two.token, 'Join the party', 'Yes, I agree', 'Other Person', '+260 97 123 4567');
  assert.match(last(c).text, /already/);
  assert.equal(registrations.listMembers().length, 1);
});

test('status needs the reference and the phone number, and gives the card after approval', async () => {
  const { token } = await apply(); await talk(token, 'Yes, I confirm', 'Send my application');
  const [m] = registrations.listMembers();
  assert.match(last(await talk(token, 'My application', m.applicationRef, '0970000000')).text, /could not find/);
  assert.match(last(await talk(token, 'My application', m.applicationRef, '0971234567')).text, /still being reviewed/);
  registrations.updateMemberStatus(m.id, 'approved'); registrations.assignMembershipNumberIfNeeded(m.id);
  const r = last(await talk(token, 'My application', m.applicationRef, '0971234567'));
  assert.equal(a.memberForCard(r.link.url.split('/').pop()).id, m.id);
  assert.equal(a.memberForCard('x'), null);
});

test('wrong answers are asked again, prices are real, a person can take over', async () => {
  const { token } = a.start();
  assert.match(last(await talk(token, 'Join the party', 'Yes, I agree', 'Mary')).text, /surname/);
  await talk(token, 'Main menu');
  assert.match(last(await talk(token, 'cap')).text, /Build One Zambia Cap: K120/);
  await talk(token, 'Talk to a person', 'Please call me');
  const [c] = a.list();
  assert.equal(c.status, 'waiting'); assert.equal(c.token, undefined);
  a.reply(c.id, 'We will call you.', 'office');
  const v = a.read(token);
  assert.equal(last(v).from, 'office'); assert.equal(last(v).by, undefined);
  assert.equal(a.read('nope'), null);
});

test('unknown questions are not guessed', async () => {
  const { token } = a.start();
  assert.match(last(await talk(token, 'Who will be minister of defence?')).text, /do not want to guess/);
});

test('reports count totals only', async () => {
  reports.countVisit('/shop'); reports.countVisit('/shop/'); reports.countVisit('/verify/BOZ-1'); reports.countVisit('<x>');
  const day = new Date().toISOString().slice(0, 10), r = reports.build(day, day);
  assert.equal(r.website.visits, 2);
  assert.throws(() => reports.build('x', day), /date/);
});

test('two-step login: right code once, spare codes once', async () => {
  const { secret } = await mfa.begin('admin');
  assert.equal(mfa.enabled('admin'), false);
  assert.throws(() => mfa.finish('admin', '000'), /not right/);
  const n = Math.floor(Date.now() / 30000), spare = mfa.finish('admin', mfa.codeAt(secret, n));
  assert.equal(mfa.enabled('admin'), true);
  assert.equal(mfa.verify('admin', mfa.codeAt(secret, n)), false);
  assert.equal(mfa.verify('admin', mfa.codeAt(secret, n + 1)), true);
  assert.equal(mfa.verify('admin', spare[0]), true);
  assert.equal(mfa.verify('admin', spare[0]), false);
  assert.equal(mfa.codeAt('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082'); // RFC 6238
});
