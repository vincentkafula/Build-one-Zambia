/**
 * Two-step login with an authenticator app (TOTP, RFC 6238). Off until the
 * account owner turns it on. If a phone is lost: one of the eight spare codes,
 * or MFA_RESET_USER=<username> on the server for one restart.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import QRCode from 'qrcode';
import { kv } from './db.js';
import { encrypt, decrypt } from './social/vault.js';

const KEY = (u) => `boz:mfa:${u}`;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const toB32 = (buf) => { let bits = '', out = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const fromB32 = (s) => { let bits = ''; for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))); };
const hash = (c) => createHash('sha256').update(c).digest('hex');
const step = () => Math.floor(Date.now() / 30_000);
export function codeAt(secret, n) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n));
  const h = createHmac('sha1', fromB32(secret)).update(b).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

if (process.env.MFA_RESET_USER) { kv.del(KEY(process.env.MFA_RESET_USER)); console.warn(`[mfa] two-step login was reset for ${process.env.MFA_RESET_USER}. Remove MFA_RESET_USER now.`); }

export const enabled = (u) => !!kv.get(KEY(u))?.on;
export async function begin(u) {
  if (enabled(u)) throw new Error('Two-step login is already on.');
  const secret = toB32(randomBytes(20));
  kv.set(KEY(u), { on: false, secret: encrypt(secret) });
  return { secret, qr: await QRCode.toDataURL(`otpauth://totp/${encodeURIComponent(`Build One Zambia:${u}`)}?secret=${secret}&issuer=${encodeURIComponent('Build One Zambia')}`, { margin: 1, width: 220 }) };
}
/** Accepts the current code and the ones just before and after. Each code works once. */
function check(m, code) {
  const secret = decrypt(m.secret), c = String(code || '').replace(/\s/g, '');
  if (!secret || !/^\d{6}$/.test(c)) return null;
  for (const n of [step(), step() - 1, step() + 1]) if (n > (m.used || 0) && timingSafeEqual(Buffer.from(codeAt(secret, n)), Buffer.from(c))) return n;
  return null;
}
export function finish(u, code) {
  const m = kv.get(KEY(u));
  if (!m || m.on) throw new Error('Please start again.');
  const used = check(m, code);
  if (!used) throw new Error('This code is not right. Check that the time on your phone is correct, and use the newest code.');
  const spare = Array.from({ length: 8 }, () => randomBytes(5).toString('hex'));
  kv.set(KEY(u), { ...m, on: true, used, spare: spare.map(hash), since: new Date().toISOString() });
  return spare;
}
const wrong = new Map();
export function verify(u, code) {
  const w = wrong.get(u);
  if (w && w.count >= 8 && w.until > Date.now()) throw new Error('Too many wrong codes. Please wait 15 minutes.');
  const m = kv.get(KEY(u));
  const used = check(m, code);
  const spare = hash(String(code || '').trim().toLowerCase());
  if (used) kv.set(KEY(u), { ...m, used });
  else if (m.spare?.includes(spare)) kv.set(KEY(u), { ...m, spare: m.spare.filter(s => s !== spare) });
  else { wrong.set(u, { count: (w && w.until > Date.now() ? w.count : 0) + 1, until: Date.now() + 900_000 }); return false; }
  wrong.delete(u);
  return true;
}
export const turnOff = (u) => kv.del(KEY(u));
export const left = (u) => kv.get(KEY(u))?.spare?.length || 0;
