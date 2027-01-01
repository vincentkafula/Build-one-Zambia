import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'boz-news-'));
const news = await import('../news.js');
const shipped = JSON.parse(fs.readFileSync(new URL('../data/newsArticles.json', import.meta.url), 'utf8'));

test('articles are published once, and what an admin does with them stays', () => {
  const own = news.createPost({ title: 'Our own news', body: 'Text', status: 'published' }, 'admin');
  assert.equal(news.seedArticles(), shipped.length);
  const l = news.listPosts();
  assert.equal(l.length, shipped.length + 1); assert.ok(l.some(p => p.id === own.id));
  assert.deepEqual(l.filter(p => p.id !== own.id).map(p => p.id), shipped.map(a => a.id));
  news.updatePost(shipped[0].id, { title: 'Changed' }); news.archivePost(shipped[1].id); news.hardDeletePost(shipped[2].id);
  assert.equal(news.seedArticles(), 0);
  assert.equal(news.getPost(shipped[0].id).title, 'Changed'); assert.equal(news.getPost(shipped[1].id).status, 'archived'); assert.equal(news.getPost(shipped[2].id), null);
});

test('every article has sources, a picture and the same title in the search texts', async (t) => {
  const site = new URL('../../../frontend/', import.meta.url);
  for (const a of shipped) { assert.ok(a.sources.length, a.id); assert.ok(a.body.split(/\s+/).length > (a.category === 'PROBLEMS' ? 150 : 300), a.id); assert.doesNotMatch(a.title + a.summary + a.body, /[–—]/, a.id); }
  if (!fs.existsSync(site)) return t.skip('the website files are not here');
  const { ARTICLES } = await import(new URL('news-articles.js', site));
  assert.deepEqual(ARTICLES.map(({ id, title, summary }) => ({ id, title, summary })), shipped.map(({ id, title, summary }) => ({ id, title, summary })));
  for (const a of ARTICLES) { if (a.photo.src) assert.match(a.photo.src, /^https:\/\/(upload|thumb)\.wikimedia\.org\//); assert.match(a.photo.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/); assert.ok(a.photo.by && a.photo.licence && a.photo.caption, a.id); }
  for (const a of shipped) assert.ok(fs.existsSync(new URL(`public/images/news/${a.id}.jpg`, site)), a.id);
});
