/**
 * Official ECZ boundary sets for previous elections — Province → District →
 * Constituency → Ward → Polling Station, with registered voters per station.
 *
 * Past-election drop-downs are built from these (like the 2026 results page
 * is built from the 2026 boundaries), and uploaded results are mapped onto
 * them by name, so results can be uploaded at any level.
 *
 *   zambia-2021: ECZ "Registered Voters per Polling Station 2021" —
 *                10 provinces, 116 districts, 156 constituencies,
 *                1,858 wards, 12,152 polling stations, 7,023,499 voters.
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'data', 'geography');

export const GEOGRAPHIES = {
  'zambia-2021': { file: 'zambia-2021.json', label: 'ECZ 2021 boundaries: 156 constituencies, 1,858 wards, 12,152 polling stations' },
  // Built from the 2026 voter register file the site already uses, so there is no second copy of it.
  'zambia-2026': { register: '../voterRegisterStations.json', label: 'ECZ 2026 boundaries: 226 constituencies, 1,858 wards, 13,529 polling stations' },
};
export const DEFAULT_GEOGRAPHY_UP_TO_YEAR = 2021; // elections in or before this year default to the 2021 boundaries

export const LEVELS = ['province', 'district', 'constituency', 'ward', 'station'];
const CHILD_KEY = { province: 'd', district: 'c', constituency: 'w', ward: 's' };

export const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

const cache = new Map();

/** Turn the flat 2026 station list into the same nested shape as the boundary files. */
function treeFromRegister(stations) {
  const provinces = [];
  const seen = new Map();
  const child = (list, childKey, id, name, extra) => {
    if (!seen.has(id)) { const o = { n: name, ...extra, [childKey]: [] }; seen.set(id, o); list.push(o); }
    return seen.get(id);
  };
  for (const s of stations) {
    const p = child(provinces, 'd', `p${s.provinceId}`, s.provinceName);
    const d = child(p.d, 'c', `d${s.districtId}`, s.districtName);
    const c = child(d.c, 'w', `c${s.constituencyId}`, s.constituencyName);
    const w = child(c.w, 's', `w${s.constituencyId}|${s.wardId}`, s.wardName, { code: s.wardId });
    w.s.push({ n: s.name, code: s.code, v: s.registeredVoters });
  }
  return { provinces };
}

/**
 * Loaded tree: every node = { level, name, voters, children[], byName Map, parent, key, extra }.
 * Station nodes are also indexed by ECZ station code.
 */
export function loadGeography(id) {
  if (!GEOGRAPHIES[id]) return null;
  if (cache.has(id)) return cache.get(id);
  const g = GEOGRAPHIES[id];
  const file = JSON.parse(readFileSync(join(DIR, g.file || g.register), 'utf8'));
  const raw = g.register ? treeFromRegister(file) : file;
  const byCode = new Map();
  const build = (obj, level, parent) => {
    const node = { level, name: obj.n, voters: 0, children: [], byName: new Map(), parent, key: parent ? `${parent.key}|${norm(obj.n)}` : norm(obj.n) };
    if (obj.code) { node.code = obj.code; }
    if (level === 'station') { node.voters = obj.v; node.pd = obj.pd; byCode.set(obj.code, node); return node; }
    const nextLevel = LEVELS[LEVELS.indexOf(level) + 1];
    for (const child of obj[CHILD_KEY[level]] || []) {
      const c = build(child, nextLevel, node);
      node.children.push(c);
      node.voters += c.voters;
      if (!node.byName.has(norm(c.name))) node.byName.set(norm(c.name), c);
      // Stations may also be matched by their bare school name or polling district.
      if (nextLevel === 'station') {
        for (const alt of [c.name.replace(/\s*\(.*\)\s*$/, ''), c.pd]) {
          if (alt && !node.byName.has(norm(alt))) node.byName.set(norm(alt), c);
        }
      }
    }
    return node;
  };
  const root = { level: 'national', name: 'Zambia', voters: 0, children: [], byName: new Map(), parent: null, key: '' };
  for (const p of raw.provinces) {
    const c = build(p, 'province', null);
    root.children.push(c); root.voters += c.voters; root.byName.set(norm(c.name), c);
  }
  // Constituency lookup across a whole province (for uploads without a district column).
  for (const p of root.children) {
    p.constituencyByName = new Map();
    for (const d of p.children) for (const c of d.children) p.constituencyByName.set(norm(c.name), c);
  }
  const geo = { id, label: GEOGRAPHIES[id].label, root, byCode };
  cache.set(id, geo);
  return geo;
}

/** Walk the tree with a selection { province, district, ... } (names). Returns the path of nodes. */
export function resolveSelection(geo, sel) {
  const path = [];
  let node = geo.root;
  for (const level of LEVELS) {
    const v = sel?.[level];
    if (!v) break;
    const next = node.byName.get(norm(v));
    if (!next || next.level !== level) break;
    path.push(next); node = next;
  }
  return path;
}

/**
 * Find the geography node a result row belongs to — as deep as the row goes.
 * Returns { node, depth } or null if the row can't be placed.
 */
export function placeRow(geo, r) {
  if (r.stationCode && geo.byCode.has(r.stationCode)) {
    const n = geo.byCode.get(r.stationCode);
    return { node: n };
  }
  const prov = geo.root.byName.get(norm(r.province));
  if (!prov) return null;
  let node = prov;
  if (r.district) {
    const d = prov.byName.get(norm(r.district));
    if (d) node = d;
  }
  if (r.constituency) {
    const c = (node.level === 'district' && node.byName.get(norm(r.constituency))) || prov.constituencyByName.get(norm(r.constituency));
    if (!c) return null;
    node = c;
  } else if (node.level === 'province' && (r.ward || r.station)) {
    return null; // a ward/station needs its constituency to be identified
  }
  if (r.ward && node.level === 'constituency') {
    const w = node.byName.get(norm(r.ward));
    if (!w) return null;
    node = w;
  }
  if (r.station && node.level === 'ward') {
    const s = node.byName.get(norm(r.station));
    if (!s) return null;
    node = s;
  }
  return { node };
}

export function nodePath(node) {
  const out = [];
  for (let n = node; n && n.level !== 'national'; n = n.parent) out.unshift(n);
  return out;
}

export function listGeographies() {
  return Object.entries(GEOGRAPHIES).map(([id, g]) => ({ id, label: g.label }));
}
