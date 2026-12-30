import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Archive } from 'lucide-react';
import { pastElectionsApi, type PastElectionSummary } from '../lib/api';

export type ResultsRace = 'presidential' | 'parliamentary' | 'mayoral' | 'councillor';

const HAS: Record<ResultsRace, (e: PastElectionSummary) => boolean> = {
  presidential: e => e.hasPresidential,
  parliamentary: e => e.hasParliamentary,
  mayoral: e => !!e.hasMayoral,
  councillor: e => !!e.hasCouncillor,
};

const PROVISIONAL = '2026-provisional';

/**
 * Wraps a 2026 results page with election buttons — "2026 · LIVE" plus every
 * previous election with published results for this race. A past year shows
 * `renderPast(id)` instead of the live page; `?election=2021-general` keeps it
 * linkable. With no published past results, the live page shows on its own.
 */
export function WithPastElections({ race, label, accent = '#007F3D', live, renderPast, officialId }: {
  race: ResultsRace;
  label: string;
  accent?: string;
  live: ReactNode;
  renderPast: (electionId: string) => ReactNode;
  /** Set once the 2026 result is final: this election opens first, and the agents' count moves to its own button. */
  officialId?: string;
}) {
  const [params, setParams] = useSearchParams();
  const param = params.get('election') || '';
  const current = param === PROVISIONAL ? '' : param || officialId || '';
  const [elections, setElections] = useState<PastElectionSummary[]>([]);

  useEffect(() => {
    pastElectionsApi.list()
      .then(({ elections }) => setElections(elections.filter(HAS[race])))
      .catch(() => setElections([]));
  }, [race]);

  const choose = (id: string) => {
    const next = new URLSearchParams(params);
    const value = officialId ? (id === officialId ? '' : id || PROVISIONAL) : id;
    if (value) next.set('election', value); else next.delete('election');
    setParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pill = (active: boolean) => ({
    className: `px-3 py-1.5 rounded-full text-xs font-bold tracking-wide border transition-colors ${active ? 'text-white' : 'border-border text-foreground hover:bg-muted'}`,
    style: active ? { background: accent, borderColor: accent } : undefined,
  });

  return (
    <>
      {elections.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 pt-8 -mb-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3">
            <div className="flex items-center gap-2 text-sm">
              <Archive className="w-4 h-4" style={{ color: accent }} />
              <span className="font-semibold text-foreground">{label}</span>
              <span className="text-muted-foreground hidden sm:inline">· choose an election</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {!officialId && <button onClick={() => choose('')} {...pill(!current)}>2026 · LIVE</button>}
              {elections.map(e => (
                <button key={e.id} onClick={() => choose(e.id)} title={e.title} {...pill(current === e.id)}>
                  {e.year}{e.type !== 'general' ? ' BY-ELECTION' : ''}
                </button>
              ))}
              {officialId && <button onClick={() => choose('')} title="Figures sent in by our own polling agents. Not complete." {...pill(!current)}>2026 PROVISIONAL</button>}
            </div>
          </div>
        </div>
      )}
      {current ? (
        <div className="min-h-screen bg-background">
          <div className="max-w-7xl mx-auto px-4 py-8">{renderPast(current)}</div>
        </div>
      ) : live}
    </>
  );
}
