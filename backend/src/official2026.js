/**
 * Official 2026 presidential results: ECZ public notice of 25 August 2026,
 * all 226 constituencies (data/presidential2026.json).
 *
 * Kept as a read-only file, not in the database, so the figures agents
 * submitted are never overwritten. Used by:
 *   - results.js        the "Official" stage of the presidential results
 *   - pastElections.js  the built-in "2026-general" election
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const data = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'data', 'presidential2026.json'), 'utf8'));
const PUBLISHED_AT = '2026-08-25T00:00:00.000Z';

/** One record per constituency, in the shape results.js adds up. */
export const officialSubmissions = data.constituencies.map(c => ({
  id: `ecz-2026-${c.id}`,
  pollingStationId: `ecz-2026-${c.id}`,
  pollingStationName: `${c.name} (ECZ constituency result)`,
  wardId: null, wardName: null,
  constituencyId: c.id, constituencyName: c.name,
  districtId: c.districtId, districtName: c.district,
  provinceId: c.provinceId, provinceName: c.province,
  electionType: 'presidential', electionRound: 'round1',
  candidateVotes: Object.entries(c.votes).map(([candidateId, votes]) => ({ candidateId, votes })),
  totalVotesCast: c.cast, rejectedBallots: c.rejected, registeredVoters: c.registered,
  status: 'verified', isOfficial: true, isDirectEczEntry: true,
  submittedAt: PUBLISHED_AT,
}));

const byId = new Map(data.candidates.map(c => [c.id, c]));

export const OFFICIAL_2026_ID = '2026-general';

/** The same figures as a past-election record. */
export const officialElection = {
  id: OFFICIAL_2026_ID,
  year: 2026,
  type: 'general',
  title: '2026 General Election',
  date: data.pollingDay,
  sourceUrl: '',
  notes: 'These are the final figures from the ECZ public notice of 25 August 2026, covering all 226 constituencies. ECZ declared the winner on 18 August 2026, before five constituencies had been counted, so totals reported that day were slightly lower.',
  summary: {
    registeredVoters: data.national.registered,
    totalVotesCast: data.national.cast,
    rejectedBallots: data.national.rejected,
    turnoutPct: data.national.turnoutPct,
  },
  presidential: data.constituencies.flatMap(c => Object.entries(c.votes).map(([id, votes]) => ({
    candidate: byId.get(id).name, party: byId.get(id).party, votes,
    province: c.province, district: c.district, constituency: c.name, ward: '', station: '', stationCode: '',
    registered: c.registered, rejected: c.rejected,
  }))),
  parliamentary: [], mayoral: [], councillor: [],
  geography: 'zambia-2026',
  published: true,
  createdAt: PUBLISHED_AT, updatedAt: PUBLISHED_AT, updatedBy: 'ECZ notice',
};
