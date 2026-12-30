import test from 'node:test';
import assert from 'node:assert/strict';
import { officialSubmissions, officialElection } from '../official2026.js';
import { loadGeography, placeRow } from '../geography.js';

const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

test('2026 presidential figures add up to the ECZ national table', () => {
  assert.equal(officialSubmissions.length, 226);
  const totals = {};
  for (const s of officialSubmissions) {
    assert.equal(s.candidateVotes.length, 13);
    assert.equal(sum(s.candidateVotes, c => c.votes) + s.rejectedBallots, s.totalVotesCast, s.constituencyName);
    for (const c of s.candidateVotes) totals[c.candidateId] = (totals[c.candidateId] || 0) + c.votes;
  }
  assert.equal(totals.hh, 3010542);
  assert.equal(totals.bm, 1872799);
  assert.equal(sum(officialSubmissions, s => s.totalVotesCast), 5091604);
  assert.equal(sum(officialSubmissions, s => s.rejectedBallots), 127113);
  assert.equal(sum(officialSubmissions, s => s.registeredVoters), 8786300);
});

test('every 2026 row is placed on the 2026 boundaries', () => {
  const geo = loadGeography('zambia-2026');
  assert.equal(geo.root.voters, 8786300);
  for (const r of officialElection.presidential) {
    const hit = placeRow(geo, r);
    assert.ok(hit && hit.node.level === 'constituency', r.constituency);
    assert.equal(hit.node.voters, r.registered, r.constituency);
  }
});
