import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Users, Vote, FileX, TrendingUp, ExternalLink, Search, Trophy, ChevronDown, ChevronUp } from 'lucide-react';
import { MovingStars } from '../components/MovingStars';
import { StatCard } from '../components/StatCard';
import { pastElectionsApi, type PastElectionDetail, type PastCandidateResult } from '../lib/api';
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

export default function PastElectionPage() {
  const { id = '' } = useParams();
  const [data, setData] = useState<PastElectionDetail | null>(null);
  const [error, setError] = useState('');
  const [province, setProvince] = useState('ALL');
  const [search, setSearch] = useState('');
  const [seatProvince, setSeatProvince] = useState('ALL');
  const [open, setOpen] = useState<string | null>(null);
  const [pcSearch, setPcSearch] = useState('');
  const [pcProvince, setPcProvince] = useState('ALL');
  const [pcOpen, setPcOpen] = useState<string | null>(null);

  useEffect(() => {
    setData(null); setError('');
    pastElectionsApi.get(id)
      .then(({ election }) => setData(election))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load results'));
  }, [id]);

  const known = KNOWN_ZAMBIAN_ELECTIONS.find(k => electionId(k.year, k.type) === id);

  // Stable colour per party across every chart on the page.
  const partyOrder = useMemo(() => {
    if (!data) return [];
    const seen: string[] = [];
    [...data.presidential.map(r => r.party), ...data.partySeats.map(p => p.party)].forEach(p => { if (!seen.includes(p)) seen.push(p); });
    return seen;
  }, [data]);

  const provinces = useMemo(() => [...new Set((data?.constituencies || []).map(c => c.province).filter(Boolean))].sort(), [data]);

  const filteredConstituencies = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.constituencies.filter(c =>
      (seatProvince === 'ALL' || c.province === seatProvince) &&
      (!q || [c.constituency, c.district, c.province, c.winner.candidate, c.winner.party].some(x => x.toLowerCase().includes(q)))
    );
  }, [data, search, seatProvince]);

  const presConstituencies = useMemo(() => {
    if (!data) return [];
    const q = pcSearch.trim().toLowerCase();
    return data.presidentialByConstituency.filter(c =>
      (pcProvince === 'ALL' || c.province === pcProvince) &&
      (!q || [c.constituency, c.district, c.province, c.results[0]?.candidate || '', c.results[0]?.party || ''].some(x => x.toLowerCase().includes(q)))
    );
  }, [data, pcSearch, pcProvince]);
  const pcProvinces = useMemo(() => [...new Set((data?.presidentialByConstituency || []).map(c => c.province).filter(Boolean))].sort(), [data]);
  const pcHasTurnout = (data?.presidentialByConstituency || []).some(c => c.turnoutPct != null);
  // How many constituencies each candidate won — shown above the table.
  const pcWins = useMemo(() => {
    const m = new Map<string, { candidate: string; party: string; won: number }>();
    for (const c of presConstituencies) {
      const w = c.results[0]; if (!w) continue;
      const k = `${w.candidate}|${w.party}`;
      const cur = m.get(k) || { candidate: w.candidate, party: w.party, won: 0 };
      cur.won += 1; m.set(k, cur);
    }
    return [...m.values()].sort((a, b) => b.won - a.won);
  }, [presConstituencies]);

  const totalSeats = data?.partySeats.reduce((s, p) => s + p.seats, 0) || 0;
  const presResults = province === 'ALL' ? data?.presidential || [] : data?.presidentialByProvince.find(p => p.province === province)?.results || [];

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

            {/* Summary */}
            {(data.summary.registeredVoters > 0 || data.summary.totalVotesCast > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard title="Registered Voters" value={fmt(data.summary.registeredVoters)} icon={Users} color="primary" />
                <StatCard title="Votes Cast" value={fmt(data.summary.totalVotesCast)} icon={Vote} color="success" />
                <StatCard title="Voter Turnout" value={data.summary.turnoutPct != null ? `${data.summary.turnoutPct.toFixed(1)}%` : '—'} icon={TrendingUp} color="warning" />
                <StatCard title="Rejected Ballots" value={fmt(data.summary.rejectedBallots)} icon={FileX} color="danger" />
              </div>
            )}

            {/* Presidential */}
            {data.presidential.length > 0 && (
              <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mb-8 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                    <div className="w-1 h-8 bg-gradient-to-b from-[#198754] to-[#DC2626] rounded-full" />
                    Presidential Results
                  </h2>
                  {data.presidentialByProvince.length > 0 && (
                    <select value={province} onChange={e => setProvince(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm">
                      <option value="ALL">National</option>
                      {data.presidentialByProvince.map(p => <option key={p.province} value={p.province}>{p.province}</option>)}
                    </select>
                  )}
                </div>
                <ResultBars results={presResults} order={partyOrder} />
                <p className="text-xs text-muted-foreground mt-4">
                  Percentages are of total votes cast (including rejected ballots), as published by the Electoral Commission of Zambia.
                </p>

                {province === 'ALL' && data.presidentialByProvince.length > 0 && (
                  <div className="mt-8 overflow-x-auto">
                    <h3 className="font-semibold text-foreground mb-3">Winner by province</h3>
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-muted-foreground border-b border-border">
                        <th className="py-2 pr-4">Province</th><th className="py-2 pr-4">Leading candidate</th><th className="py-2 pr-4">Party</th><th className="py-2 text-right">Share</th>
                      </tr></thead>
                      <tbody>
                        {data.presidentialByProvince.map(p => {
                          const w = p.results[0];
                          return w ? (
                            <tr key={p.province} className="border-b border-border/60">
                              <td className="py-2 pr-4 text-foreground">{p.province}</td>
                              <td className="py-2 pr-4 text-foreground font-medium">{w.candidate}</td>
                              <td className="py-2 pr-4"><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: partyColor(w.party, partyOrder) }} />{w.party}</td>
                              <td className="py-2 text-right text-foreground">{(w.pct ?? 0).toFixed(1)}%</td>
                            </tr>
                          ) : null;
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}


            {/* Presidential — per constituency */}
            {data.presidentialByConstituency.length > 0 && (
              <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mb-8 shadow-xl">
                <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-1">
                  <div className="w-1 h-8 bg-gradient-to-b from-[#198754] to-[#F59E0B] rounded-full" />
                  Presidential Results by Constituency
                </h2>
                <p className="text-sm text-muted-foreground ml-3 mb-5">
                  {data.presidentialByConstituency.length} constituencies · tap a constituency to see every candidate
                </p>

                <div className="flex flex-col sm:flex-row gap-3 mb-4">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input value={pcSearch} onChange={e => setPcSearch(e.target.value)} placeholder="Search constituency, province or candidate…"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm" />
                  </div>
                  {pcProvinces.length > 0 && (
                    <select value={pcProvince} onChange={e => setPcProvince(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm">
                      <option value="ALL">All provinces</option>
                      {pcProvinces.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  )}
                </div>

                {pcWins.length > 0 && (
                  <div className="flex flex-wrap gap-x-5 gap-y-2 mb-4 text-sm">
                    {pcWins.map(w => (
                      <span key={w.candidate + w.party} className="flex items-center gap-1.5 text-foreground">
                        <span className="w-3 h-3 rounded-sm" style={{ background: partyColor(w.party, partyOrder) }} />
                        {w.candidate} won <strong>{w.won}</strong>
                      </span>
                    ))}
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-muted-foreground border-b border-border">
                      <th className="py-2 pr-4">Constituency</th>
                      <th className="py-2 pr-4 hidden md:table-cell">Province</th>
                      <th className="py-2 pr-4">Winner</th>
                      <th className="py-2 pr-4 text-right">Share</th>
                      <th className="py-2 pr-4 text-right hidden sm:table-cell">Margin</th>
                      {pcHasTurnout && <th className="py-2 pr-2 text-right hidden sm:table-cell">Turnout</th>}
                      <th className="w-6" />
                    </tr></thead>
                    <tbody>
                      {presConstituencies.map(c => {
                        const k = `${c.province}|${c.constituency}`;
                        const isOpen = pcOpen === k;
                        const w = c.results[0];
                        return (
                          <Fragment key={k}>
                            <tr onClick={() => setPcOpen(isOpen ? null : k)} className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                              <td className="py-2 pr-4 text-foreground font-medium">{c.constituency}</td>
                              <td className="py-2 pr-4 text-muted-foreground hidden md:table-cell">{c.province}</td>
                              <td className="py-2 pr-4 text-foreground">
                                <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: partyColor(w?.party || '', partyOrder) }} />
                                {w?.candidate} <span className="text-muted-foreground">· {w?.party}</span>
                              </td>
                              <td className="py-2 pr-4 text-right text-foreground">{(w?.pct ?? 0).toFixed(1)}%</td>
                              <td className="py-2 pr-4 text-right text-foreground hidden sm:table-cell">{c.margin != null ? fmt(c.margin) : '—'}</td>
                              {pcHasTurnout && <td className="py-2 pr-2 text-right text-foreground hidden sm:table-cell">{c.turnoutPct != null ? `${c.turnoutPct.toFixed(1)}%` : '—'}</td>}
                              <td className="text-muted-foreground">{isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</td>
                            </tr>
                            {isOpen && (
                              <tr className="bg-muted/30">
                                <td colSpan={pcHasTurnout ? 7 : 6} className="px-4 py-4">
                                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground mb-4">
                                    <span>Valid votes: <strong className="text-foreground">{fmt(c.validVotes)}</strong></span>
                                    {c.rejected != null && <span>Rejected: <strong className="text-foreground">{fmt(c.rejected)}</strong></span>}
                                    {c.registered != null && <span>Registered voters: <strong className="text-foreground">{fmt(c.registered)}</strong></span>}
                                    {c.turnoutPct != null && <span>Turnout: <strong className="text-foreground">{c.turnoutPct.toFixed(2)}%</strong></span>}
                                  </div>
                                  <ResultBars results={c.results} order={partyOrder} />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                  {presConstituencies.length === 0 && <p className="text-center text-muted-foreground py-6">No constituencies match your search.</p>}
                </div>
              </div>
            )}

            {/* Parliamentary */}
            {data.constituencies.length > 0 && (
              <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mb-8 shadow-xl">
                <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-6">
                  <div className="w-1 h-8 bg-gradient-to-b from-[#DC2626] to-[#F59E0B] rounded-full" />
                  National Assembly — {totalSeats} constituencies
                </h2>

                {/* Seats bar */}
                <div className="flex h-6 rounded-lg overflow-hidden mb-3">
                  {data.partySeats.map(p => (
                    <div key={p.party} title={`${p.party}: ${p.seats}`} style={{ width: `${(p.seats / totalSeats) * 100}%`, background: partyColor(p.party, partyOrder) }} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 mb-8 text-sm">
                  {data.partySeats.map(p => (
                    <span key={p.party} className="flex items-center gap-1.5 text-foreground">
                      <span className="w-3 h-3 rounded-sm" style={{ background: partyColor(p.party, partyOrder) }} />
                      {p.party} <strong>{p.seats}</strong>
                    </span>
                  ))}
                </div>

                {/* Constituency table */}
                <div className="flex flex-col sm:flex-row gap-3 mb-4">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search constituency, district, candidate or party…"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm" />
                  </div>
                  {provinces.length > 0 && (
                    <select value={seatProvince} onChange={e => setSeatProvince(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm">
                      <option value="ALL">All provinces</option>
                      {provinces.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  )}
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
                                <td colSpan={6} className="px-4 py-4">
                                  <ResultBars results={c.candidates} order={partyOrder} />
                                </td>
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
