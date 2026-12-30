import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Search, ChevronDown, ChevronUp, ExternalLink, Landmark, Building2, Users, Vote } from 'lucide-react';
import { PastPresidentialBoard, useCandidateMapper } from '../components/PastPresidentialBoard';
import { pastElectionsApi, type PastElectionDetail, type PastCandidateResult } from '../lib/api';
import { KNOWN_ZAMBIAN_ELECTIONS, electionId } from '../data/pastElections';

const fmt = (n: number) => n.toLocaleString('en-US');

/** A previous election: the presidential board (same layout as 2026) plus National Assembly results. */
export default function PastElectionPage() {
  const { id = '' } = useParams();
  const toCandidate = useCandidateMapper();
  const [data, setData] = useState<PastElectionDetail | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [province, setProvince] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    setData(null); setError('');
    pastElectionsApi.get(id)
      .then(({ election }) => setData(election))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load results'));
  }, [id]);

  const known = KNOWN_ZAMBIAN_ELECTIONS.find(k => electionId(k.year, k.type) === id);
  const colorOf = (party: string) => toCandidate({ candidate: '', party, votes: 0 } as PastCandidateResult).partyColor;

  const provinces = useMemo(() => [...new Set((data?.constituencies || []).map(c => c.province).filter(Boolean))].sort(), [data]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.constituencies || []).filter(c =>
      (!province || c.province === province) &&
      (!q || [c.constituency, c.district, c.province, c.winner.candidate, c.winner.party].some(x => x.toLowerCase().includes(q))));
  }, [data, search, province]);
  const seats = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach(c => m.set(c.winner.party, (m.get(c.winner.party) || 0) + 1));
    return [...m.entries()].map(([party, n]) => ({ party, seats: n })).sort((a, b) => b.seats - a.seats);
  }, [rows]);
  const totalSeats = seats.reduce((s, p) => s + p.seats, 0);

  return (
    <div className="min-h-screen bg-background">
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

        {data && (
          <>
            {/* Every race uploaded for this election — each opens in its 2026-style results page */}
            <div className="mb-6 flex flex-wrap gap-2">
              {[
                { show: data.presidential.length > 0, to: `/results/presidential?election=${id}`, label: 'Presidential', icon: Vote, color: '#007F3D' },
                { show: data.constituencies.length > 0, to: `/results/parliament?election=${id}`, label: 'Members of Parliament', icon: Landmark, color: '#DC2626' },
                { show: !!data.hasMayoral, to: `/results/mayoral?election=${id}`, label: 'Mayors & Council Chairpersons', icon: Building2, color: '#0ea5e9' },
                { show: !!data.hasCouncillor, to: `/results/councillor?election=${id}`, label: 'Ward Councillors', icon: Users, color: '#F59E0B' },
              ].filter(x => x.show).map(x => (
                <Link key={x.label} to={x.to} className="flex items-center gap-2 px-4 py-2 rounded-full border-2 text-sm font-semibold hover:bg-muted transition-colors" style={{ borderColor: x.color, color: x.color }}>
                  <x.icon className="w-4 h-4" /> {data.year} {x.label}
                </Link>
              ))}
            </div>

            {data.presidential.length > 0 && <PastPresidentialBoard electionId={id} />}

            {data.constituencies.length > 0 && (
              <div className="mt-10 bg-card border border-border rounded-2xl p-6">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2 mb-5">
                  <div className="w-1 h-6 bg-gradient-to-b from-[#DC2626] to-[#F59E0B] rounded-full" />
                  {data.year} National Assembly: {totalSeats} {totalSeats === 1 ? 'constituency' : 'constituencies'}{province ? ` in ${province}` : ''}
                </h2>
                <div className="flex h-6 rounded-lg overflow-hidden mb-3">
                  {seats.map(p => <div key={p.party} title={`${p.party}: ${p.seats}`} style={{ width: `${(p.seats / totalSeats) * 100}%`, background: colorOf(p.party) }} />)}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 mb-6 text-sm">
                  {seats.map(p => (
                    <span key={p.party} className="flex items-center gap-1.5 text-foreground">
                      <span className="w-3 h-3 rounded-sm" style={{ background: colorOf(p.party) }} />{p.party} <strong>{p.seats}</strong>
                    </span>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mb-4">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search constituency, district, candidate or party…"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm" />
                  </div>
                  <select value={province} onChange={e => setProvince(e.target.value)}
                    className="px-3 py-2 bg-input-background border border-border rounded-lg text-foreground text-sm">
                    <option value="">All Provinces</option>
                    {provinces.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-muted-foreground border-b border-border">
                      <th className="py-2 pr-4">Constituency</th><th className="py-2 pr-4 hidden md:table-cell">Province</th>
                      <th className="py-2 pr-4">Elected MP</th><th className="py-2 pr-4">Party</th><th className="py-2 pr-2 text-right">Margin</th><th className="w-6" />
                    </tr></thead>
                    <tbody>
                      {rows.map(c => {
                        const k = `${c.province}|${c.constituency}`;
                        const isOpen = open === k;
                        const total = c.candidates.reduce((s, x) => s + x.votes, 0);
                        return (
                          <Fragment key={k}>
                            <tr onClick={() => setOpen(isOpen ? null : k)} className="border-b border-border/60 cursor-pointer hover:bg-muted/50">
                              <td className="py-2 pr-4 text-foreground font-medium">{c.constituency}</td>
                              <td className="py-2 pr-4 text-muted-foreground hidden md:table-cell">{c.province}</td>
                              <td className="py-2 pr-4 text-foreground">{c.winner.candidate}</td>
                              <td className="py-2 pr-4"><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(c.winner.party) }} />{c.winner.party}</td>
                              <td className="py-2 pr-2 text-right text-foreground">{c.unopposed ? 'Unopposed' : c.margin != null ? fmt(c.margin) : 'N/A'}</td>
                              <td className="text-muted-foreground">{isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</td>
                            </tr>
                            {isOpen && (
                              <tr className="bg-muted/30"><td colSpan={6} className="px-4 py-4 space-y-2">
                                {c.candidates.map(x => (
                                  <div key={x.candidate + x.party} className="flex items-center gap-2 text-sm">
                                    <span className="w-3 h-3 rounded-full" style={{ background: colorOf(x.party) }} />
                                    <span className="flex-1 text-foreground">{x.candidate} <span className="text-muted-foreground">· {x.party}</span></span>
                                    <span className="font-semibold text-foreground">{fmt(x.votes)}</span>
                                    <span className="text-muted-foreground w-14 text-right">{total ? ((x.votes / total) * 100).toFixed(1) : '0.0'}%</span>
                                  </div>
                                ))}
                              </td></tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                  {rows.length === 0 && <p className="text-center text-muted-foreground py-6">No constituencies match your search.</p>}
                </div>
              </div>
            )}

            {(data.notes || data.sourceUrl) && (
              <div className="mt-8 bg-muted border border-border rounded-lg p-6">
                {data.notes && <p className="text-sm text-muted-foreground whitespace-pre-line">{data.notes}</p>}
                {data.sourceUrl && (
                  <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-[#007F3D] hover:underline mt-2">
                    Source document <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </>
        )}
        {!error && !data && <p className="text-center text-muted-foreground py-20">Loading results…</p>}
      </div>
    </div>
  );
}

export { PastElectionPage };
