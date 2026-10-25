/**
 * Seat races for previous elections — one winner per area:
 *   parliamentary → constituency (Member of Parliament)
 *   mayoral       → district     (Mayor / Council Chairperson)
 *   councillor    → ward         (Ward Councillor)
 *
 * Works on the official ECZ boundaries when the election has them (so the
 * drop-downs list every seat, like the 2026 pages), otherwise on the places
 * found in the uploaded file.
 */

import { loadGeography, norm, LEVELS } from './geography.js';

export const RACES = {
  parliamentary: { seatLevel: 'constituency', label: 'Member of Parliament' },
  mayoral: { seatLevel: 'district', label: 'Mayor / Council Chairperson' },
  councillor: { seatLevel: 'ward', label: 'Ward Councillor' },
};

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const num = v => {
  const n = Number(String(v ?? '').replace(/[,\s%]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export function cleanSeatRows(race, rows, maxRows) {
  if (!Array.isArray(rows)) return [];
  const seatLevel = RACES[race].seatLevel;
  return rows.slice(0, maxRows).map(r => ({
    province: str(r.province, 80),
    district: str(r.district, 80),
    constituency: str(r.constituency, 120),
    ward: str(r.ward, 120),
    station: str(r.station, 160),
    candidate: str(r.candidate),
    party: str(r.party, 120),
    votes: num(r.votes),
    registered: num(r.registered),
    rejected: num(r.rejected),
    // Optional "winner" column — also marks seats won unopposed (0 votes).
    winner: /^(y|yes|true|1|winner|elected|unopposed)$/i.test(str(r.winner, 20)),
  })).filter(r => r[seatLevel] && r.candidate);
}

// ─── Trees ──────────────────────────────────────────────────────────────────

/** A tree built from the uploaded rows (used when there are no official boundaries). */
function treeFromRows(rows, seatLevel) {
  const depth = LEVELS.indexOf(seatLevel);
  const root = { level: 'national', name: 'Zambia', children: [], byName: new Map(), key: '', parent: null, voters: 0 };
  for (const r of rows) {
    let node = root;
    for (const l of LEVELS.slice(0, depth + 1)) {
      if (!r[l]) continue; // level missing in this upload → skip it
      let next = node.byName.get(norm(r[l]));
      if (!next) {
        next = { level: l, name: r[l], children: [], byName: new Map(), key: `${node.key}|${norm(r[l])}`, parent: node, voters: 0 };
        node.children.push(next); node.byName.set(norm(r[l]), next);
      }
      node = next;
    }
  }
  const sort = n => { n.children.sort((a, b) => a.name.localeCompare(b.name)); n.children.forEach(sort); };
  sort(root);
  return root;
}

/** Find the seat node for a row on the official boundaries. */
function placeOnGeo(geo, race, r) {
  const prov = geo.root.byName.get(norm(r.province));
  if (!prov) return null;
  if (race === 'mayoral') {
    return prov.byName.get(norm(r.district)) || null;
  }
  if (race === 'parliamentary') {
    if (r.district) {
      const d = prov.byName.get(norm(r.district));
      const c = d?.byName.get(norm(r.constituency));
      if (c) return c;
    }
    return prov.constituencyByName.get(norm(r.constituency)) || null;
  }
  // councillor → ward (needs constituency, or a district where the ward name is unique)
  if (r.constituency) {
    const c = prov.constituencyByName.get(norm(r.constituency));
    return c?.byName.get(norm(r.ward)) || null;
  }
  if (r.district) {
    const d = prov.byName.get(norm(r.district));
    const hits = (d?.children || []).map(c => c.byName.get(norm(r.ward))).filter(Boolean);
    return hits.length === 1 ? hits[0] : null;
  }
  return null;
}

const placementCache = new Map();

function prepare(rec, race, geographyId) {
  const rows = rec[race] || [];
  const ck = `${rec.id}@${rec.updatedAt}@${race}@${geographyId || ''}`;
  if (placementCache.has(ck)) return placementCache.get(ck);
  const seatLevel = RACES[race].seatLevel;
  const geo = geographyId ? loadGeography(geographyId) : null;
  const root = geo ? geo.root : treeFromRows(rows, seatLevel);
  const seatRows = new Map(); // seat node key → rows
  const seatNodes = new Map(); // key → node
  const unmatched = [];
  for (const r of rows) {
    let node;
    if (geo) node = placeOnGeo(geo, race, r);
    else {
      node = root;
      for (const l of LEVELS.slice(0, LEVELS.indexOf(seatLevel) + 1)) if (r[l]) node = node.byName.get(norm(r[l]));
    }
    if (!node || node.level !== seatLevel) { unmatched.push(r); continue; }
    if (!seatRows.has(node.key)) { seatRows.set(node.key, []); seatNodes.set(node.key, node); }
    seatRows.get(node.key).push(r);
  }
  const out = { root, seatRows, seatNodes, unmatched, geo: !!geo };
  for (const k of [...placementCache.keys()]) if (k.startsWith(`${rec.id}@`) && k.endsWith(`@${race}@${geographyId || ''}`)) placementCache.delete(k);
  placementCache.set(ck, out);
  return out;
}

// ─── Results for one seat ───────────────────────────────────────────────────

function seatResult(node, rows) {
  const by = new Map();
  for (const r of rows) {
    const k = `${r.candidate}|${r.party}`;
    const cur = by.get(k) || { candidate: r.candidate, party: r.party, votes: 0, winner: false };
    cur.votes += r.votes; cur.winner = cur.winner || r.winner;
    by.set(k, cur);
  }
  const list = [...by.values()].sort((a, b) => b.votes - a.votes);
  const valid = list.reduce((s, x) => s + x.votes, 0);
  // registered / rejected are per area — count each distinct area once
  const units = new Map();
  for (const r of rows) {
    const k = LEVELS.map(l => r[l]).join('|');
    const u = units.get(k) || { registered: 0, rejected: 0 };
    if (!u.registered && r.registered) u.registered = r.registered;
    if (!u.rejected && r.rejected) u.rejected = r.rejected;
    units.set(k, u);
  }
  let registered = 0, rejected = 0;
  for (const u of units.values()) { registered += u.registered; rejected += u.rejected; }
  if (!registered) registered = node.voters || 0;
  const cast = valid + rejected;
  const base = cast || valid;
  const flagged = list.find(x => x.winner);
  const winner = flagged || list[0] || null;
  const candidates = list.map(x => ({ candidate: x.candidate, party: x.party, votes: x.votes, pct: base ? Math.round((x.votes / base) * 10000) / 100 : 0 }));
  const runnerUp = candidates.find(c => !(c.candidate === winner?.candidate && c.party === winner?.party));
  return {
    candidates,
    winner: winner ? candidates.find(c => c.candidate === winner.candidate && c.party === winner.party) : null,
    unopposed: list.length === 1,
    margin: winner && runnerUp ? winner.votes - runnerUp.votes : null,
    validVotes: valid,
    rejected: rejected || null,
    registered: registered || null,
    totalCast: cast,
    turnoutPct: registered && cast ? Math.round((cast / registered) * 10000) / 100 : null,
  };
}

function descendantsAt(node, level) {
  if (node.level === level) return [node];
  const out = [];
  for (const c of node.children) out.push(...descendantsAt(c, level));
  return out;
}

function tally(seats) {
  const m = new Map();
  for (const s of seats) if (s.result?.winner) m.set(s.result.winner.party, (m.get(s.result.winner.party) || 0) + 1);
  return [...m.entries()].map(([party, seats]) => ({ party, seats })).sort((a, b) => b.seats - a.seats);
}

// ─── Drill-down ─────────────────────────────────────────────────────────────

const MAX_SEAT_LIST = 400;

export function seatDrill(rec, race, sel, geographyId) {
  const seatLevel = RACES[race].seatLevel;
  const seatDepth = LEVELS.indexOf(seatLevel);
  const { root, seatRows, unmatched, geo } = prepare(rec, race, geographyId);
  const upToSeat = LEVELS.slice(0, seatDepth + 1);

  // Which levels exist: all of them on official boundaries; otherwise whatever the upload has.
  const levels = Object.fromEntries(LEVELS.map(l => [l, false]));
  for (const l of upToSeat) levels[l] = geo || descendantsAt(root, l).length > 0;

  const options = Object.fromEntries(LEVELS.map(l => [l, []]));
  const selection = {};
  let node = root;
  for (const l of upToSeat) {
    if (!levels[l]) continue;
    const kids = node.children.filter(c => c.level === l);
    options[l] = kids.map(c => c.name);
    const v = sel?.[l];
    const next = v ? node.byName.get(norm(v)) : null;
    if (!next || next.level !== l) break;
    selection[l] = next.name;
    node = next;
  }

  const base = {
    race, seatLevel, levels, options, selection,
    scope: { level: node === root ? 'national' : node.level, name: node === root ? 'National' : node.name },
    unmatchedRows: unmatched.length,
  };

  if (node.level === seatLevel) {
    const rows = seatRows.get(node.key) || [];
    return { ...base, seat: { name: node.name, voters: node.voters || null, hasResults: rows.length > 0, result: rows.length ? seatResult(node, rows) : null } };
  }

  // Above the seat level: every seat in scope, a party tally, and a breakdown by the next level down.
  const entries = new Map();
  const entryFor = s => {
    if (!entries.has(s.key)) {
      const rows = seatRows.get(s.key) || [];
      const path = []; const sel = { [s.level]: s.name };
      for (let p = s.parent; p && p.level !== 'national'; p = p.parent) { path.unshift(p.name); sel[p.level] = p.name; }
      entries.set(s.key, { name: s.name, path, sel, result: rows.length ? seatResult(s, rows) : null });
    }
    return entries.get(s.key);
  };
  const seats = descendantsAt(node, seatLevel).map(entryFor);
  const nextLevel = node.children[0]?.level || null;
  const breakdown = nextLevel && nextLevel !== seatLevel ? node.children.map(c => {
    const cs = descendantsAt(c, seatLevel).map(entryFor);
    const t = tally(cs);
    return { name: c.name, seats: cs.length, declared: cs.filter(x => x.result).length, leading: t[0] || null, tally: t };
  }) : [];

  return {
    ...base,
    childLevel: nextLevel,
    totals: { seats: seats.length, declared: seats.filter(x => x.result).length },
    tally: tally(seats),
    breakdown,
    seats: seats.length <= MAX_SEAT_LIST
      ? seats.map(x => ({ name: x.name, path: x.path, sel: x.sel, winner: x.result?.winner || null, unopposed: x.result?.unopposed || false, margin: x.result?.margin ?? null, turnoutPct: x.result?.turnoutPct ?? null, hasResults: !!x.result }))
      : null,
  };
}

export function seatPlacementReport(rec, race, geographyId) {
  const { unmatched, seatRows } = prepare(rec, race, geographyId);
  const seen = new Set(); const samples = [];
  for (const r of unmatched) {
    const label = [r.province, r.district, r.constituency, r.ward].filter(Boolean).join(' › ');
    if (!seen.has(label)) { seen.add(label); samples.push(label); }
    if (samples.length >= 15) break;
  }
  return { unmatched: unmatched.length, samples, seatsWithResults: seatRows.size };
}
