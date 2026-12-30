/**
 * How many of each branded product are left. A product without a number is not
 * counted and can always be ordered (made to order), which is how the shop
 * worked before. Stock goes down when an order is paid and comes back when a
 * paid order is cancelled.
 */
import { kv } from './db.js';
import { BRANDED_PRICES } from './shopPricing.js';

const KEY = 'boz:shop:stock';
const PAID = ['paid', 'processing', 'shipped', 'delivered'];
const baseName = (name) => String(name || '').split(/ — | · /)[0].trim();
export const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const counts = () => kv.get(KEY) || {};
export const catalogue = () => { const c = counts(); return Object.entries(BRANDED_PRICES).map(([name, price]) => ({ name, slug: slugOf(name), price, stock: c[name] ?? null })); };

export function setStock(name, qty) {
  if (!(name in BRANDED_PRICES)) throw new Error('Unknown product.');
  const c = { ...counts() };
  if (qty === null || qty === '') delete c[name];
  else {
    const n = Number(qty);
    if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw new Error('Please enter a whole number, 0 or more.');
    c[name] = n;
  }
  kv.set(KEY, c);
}

function totals(items) {
  const t = {};
  for (const it of items || []) { const n = baseName(it.name); if (n in BRANDED_PRICES) t[n] = (t[n] || 0) + (Number(it.qty) || 1); }
  return t;
}
/** Refuses an order for more than there is. */
export function checkStock(order) {
  const c = counts();
  for (const [name, qty] of Object.entries(totals(order.items))) {
    if (c[name] == null || c[name] >= qty) continue;
    throw new Error(c[name] === 0 ? `Sorry, ${name} is sold out.` : `Sorry, only ${c[name]} of ${name} left.`);
  }
  return order;
}
/** Called whenever an order changes. Returns the order with its stock marker. */
export function followOrder(order) {
  const paid = PAID.includes(order.status);
  const cancelled = ['cancelled', 'refunded', 'failed'].includes(order.status);
  if ((paid && order.stockTaken) || (!paid && !(cancelled && order.stockTaken))) return order;
  const c = { ...counts() };
  for (const [name, qty] of Object.entries(totals(order.items))) if (c[name] != null) c[name] = Math.max(0, c[name] + (paid ? -qty : qty));
  kv.set(KEY, c);
  return { ...order, stockTaken: paid };
}
