/**
 * Works out what an order costs on the server, so a price or total sent by
 * the browser is never trusted.
 *
 * BRANDED_PRICES and SHIPPING_RATES must match the shop:
 *   frontend/src/app/pages/main/ShopPage.tsx        (PRODUCTS)
 *   frontend/src/app/components/ShopCheckout.tsx    (SHIPPING_RATES)
 * `npm test` fails if they differ. Change a price in both places together,
 * otherwise customers are told the price has changed and cannot order.
 */

import * as cj from './cj.js';

export const BRANDED_PRICES = {
  'BOZ Campaign T-Shirt': 150,
  'BOZ Hoodie': 280,
  'Build One Zambia Cap': 120,
  'BOZ Beanie Hat': 100,
  'Lapel Pin Buttons (Set of 3)': 60,
  'Bumper Stickers (Pack of 5)': 40,
  'BOZ Yard Sign': 90,
  'Campaign Mug': 80,
  'BOZ Travel Tumbler': 130,
  'Campaign Tote Bag': 80,
  'Campaign Art Print (A2)': 110,
  'BOZ Fridge Magnet': 30,
  'Branded Pen Set (Pack of 5)': 50,
  'BOZ Notepad & Journal': 70,
  'Custom Phone Case': 120,
  'BOZ Mini Desk Flag': 60,
  'BOZ Outdoor Banner': 350,
  'BOZ Keychain': 35,
  'Wristbands (Pack of 5)': 50,
  'BOZ 2031 Calendar': 95,
  'BOZ Water Bottle': 110,
  'BOZ Campaign Jersey': 320,
  'BOZ Branded Jacket': 580,
  'BOZ Novelty Socks': 45,
  'Manifesto & Policy Books': 20,
  'BOZ Umbrella': 220,
  'BOZ Polo Shirt': 195,
  'Campaign Backpack': 450,
  'Hand-Held Rally Flag': 45,
  'BOZ Chitenge Wrap': 85,
  'BOZ Enamel Pin (Single)': 25,
  'Rally Wristband': 25,
  'BOZ Car Window Flag': 55,
  'Campaign Canvas Print (A3)': 140,
  'BOZ Sticker Sheet': 20,
  'BOZ Vinyl Decal': 35,
  'BOZ Insulated Bottle': 140,
  'BOZ Coaster Set (Pack of 4)': 40,
  'BOZ Sticky Notes': 25,
  'BOZ Desk Diary': 85,
  'BOZ Phone Grip': 35,
  'BOZ Laptop Sleeve': 165,
  'Campaign Duffel Bag': 420,
  'BOZ Windbreaker': 380,
  'BOZ Snapback Cap': 130,
};

export const SHIPPING_RATES = {
  'Lusaka': 50, 'Copperbelt': 75, 'Central': 80, 'Eastern': 100,
  'Southern': 90, 'Western': 120, 'Northern': 110, 'Luapula': 110,
  'North-Western': 120, 'Muchinga': 115,
};
export const DEFAULT_SHIPPING = 100;
const MAX_QTY = 1000;

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const formatPrice = (n) => `K${n.toLocaleString('en-US')}`;

/** "BOZ Hoodie · Green, Size M" is priced as "BOZ Hoodie". Older carts and the mobile app use a dash. */
const baseName = (name) => String(name || '').split(/ — | · /)[0].trim();

// Checkout builds the address as "street, [flat,] city, province, Zambia".
function provinceOf(body) {
  if (body.province) return String(body.province).trim();
  const parts = String(body.deliveryAddress || '').split(',').map(p => p.trim()).filter(Boolean);
  if (parts[parts.length - 1] === 'Zambia') parts.pop();
  return parts[parts.length - 1] || '';
}

/** Returns the order body with server prices. Throws if it cannot be priced. */
export function priceOrder(input) {
  const rawItems = Array.isArray(input?.items) ? input.items : [];
  if (rawItems.length === 0) throw new Error('Your cart is empty.');

  // Only cj.js may mark a line as a supplier item, never the browser.
  const cleaned = rawItems.map(it => {
    const { source, cjPid, cjVid, ...rest } = it || {};
    const qty = Number(rest.qty ?? 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new Error('Please check the quantities in your cart.');
    return { ...rest, name: String(rest.name || '').slice(0, 300), qty };
  });

  // Branded items are matched by name: the public shop and the member
  // dashboard number their cart lines differently, so ids can clash.
  const items = cleaned.map(it => {
    const base = baseName(it.name);
    if (has(BRANDED_PRICES, base)) {
      const priceNum = BRANDED_PRICES[base];
      return { ...it, priceNum, price: formatPrice(priceNum) };
    }
    const line = cj.enrichOrderBody({ items: [it] }).items[0];
    if (line.source === 'cj') return line;
    throw new Error(`"${base || 'An item'}" is no longer available. Please remove it from your cart.`);
  });

  const province = provinceOf(input);
  if (!province) throw new Error('Please enter your delivery address.');
  const subtotal = items.reduce((sum, it) => sum + it.priceNum * it.qty, 0);
  const shippingCost = has(SHIPPING_RATES, province) ? SHIPPING_RATES[province] : DEFAULT_SHIPPING;
  const total = subtotal + shippingCost;

  // The card window charges the total the customer saw, so the two must agree
  // before any money moves.
  if (input.total != null && Math.abs(Number(input.total) - total) >= 0.01 || Number.isNaN(Number(input.total ?? 0))) {
    throw new Error('Prices in the shop have changed. Please refresh the page and add your items again. You have not been charged.');
  }

  return { ...input, items, subtotal, shippingCost, total };
}
