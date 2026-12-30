import { useEffect, useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { ShieldCheck, History, Award, MapPin, ChevronRight, Search, Download } from 'lucide-react';
import { CandidateCard } from './CandidateCard';
import { CandidateCardCompact } from './CandidateCardCompact';
import { PastDrillDownFilters, useCandidateMapper, LEVELS, LEVEL_LABEL, LEVEL_PLURAL } from './PastPresidentialBoard';
import { pastElectionsApi, type PastRace, type PastRaceDrill, type PastLevel } from '../lib/api';

const fmt = (n: number) => n.toLocaleString('en-US');

/** Each race keeps the look of its 2026 results page. */
const STYLE: Record<PastRace, {
  status: string; title: string; subtitle: string; gradient: string; accent: string; accentDark: string;
  seatWord: string; seatPlural: string; officeShort: string;
}> = {
  parliamentary: {
    status: 'Parliament', title: 'National Assembly Elections', subtitle: 'Member of Parliament results by constituency',
    gradient: 'from-[#DC2626] to-[#B91C1C]', accent: '#007F3D', accentDark: '#007F3D',
    seatWord: 'constituency', seatPlural: 'constituencies', officeShort: 'MP',
  },
  mayoral: {
    status: 'Mayoral', title: 'Mayoral & Council Chairperson Elections', subtitle: 'City and district council leadership results',
    gradient: 'from-[#007F3D] to-[#007F3D]', accent: '#0ea5e9', accentDark: '#0369a1',
    seatWord: 'council', seatPlural: 'councils', officeShort: 'Mayor / Chairperson',
  },
  councillor: {
    status: 'Councillor', title: 'Ward Councillor Elections', subtitle: 'Local government representative results by ward',
    gradient: 'from-[#F59E0B] to-[#D97706]', accent: '#F59E0B', accentDark: '#b45309',
    seatWord: 'ward', seatPlural: 'wards', officeShort: 'Councillor',
  },
};

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * Results board for a previous election's MP, Mayoral or Councillor race —
 * same building blocks as the 2026 page for that race: status header, title,
 * stats, the seat's candidate cards (Top 4 / full list + vote distribution,
 * or the "Elected Unopposed" panel), and the location filters.
 */
export function PastSeatBoard({ electionId, race }: { electionId: string; race: PastRace }) {
  const st = STYLE[race];
  const toCandidate = useCandidateMapper();
  const [sel, setSel] = useState<Partial<Record<PastLevel, string>>>({});
  const [drill, setDrill] = useState<PastRaceDrill | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { setSel({}); setDrill(null); setError(''); }, [electionId, race]);
  useEffect(() => {
    setLoading(true);
    pastElectionsApi.race(electionId, race, sel)
      .then(d => { setDrill(d); setError(''); })
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load results'))
      .finally(() => setLoading(false));
  }, [electionId, race, sel]);
  useEffect(() => { setSearch(''); setShowAll(false); }, [sel]);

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

  const colorOf = (party: string) => toCandidate({ candidate: '', party, votes: 0 }).partyColor;
  const seatList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (drill?.seats || []).filter(s => !q || [s.name, ...s.path, s.winner?.candidate || '', s.winner?.party || ''].some(x => x.toLowerCase().includes(q)));
  }, [drill, search]);

  if (error) {
    return (
      <div className="text-center py-12 px-6 rounded-xl border border-dashed border-border bg-muted/30">
        <p className="text-foreground font-semibold mb-1">Results not available</p>
        <p className="text-sm text-muted-foreground">These results have not been published yet. Please check back soon.</p>
      </div>
    );
  }
  if (!drill) return <p className="text-center text-muted-foreground py-20">Loading results…</p>;

  const crumbs = LEVELS.filter(l => sel[l]);
  const seat = drill.seat;
  const r = seat?.result;
  const sorted = (r?.candidates || []).map(c => ({ candidate: toCandidate(c), votes: c.votes }));
  const base = r ? (r.totalCast || r.validVotes) : 0;
  const parentLabel = crumbs.length > 1 ? sel[crumbs[crumbs.length - 2]] : '';
  const scopeName = drill.scope.level === 'national' ? 'Zambia' : drill.scope.name;
  const totalSeats = drill.totals?.seats || 0;
  const tallyTotal = (drill.tally || []).reduce((s, t) => s + t.seats, 0);

  const exportCsv = () => {
    const rows: (string | number)[][] = [[`${drill.title}: ${st.title}, ${seat ? seat.name : scopeName}`], []];
    if (seat && r) {
      rows.push(['Candidate', 'Party', 'Votes', '%']);
      r.candidates.forEach(c => rows.push([c.candidate, c.party, c.votes, (c.pct ?? 0).toFixed(2)]));
    } else {
      rows.push([st.seatWord[0].toUpperCase() + st.seatWord.slice(1), 'Location', `Elected ${st.officeShort}`, 'Party', '%', 'Margin']);
      (drill.seats || []).forEach(s => rows.push([s.name, s.path.join(' / '), s.winner?.candidate || '', s.winner?.party || '', s.winner ? (s.winner.pct ?? 0).toFixed(2) : '', s.unopposed ? 'Unopposed' : s.margin ?? '']));
    }
    rows.push([], ['Source: Electoral Commission of Zambia']);
    downloadCsv(`${drill.id}-${race}-${(seat ? seat.name : scopeName).replace(/\s+/g, '-').toLowerCase()}.csv`, rows);
  };

  return (
    <div>
      {/* Header bar — same design as the 2026 results status bar */}
      <div className="mb-6 rounded-2xl overflow-hidden border-2 border-border bg-gradient-to-br from-card via-card to-card/80 shadow-lg">
        <div className="px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Zambia</span>
              <span className="text-sm font-bold text-foreground">Elections {drill.year}</span>
              <span className="text-xs text-muted-foreground">· {st.status}</span>
            </div>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
              <span className="font-semibold text-foreground">Official Results</span>
              , as declared by the Electoral Commission of Zambia
              {drill.date ? <> · polling day {new Date(drill.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</> : null}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-2 self-start md:self-auto">
            <History className="w-3.5 h-3.5 text-[#007F3D]" />
            <span className="text-xs font-bold tracking-wide text-foreground">CONCLUDED ELECTION</span>
          </div>
        </div>
      </div>

      <div className="mb-8">
        <h1 className={`text-3xl font-bold bg-gradient-to-r ${st.gradient} bg-clip-text text-transparent mb-2`}>{st.title} {drill.year}</h1>
        <p className="text-muted-foreground">{st.subtitle}</p>
      </div>

      {/* Breadcrumb */}
      {crumbs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm mb-4">
          <MapPin className="w-4 h-4" style={{ color: st.accent }} />
          <button onClick={() => setSel({})} className="hover:underline" style={{ color: st.accent }}>Zambia</button>
          {crumbs.map((l, i) => (
            <span key={l} className="flex items-center gap-1.5">
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
              {i === crumbs.length - 1
                ? <span className="text-foreground font-medium">{sel[l]}</span>
                : <button onClick={() => changeLevel(LEVELS[LEVELS.indexOf(l) + 1], '')} className="hover:underline" style={{ color: st.accent }}>{sel[l]}</button>}
            </span>
          ))}
        </div>
      )}

      <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
        {/* ── A seat is selected: same layout as the 2026 seat card ── */}
        {seat && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
              {[
                ['Registered Voters', r?.registered ? fmt(r.registered) : seat.voters ? fmt(seat.voters) : 'N/A'],
                ['Votes Cast', r?.totalCast ? fmt(r.totalCast) : 'N/A'],
                ['Voter Turnout', r?.turnoutPct != null ? `${r.turnoutPct.toFixed(1)}%` : 'N/A'],
                ['Rejected Ballots', r?.rejected != null ? fmt(r.rejected) : 'N/A'],
              ].map(([t, v]) => (
                <div key={t} className="bg-card border border-border rounded-lg p-6">
                  <p className="text-sm text-muted-foreground mb-1">{t}</p>
                  <p className="text-3xl font-semibold text-foreground">{v}</p>
                </div>
              ))}
            </div>

            <div className="bg-card border border-border rounded-lg p-6">
              <div className="mb-4">
                <h2 className="text-xl font-bold text-foreground">{seat.name}</h2>
                <p className="text-sm text-muted-foreground">{parentLabel ? `${parentLabel} · ` : ''}{LEVEL_LABEL[drill.seatLevel]}</p>
              </div>

              {!r ? (
                <div className="text-center py-10 rounded-xl border border-dashed border-border bg-muted/30">
                  <p className="text-foreground font-semibold mb-1">No results uploaded</p>
                  <p className="text-sm text-muted-foreground">{st.officeShort} results for {seat.name} in {drill.year} have not been uploaded yet.</p>
                </div>
              ) : r.unopposed && r.winner ? (
                <div className="rounded-2xl border-2 p-8 text-center" style={{ borderColor: st.accent, background: `linear-gradient(135deg, ${st.accent} 0%, ${st.accentDark} 100%)` }}>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold uppercase tracking-wide mb-4">
                    <Award className="w-3.5 h-3.5" /> Elected Unopposed
                  </div>
                  <div className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center text-white text-2xl font-bold border-4 border-white/40" style={{ backgroundColor: colorOf(r.winner.party) }}>
                    {r.winner.candidate.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <h3 className="text-2xl font-extrabold text-white mb-1">{r.winner.candidate}</h3>
                  <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-white text-sm font-semibold mb-3">{r.winner.party}</span>
                  <p className="text-white/90 text-sm max-w-md mx-auto">
                    Only one candidate was validly nominated for {st.officeShort} of {seat.name}, so no poll was held. {r.winner.candidate} was declared duly elected unopposed.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-foreground">{showAll ? 'All Candidates' : 'Top 4 Candidates'}</p>
                    {sorted.length > 4 && (
                      <button onClick={() => setShowAll(v => !v)} className="text-xs px-3 py-1 rounded-full border transition-colors"
                        style={{ borderColor: st.accent, color: showAll ? '#fff' : st.accent, background: showAll ? st.accent : 'transparent' }}>
                        {showAll ? 'Show Top 4' : 'View Full Results'}
                      </button>
                    )}
                  </div>
                  {!showAll ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {sorted.slice(0, 4).map((c, i) => (
                          <CandidateCardCompact key={c.candidate.id + i} candidate={c.candidate} votes={c.votes} totalVotes={base} isLeading={i === 0} />
                        ))}
                      </div>
                      {sorted.length > 4 && (
                        <button onClick={() => setShowAll(true)} className="w-full py-3 rounded-xl border-2 border-dashed text-sm font-semibold" style={{ borderColor: st.accent, color: st.accent }}>
                          View Full Results: {sorted.length - 4} more candidate{sorted.length - 4 !== 1 ? 's' : ''}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      <div className="lg:col-span-2 space-y-3">
                        {sorted.map((c, i) => (
                          <CandidateCard key={c.candidate.id + i} candidate={c.candidate} votes={c.votes} totalVotes={base} rank={i + 1} isLeading={i === 0} />
                        ))}
                      </div>
                      <div className="lg:col-span-1">
                        <div className="bg-gradient-to-br from-card to-card/80 border border-border rounded-xl p-4">
                          <h3 className="text-sm font-bold text-foreground mb-4">Vote Distribution</h3>
                          <ResponsiveContainer width="100%" height={200}>
                            <PieChart>
                              <Pie data={sorted.map(c => ({ name: c.candidate.id, label: c.candidate.party, value: c.votes, color: c.candidate.partyColor }))}
                                cx="50%" cy="50%" labelLine={false} label={({ percent }) => percent > 0 ? `${(percent * 100).toFixed(0)}%` : ''}
                                outerRadius={60} dataKey="value" nameKey="name">
                                {sorted.map(c => <Cell key={c.candidate.id} fill={c.candidate.partyColor} />)}
                              </Pie>
                              <Tooltip formatter={(value, name) => [Number(value).toLocaleString(), sorted.find(c => c.candidate.id === name)?.candidate.party ?? name]} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="mt-4 pt-4 border-t border-border text-center">
                            <p className="text-xs text-muted-foreground">Total Valid Votes</p>
                            <p className="text-lg font-bold text-foreground">{fmt(r.validVotes)}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {r && (
                <div className="mt-4 pt-4 border-t border-border">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div><span className="text-muted-foreground">Elected:</span><span className="ml-2 font-semibold">{r.winner?.candidate} ({r.winner?.party})</span></div>
                    <div><span className="text-muted-foreground">Margin:</span><span className="ml-2 font-semibold">{r.unopposed ? 'Unopposed' : r.margin != null ? fmt(r.margin) : 'N/A'}</span></div>
                    <div><span className="text-muted-foreground">Valid votes:</span><span className="ml-2 font-semibold">{fmt(r.validVotes)}</span></div>
                    <div><span className="text-muted-foreground">Turnout:</span><span className="ml-2 font-semibold">{r.turnoutPct != null ? `${r.turnoutPct.toFixed(1)}%` : 'N/A'}</span></div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ── Above the seat level: seats won by party + where ── */}
        {!seat && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-card border border-border rounded-lg p-6">
                <p className="text-sm text-muted-foreground mb-1">{st.seatPlural[0].toUpperCase() + st.seatPlural.slice(1)} in {scopeName}</p>
                <p className="text-3xl font-semibold text-foreground">{fmt(totalSeats)}</p>
              </div>
              <div className="bg-card border border-border rounded-lg p-6">
                <p className="text-sm text-muted-foreground mb-1">Results uploaded</p>
                <p className="text-3xl font-semibold text-foreground">{fmt(drill.totals?.declared || 0)}</p>
              </div>
              <div className="bg-card border border-border rounded-lg p-6">
                <p className="text-sm text-muted-foreground mb-1">Most {st.seatPlural} won</p>
                <p className="text-3xl font-semibold text-foreground">{drill.tally?.[0] ? `${drill.tally[0].party} · ${drill.tally[0].seats}` : 'N/A'}</p>
              </div>
            </div>

            {tallyTotal > 0 && (
              <div className="bg-card border border-border rounded-lg p-6 mb-6">
                <h2 className="text-lg font-bold text-foreground mb-4">{st.officeShort} seats won by party: {scopeName}</h2>
                <div className="flex h-6 rounded-lg overflow-hidden mb-3">
                  {drill.tally!.map(t => <div key={t.party} title={`${t.party}: ${t.seats}`} style={{ width: `${(t.seats / tallyTotal) * 100}%`, background: colorOf(t.party) }} />)}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {drill.tally!.map(t => (
                    <span key={t.party} className="flex items-center gap-1.5 text-foreground">
                      <span className="w-3 h-3 rounded-sm" style={{ background: colorOf(t.party) }} />{t.party} <strong>{t.seats}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(drill.totals?.declared || 0) === 0 && (
              <div className="text-center py-10 mb-6 rounded-xl border border-dashed border-border bg-muted/30">
                <p className="text-foreground font-semibold mb-1">No {st.officeShort.toLowerCase()} results uploaded{drill.scope.level !== 'national' ? ` for ${scopeName}` : ''}</p>
                <p className="text-sm text-muted-foreground">Select a {LEVEL_LABEL[drill.seatLevel].toLowerCase()} from the filters below, or check back once results are uploaded.</p>
              </div>
            )}
          </>
        )}

        {/* Filters — same panel as the 2026 page */}
        <div className="mb-6 mt-8">
          <PastDrillDownFilters drill={drill} sel={sel} onChange={changeLevel} unavailableLabel="Not needed here" />
        </div>

        {!seat && drill.breakdown && drill.breakdown.length > 0 && drill.childLevel && (
          <div className="bg-card border border-border rounded-2xl p-6 mb-6">
            <h2 className="text-lg font-bold text-foreground mb-4">By {LEVEL_LABEL[drill.childLevel]}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-muted-foreground border-b border-border">
                  <th className="py-2 pr-4">{LEVEL_LABEL[drill.childLevel]}</th>
                  <th className="py-2 pr-4 text-right">{st.seatPlural[0].toUpperCase() + st.seatPlural.slice(1)}</th>
                  <th className="py-2 pr-4 text-right">Results</th>
                  <th className="py-2 pr-4">Most seats</th>
                  <th className="w-6" />
                </tr></thead>
                <tbody>
                  {drill.breakdown.map(b => (
                    <tr key={b.name} onClick={() => changeLevel(drill.childLevel!, b.name)} className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                      <td className="py-2 pr-4 text-foreground font-medium">{b.name}</td>
                      <td className="py-2 pr-4 text-right text-foreground">{b.seats}</td>
                      <td className="py-2 pr-4 text-right text-foreground">{b.declared}</td>
                      <td className="py-2 pr-4 text-foreground">
                        {b.leading ? <><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(b.leading.party) }} />{b.leading.party} · {b.leading.seats}</> : <span className="text-muted-foreground text-xs">N/A</span>}
                      </td>
                      <td className="text-muted-foreground"><ChevronRight className="w-4 h-4" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!seat && drill.seats && drill.seats.length > 0 && (
          <div className="bg-card border border-border rounded-2xl p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-foreground">
                {st.seatPlural[0].toUpperCase() + st.seatPlural.slice(1)} in {scopeName} <span className="text-sm font-normal text-muted-foreground">· click one to see all candidates</span>
              </h2>
              {drill.seats.length > 8 && (
                <div className="relative sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${st.seatPlural}, candidate or party…`}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm" />
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-muted-foreground border-b border-border">
                  <th className="py-2 pr-4">{LEVEL_LABEL[drill.seatLevel]}</th>
                  <th className="py-2 pr-4 hidden md:table-cell">Location</th>
                  <th className="py-2 pr-4">Elected {st.officeShort}</th>
                  <th className="py-2 pr-4 text-right">Share</th>
                  <th className="py-2 pr-2 text-right hidden sm:table-cell">Margin</th>
                  <th className="w-6" />
                </tr></thead>
                <tbody>
                  {seatList.map(s => (
                    <tr key={s.path.join('|') + s.name} onClick={() => setSel(s.sel)} className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                      <td className="py-2 pr-4 text-foreground font-medium">{s.name}</td>
                      <td className="py-2 pr-4 text-muted-foreground hidden md:table-cell">{s.path.join(' › ')}</td>
                      <td className="py-2 pr-4 text-foreground">
                        {s.winner ? <><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(s.winner.party) }} />{s.winner.candidate} <span className="text-muted-foreground">· {s.winner.party}</span></> : <span className="text-muted-foreground text-xs">No results uploaded</span>}
                      </td>
                      <td className="py-2 pr-4 text-right text-foreground">{s.winner ? (s.unopposed ? 'N/A' : `${(s.winner.pct ?? 0).toFixed(1)}%`) : 'N/A'}</td>
                      <td className="py-2 pr-2 text-right text-foreground hidden sm:table-cell">{s.unopposed ? 'Unopposed' : s.margin != null ? fmt(s.margin) : 'N/A'}</td>
                      <td className="text-muted-foreground"><ChevronRight className="w-4 h-4" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {seatList.length === 0 && <p className="text-center text-muted-foreground py-6">Nothing matches your search.</p>}
            </div>
          </div>
        )}

        {!seat && drill.seats === null && (
          <p className="text-sm text-muted-foreground text-center mb-6">
            There are {fmt(totalSeats)} {st.seatPlural} in {scopeName}. Choose a province or district above to list them.
          </p>
        )}
      </div>

      <div className="mt-10 pt-6 border-t border-border flex flex-col items-center gap-3">
        <button onClick={exportCsv} className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 font-semibold text-sm transition-colors"
          style={{ borderColor: st.accent, color: st.accent }}>
          <Download className="w-4 h-4" /> Download results (Excel / CSV)
        </button>
      </div>
    </div>
  );
}

export { LEVEL_PLURAL };
