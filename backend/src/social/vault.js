/**
 * Keeps access tokens of connected accounts encrypted (AES-256-GCM), so a copy
 * of the database is not enough to post in the party's name. Tokens never leave
 * the server.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

const secret = () => process.env.SECRETS_KEY || process.env.JWT_SECRET || '';
const key = () => createHash('sha256').update(`boz-vault:${secret()}`).digest();

/** Without a permanent secret, tokens saved today could not be read after a restart. */
export const ready = () => !!secret();

export function encrypt(text) {
  if (!ready()) throw new Error('Set SECRETS_KEY on the server first, so that access tokens can be stored safely.');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return `v1.${Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url')}`;
}

export function decrypt(value) {
  try {
    const b = Buffer.from(String(value).slice(3), 'base64url');
    const d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch { return ''; } // the server secret has changed: the account must be connected again
}
