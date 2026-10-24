/**
 * Previous Zambian elections — official results uploaded by admins
 * (e.g. 1991, 1996, 2001, 2006, 2008, 2011, 2015, 2016, 2021).
 *
 * Separate from the live 2026 results system: nothing here touches polling
 * stations, agents or the live aggregation. Admins upload ECZ figures from
 * CSV/Excel (parsed in the browser), save as a draft, then publish.
 *
 * Storage (kv):
 *   boz:history:index         → ["2021-general", "2016-general", ...]
 *   boz:history:election:<id> → full election record
 */

import { kv } from './db.js';

const INDEX = 'boz:history:index';
const key = id => `boz:history:election:${id}`;

const TYPES = ['general', 'presidential-by-election', 'parliamentary-by-election', 'referendum', 'local-government'];
const MAX_ROWS = 60000;

// Location levels, top to bottom. An upload may fill any subset of these.
export const LEVELS = ['province', 'district', 'constituency', 'ward', 'station'];

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const num = v => {
  const n = Number(String(v ?? '').replace(/[,\s%]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const slug = s => str(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function makeId(year, type) {
  return `${parseInt(year, 10)}-${slug(type) || 'general'}`;
}

function getIndex() { return kv.get(INDEX) || []; }
function setIndex(ids) { kv.set(INDEX, [...new Set(ids)]); }

// ─── Cleaning / derived figures ─────────────────────────────────────────────

function cleanPresidential(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, MAX_ROWS).map(r => ({
    candidate: str(r.candidate),
    party: str(r.party, 120),
    votes: num(r.votes),
    province: str(r.province, 80),
    district: str(r.district, 80),
    constituency: str(r.constituency, 120),
    ward: str(r.ward, 120),
    station: str(r.station, 160),
    // Figures for the row's lowest location unit (repeated on each candidate row).
    registered: num(r.registered),
    rejected: num(r.rejected),
  })).filter(r => r.candidate && r.votes >= 0);
}

function cleanParliamentary(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, MAX_ROWS).map(r => ({
    province: str(r.province, 80),
    district: str(r.district, 80),
    constituency: str(r.constituency, 120),
    candidate: str(r.candidate),
    party: str(r.party, 120),
    votes: num(r.votes),
    // "winner" column is optional; also used for unopposed seats (0 votes).
    winner: /^(y|yes|true|1|winner|elected|unopposed)$/i.test(str(r.winner, 20)),
  })).filter(r => r.constituency && r.candidate);
}

/**
 * Candidate totals for a set of rows. Percentages follow ECZ's method —
 * share of TOTAL VOTES CAST (valid + rejected) — whenever the total cast is
 * known, so figures match the official ECZ notices. Otherwise share of valid votes.
 */
function nationalPresidential(rows, totalCast = 0) {
  const map = new Map();
  for (const r of rows) {
    const k = `${r.candidate}|${r.party}`;
    const cur = map.get(k) || { candidate: r.candidate, party: r.party, votes: 0 };
    cur.votes += r.votes;
    map.set(k, cur);
  }
  const list = [...map.values()].sort((a, b) => b.votes - a.votes);
  const valid = list.reduce((s, r) => s + r.votes, 0);
  const total = totalCast > valid ? totalCast : valid;
  return list.map(r => ({ ...r, pct: total ? Math.round((r.votes / total) * 10000) / 100 : 0 }));
}

function validSum(rows) { return rows.reduce((s, r) => s + r.votes, 0); }

/** One entry per constituency with its winner and margin. */
function constituencyWinners(rows) {
  const by = new Map();
  for (const r of rows) {
    const k = `${r.province}|${r.district}|${r.constituency}`;
    if (!by.has(k)) by.set(k, { province: r.province, district: r.district, constituency: r.constituency, candidates: [] });
    by.get(k).candidates.push(r);
  }
  return [...by.values()].map(c => {
    const sorted = [...c.candidates].sort((a, b) => b.votes - a.votes);
    const flagged = sorted.find(x => x.winner);
    const winner = flagged || sorted[0];
    const runnerUp = sorted.find(x => x !== winner);
    const total = sorted.reduce((s, x) => s + x.votes, 0);
    return {
      province: c.province,
      district: c.district,
      constituency: c.constituency,
      totalVotes: total,
      winner: { candidate: winner.candidate, party: winner.party, votes: winner.votes },
      margin: runnerUp ? winner.votes - runnerUp.votes : null,
      unopposed: sorted.length === 1,
      candidates: sorted.map(({ candidate, party, votes }) => ({ candidate, party, votes })),
    };
  }).sort((a, b) => (a.province + a.constituency).localeCompare(b.province + b.constituency));
}

function partySeats(constituencies) {
  const m = new Map();
  for (const c of constituencies) m.set(c.winner.party || 'Independent', (m.get(c.winner.party || 'Independent') || 0) + 1);
  return [...m.entries()].map(([party, seats]) => ({ party, seats })).sort((a, b) => b.seats - a.seats);
}

function nationalCast(rec) {
  return rec.summary?.totalVotesCast || (validSum(rec.presidential) + unitSums(rec.presidential).rejected);
}

function summaryFor(rec) {
  const nat = nationalPresidential(rec.presidential, nationalCast(rec));
  const seats = partySeats(constituencyWinners(rec.parliamentary));
  return {
    id: rec.id,
    year: rec.year,
    type: rec.type,
    title: rec.title,
    date: rec.date,
    published: rec.published,
    updatedAt: rec.updatedAt,
    winner: nat[0] ? { candidate: nat[0].candidate, party: nat[0].party, pct: nat[0].pct } : null,
    topParty: seats[0] || null,
    turnoutPct: rec.summary?.turnoutPct ?? null,
    hasPresidential: rec.presidential.length > 0,
    hasParliamentary: rec.parliamentary.length > 0,
    presidentialRows: rec.presidential.length,
    parliamentaryRows: rec.parliamentary.length,
  };
}

// ─── Public read ─────────────────────────────────────────────────────────────

export function listElections({ includeDrafts = false } = {}) {
  return getIndex()
    .map(id => kv.get(key(id)))
    .filter(Boolean)
    .filter(r => includeDrafts || r.published)
    .map(summaryFor)
    .sort((a, b) => b.year - a.year || a.type.localeCompare(b.type));
}

export function getElection(id, { includeDrafts = false } = {}) {
  const rec = kv.get(key(id));
  if (!rec || (!rec.published && !includeDrafts)) return null;

  const constituencies = constituencyWinners(rec.parliamentary);

  return {
    id: rec.id,
    year: rec.year,
    type: rec.type,
    title: rec.title,
    date: rec.date,
    sourceUrl: rec.sourceUrl,
    notes: rec.notes,
    summary: rec.summary,
    published: rec.published,
    updatedAt: rec.updatedAt,
    presidential: nationalPresidential(rec.presidential, nationalCast(rec)),
    // Which location levels this election's presidential upload has data for.
    levels: Object.fromEntries(LEVELS.map(l => [l, rec.presidential.some(r => r[l])])),
    constituencies,
    partySeats: partySeats(constituencies),
  };
}

// ─── Presidential drill-down (province → district → constituency → ward → station) ──

const unitKey = r => LEVELS.map(l => r[l]).join('|');

/** registered / rejected are stored once per lowest-level unit — count each unit once. */
function unitSums(rows) {
  const seen = new Map();
  for (const r of rows) {
    const k = unitKey(r);
    const cur = seen.get(k) || { registered: 0, rejected: 0 };
    if (!cur.registered && r.registered) cur.registered = r.registered;
    if (!cur.rejected && r.rejected) cur.rejected = r.rejected;
    seen.set(k, cur);
  }
  let registered = 0, rejected = 0;
  for (const v of seen.values()) { registered += v.registered; rejected += v.rejected; }
  return { registered, rejected };
}

function scopeFigures(rows, nationalSummary) {
  const valid = validSum(rows);
  let { registered, rejected } = unitSums(rows);
  // At national level prefer the official summary figures when they were entered.
  if (nationalSummary?.registeredVoters) registered = nationalSummary.registeredVoters;
  if (nationalSummary?.rejectedBallots) rejected = nationalSummary.rejectedBallots;
  const cast = nationalSummary?.totalVotesCast || (valid + rejected);
  return {
    validVotes: valid,
    rejected: rejected || null,
    registered: registered || null,
    totalCast: cast,
    turnoutPct: registered ? Math.round((cast / registered) * 10000) / 100 : null,
  };
}

/**
 * sel: { province, district, constituency, ward, station } (top-down).
 * Returns results for that scope, drop-down options for every level, and a
 * breakdown by the next level down. Levels the upload has no data for are
 * skipped, so e.g. Province → Constituency works when districts are absent.
 */
export function drillDown(id, sel = {}, { includeDrafts = false } = {}) {
  const rec = kv.get(key(id));
  if (!rec || (!rec.published && !includeDrafts)) return null;
  const all = rec.presidential;
  const levels = Object.fromEntries(LEVELS.map(l => [l, all.some(r => r[l])]));

  const chosen = {};
  const options = Object.fromEntries(LEVELS.map(l => [l, []]));
  let rows = all;
  for (const l of LEVELS) {
    if (!levels[l]) continue;
    options[l] = [...new Set(rows.map(r => r[l]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const v = str(sel[l], 160);
    if (v && options[l].includes(v)) {
      chosen[l] = v;
      rows = rows.filter(r => r[l] === v);
    } else {
      break; // nothing (valid) chosen here → deeper levels stay empty
    }
  }

  const deepest = [...LEVELS].reverse().find(l => chosen[l]) || null;
  const figures = scopeFigures(rows, deepest ? null : rec.summary);
  const results = nationalPresidential(rows, figures.totalCast);

  const startIdx = deepest ? LEVELS.indexOf(deepest) + 1 : 0;
  const childLevel = LEVELS.slice(startIdx).find(l => rows.some(r => r[l])) || null;
  let children = [];
  if (childLevel) {
    const groups = new Map();
    for (const r of rows) {
      const name = r[childLevel] || '(unspecified)';
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(r);
    }
    children = [...groups.entries()].map(([name, grp]) => {
      const f = scopeFigures(grp, null);
      const res = nationalPresidential(grp, f.totalCast);
      return { name, ...f, winner: res[0] || null, margin: res.length > 1 ? res[0].votes - res[1].votes : null };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }

  return {
    id: rec.id,
    levels,
    selection: chosen,
    options,
    scope: { level: deepest || 'national', name: deepest ? chosen[deepest] : 'National' },
    figures,
    results,
    childLevel,
    children,
  };
}

/**
 * 'replace' (default): the upload replaces everything.
 * 'merge': only provinces present in the upload are replaced, others kept —
 * so large polling-station data can be uploaded one province at a time.
 */
function mergeRows(existing, incoming, mode) {
  if (mode !== 'merge') return incoming;
  const provinces = new Set(incoming.map(r => r.province));
  return [...existing.filter(r => !provinces.has(r.province)), ...incoming];
}

// ─── Admin write ─────────────────────────────────────────────────────────────

export function upsertElection(input, username) {
  const year = parseInt(input.year, 10);
  if (!year || year < 1960 || year > 2100) throw new Error('A valid election year is required');
  const type = TYPES.includes(input.type) ? input.type : 'general';
  const id = input.id ? str(input.id, 60) : makeId(year, type);
  const existing = kv.get(key(id));

  const s = input.summary || {};
  const registeredVoters = num(s.registeredVoters);
  const totalVotesCast = num(s.totalVotesCast);
  const summary = {
    registeredVoters,
    totalVotesCast,
    rejectedBallots: num(s.rejectedBallots),
    // Use the given turnout, or compute it when both figures exist.
    turnoutPct: s.turnoutPct !== '' && s.turnoutPct != null && num(s.turnoutPct) > 0
      ? num(s.turnoutPct)
      : (registeredVoters ? Math.round((totalVotesCast / registeredVoters) * 10000) / 100 : null),
  };

  const rec = {
    id,
    year,
    type,
    title: str(input.title, 160) || `${year} ${type === 'general' ? 'General Election' : type.replace(/-/g, ' ')}`,
    date: str(input.date, 20),
    sourceUrl: /^https?:\/\//i.test(str(input.sourceUrl, 500)) ? str(input.sourceUrl, 500) : '',
    notes: str(input.notes, 3000),
    summary,
    // Only replace an uploaded table when a new one was sent.
    presidential: input.presidential !== undefined
      ? mergeRows(existing?.presidential || [], cleanPresidential(input.presidential), input.presidentialMode)
      : (existing?.presidential || []),
    parliamentary: input.parliamentary !== undefined
      ? mergeRows(existing?.parliamentary || [], cleanParliamentary(input.parliamentary), input.parliamentaryMode)
      : (existing?.parliamentary || []),
    published: input.published !== undefined ? !!input.published : (existing?.published || false),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    updatedBy: username || null,
  };

  kv.set(key(id), rec);
  setIndex([...getIndex(), id]);
  return summaryFor(rec);
}

export function setPublished(id, published) {
  const rec = kv.get(key(id));
  if (!rec) return null;
  const upd = { ...rec, published: !!published, updatedAt: new Date().toISOString() };
  kv.set(key(id), upd);
  return summaryFor(upd);
}

export function deleteElection(id) {
  if (!kv.get(key(id))) return false;
  kv.del(key(id));
  setIndex(getIndex().filter(x => x !== id));
  return true;
}

/** Raw record for the admin editor (row tables as uploaded). */
export function getRaw(id) { return kv.get(key(id)); }
