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
import { cleanSeatRows, seatDrill, seatPlacementReport, RACES } from './seatRaces.js';
import { OFFICIAL_2026_ID, officialElection } from './official2026.js';
import { loadGeography, resolveSelection, placeRow, nodePath, GEOGRAPHIES, DEFAULT_GEOGRAPHY_UP_TO_YEAR } from './geography.js';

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

/**
 * An election's record. The official 2026 presidential result is built in, so it
 * is there without an upload. An admin can still save a 2026 record (for example
 * to add National Assembly results): presidential rows uploaded there win,
 * otherwise the built-in ones are used.
 */
function getRecord(id, { includeDrafts = true } = {}) {
  const saved = kv.get(key(id));
  if (id !== OFFICIAL_2026_ID) return saved;
  if (!saved || (!saved.published && !includeDrafts)) return officialElection;
  if ((saved.presidential || []).length) return saved;
  return {
    ...saved,
    presidential: officialElection.presidential,
    summary: officialElection.summary,
    notes: saved.notes || officialElection.notes,
    date: saved.date || officialElection.date,
    geography: saved.geography || officialElection.geography,
  };
}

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
    stationCode: str(r.stationCode, 20),
    // Figures for the row's lowest location unit (repeated on each candidate row).
    registered: num(r.registered),
    rejected: num(r.rejected),
  })).filter(r => r.candidate && r.votes >= 0);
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
    hasMayoral: (rec.mayoral || []).length > 0,
    hasCouncillor: (rec.councillor || []).length > 0,
    mayoralRows: (rec.mayoral || []).length,
    councillorRows: (rec.councillor || []).length,
  };
}

// ─── Public read ─────────────────────────────────────────────────────────────

export function listElections({ includeDrafts = false } = {}) {
  return [...new Set([...getIndex(), OFFICIAL_2026_ID])]
    .map(id => getRecord(id, { includeDrafts }))
    .filter(Boolean)
    .filter(r => includeDrafts || r.published)
    .map(summaryFor)
    .sort((a, b) => b.year - a.year || a.type.localeCompare(b.type));
}

export function getElection(id, { includeDrafts = false } = {}) {
  const rec = getRecord(id, { includeDrafts });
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
    levels: Object.fromEntries(LEVELS.map(l => [l, !!geographyFor(rec) || rec.presidential.some(r => r[l])])),
    geography: geographyFor(rec),
    hasMayoral: (rec.mayoral || []).length > 0,
    hasCouncillor: (rec.councillor || []).length > 0,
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
  const rec = getRecord(id, { includeDrafts });
  if (!rec || (!rec.published && !includeDrafts)) return null;
  const gid = geographyFor(rec);
  const geo = gid ? loadGeography(gid) : null;
  if (geo) return geoDrill(rec, geo, sel);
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
      return { name, ...f, winner: res[0] || null, margin: res.length > 1 ? res[0].votes - res[1].votes : null, ...(childLevel === 'station' ? { results: res } : {}) };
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
    resultsTotalCast: figures.totalCast,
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

// ─── Drill-down on official boundaries (2021 and earlier) ───────────────────
// Drop-downs list the full ECZ geography (like the 2026 page). Results are
// shown wherever they exist; below the level results were published at, the
// page shows the nearest area that has results.

const placementCache = new Map(); // `${id}@${updatedAt}` → placement

export function geographyFor(rec) {
  if (rec.geography !== undefined) return rec.geography;
  return rec.year <= DEFAULT_GEOGRAPHY_UP_TO_YEAR ? 'zambia-2021' : null;
}

function placeAll(rec, geo) {
  const ck = `${rec.id}@${rec.updatedAt}`;
  if (placementCache.has(ck)) return placementCache.get(ck);
  const buckets = new Map(); // node.key → rows under that node
  const unmatched = [];
  let dataDepth = 0;
  for (const r of rec.presidential) {
    const hit = placeRow(geo, r);
    if (!hit) { unmatched.push(r); continue; }
    const path = nodePath(hit.node);
    dataDepth = Math.max(dataDepth, path.length);
    const tagged = { ...r, _key: hit.node.key, _voters: hit.node.voters };
    for (const n of path) {
      if (!buckets.has(n.key)) buckets.set(n.key, []);
      buckets.get(n.key).push(tagged);
    }
    if (!buckets.has('')) buckets.set('', []);
    buckets.get('').push(tagged);
  }
  const out = { buckets, unmatched, dataLevel: dataDepth ? LEVELS[dataDepth - 1] : null };
  placementCache.clear(); // keep only the latest election placement in memory
  placementCache.set(ck, out);
  return out;
}

/** Figures for rows placed in the geography: registered comes from the uploaded unit figures, else the official register. */
function geoFigures(rows, node, nationalSummary) {
  const valid = validSum(rows);
  const units = new Map();
  for (const r of rows) {
    const u = units.get(r._key) || { registered: 0, rejected: 0, voters: r._voters };
    if (!u.registered && r.registered) u.registered = r.registered;
    if (!u.rejected && r.rejected) u.rejected = r.rejected;
    units.set(r._key, u);
  }
  let rejected = 0;
  for (const u of units.values()) rejected += u.rejected;
  let registered = node.voters;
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

function geoDrill(rec, geo, sel) {
  const { buckets, unmatched, dataLevel } = placeAll(rec, geo);
  const path = resolveSelection(geo, sel);
  const scopeNode = path.length ? path[path.length - 1] : geo.root;

  const selection = {};
  path.forEach(n => { selection[n.level] = n.name; });

  // Options: the full list of children at every level down the selected path.
  const options = Object.fromEntries(LEVELS.map(l => [l, []]));
  options.province = geo.root.children.map(n => n.name);
  path.forEach((n, i) => { if (LEVELS[i + 1]) options[LEVELS[i + 1]] = n.children.map(c => c.name); });

  // Results for the scope, or — below the published level — the nearest area with results.
  let resultsNode = scopeNode;
  while (resultsNode && !(buckets.get(resultsNode.key) || []).length) resultsNode = resultsNode.parent;
  const ownRows = buckets.get(scopeNode.key) || [];
  const rows = resultsNode ? buckets.get(resultsNode.key) || [] : [];
  const isNational = scopeNode === geo.root;
  const scopeFig = ownRows.length
    ? geoFigures(ownRows, scopeNode, isNational ? rec.summary : null)
    : { validVotes: 0, rejected: null, registered: scopeNode.voters, totalCast: 0, turnoutPct: null };
  const resultsFig = resultsNode && resultsNode !== scopeNode ? geoFigures(rows, resultsNode, resultsNode === geo.root ? rec.summary : null) : scopeFig;
  const results = rows.length ? nationalPresidential(rows, resultsFig.totalCast) : [];

  const childLevel = LEVELS[path.length] || null;
  const children = childLevel ? scopeNode.children.map(c => {
    const cRows = buckets.get(c.key) || [];
    if (!cRows.length) {
      return { name: c.name, note: c.pd || undefined, validVotes: 0, rejected: null, registered: c.voters, totalCast: 0, turnoutPct: null, winner: null, margin: null, hasResults: false };
    }
    const f = geoFigures(cRows, c, null);
    const res = nationalPresidential(cRows, f.totalCast);
    return {
      name: c.name, note: c.pd || undefined, ...f, winner: res[0] || null,
      margin: res.length > 1 ? res[0].votes - res[1].votes : null, hasResults: true,
      ...(childLevel === 'station' ? { results: res } : {}),
    };
  }) : [];

  return {
    id: rec.id,
    geography: { id: geo.id, label: geo.label },
    levels: Object.fromEntries(LEVELS.map(l => [l, true])),
    dataLevel,
    selection,
    options,
    scope: { level: path.length ? scopeNode.level : 'national', name: path.length ? scopeNode.name : 'National' },
    figures: scopeFig,
    results,
    resultsTotalCast: resultsFig.totalCast,
    resultsFrom: resultsNode && resultsNode !== scopeNode && resultsNode !== geo.root
      ? { level: resultsNode.level, name: resultsNode.name }
      : (resultsNode === geo.root && scopeNode !== geo.root ? { level: 'national', name: 'National' } : null),
    childLevel,
    children,
    unmatchedRows: unmatched.length,
  };
}

/** For the admin: how many uploaded rows could not be placed on the boundaries (with examples). */
export function placementReport(id) {
  const rec = getRecord(id);
  if (!rec) return null;
  const gid = geographyFor(rec);
  const geo = gid ? loadGeography(gid) : null;
  const races = Object.fromEntries(Object.keys(RACES).filter(r => (rec[r] || []).length).map(r => [r, seatPlacementReport(rec, r, gid)]));
  if (!geo) return { geography: null, unmatched: 0, samples: [], dataLevel: null, races };
  const { unmatched, dataLevel } = placeAll(rec, geo);
  const seen = new Set(); const samples = [];
  for (const r of unmatched) {
    const label = [r.province, r.district, r.constituency, r.ward, r.station].filter(Boolean).join(' › ');
    if (!seen.has(label)) { seen.add(label); samples.push(label); }
    if (samples.length >= 15) break;
  }
  return { geography: gid, unmatched: unmatched.length, samples, dataLevel, races };
}

/** Drill-down for a seat race (parliamentary / mayoral / councillor). */
export function raceDrill(id, race, sel = {}, { includeDrafts = false } = {}) {
  if (!RACES[race]) return null;
  const rec = getRecord(id, { includeDrafts });
  if (!rec || (!rec.published && !includeDrafts)) return null;
  return { id: rec.id, year: rec.year, title: rec.title, date: rec.date, ...seatDrill(rec, race, sel, geographyFor(rec)) };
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
      ? mergeRows(existing?.parliamentary || [], cleanSeatRows('parliamentary', input.parliamentary, MAX_ROWS), input.parliamentaryMode)
      : (existing?.parliamentary || []),
    mayoral: input.mayoral !== undefined
      ? mergeRows(existing?.mayoral || [], cleanSeatRows('mayoral', input.mayoral, MAX_ROWS), input.mayoralMode)
      : (existing?.mayoral || []),
    councillor: input.councillor !== undefined
      ? mergeRows(existing?.councillor || [], cleanSeatRows('councillor', input.councillor, MAX_ROWS), input.councillorMode)
      : (existing?.councillor || []),
    geography: input.geography !== undefined
      ? (GEOGRAPHIES[input.geography] ? input.geography : null)
      : (existing && existing.geography !== undefined ? existing.geography : (year <= DEFAULT_GEOGRAPHY_UP_TO_YEAR ? 'zambia-2021' : null)),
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
export function getRaw(id) { return getRecord(id); }
