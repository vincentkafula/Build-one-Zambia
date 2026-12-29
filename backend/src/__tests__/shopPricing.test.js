import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { priceOrder, BRANDED_PRICES, SHIPPING_RATES } from '../shopPricing.js';

const address = '1 Test Rd, Lusaka, Lusaka, Zambia';
const bag = { id: '10001', name: 'Campaign Tote Bag — Black', priceNum: 80, qty: 1 };

test('a correct order is accepted and priced by the server', () => {
  const o = priceOrder({ items: [bag, { id: '2011', name: 'BOZ Hoodie — Green, Size M', priceNum: 280, qty: 2 }], total: 690, deliveryAddress: address });
  assert.equal(o.subtotal, 640);
  assert.equal(o.shippingCost, 50);
  assert.equal(o.total, 690);
});

test('a lowered total is refused', () => {
  assert.throws(() => priceOrder({ items: [bag], total: 1, deliveryAddress: address }), /have changed/);
  assert.throws(() => priceOrder({ items: [bag], total: 'abc', deliveryAddress: address }), /have changed/);
});

test('a lowered item price is ignored', () => {
  const o = priceOrder({ items: [{ ...bag, priceNum: 1, price: 'K1' }], deliveryAddress: address });
  assert.equal(o.items[0].priceNum, 80);
  assert.equal(o.total, 130);
});

test('odd quantities, unknown items, fake supplier items and empty carts are refused', () => {
  for (const qty of [0, -1, 0.5, 'x', 1e9]) assert.throws(() => priceOrder({ items: [{ ...bag, qty }], deliveryAddress: address }), /quantities/);
  assert.throws(() => priceOrder({ items: [{ id: '1', name: 'constructor', priceNum: 1 }], deliveryAddress: address }), /no longer available/);
  assert.throws(() => priceOrder({ items: [{ id: '1', name: 'Fake', priceNum: 1, source: 'cj' }], deliveryAddress: address }), /no longer available/);
  assert.throws(() => priceOrder({ items: [], deliveryAddress: address }), /empty/);
  assert.throws(() => priceOrder({ items: [bag] }), /delivery address/);
});

test('server prices and delivery fees match the shop', () => {
  const read = p => readFileSync(new URL(`../../../frontend/src/app/${p}`, import.meta.url), 'utf8');
  const shop = Object.fromEntries([...read('pages/main/ShopPage.tsx').matchAll(/\{ id: \d+,\s+name: '([^']+)',\s+price: 'K[\d,]+',\s+priceNum: (\d+)/g)].map(m => [m[1], Number(m[2])]));
  assert.ok(Object.keys(shop).length > 0);
  assert.deepEqual(BRANDED_PRICES, shop);
  const block = read('components/ShopCheckout.tsx').match(/const SHIPPING_RATES[^{]*\{([^}]*)\}/)[1];
  assert.deepEqual(SHIPPING_RATES, Object.fromEntries([...block.matchAll(/'([^']+)': (\d+)/g)].map(m => [m[1], Number(m[2])])));
});
