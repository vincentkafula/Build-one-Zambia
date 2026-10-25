import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { History, ArrowRight, Clock } from 'lucide-react';
import { pastElectionsApi, type PastElectionSummary } from '../lib/api';
import { KNOWN_ZAMBIAN_ELECTIONS, TYPE_LABELS, electionId } from '../data/pastElections';

/**
 * "Previous Elections" on the results home page. Every known Zambian
 * national election gets a card; cards light up once an admin has uploaded
 * and published that year's results. Extra elections an admin adds (not on
 * the known list) appear too.
 */
export function PreviousElections() {
  const [published, setPublished] = useState<PastElectionSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    pastElectionsApi.list()
      .then(({ elections }) => setPublished(elections))
      .catch(() => setPublished([]))
      .finally(() => setLoaded(true));
  }, []);

  const cards = useMemo(() => {
    const byId = new Map(published.map(e => [e.id, e]));
    const known = KNOWN_ZAMBIAN_ELECTIONS.map(k => ({
      id: electionId(k.year, k.type),
      year: k.year,
      title: k.title,
      era: k.era,
      typeLabel: TYPE_LABELS[k.type],
      data: byId.get(electionId(k.year, k.type)) || null,
    }));
    const knownIds = new Set(known.map(k => k.id));
    const extra = published.filter(e => !knownIds.has(e.id)).map(e => ({
      id: e.id, year: e.year, title: e.title, era: '', typeLabel: TYPE_LABELS[e.type] || e.type, data: e,
    }));
    return [...known, ...extra].sort((a, b) => b.year - a.year || a.id.localeCompare(b.id));
  }, [published]);

  // Show published ones + the most recent slots first; the rest behind "Show all".
  const liveCount = cards.filter(c => c.data).length;
  const visible = showAll ? cards : cards.slice(0, Math.max(8, liveCount));

  return (
    <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-6 md:p-8 mt-8 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground mb-1 flex items-center gap-2">
            <div className="w-1 h-8 bg-gradient-to-b from-[#198754] to-[#F59E0B] rounded-full" />
            <History className="w-6 h-6 text-[#198754]" />
            Previous Elections in Zambia
          </h2>
          <p className="text-sm text-muted-foreground ml-3">
            Official results from past presidential and parliamentary elections
          </p>
        </div>
        {loaded && (
          <span className="text-xs text-muted-foreground">
            {liveCount} of {cards.length} elections available
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {visible.map(c => c.data ? (
          <Link
            key={c.id}
            to={c.data.hasPresidential ? `/results/presidential?election=${c.id}` : `/results/history/${c.id}`}
            className="group relative overflow-hidden rounded-xl p-5 text-white bg-gradient-to-br from-[#198754] to-[#0f5132] hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-10 -mt-10 group-hover:scale-150 transition-transform duration-500" />
            <div className="relative">
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-bold" style={{ fontFamily: 'Oswald, sans-serif' }}>{c.year}</span>
                <span className="text-[10px] uppercase tracking-wider opacity-80">{c.typeLabel}</span>
              </div>
              {c.data.winner ? (
                <div className="mt-3">
                  <p className="text-[11px] uppercase tracking-wider opacity-70">Winner</p>
                  <p className="font-semibold leading-tight">{c.data.winner.candidate}</p>
                  <p className="text-xs opacity-85">{c.data.winner.party} · {c.data.winner.pct.toFixed(2)}%</p>
                </div>
              ) : c.data.topParty ? (
                <div className="mt-3">
                  <p className="text-[11px] uppercase tracking-wider opacity-70">Most seats</p>
                  <p className="font-semibold leading-tight">{c.data.topParty.party}</p>
                  <p className="text-xs opacity-85">{c.data.topParty.seats} seats</p>
                </div>
              ) : (
                <p className="mt-3 text-sm opacity-85">{c.title}</p>
              )}
              <div className="flex items-center justify-between mt-4 text-xs">
                <span className="opacity-80">{c.data.turnoutPct != null ? `Turnout ${c.data.turnoutPct.toFixed(1)}%` : ''}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        ) : (
          <div
            key={c.id}
            className="rounded-xl p-5 border-2 border-dashed border-border bg-muted/40"
            title="Results for this election have not been uploaded yet"
          >
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold text-muted-foreground" style={{ fontFamily: 'Oswald, sans-serif' }}>{c.year}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{c.typeLabel}</span>
            </div>
            {c.era && <p className="mt-3 text-xs text-muted-foreground">{c.era}</p>}
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="w-3.5 h-3.5" /> Results coming soon
            </p>
          </div>
        ))}
      </div>

      {cards.length > visible.length && (
        <div className="text-center mt-6">
          <button
            onClick={() => setShowAll(true)}
            className="px-5 py-2 rounded-lg border border-border text-sm font-semibold text-foreground hover:bg-muted transition-colors"
          >
            Show all {cards.length} elections (back to 1964)
          </button>
        </div>
      )}
    </div>
  );
}
