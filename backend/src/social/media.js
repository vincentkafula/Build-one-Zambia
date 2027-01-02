/**
 * Media library: pictures and short videos for posts. Files are public by an
 * unguessable address, because Facebook, Instagram and Threads fetch them.
 */
import { randomBytes } from 'crypto';
import { kv, blobs } from '../db.js';

const KEY = (id) => `boz:media:${id}`;
const index = () => kv.get('boz:media:index') || [];
const MB = 1024 * 1024;
const TYPES = {
  'image/jpeg': { ext: 'jpg', max: 8 * MB, is: (b) => b[0] === 0xff && b[1] === 0xd8 },
  'image/png': { ext: 'png', max: 25 * MB, is: (b) => b.subarray(0, 4).toString('hex') === '89504e47' },
  'video/mp4': { ext: 'mp4', max: 50 * MB, is: (b) => b.subarray(4, 8).toString() === 'ftyp' },
  'video/webm': { ext: 'webm', max: 50 * MB, is: (b) => b.subarray(0, 4).toString('hex') === '1a45dfa3' },
};
const str = (v, n) => String(v ?? '').trim().slice(0, n);

export const siteUrl = () => (process.env.SITE_URL || 'https://www.bozplans.org').replace(/\/$/, '');
export const mediaUrl = (m) => `${siteUrl()}/make-server-8fca9621/media/${m.id}.${TYPES[m.mime].ext}`;
export const get = (id) => kv.get(KEY(id));
export const isVideo = (m) => !!m?.mime.startsWith('video/');

export async function add(buffer, mime, { name, width, height, seconds, source, credit, designId } = {}, by) {
  const type = TYPES[mime];
  if (!type) throw new Error('Please use a JPG or PNG picture, or an MP4 video.');
  if (!Buffer.isBuffer(buffer) || !type.is(buffer)) throw new Error('This file is damaged or is not what its name says.');
  if (buffer.length > type.max) throw new Error(`This file is too big. The limit is ${type.max / MB} MB.`);
  const m = {
    id: randomBytes(16).toString('hex'), mime, size: buffer.length, name: str(name, 120) || 'Untitled',
    width: Number(width) || null, height: Number(height) || null, seconds: Number(seconds) || null,
    source: ['upload', 'design', 'video'].includes(source) ? source : 'upload', credit: str(credit, 200), designId: str(designId, 60) || null,
    createdAt: new Date().toISOString(), createdBy: by,
  };
  await blobs.put(m.id, mime, buffer);
  kv.set(KEY(m.id), m);
  kv.set('boz:media:index', [m.id, ...index()]);
  return { ...m, url: mediaUrl(m) };
}

/** Adds a file that ships with the website. It is served from the disk and not copied into the database. */
export function ship(id, { file, name, size, width, height, seconds }) {
  kv.set(KEY(id), { id, mime: 'video/mp4', file, size, name, width, height, seconds, source: 'website', credit: '', designId: null, createdAt: new Date().toISOString(), createdBy: 'website' });
  if (!index().includes(id)) kv.set('boz:media:index', [id, ...index()]);
}

export function list({ search = '', type = '' } = {}) {
  const q = search.toLowerCase();
  return index().map(get).filter(m => m && (!q || `${m.name} ${m.credit}`.toLowerCase().includes(q)) && (!type || m.mime.startsWith(type))).map(m => ({ ...m, url: mediaUrl(m) }));
}

export async function remove(id) {
  if (!get(id)) return false;
  if (!get(id).file) await blobs.del(id);
  kv.del(KEY(id));
  kv.set('boz:media:index', index().filter(x => x !== id));
  return true;
}

/** Sends the file, or the part of it that was asked for (phones play video this way). */
export async function serve(req, res) {
  const m = get(String(req.params.file).split('.')[0]);
  if (m?.file) return void res.sendFile(m.file, { maxAge: '1y', immutable: true, headers: { 'Content-Type': m.mime, 'X-Content-Type-Options': 'nosniff' } }, (e) => { if (e && !res.headersSent) res.status(404).json({ error: 'Not found' }); });
  const data = m && await blobs.get(m.id);
  if (!data) return res.status(404).json({ error: 'Not found' });
  send(req, res, m.mime, data);
}
export function send(req, res, mime, data) {
  res.set({ 'Content-Type': mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' });
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (!range) return res.send(data);
  const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
  if (from > to) return res.status(416).set('Content-Range', `bytes */${data.length}`).end();
  res.status(206).set('Content-Range', `bytes ${from}-${to}/${data.length}`).send(data.subarray(from, to + 1));
}

// ─── Designs (kept as editable layers, not only as pictures) ─────────────────
const DKEY = (id) => `boz:design:${id}`;
const designs = () => kv.get('boz:design:index') || [];
export const listDesigns = () => designs().map(id => kv.get(DKEY(id))).filter(Boolean).map(({ data, ...d }) => d);
export const getDesign = (id) => kv.get(DKEY(id));
export function saveDesign(id, { name, data, thumb }, by) {
  const old = id ? getDesign(id) : null;
  if (id && !old) throw new Error('This design no longer exists.');
  if (!data || typeof data !== 'object' || JSON.stringify(data).length > 12 * MB) throw new Error('This design is too big to save. Use fewer or smaller pictures.');
  const now = new Date().toISOString();
  const d = { id: old?.id || `des-${randomBytes(8).toString('hex')}`, createdAt: old?.createdAt || now, createdBy: old?.createdBy || by, updatedAt: now, name: str(name, 100) || 'Untitled design', data, thumb: /^data:image\/jpeg;base64,/.test(thumb || '') ? String(thumb).slice(0, 80_000) : '' };
  kv.set(DKEY(d.id), d);
  if (!old) kv.set('boz:design:index', [d.id, ...designs()]);
  return d;
}
export function deleteDesign(id) {
  kv.del(DKEY(id));
  kv.set('boz:design:index', designs().filter(x => x !== id));
}
