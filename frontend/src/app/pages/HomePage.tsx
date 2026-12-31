import '../../styles/portal.css';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MovingStars } from '../components/MovingStars';
import { StatCard } from '../components/StatCard';
import { CandidateCardCompact } from '../components/CandidateCardCompact';
import { PreviousElections } from '../components/PreviousElections';
import { presidentialCandidates, type Candidate } from '../data/mockData';
import { Users, Vote, FileX, TrendingUp, ArrowRight, Calendar, Trophy } from 'lucide-react';

/** Start of polling day in Zambia (UTC+2). */
const ELECTION_START = new Date('2031-08-14T00:00:00+02:00').getTime();
const ELECTION_END = ELECTION_START + 24 * 60 * 60 * 1000;

/**
 * Vincent Kafula is Build One Zambia's candidate for 2031. ECZ has not taken
 * nominations yet, so the others are the people on the 2026 ballot. All have no votes.
 * He is added here only: the shared list is also used for the 2026 results. Xavier Chungu is left out because
 * he is not in the ECZ 2026 result. Replace this list after the 2031 nominations.
 */
const CANDIDATES: Candidate[] = [
  { id: 'vk', name: 'Mr Vincent Kafula', party: 'Build One Zambia', partyColor: '#007F3D' },
  ...presidentialCandidates.filter(c => c.id !== 'xc'),
];

function ElectionCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const left = Math.max(0, Math.floor((ELECTION_START - now) / 1000));
  const parts = [
    { label: 'Days', value: Math.floor(left / 86400).toLocaleString('en-US') },
    { label: 'Hours', value: String(Math.floor(left / 3600) % 24).padStart(2, '0') },
    { label: 'Minutes', value: String(Math.floor(left / 60) % 60).padStart(2, '0') },
    { label: 'Seconds', value: String(left % 60).padStart(2, '0') },
  ];
  const heading = left > 0 ? 'Countdown to Election Day' : now < ELECTION_END ? 'Today is Election Day' : 'Election Day has passed';

  return (
    <section className="rounded-2xl mb-8 px-5 py-7 sm:px-8 text-white shadow-lg" style={{ background: '#007F3D' }}>
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <p className="text-sm font-semibold mb-1" style={{ color: 'var(--boz-cream)' }}>Zambia 2031 General Election</p>
          <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.6rem, 3.4vw, 2.4rem)', lineHeight: 1.15, color: '#ffffff' }}>{heading}</h1>
          <p className="mt-2 flex items-center gap-2 text-base">
            <Calendar className="w-4 h-4" /> Thursday, 14 August 2031
          </p>
        </div>
        {left > 0 && (
          <div className="grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-label={`${parts[0].value} days left until 14 August 2031`}>
            {parts.map(({ label, value }) => (
              <div key={label} className="rounded-xl bg-white text-center px-2 py-3 sm:px-5 sm:py-4 sm:min-w-[104px]">
                <div className="tabular-nums" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.5rem, 4vw, 2.6rem)', fontWeight: 700, lineHeight: 1.1, color: '#DC2626', overflow: 'hidden' }}><span key={value} className="pt-tick">{value}</span></div>
                <div className="text-xs sm:text-sm mt-1" style={{ color: '#1f2937' }}>{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <MovingStars />
      <div className="max-w-7xl mx-auto px-4 py-8">

        <ElectionCountdown />

        {/* Nothing has been counted for 2031 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard title="Registered Voters" value={0} subtitle="ECZ has not published the 2031 register" icon={Users} color="primary" />
          <StatCard title="Votes Cast" value={0} subtitle="Voting has not started" icon={Vote} color="success" />
          <StatCard title="Voter Turnout" value="0.0%" subtitle="Voting has not started" icon={TrendingUp} color="warning" />
          <StatCard title="Rejected Ballots" value={0} subtitle="Voting has not started" icon={FileX} color="danger" />
        </div>

        <div className="bg-gradient-to-br from-card via-card to-card/80 border-2 border-border rounded-2xl p-5 sm:p-8 mb-8 shadow-xl">
          <h2 className="text-2xl font-bold text-foreground mb-1 flex items-center gap-2">
            <div className="w-1 h-8 bg-gradient-to-b from-[#007F3D] to-[#DC2626] rounded-full" />
            Presidential Election 2031
          </h2>
          <p className="text-sm text-muted-foreground ml-3 mb-6">
            No votes have been cast yet. Vincent Kafula is the Build One Zambia candidate for 2031. The others are the candidates from the 2026 election. The list will change once ECZ confirms the 2031 candidates.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {CANDIDATES.map(c => <CandidateCardCompact key={c.id} candidate={c} votes={0} totalVotes={0} />)}
          </div>
        </div>

        {/* The finished 2026 election stays one click away */}
        <Link
          to="/results/presidential"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border-2 border-[#007F3D] bg-green-50 p-6 mb-8 hover:shadow-lg transition-shadow"
        >
          <span className="flex items-start gap-3">
            <Trophy className="w-6 h-6 text-[#007F3D] shrink-0 mt-0.5" />
            <span>
              <span className="block text-lg font-bold text-foreground">Official 2026 presidential results</span>
              <span className="block text-sm text-muted-foreground">Final ECZ figures for all 226 constituencies</span>
            </span>
          </span>
          <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#007F3D] text-white font-semibold self-start sm:self-auto">
            See the 2026 results <ArrowRight className="w-4 h-4" />
          </span>
        </Link>

        {/* Quick Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { to: '/results/parliament', label: 'National Assembly', sub: 'MP results by constituency', bg: 'from-[#DC2626] via-[#DC2626] to-[#B91C1C]' },
            { to: '/results/mayoral',    label: 'Mayoral Elections', sub: 'City & district council leaders', bg: 'from-[#007F3D] via-[#007F3D] to-[#007F3D]' },
            { to: '/results/councillor', label: 'Ward Councillors',  sub: 'Local government representatives', bg: 'from-[#B45309] via-[#B45309] to-[#C2570C]' },
          ].map(({ to, label, sub, bg }) => (
            <Link
              key={to}
              to={to}
              className={`group relative bg-gradient-to-br ${bg} text-white rounded-2xl p-8 hover:shadow-2xl transition-all duration-300 hover:scale-[1.02] overflow-hidden`}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
              <div className="relative">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4 backdrop-blur-sm">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold mb-2">{label}</h3>
                <p className="text-sm opacity-90">{sub}</p>
                <ArrowRight className="w-5 h-5 mt-4 group-hover:translate-x-2 transition-transform" />
              </div>
            </Link>
          ))}
        </div>

        {/* Previous elections — historical ECZ results uploaded by admins */}
        <PreviousElections />

        {/* Transparency Notice */}
        <div className="mt-8 bg-muted border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-2">About This Platform</h3>
          <p className="text-sm text-muted-foreground mb-4">
            This results platform is run by the political party Build One Zambia. It provides real-time,
            station-by-station results from trained polling agents across every polling station in Zambia.
            Provisional results are shown as they are submitted and are not yet verified. Official results
            have been approved by our ward, constituency, district, provincial and national managers, or
            entered from figures announced by the Electoral Commission of Zambia (ECZ).
          </p>
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2"><div className="w-2 h-2 bg-[#007F3D] rounded-full" />Checked at every level</div>
            <div className="flex items-center gap-2"><div className="w-2 h-2 bg-[#DC2626] rounded-full" />Real-time Updates</div>
            <div className="flex items-center gap-2"><div className="w-2 h-2 bg-[#F59E0B] rounded-full" />Full Transparency</div>
          </div>
        </div>

      </div>
    </div>
  );
}

export { HomePage as default };
