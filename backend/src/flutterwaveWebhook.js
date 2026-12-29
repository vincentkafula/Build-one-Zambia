/**
 * Helpers for the Flutterwave (v3) payment notification, kept apart from the
 * route so they can be tested without a server.
 */

import { createHash, timingSafeEqual } from 'crypto';

/** Flutterwave v3 sends the secret hash itself in the `verif-hash` header. */
export function isGenuineNotification(header, secret) {
  if (!header || !secret || typeof header !== 'string') return false;
  const digest = v => createHash('sha256').update(v).digest();
  return timingSafeEqual(digest(header.trim()), digest(secret.trim()));
}

/**
 * Which order or donation a payment belongs to.
 *   boz-<orderId>-<time>            shop card and mobile money
 *   boz-order-<orderId>-<time>      shop, hosted payment page
 *   boz-donation-<id>-<time>        donations
 * Older shop card payments (BOZ-XXXX-XXXXXX) only carry the order id in meta.
 */
export function paymentTarget(tx) {
  const m = /^boz-(?:(order|donation)-)?(.+)-\d+$/.exec(String(tx?.tx_ref || ''));
  if (m) return { type: m[1] || 'order', id: m[2] };
  const orderId = tx?.meta && typeof tx.meta === 'object' ? tx.meta.orderId : null;
  return orderId ? { type: 'order', id: String(orderId) } : null;
}
