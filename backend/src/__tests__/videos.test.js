import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'boz-videos-'));
Object.assign(process.env, { SECRETS_KEY: 'k', META_APP_ID: '1', META_APP_SECRET: 's' });
for (const k of ['DATABASE_URL', 'RESEND_API_KEY']) delete process.env[k];
const { kv } = await import('../db.js');
const posts = await import('../social/posts.js');
const platforms = await import('../social/platforms.js');
const media = await import('../social/media.js');
const videos = await import('../social/videos.js');
const LIST = JSON.parse(fs.readFileSync(new URL('../data/videos.json', import.meta.url)));

let sent;
beforeEach(async () => {
  for (const k of kv.getKeysByPrefix('boz:')) kv.del(k);
  sent = [];
  globalThis.fetch = async (url, o = {}) => {
    const body = o.body ? Object.fromEntries(new URLSearchParams(o.body)) : {}; sent.push({ url: String(url), body });
    return { ok: true, status: 200, json: async () => (String(url).includes('/me/accounts') ? { data: [{ id: 'P1', name: 'BOZ', access_token: 't' }] } : { id: '9', access_token: 'u', expires_in: 5e6 }) };
  };
  await platforms.finishConnect('meta', { code: 'x', state: new URL(platforms.connectUrl('meta', 'a')).searchParams.get('state') });
  kv.set('boz:autopilot', { on: true }); videos.seed(); sent = [];
});
const at = (t) => Date.parse(`${t}:00+02:00`);
const made = () => posts.list({ all: true }).posts;

test('every film is there, lasts two to three minutes, and its words pass the checks', () => {
  assert.equal(videos.status().videos.length, LIST.length);
  assert.equal(new Set(LIST.map(v => v.slug)).size, LIST.length);
  for (const v of LIST) { assert.ok(v.seconds >= 120 && v.seconds <= 180, `${v.slug} ${v.seconds}`); assert.doesNotMatch(v.title + v.text, /[–—]/); assert.match(v.link, /^\//); }
});

test('two different films a day, at their times and never twice', async () => {
  for (const t of ['2031-01-05T07:00', '2031-01-05T08:40', '2031-01-05T08:41', '2031-01-05T09:10', '2031-01-05T18:45', '2031-01-05T19:30']) await videos.tick(at(t));
  const p = made(); assert.equal(p.length, 2);
  assert.deepEqual(p.map(x => x.scheduledAt).sort(), [new Date(at('2031-01-05T09:00')).toISOString(), new Date(at('2031-01-05T19:00')).toISOString()]);
  assert.notEqual(p[0].mediaIds[0], p[1].mediaIds[0]);
  assert.equal(videos.status().left, LIST.length - 2);
});

test('nothing goes out when switched off, stopped, or held back, and it ends when all are used', async () => {
  kv.set('boz:autopilot', { on: false }); await videos.tick(at('2031-01-05T08:45')); assert.equal(made().length, 0);
  kv.set('boz:autopilot', { on: true }); posts.pause('a'); await videos.tick(at('2031-01-05T08:45')); assert.equal(made().length, 0); posts.resume('a');
  videos.save({ on: false }); await videos.tick(at('2031-01-05T08:45')); assert.equal(made().length, 0);
  videos.save({ on: true, held: LIST.slice(1).map(v => v.slug) });
  await videos.tick(at('2031-01-05T08:45')); await videos.tick(at('2031-01-05T18:45'));
  assert.equal(made().length, 1); assert.equal(videos.status().last.ok, false);
});

test('Facebook is asked to fetch the film from our website', async () => {
  const real = Date.now; Date.now = () => at('2031-01-05T09:01');
  try { await videos.tick(); await posts.tick(); } finally { Date.now = real; }
  const c = sent.find(x => x.url.endsWith('/videos'));
  assert.match(c.body.file_url, /^https:\/\/www\.bozplans\.org\/make-server-8fca9621\/media\/[0-9a-f]{32}\.mp4$/);
  assert.ok(c.body.description.includes(LIST[0].link)); assert.equal(made()[0].status, 'published');
  assert.ok(media.get(made()[0].mediaIds[0]).file.endsWith('.mp4'));
});

test('the website shows all videos with a description, and without the line of the post', () => {
  const v = videos.published();
  assert.equal(v.length, 14); assert.equal(new Set(v.map(x => x.file)).size, 14);
  for (const x of v) { assert.ok(x.text.length > 30 && !/Together we rise|computer/.test(x.text), x.slug); assert.ok(fs.existsSync(new URL(`../../../frontend/public/images/videos/${x.slug}.webp`, import.meta.url)), x.slug); }
});
