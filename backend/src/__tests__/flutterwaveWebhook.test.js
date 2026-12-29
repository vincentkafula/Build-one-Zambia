import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGenuineNotification, paymentTarget } from '../flutterwaveWebhook.js';

test('only the exact secret is accepted', () => {
  assert.equal(isGenuineNotification('abc123', 'abc123'), true);
  for (const [h, s] of [['abc124', 'abc123'], ['abc', 'abc123'], ['', 'abc123'], [undefined, 'abc123'], ['x', ''], [undefined, undefined], ['', '']]) {
    assert.equal(isGenuineNotification(h, s), false);
  }
});

test('payments are matched to the right order or donation', () => {
  const id = 'order_my90dz6z_4420db';
  assert.deepEqual(paymentTarget({ tx_ref: `boz-${id}-1798567806758` }), { type: 'order', id });
  assert.deepEqual(paymentTarget({ tx_ref: `boz-order-${id}-1798567806758` }), { type: 'order', id });
  assert.deepEqual(paymentTarget({ tx_ref: 'boz-donation-don-1798567806000-1798567806758' }), { type: 'donation', id: 'don-1798567806000' });
  assert.deepEqual(paymentTarget({ tx_ref: 'BOZ-MY90DIM4-A9AF7E', meta: { orderId: id } }), { type: 'order', id });
  assert.equal(paymentTarget({ tx_ref: 'Links-618617883594', meta: null }), null);
  assert.equal(paymentTarget({}), null);
});
