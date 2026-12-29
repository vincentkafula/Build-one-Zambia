import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from '../access.js';

const buyer = { role: 'buyer' }, member = { role: 'member', scopeId: 'S1' };
const agent = { role: 'polling_agent', pollingStationId: 'S1' };
const ward = { role: 'ward_manager', scopeId: 'W1' };
const con = { role: 'constituency_manager', scopeId: 'C1' };
const nat = { role: 'national_manager' }, admin = { role: 'super_admin' };

test('only the assigned agent acts for a station', () => {
  assert.equal(a.canActForStation(agent, 'S1'), true);
  assert.equal(a.canActForStation(agent, 'S2'), false);
  assert.equal(a.canActForStation({ role: 'agent' }, 'S1'), false);
  assert.equal(a.canActForStation(admin, 'S9'), true);
  for (const u of [buyer, member, ward, null]) assert.equal(a.canActForStation(u, 'S1'), false);
});

test('announced figures can only be entered for your own area', () => {
  assert.equal(a.canEnterFigures(con, 'constituency', 'C1'), true);
  assert.equal(a.canEnterFigures(con, 'constituency', 'C2'), false);
  assert.equal(a.canEnterFigures(con, 'ward', 'W1'), false);
  assert.equal(a.canEnterFigures(agent, 'station', 'S1'), true);
  assert.equal(a.canEnterFigures(agent, 'constituency', 'S1'), false);
  assert.equal(a.canEnterFigures(nat, 'constituency', 'C2'), true);
  for (const u of [buyer, member]) assert.equal(a.canEnterFigures(u, 'constituency', 'C1'), false);
});

test('managers review the level below, inside their area', () => {
  assert.equal(a.canReviewSubmission(ward, { wardId: 'W1' }), true);
  assert.equal(a.canReviewSubmission(ward, { wardId: 'W2' }), false);
  assert.equal(a.canReviewSubmission(agent, { wardId: 'W1' }), false);
  assert.equal(a.canReviewFigures(con, { levelType: 'ward', constituencyId: 'C1' }), true);
  assert.equal(a.canReviewFigures(con, { levelType: 'constituency', constituencyId: 'C1' }), false);
  assert.equal(a.canReviewFigures(buyer, { levelType: 'ward' }), false);
});

test('applicants cannot set what the office decides', () => {
  assert.deepEqual(a.applicantFields({ fullName: 'A', role: 'ward', accountNumber: '1', status: 'approved', adoptionGranted: true, membershipNumber: 'X', loginGranted: true, id: 'z' }), { fullName: 'A', role: 'ward', accountNumber: '1' });
  assert.deepEqual(a.applicantFields({ membershipNumber: 'X' }, { keep: ['membershipNumber'] }), { membershipNumber: 'X' });
});

test('counts and html', () => {
  assert.deepEqual([0, 5, '7', undefined, -1, 1.5, 'x'].map(a.isCount), [true, true, true, true, false, false, false]);
  assert.equal(a.escapeHtml('<b a="1">&'), '&lt;b a=&quot;1&quot;&gt;&amp;');
});
