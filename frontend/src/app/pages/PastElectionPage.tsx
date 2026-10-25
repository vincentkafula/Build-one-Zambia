import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Users, Vote, FileX, TrendingUp, ExternalLink, Search, Trophy, ChevronDown, ChevronUp, ChevronRight, MapPin } from 'lucide-react';
import { MovingStars } from '../components/MovingStars';
import { StatCard } from '../components/StatCard';
import { pastElectionsApi, type PastElectionDetail, type PastCandidateResult, type PastDrillDown, type PastLevel } from '../lib/api';
import { KNOWN_ZAMBIAN_ELECTIONS, TYPE_LABELS, electionId } from '../data/pastElections';

const BAR_COLORS = ['#198754', '#DC2626', '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#10B981', '#F97316', '#06B6D4', '#84CC16', '#6366F1', '#14B8A6'];
const fmt = (n: number) => n.toLocaleString('en-US');

function partyColor(party: string, order: string[]) {
  const i = order.indexOf(party);
  return BAR_COLORS[(i < 0 ? order.length : i) % BAR_COLORS.length];
}

function ResultBars({ results, order }: { results: PastCandidateResult[]; order: string[] }) {
  const total = results.reduce((s, r) => s + r.votes, 0);
  return (
    <div className="space-y-3">
      {results.map((r, i) => {
        const pct = r.pct ?? (total ? (r.votes / total) * 100 : 0);
        return (
          <div key={`${r.candidate}-${r.party}`}>
            <div className="flex items-center justify-between gap-3 mb-1">
              <div className="min-w-0">
                <span className="font-semibold text-foreground">{r.candidate}</span>
                {i === 0 && <Trophy className="inline w-4 h-4 ml-1.5 text-[#F59E0B] -mt-0.5" />}
                <span className="text-sm text-muted-foreground ml-2">{r.party}</span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-bold text-foreground">{pct.toFixed(2)}%</span>
                <span className="text-xs text-muted-foreground ml-2">{fmt(r.votes)}</span>
              </div>
            </div>
            <div className="h-2.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(pct, 0.4)}%`, background: partyColor(r.party, order) }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const LEVELS: PastLevel[] = ['province', 'district', 'constituency', 'ward', 'station'];
const LEVEL_LABEL: Record<PastLevel, string> = { province: 'Province', district: 'District', constituency: 'Constituency', ward: 'Ward', station: 'Polling Station' };
const LEVEL_PLURAL: Record<PastLevel, string> = { province: 'Provinces', district: 'Districts', constituency: 'Constituencies', ward: 'Wards', station: 'Polling Stations' };

/** Same look as the 2026 results "Filter by Location" panel, but the options come from this election's own data. */
function PastDrillDownFilters({ drill, sel, onChange }: {
  drill: PastDrillDown | null;
  sel: Partial<Record<PastLevel, string>>;
  onChange: (level: PastLevel, value: string) => void;
}) {
  return (
    <div className="bg-gradient-to-br from-card to-card/80 border border-border rounded-xl p-6 shadow-md mb-8">
      <h3 className="font-semibold text-foreground mb-5 flex items-center gap-2">
        <div className="w-1 h-5 bg-gradient-to-b from-[#198754] to-[#DC2626] rounded-full"></div>
        Filter by Location
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {LEVELS.map(level => {
          const hasLevel = !!drill?.levels[level];
          const opts = drill?.options[level] || [];
          const disabled = !hasLevel || opts.length === 0;
          return (
            <div key={level}>
              <label className="block text-sm mb-2">{LEVEL_LABEL[level]}</label>
              <select
                value={sel[level] || ''}
                onChange={e => onChange(level, e.target.value)}
                disabled={disabled}
                className="w-full px-3 py-2 bg-input-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">{hasLevel ? `All ${LEVEL_PLURAL[level]}` : 'Not available for this election'}</option>
                {opts.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PastElectionPage() {
  const { id = '' } = useParams();
  const [data, setData] = useState<PastElectionDetail | null>(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<Partial<Record<PastLevel, string>>>({});
  const [drill, setDrill] = useState<PastDrillDown | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);
  const [childSearch, setChildSearch] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    setData(null); setError(''); setSel({}); setDrill(null);
    pastElectionsApi.get(id)
      .then(({ election }) => setData(election))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load results'));
  }, [id]);

  useEffect(() => {
    if (!data || data.presidential.length === 0) return;
    setDrillLoading(true);
    pastElectionsApi.drill(id, sel)
      .then(setDrill)
      .catch(() => setDrill(null))
      .finally(() => setDrillLoading(false));
  }, [id, data, sel]);

  useEffect(() => { setChildSearch(''); }, [sel]);

  const known = KNOWN_ZAMBIAN_ELECTIONS.find(k => electionId(k.year, k.type) === id);

  // Changing a level clears every level below it — same as the 2026 results page.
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

  // Stable colour per party across every chart on the page.
  const partyOrder = useMemo(() => {
    if (!data) return [];
    const seen: string[] = [];
    [...data.presidential.map(r => r.party), ...data.partySeats.map(p => p.party)].forEach(p => { if (!seen.includes(p)) seen.push(p); });
    return seen;
  }, [data]);

  const children = useMemo(() => {
    const q = childSearch.trim().toLowerCase();
    return (drill?.children || []).filter(c => !q || c.name.toLowerCase().includes(q) || (c.winner?.candidate || '').toLowerCase().includes(q));
  }, [drill, childSearch]);

  const childWins = useMemo(() => {
    const m = new Map<string, { candidate: string; party: string; won: number }>();
    for (const c of drill?.children || []) {
      if (!c.winner || c.hasResults === false) continue;
      const k = `${c.winner.candidate}|${c.winner.party}`;
      const cur = m.get(k) || { candidate: c.winner.candidate, party: c.winner.party, won: 0 };
      cur.won += 1; m.set(k, cur);
    }
    return [...m.values()].sort((a, b) => b.won - a.won);
  }, [drill]);

  // Parliamentary table follows the same location filter (by name).
  const filteredConstituencies = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const nm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
    const eq = (a: string, b?: string) => !b || nm(a) === nm(b);
    return data.constituencies.filter(c =>
      eq(c.province, sel.province) && (!c.district || eq(c.district, sel.district)) && eq(c.constituency, sel.constituency) &&
      (!q || [c.constituency, c.district, c.province, c.winner.candidate, c.winner.party].some(x => x.toLowerCase().includes(q)))
    );
  }, [data, search, sel]);
  const filteredSeats = useMemo(() => {
    const m = new Map<string, number>();
    filteredConstituencies.forEach(c => m.set(c.winner.party, (m.get(c.winner.party) || 0) + 1));
    return [...m.entries()].map(([party, seats]) => ({ party, seats })).sort((a, b) => b.seats - a.seats);
  }, [filteredConstituencies]);
  const totalSeats = filteredSeats.reduce((s, p) => s + p.seats, 0);

  const f = drill?.figures;
  const scopeName = drill?.scope.level === 'national' || !drill ? 'National' : `${drill.scope.name} ${LEVEL_LABEL[drill.scope.level as PastLevel]}`;
  const crumbs = LEVELS.filter(l => sel[l]);

  return (
    <div className="min-h-screen bg-background">
      <MovingStars />
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Link to="/results" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to Election Results
        </Link>

        {error && (
          <div className="bg-card border-2 border-dashed border-border rounded-2xl p-12 text-center">
            <h1 className="text-3xl font-bold text-foreground mb-2">{known?.title || 'Previous Election'}</h1>
            <p className="text-muted-foreground">Results for this election have not been uploaded yet. Please check back soon.</p>
          </div>
        )}

        {!error && !data && <p className="text-center text-muted-foreground py-20">Loading results…</p>}

        {data && (
          <>
            {/* Header */}
            <div className="mb-8 text-center">
              <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold bg-[#198754]/10 text-[#198754] border border-[#198754]/30 mb-3">
                {TYPE_LABELS[data.type] || data.type} · Official ECZ results
              </span>
              <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-[#198754] via-[#DC2626] to-[#F59E0B] bg-clip-text text-transparent mb-2">
                {data.title}
              </h1>
              {data.date && (
                <p className="text-muted-foreground">
                  {new Date(data.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              )}
              {data.sourceUrl && (
                <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-[#198754] hover:underline mt-2">
                  Source document <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Location drop-downs (Province → District → Constituency → Ward → Polling Station) */}
            {data.presidential.length > 0 && <PastDrillDownFilters drill={drill} sel={sel} onChange={changeLevel} />}

            {/* Breadcrumb */}
            {crumbs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-sm mb-6 -mt-4">
                <MapPin className="w-4 h-4 text-[#198754]" />
                <button onClick={() => setSel({})} className="text-[#198754] hover:underline">Zambia</button>
                {crumbs.map((l, i) => (
                  <span key={l} className="flex items-center gap-1.5">
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    {i === crumbs.length - 1
                      ? <span className="text-foreground font-medium">{sel[l]}</span>
                      : <button onClick={() => changeLevel(LEVELS[LEVELS.indexOf(l) + 1], '')} className="text-[#198754] hover:underline">{sel[l]}</button>}
                  </span>
                ))}
              </div>
            )}

            {/* Below the level results were published at: say whose results are shown */}
            {drill?.resultsFrom && (
              <div className="flex items-start gap-3 bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-xl p-4 mb-6 text-sm text-foreground">
                <MapPin className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <p>
                  ECZ published the {data.year} results per <strong>{drill.dataLevel ? LEVEL_LABEL[drill.dataLevel].toLowerCase() : 'area'}</strong>, so there are no separate results for{' '}
                  <strong>{drill.scope.name}</strong>. Showing the results for{' '}
                  <strong>{drill.resultsFrom.level === 'national' ? 'the whole country' : `${drill.resultsFrom.name} ${LEVEL_LABEL[drill.resultsFrom.level as PastLevel]}`}</strong>, which includes it.
                  {f?.registered ? <> Registered voters here: <strong>{fmt(f.registered)}</strong>.</> : null}
                </p>
              </div>
            )}

            {/* Figures for the selected area */}
            {f && (f.registered || f.validVotes) ? (
              <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8 transition-opacity ${drillLoading ? 'opacity-60' : ''}`}>
                <StatCard title="Registered Voters" value={f.registered ? fmt(f.registered) : '—'} subtitle={scopeName} icon={Users} color="primary" />
                <StatCard title="Votes Cast" value={f.totalCast ? fmt(f.totalCast) : '—'} subtitle={scopeName} icon={Vote} color="success" />
                <StatCard title="Voter Turnout" value={f.turnoutPct != null ? `${f.turnoutPct.toFixed(2)}%` : '—'} subtitle={scopeName} icon={TrendingUp} color="warning" />
                <StatCard title="Rejected Ballots" value={f.rejected != null ? fmt(f.rejected) : '—'} subtitle={scopeName} icon={FileX} color="danger" />
              </div>
            ) : (data.summary.registeredVoters > 0 || data.summary.totalVotesCast > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard title="Registered Voters" value={fmt(data.summary.registeredVoters)} icon={Users} color="primary" />
                <StatCard title="Votes Cast" value={fmt(data.summary.totalVotesCast)} icon={Vote} color="success" />
                <StatCard title="Voter Turnout" value={data.summary.turnoutPct != null ? `${data.summary.turnoutPct.toFixed(1)}%` : '—'} icon={TrendingUp} color="warning" />
                <StatCard title="Rejected Ballots" value={fmt(data.summary.rejectedBallots)} icon={FileX} color="danger" />
              </div>
            )}

            {/* Presidential results for the selected area */}
            {data.presidential.length > 0 && (
              <div className={`bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mb-8 shadow-xl transition-opacity ${drillLoading ? 'opacity-60' : ''}`}>
                <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-6">
                  <div className="w-1 h-8 bg-gradient-to-b from-[#198754] to-[#DC2626] rounded-full" />
                  Presidential Results — {drill?.resultsFrom ? (drill.resultsFrom.level === 'national' ? 'National' : `${drill.resultsFrom.name} ${LEVEL_LABEL[drill.resultsFrom.level as PastLevel]}`) : scopeName}
                </h2>
                <ResultBars results={drill?.results || data.presidential} order={partyOrder} />
                <p className="text-xs text-muted-foreground mt-4">
                  Percentages are of total votes cast (including rejected ballots), as published by the Electoral Commission of Zambia.
                </p>
              </div>
            )}

            {/* Breakdown by the next level down — click a row to drill in */}
            {drill?.childLevel && drill.children.length > 0 && (
              <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mb-8 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-1">
                      <div className="w-1 h-8 bg-gradient-to-b from-[#198754] to-[#F59E0B] rounded-full" />
                      {drill.children.some(c => c.hasResults !== false) ? `Results by ${LEVEL_LABEL[drill.childLevel]}` : LEVEL_PLURAL[drill.childLevel]}
                    </h2>
                    <p className="text-sm text-muted-foreground ml-3">
                      {drill.children.length} {LEVEL_PLURAL[drill.childLevel].toLowerCase()} in {scopeName === 'National' ? 'Zambia' : drill.scope.name} · click one to select it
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

                {childWins.length > 0 && (
                  <div className="flex flex-wrap gap-x-5 gap-y-2 mb-4 text-sm">
                    {childWins.map(w => (
                      <span key={w.candidate + w.party} className="flex items-center gap-1.5 text-foreground">
                        <span className="w-3 h-3 rounded-sm" style={{ background: partyColor(w.party, partyOrder) }} />
                        {w.candidate} led in <strong>{w.won}</strong>
                      </span>
                    ))}
                  </div>
                )}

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
                        <tr key={c.name} onClick={() => c.name !== '(unspecified)' && changeLevel(drill.childLevel!, c.name)}
                          className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                          <td className="py-2 pr-4 text-foreground font-medium">
                            {c.name}
                            {c.note && <span className="block text-xs font-normal text-muted-foreground">Polling district: {c.note}</span>}
                          </td>
                          <td className="py-2 pr-4 text-foreground">
                            {c.hasResults === false && <span className="text-muted-foreground text-xs">No separate results</span>}
                            {c.winner && c.hasResults !== false && <>
                              <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: partyColor(c.winner.party, partyOrder) }} />
                              {c.winner.candidate} <span className="text-muted-foreground">· {c.winner.party}</span>
                            </>}
                          </td>
                          <td className="py-2 pr-4 text-right text-foreground">{c.winner && c.hasResults !== false ? `${(c.winner.pct ?? 0).toFixed(2)}%` : '—'}</td>
                          <td className="py-2 pr-4 text-right text-foreground hidden sm:table-cell">{c.margin != null ? fmt(c.margin) : '—'}</td>
                          <td className="py-2 pr-4 text-right text-foreground hidden md:table-cell">{c.registered ? fmt(c.registered) : '—'}</td>
                          <td className="py-2 pr-4 text-right text-foreground hidden md:table-cell">{c.totalCast ? fmt(c.totalCast) : '—'}</td>
                          <td className="py-2 pr-2 text-right text-foreground hidden sm:table-cell">{c.turnoutPct != null ? `${c.turnoutPct.toFixed(2)}%` : '—'}</td>
                          <td className="text-muted-foreground"><ChevronRight className="w-4 h-4" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {children.length === 0 && <p className="text-center text-muted-foreground py-6">Nothing matches your search.</p>}
                </div>
              </div>
            )}

            {/* Parliamentary — follows the same location filter */}
            {filteredConstituencies.length > 0 && (
              <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mb-8 shadow-xl">
                <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-6">
                  <div className="w-1 h-8 bg-gradient-to-b from-[#DC2626] to-[#F59E0B] rounded-full" />
                  National Assembly — {totalSeats} {totalSeats === 1 ? 'constituency' : 'constituencies'}{crumbs.length ? ` in ${sel[crumbs[crumbs.length - 1]]}` : ''}
                </h2>

                <div className="flex h-6 rounded-lg overflow-hidden mb-3">
                  {filteredSeats.map(p => (
                    <div key={p.party} title={`${p.party}: ${p.seats}`} style={{ width: `${(p.seats / totalSeats) * 100}%`, background: partyColor(p.party, partyOrder) }} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 mb-8 text-sm">
                  {filteredSeats.map(p => (
                    <span key={p.party} className="flex items-center gap-1.5 text-foreground">
                      <span className="w-3 h-3 rounded-sm" style={{ background: partyColor(p.party, partyOrder) }} />
                      {p.party} <strong>{p.seats}</strong>
                    </span>
                  ))}
                </div>

                <div className="relative mb-4">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search constituency, district, candidate or party…"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm" />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-muted-foreground border-b border-border">
                      <th className="py-2 pr-4">Constituency</th><th className="py-2 pr-4 hidden md:table-cell">Province</th>
                      <th className="py-2 pr-4">Elected MP</th><th className="py-2 pr-4">Party</th><th className="py-2 pr-2 text-right">Margin</th><th className="w-6" />
                    </tr></thead>
                    <tbody>
                      {filteredConstituencies.map(c => {
                        const k = `${c.province}|${c.constituency}`;
                        const isOpen = open === k;
                        return (
                          <Fragment key={k}>
                            <tr onClick={() => setOpen(isOpen ? null : k)} className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                              <td className="py-2 pr-4 text-foreground font-medium">{c.constituency}</td>
                              <td className="py-2 pr-4 text-muted-foreground hidden md:table-cell">{c.province}</td>
                              <td className="py-2 pr-4 text-foreground">{c.winner.candidate}</td>
                              <td className="py-2 pr-4"><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: partyColor(c.winner.party, partyOrder) }} />{c.winner.party}</td>
                              <td className="py-2 pr-2 text-right text-foreground">{c.unopposed ? 'Unopposed' : c.margin != null ? fmt(c.margin) : '—'}</td>
                              <td className="text-muted-foreground">{isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</td>
                            </tr>
                            {isOpen && (
                              <tr className="bg-muted/30">
                                <td colSpan={6} className="px-4 py-4"><ResultBars results={c.candidates} order={partyOrder} /></td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                  {filteredConstituencies.length === 0 && <p className="text-center text-muted-foreground py-6">No constituencies match your search.</p>}
                </div>
              </div>
            )}

            {data.notes && (
              <div className="bg-muted border border-border rounded-lg p-6">
                <h3 className="font-semibold text-foreground mb-2">Notes</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-line">{data.notes}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export { PastElectionPage };
