// Zambia Ward Hierarchy — Province → District → Constituency → Ward
// 10 Provinces | 116 Districts | 226 Constituencies | 1,858 Wards
// Real names and IDs are sourced from mockData.ts (ECZ rptPDListing20260508.md).

import { provinces as eczProvinces } from './mockData';


export interface ZambiaWard {
  id: string;
  name: string;
  constituencyId: string;
  constituencyName: string;
  districtName: string;
  provinceName: string;
}

export interface ZambiaConstituency {
  id: string;
  name: string;
  districtName: string;
  provinceName: string;
  wards: ZambiaWard[];
}

export interface ZambiaDistrict {
  name: string;
  provinceName: string;
  constituencies: ZambiaConstituency[];
}

export interface ZambiaProvince {
  name: string;
  districts: ZambiaDistrict[];
}


// ── Real hierarchy, sourced from the ECZ register ────────────────────────────
// Previously this file generated placeholder ward names (e.g. "Katuba
// Central Ward") and a hand-typed constituency list that didn't match the
// real ECZ hierarchy in several places (missing constituencies, wrong
// province/district mappings). It's now derived directly from
// `../data/mockData`, which is auto-generated from ECZ's own report
// (rptPDListing20260508.md) and carries the real names and IDs for every
// province, district, constituency, and ward — 10 / 116 / 226 / 1,858,
// matching ECZ's published counts exactly.


function buildHierarchy(): ZambiaProvince[] {
  return eczProvinces.map(p => ({
    name: p.name,
    districts: p.districts.map(d => ({
      name: d.name,
      provinceName: p.name,
      constituencies: d.constituencies.map(c => ({
        id: c.id,
        name: c.name,
        districtName: d.name,
        provinceName: p.name,
        wards: c.wards.map(w => ({
          id: w.id,
          name: w.name,
          constituencyId: c.id,
          constituencyName: c.name,
          districtName: d.name,
          provinceName: p.name,
        })),
      })),
    })),
  }));
}

export const ZAMBIA_HIERARCHY: ZambiaProvince[] = buildHierarchy();

// ── Convenience helpers ────────────────────────────────────────────────────────

export function getProvinces(): string[] {
  return ZAMBIA_HIERARCHY.map(p => p.name);
}

export function getDistricts(provinceName: string): ZambiaDistrict[] {
  return ZAMBIA_HIERARCHY.find(p => p.name === provinceName)?.districts ?? [];
}

export function getConstituencies(provinceName: string, districtName: string): ZambiaConstituency[] {
  return getDistricts(provinceName).find(d => d.name === districtName)?.constituencies ?? [];
}

export function getWards(provinceName: string, districtName: string, constituencyId: string): ZambiaWard[] {
  return getConstituencies(provinceName, districtName).find(c => c.id === constituencyId)?.wards ?? [];
}

// ── Stats ──────────────────────────────────────────────────────────────────────

export function getWardStats() {
  let totalConstituencies = 0;
  let totalDistricts = 0;
  let totalWards = 0;
  for (const province of ZAMBIA_HIERARCHY) {
    totalDistricts += province.districts.length;
    for (const district of province.districts) {
      totalConstituencies += district.constituencies.length;
      for (const constituency of district.constituencies) {
        totalWards += constituency.wards.length;
      }
    }
  }
  return {
    provinces: ZAMBIA_HIERARCHY.length,
    districts: totalDistricts,
    constituencies: totalConstituencies,
    wards: totalWards,
  };
}
