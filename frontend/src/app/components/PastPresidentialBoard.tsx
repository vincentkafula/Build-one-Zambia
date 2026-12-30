import { useEffect, useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { ShieldCheck, MapPin, ChevronRight, Search, Award, Download, History } from 'lucide-react';
import { CandidateCard } from './CandidateCard';
import { CandidateCardCompact } from './CandidateCardCompact';
import { StatCard } from './StatCard';
import { DeclaredConstituenciesList } from './DeclaredConstituenciesList';
import { pastCandidateId } from '../data/pastCandidatePhotos';
import { presidentialCandidates, type Candidate } from '../data/mockData';
import {
  pastElectionsApi, type PastElectionDetail, type PastDrillDown, type PastLevel, type PastCandidateResult,
} from '../lib/api';

// ─── Shared helpers ──────────────────────────────────────────────────────────

export const LEVELS: PastLevel[] = ['province', 'district', 'constituency', 'ward', 'station'];
export const LEVEL_LABEL: Record<PastLevel, string> = { province: 'Province', district: 'District', constituency: 'Constituency', ward: 'Ward', station: 'Polling Station' };
export const LEVEL_PLURAL: Record<PastLevel, string> = { province: 'Provinces', district: 'Districts', constituency: 'Constituencies', ward: 'Wards', station: 'Polling Stations' };

const fmt = (n: number) => n.toLocaleString('en-US');
const nm = (s: string) => s.toLowerCase().replace(/\b(mr|mrs|ms|dr|hon)\b\.?/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '');

// Colours for parties that ran in past elections but not in 2026 (2026 parties keep their 2026 colours).
const HISTORIC_PARTY_COLORS: Record<string, string> = {
  PF: '#007F3D', MMD: '#1e40af', UNIP: '#ea580c', UPP: '#7e22ce', FDD: '#be185d', NAREP: '#0e7490',
  DP: '#d97706', PAC: '#4d7c0f', PNUP: '#9f1239', NHP: '#0369a1', UPPZ: '#a16207', ZUSD: '#4338ca',
  '3RD LM': '#155e75', PEP: '#a21caf', EFF: '#b91c1c', ADD: '#78350f', HP: '#334155', ZDC: '#047857',
};
const FALLBACK = ['#0f766e', '#7c3aed', '#b45309', '#0369a1', '#be123c', '#4d7c0f', '#6d28d9', '#c2410c', '#0e7490', '#a16207'];

/** Turn a past result row into the same Candidate shape the 2026 cards use (photo + colour where known). */
export function useCandidateMapper() {
  return useMemo(() => {
    const byName = new Map(presidentialCandidates.map(c => [nm(c.name), c]));
    const partyColor = new Map<string, string>();
    presidentialCandidates.forEach(c => partyColor.set(c.party.toUpperCase(), c.partyColor));
    const used = new Map<string, string>();
    return (r: PastCandidateResult): Candidate => {
      const match = byName.get(nm(r.candidate));
      const party = r.party.toUpperCase();
      let color = HISTORIC_PARTY_COLORS[party] || partyColor.get(party) || used.get(party);
      if (!color) { color = FALLBACK[used.size % FALLBACK.length]; used.set(party, color); }
      return {
        id: match ? match.id : pastCandidateId(nm(r.candidate)) ?? `past-${nm(r.candidate)}`, // known id → photo shows on the card
        name: r.candidate,
        party: r.party,
        partyColor: color,
      };
    };
  }, []);
}

/** Same look as the 2026 "Filter by Location" panel; options come from the election's own boundaries. */
export function PastDrillDownFilters({ drill, sel, onChange, unavailableLabel = 'Not available for this election' }: {
  drill: { levels: Record<PastLevel, boolean>; options: Record<PastLevel, string[]> } | null;
  sel: Partial<Record<PastLevel, string>>;
  onChange: (level: PastLevel, value: string) => void;
  /** Text for levels this view doesn't use (e.g. polling stations on the Mayoral page). */
  unavailableLabel?: string;
}) {
  return (
    <div className="bg-gradient-to-br from-card to-card/80 border border-border rounded-xl p-6 shadow-md">
      <h3 className="font-semibold text-foreground mb-5 flex items-center gap-2">
        <div className="w-1 h-5 bg-gradient-to-b from-[#007F3D] to-[#DC2626] rounded-full"></div>
        Filter by Location
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {LEVELS.map(level => {
          const hasLevel = !!drill?.levels[level];
          const opts = drill?.options[level] || [];
          return (
            <div key={level}>
              <label className="block text-sm mb-2">{LEVEL_LABEL[level]}</label>
              <select
                value={sel[level] || ''}
                onChange={e => onChange(level, e.target.value)}
                disabled={!hasLevel || opts.length === 0}
                className="w-full px-3 py-2 bg-input-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">{hasLevel ? `All ${LEVEL_PLURAL[level]}` : unavailableLabel}</option>
                {opts.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  URL.revokeObjectURL(a.href);
}

// ─── Board ───────────────────────────────────────────────────────────────────

/**
 * Presidential results board for a previous election, laid out like the 2026
 * board: header bar, Top 4 / full candidate cards, stats row, provinces row,
 * location filters, vote distribution, breakdown and polling-station cards.
 */
export function PastPresidentialBoard({ electionId }: { electionId: string }) {
  const toCandidate = useCandidateMapper();
  const [detail, setDetail] = useState<PastElectionDetail | null>(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<Partial<Record<PastLevel, string>>>({});
  const [drill, setDrill] = useState<PastDrillDown | null>(null);
  const [national, setNational] = useState<PastDrillDown | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAllCandidates, setShowAllCandidates] = useState(false);
  const [childSearch, setChildSearch] = useState('');

  useEffect(() => {
    setDetail(null); setError(''); setSel({}); setDrill(null); setNational(null);
    pastElectionsApi.get(electionId)
      .then(({ election }) => setDetail(election))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load results'));
  }, [electionId]);

  useEffect(() => {
    if (!detail || detail.presidential.length === 0) return;
    setLoading(true);
    pastElectionsApi.drill(electionId, sel)
      .then(d => { setDrill(d); if (!Object.keys(sel).length) setNational(d); })
      .catch(() => setDrill(null))
      .finally(() => setLoading(false));
  }, [electionId, detail, sel]);

  useEffect(() => { setChildSearch(''); }, [sel]);

  // Changing a level clears every level below it — same as the 2026 board.
  const changeLevel = (level: PastLevel, value: string) => {
    setSel(prev => {
      const next: Partial<Record<PastLevel, string>> = {};
      for (const l of LEVELS) {
        if (l === level) { if (value) next[l] = value; break; }
        if (prev[l]) next[l] = prev[l];
      }
      return next;
    });
  };

  const results = drill?.results || [];
  const pctBase = drill?.resultsTotalCast || results.reduce((s, r) => s + r.votes, 0);
  const candidateResults = results.map(r => ({ candidate: toCandidate(r), votes: r.votes }));
  const chartData = candidateResults.map(r => ({ name: r.candidate.id, label: `${r.candidate.name} (${r.candidate.party})`, value: r.votes, color: r.candidate.partyColor }));
  const colorOf = (party: string) => candidateResults.find(c => c.candidate.party === party)?.candidate.partyColor || '#6b7280';

  const f = drill?.figures;
  const scopeLabel = !drill || drill.scope.level === 'national' ? 'National' : `${drill.scope.name} ${LEVEL_LABEL[drill.scope.level as PastLevel]}`;
  const resultsLabel = drill?.resultsFrom
    ? (drill.resultsFrom.level === 'national' ? 'National' : `${drill.resultsFrom.name} ${LEVEL_LABEL[drill.resultsFrom.level as PastLevel]}`)
    : scopeLabel;
  const crumbs = LEVELS.filter(l => sel[l]);
  const winner = national?.results[0];

  const provinceRow = national?.children || [];
  const provincesDeclared = provinceRow.filter(p => p.hasResults !== false && p.winner).length;

  const children = useMemo(() => {
    const q = childSearch.trim().toLowerCase();
    return (drill?.children || []).filter(c => !q || c.name.toLowerCase().includes(q) || (c.winner?.candidate || '').toLowerCase().includes(q) || (c.note || '').toLowerCase().includes(q));
  }, [drill, childSearch]);

  const exportCsv = () => {
    if (!drill || !detail) return;
    const rows: (string | number)[][] = [[`${detail.title}: Presidential results, ${resultsLabel}`], [], ['Candidate', 'Party', 'Votes', '% of votes cast']];
    results.forEach(r => rows.push([r.candidate, r.party, r.votes, (r.pct ?? 0).toFixed(2)]));
    if (drill.childLevel && drill.children.length) {
      rows.push([], [LEVEL_LABEL[drill.childLevel], 'Leading candidate', 'Party', 'Share %', 'Margin', 'Registered', 'Votes cast', 'Turnout %']);
      drill.children.forEach(c => rows.push([c.name, c.winner?.candidate || '', c.winner?.party || '', c.winner ? (c.winner.pct ?? 0).toFixed(2) : '', c.margin ?? '', c.registered ?? '', c.totalCast || '', c.turnoutPct ?? '']));
    }
    rows.push([], ['Source: Electoral Commission of Zambia']);
    downloadCsv(`${detail.id}-presidential-${resultsLabel.replace(/\s+/g, '-').toLowerCase()}.csv`, rows);
  };

  if (error) {
    return (
      <div className="text-center py-12 px-6 rounded-xl border border-dashed border-border bg-muted/30">
        <p className="text-foreground font-semibold mb-1">Results not available</p>
        <p className="text-sm text-muted-foreground">Results for this election have not been uploaded yet. Please check back soon.</p>
      </div>
    );
  }
  if (!detail) return <p className="text-center text-muted-foreground py-20">Loading results…</p>;
  if (detail.presidential.length === 0) {
    return (
      <div className="text-center py-12 px-6 rounded-xl border border-dashed border-border bg-muted/30">
        <p className="text-foreground font-semibold mb-1">No presidential results uploaded</p>
        <p className="text-sm text-muted-foreground">Presidential results for {detail.title} have not been uploaded yet.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header bar — same design as the 2026 results status bar */}
      <div className="mb-6 rounded-2xl overflow-hidden border-2 border-border bg-gradient-to-br from-card via-card to-card/80 shadow-lg">
        <div className="px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Zambia</span>
              <span className="text-sm font-bold text-foreground">Elections {detail.year}</span>
              <span className="text-xs text-muted-foreground">· Presidential</span>
            </div>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
              <span className="font-semibold text-foreground">Official Results</span>
              , as declared by the Electoral Commission of Zambia
              {detail.date ? <> · polling day {new Date(detail.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</> : null}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-2 self-start md:self-auto">
            <History className="w-3.5 h-3.5 text-[#007F3D]" />
            <span className="text-xs font-bold tracking-wide text-foreground">CONCLUDED ELECTION</span>
          </div>
        </div>
      </div>

      {/* Declared winner — same banner style as the 2026 runoff banner */}
      {winner && (
        <div className="mb-6 rounded-2xl border-2 border-[#007F3D] bg-green-50 dark:bg-green-950/20 p-4 flex flex-wrap items-center gap-3">
          <div className="px-3 py-1 rounded-full bg-[#007F3D] text-white text-xs font-bold uppercase tracking-wide flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" /> Declared Winner
          </div>
          <p className="text-sm text-foreground">
            <strong>{winner.candidate}</strong> ({winner.party}) was declared President-elect. Final share of the votes cast: <strong>{(winner.pct ?? 0).toFixed(2)}%</strong>
            {national?.results[1] ? <>. The runner-up was <strong>{national.results[1].candidate}</strong> ({national.results[1].party}) with {(national.results[1].pct ?? 0).toFixed(2)}%</> : null}.
          </p>
        </div>
      )}

      {detail.year === 2026 && detail.notes && <p className="text-sm text-muted-foreground mb-6">{detail.notes}</p>}

      {/* Breadcrumb */}
      {crumbs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm mb-4">
          <MapPin className="w-4 h-4 text-[#007F3D]" />
          <button onClick={() => setSel({})} className="text-[#007F3D] hover:underline">Zambia</button>
          {crumbs.map((l, i) => (
            <span key={l} className="flex items-center gap-1.5">
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
              {i === crumbs.length - 1
                ? <span className="text-foreground font-medium">{sel[l]}</span>
                : <button onClick={() => changeLevel(LEVELS[LEVELS.indexOf(l) + 1], '')} className="text-[#007F3D] hover:underline">{sel[l]}</button>}
            </span>
          ))}
        </div>
      )}

      {/* Below the level results were published at */}
      {drill?.resultsFrom && (
        <div className="flex items-start gap-3 bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-xl p-4 mb-6 text-sm text-foreground">
          <MapPin className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <p>
            ECZ published the {detail.year} results per <strong>{drill.dataLevel ? LEVEL_LABEL[drill.dataLevel].toLowerCase() : 'area'}</strong>, so there are no separate results for <strong>{drill.scope.name}</strong>.
            {' '}Showing the results for <strong>{drill.resultsFrom.level === 'national' ? 'the whole country' : resultsLabel}</strong>, which includes it.
          </p>
        </div>
      )}

      {/* Results Layout — same grid as 2026 */}
      <div className={`grid grid-cols-1 lg:grid-cols-3 gap-8 transition-opacity ${loading ? 'opacity-60' : ''}`}>
        <div className={showAllCandidates ? 'lg:col-span-2 space-y-5' : 'lg:col-span-3 space-y-5'}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="w-1 h-8 bg-gradient-to-b from-[#007F3D] to-[#DC2626] rounded-full"></div>
              <h2 className="text-xl font-bold text-foreground">
                {showAllCandidates ? 'All Candidates' : 'Top 4 Candidates'}
                <span className="text-sm font-normal text-muted-foreground ml-2">· {resultsLabel}</span>
              </h2>
            </div>
            {candidateResults.length > 4 && (
              <button
                onClick={() => setShowAllCandidates(v => !v)}
                className="text-sm px-4 py-1.5 rounded-full border transition-colors"
                style={{ borderColor: '#DC2626', color: showAllCandidates ? '#fff' : '#DC2626', background: showAllCandidates ? '#DC2626' : 'transparent' }}
              >
                {showAllCandidates ? 'Show Top 4' : 'View Full Results'}
              </button>
            )}
          </div>

          {showAllCandidates ? (
            <div className="space-y-3">
              {candidateResults.map((r, i) => (
                <CandidateCard key={r.candidate.id + i} candidate={r.candidate} votes={r.votes} totalVotes={pctBase} rank={i + 1} isLeading={i === 0} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {candidateResults.slice(0, 4).map((r, i) => (
                <CandidateCardCompact key={r.candidate.id + i} candidate={r.candidate} votes={r.votes} totalVotes={pctBase} isLeading={i === 0} />
              ))}
            </div>
          )}
          {!showAllCandidates && candidateResults.length > 4 && (
            <button
              onClick={() => setShowAllCandidates(true)}
              className="w-full py-3 rounded-xl border-2 border-dashed text-sm font-semibold transition-colors"
              style={{ borderColor: '#DC2626', color: '#DC2626' }}
            >
              View Full Results: {candidateResults.length - 4} more candidate{candidateResults.length - 4 !== 1 ? 's' : ''}
            </button>
          )}

          {/* Stats — directly below the candidates, as on the 2026 board */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Registered Voters" value={f?.registered ? fmt(f.registered) : 'N/A'} subtitle={scopeLabel} />
            <StatCard title="Votes Cast" value={f?.totalCast ? fmt(f.totalCast) : 'N/A'} subtitle={scopeLabel} />
            <StatCard title="Voter Turnout" value={f?.turnoutPct != null ? `${f.turnoutPct.toFixed(1)}%` : 'N/A'} subtitle={scopeLabel} />
            <StatCard title="Rejected Ballots" value={f?.rejected != null ? fmt(f.rejected) : 'N/A'} subtitle={scopeLabel} />
          </div>

          <p className="text-sm text-muted-foreground text-center sm:text-left">
            Percentages are of total votes cast, including rejected ballots, as published by ECZ. The winner of the presidential election needs more than 50% of the valid votes cast, per Article 101 of the Constitution.
          </p>

          {/* Provinces — same row as "Provinces Reporting" on the 2026 board */}
          {provinceRow.length > 0 && (
            <div className="bg-gradient-to-br from-card to-card/80 border-2 border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-foreground">Provinces Declared</h3>
                <span className="text-sm font-semibold text-muted-foreground">{provincesDeclared} of {provinceRow.length}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {provinceRow.map(p => (
                  <button
                    key={p.name}
                    onClick={() => setSel({ province: p.name })}
                    title={p.winner ? `${p.name}: ${p.winner.candidate} ${(p.winner.pct ?? 0).toFixed(1)}%` : p.name}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border text-xs hover:bg-muted transition-colors"
                  >
                    <span className="w-3 h-3 rounded-full" style={{ background: p.winner ? colorOf(p.winner.party) : 'var(--muted)' }} />
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="lg:col-span-3">
          <PastDrillDownFilters drill={drill} sel={sel} onChange={changeLevel} />
        </div>

        {/* Vote Distribution — shown in the full view, as on the 2026 board */}
        {showAllCandidates && (
          <div className="lg:col-span-1 lg:row-start-1 lg:col-start-3">
            <div className="bg-gradient-to-br from-card to-card/80 border-2 border-border rounded-2xl p-6 sticky top-20 shadow-xl">
              <h3 className="text-lg font-bold text-foreground mb-6 flex items-center gap-2">
                <div className="w-1 h-6 bg-gradient-to-b from-[#007F3D] to-[#DC2626] rounded-full"></div>
                Vote Distribution
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={chartData} cx="50%" cy="50%" labelLine={false}
                    label={({ percent }) => percent > 0.01 ? `${(percent * 100).toFixed(0)}%` : ''}
                    outerRadius={80} dataKey="value" nameKey="name">
                    {chartData.map(entry => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [Number(value).toLocaleString(), chartData.find(d => d.name === name)?.label ?? name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 pt-4 border-t border-border">
                <div className="flex justify-between text-sm mb-3">
                  <span className="text-muted-foreground font-semibold">Total Valid Votes</span>
                  <span className="font-bold text-foreground">{fmt(results.reduce((s, r) => s + r.votes, 0))}</span>
                </div>
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-muted-foreground">Rejected Ballots</span>
                  <span className="font-semibold">{f?.rejected != null ? fmt(f.rejected) : 'N/A'}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 max-h-44 overflow-y-auto pr-1">
                  {candidateResults.map(c => (
                    <div key={c.candidate.id} className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: c.candidate.partyColor }} />
                      <span className="text-xs text-muted-foreground truncate">{c.candidate.party}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Breakdown by the next level (styled like the 2026 Declared Constituencies card) */}
      {drill?.childLevel && drill.childLevel !== 'station' && drill.children.length > 0 && (
        <div className="mt-8 bg-card border border-border rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <div className="w-1 h-6 bg-gradient-to-b from-[#007F3D] to-[#F59E0B] rounded-full" />
                {drill.children.some(c => c.hasResults !== false) ? `Results by ${LEVEL_LABEL[drill.childLevel]}` : LEVEL_PLURAL[drill.childLevel]}
              </h2>
              <p className="text-sm text-muted-foreground ml-3">
                {drill.children.length} {LEVEL_PLURAL[drill.childLevel].toLowerCase()} in {drill.scope.level === 'national' ? 'Zambia' : drill.scope.name} · click one to see its results
              </p>
            </div>
            {drill.children.length > 8 && (
              <div className="relative sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={childSearch} onChange={e => setChildSearch(e.target.value)} placeholder={`Search ${LEVEL_PLURAL[drill.childLevel].toLowerCase()} or candidate…`}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm" />
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-2 pr-4">{LEVEL_LABEL[drill.childLevel]}</th>
                <th className="py-2 pr-4">Leading candidate</th>
                <th className="py-2 pr-4 text-right">Share</th>
                <th className="py-2 pr-4 text-right hidden sm:table-cell">Margin</th>
                <th className="py-2 pr-4 text-right hidden md:table-cell">Registered</th>
                <th className="py-2 pr-4 text-right hidden md:table-cell">Votes cast</th>
                <th className="py-2 pr-2 text-right hidden sm:table-cell">Turnout</th>
                <th className="w-6" />
              </tr></thead>
              <tbody>
                {children.map(c => (
                  <tr key={c.name} onClick={() => changeLevel(drill.childLevel!, c.name)} className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                    <td className="py-2 pr-4 text-foreground font-medium">{c.name}</td>
                    <td className="py-2 pr-4 text-foreground">
                      {c.hasResults === false || !c.winner
                        ? <span className="text-muted-foreground text-xs">No separate results</span>
                        : <><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(c.winner.party) }} />{c.winner.candidate} <span className="text-muted-foreground">· {c.winner.party}</span></>}
                    </td>
                    <td className="py-2 pr-4 text-right text-foreground">{c.winner && c.hasResults !== false ? `${(c.winner.pct ?? 0).toFixed(2)}%` : 'N/A'}</td>
                    <td className="py-2 pr-4 text-right text-foreground hidden sm:table-cell">{c.margin != null ? fmt(c.margin) : 'N/A'}</td>
                    <td className="py-2 pr-4 text-right text-foreground hidden md:table-cell">{c.registered ? fmt(c.registered) : 'N/A'}</td>
                    <td className="py-2 pr-4 text-right text-foreground hidden md:table-cell">{c.totalCast ? fmt(c.totalCast) : 'N/A'}</td>
                    <td className="py-2 pr-2 text-right text-foreground hidden sm:table-cell">{c.turnoutPct != null ? `${c.turnoutPct.toFixed(1)}%` : 'N/A'}</td>
                    <td className="text-muted-foreground"><ChevronRight className="w-4 h-4" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {children.length === 0 && <p className="text-center text-muted-foreground py-6">Nothing matches your search.</p>}
          </div>
        </div>
      )}

      {/* Polling Station Details — same cards as the 2026 board, shown once a ward is selected */}
      {drill?.childLevel === 'station' && drill.children.length > 0 && (
        <div className="mt-8">
          <h2 className="font-bold text-foreground mb-4">Polling Station Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {drill.children.map(st => (
              <div key={st.name} onClick={() => changeLevel('station', st.name)} className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:border-[#007F3D] transition-colors">
                <div className="flex items-start gap-2 mb-1">
                  <MapPin className="w-4 h-4 text-[#007F3D] mt-0.5" />
                  <h3 className="font-semibold text-foreground">{st.name}</h3>
                </div>
                {st.note && <p className="text-xs text-muted-foreground mb-3 ml-6">Polling district: {st.note}</p>}
                <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                  <div><span className="text-muted-foreground">Registered:</span><span className="ml-1 font-semibold text-foreground">{st.registered ? fmt(st.registered) : 'N/A'}</span></div>
                  <div><span className="text-muted-foreground">Cast:</span><span className="ml-1 font-semibold text-foreground">{st.totalCast ? fmt(st.totalCast) : 'N/A'}</span></div>
                  <div><span className="text-muted-foreground">Turnout:</span><span className="ml-1 font-semibold text-foreground">{st.turnoutPct != null ? `${st.turnoutPct.toFixed(1)}%` : 'N/A'}</span></div>
                  <div><span className="text-muted-foreground">Rejected:</span><span className="ml-1 font-semibold text-foreground">{st.rejected != null ? fmt(st.rejected) : 'N/A'}</span></div>
                </div>
                {st.results && st.results.length > 0 ? (
                  <div className="space-y-1">
                    {st.results.map(r => (
                      <div key={r.candidate + r.party} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colorOf(r.party) }}></div>
                        <span className="text-xs flex-1">{r.party}</span>
                        <span className="text-xs font-semibold">{fmt(r.votes)}</span>
                        <span className="text-xs text-muted-foreground">({(r.pct ?? 0).toFixed(1)}%)</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No polling-station results published for {detail.year}.</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Every constituency on one list: only the 2026 result has this */}
      {detail.id === '2026-general' && (
        <div className="mt-8 bg-card border border-border rounded-2xl p-6">
          <DeclaredConstituenciesList electionType="presidential" stage="official" />
        </div>
      )}

      {/* Download */}
      <div className="mt-10 pt-6 border-t border-border flex flex-col items-center gap-3">
        <p className="text-xs text-muted-foreground text-center max-w-md">
          Downloads the candidate results and the {drill?.childLevel ? LEVEL_LABEL[drill.childLevel].toLowerCase() : 'area'} breakdown for the currently selected location.
        </p>
        <button onClick={exportCsv} className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-[#007F3D] text-[#007F3D] font-semibold text-sm hover:bg-[#007F3D] hover:text-white transition-colors">
          <Download className="w-4 h-4" /> Download results (Excel / CSV)
        </button>
      </div>
    </div>
  );
}
