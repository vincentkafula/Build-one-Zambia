import { useState, useMemo, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router';
import {
  LayoutDashboard, BarChart2, MapPin, UserCircle, Lock, ShieldCheck,
  Edit2, Save, TrendingUp, Users, CheckCircle, Clock, ExternalLink, Radio, FileText, Activity, Scale, ShoppingBag, Newspaper, Crown, Building2, Mail, Award, Vote, ScanLine, Server, Shield, Calendar, User, Upload, Music, Archive, Send, Megaphone, MessageCircle, BarChart3, Package, Mic,
} from 'lucide-react';
import { DashboardShell, DashCard, StatCard } from '../../components/DashboardShell';
import { SuperAdminGate, getSuperAdminToken } from '../../components/SuperAdminGate';
import { PersistenceStatusBanner } from '../../components/PersistenceStatusBanner';
import { securityApi } from '../../lib/api';
import { provinces } from '../../data/mockData';

// Lazy-load all heavy components to avoid circular dependency at build time
const ECZEntryPage            = lazy(() => import('../ECZEntryPage').then(m => ({ default: m.ECZEntryPage })));
const LiveStreamAdmin         = lazy(() => import('../../components/LiveStreamAdmin').then(m => ({ default: m.LiveStreamAdmin })));
const DocumentLibraryAdmin    = lazy(() => import('../../components/DocumentLibraryAdmin').then(m => ({ default: m.DocumentLibraryAdmin })));
const LiveResultsPanel        = lazy(() => import('../../components/LiveResultsPanel').then(m => ({ default: m.LiveResultsPanel })));
const CandidateManager        = lazy(() => import('../../components/CandidateManager').then(m => ({ default: m.CandidateManager })));
const ShadowCabinetManager    = lazy(() => import('../../components/ShadowCabinetManager'));
const ECZComparisonDashboard  = lazy(() => import('../../components/ECZComparisonDashboard').then(m => ({ default: m.ECZComparisonDashboard })));
const ShopManager             = lazy(() => import('../../components/ShopManager').then(m => ({ default: m.ShopManager })));
const NewsManager             = lazy(() => import('../../components/NewsManager').then(m => ({ default: m.NewsManager })));
const LeadershipManager       = lazy(() => import('../../components/LeadershipManager').then(m => ({ default: m.LeadershipManager })));
const MembershipAdmin         = lazy(() => import('../../components/MembershipAdmin').then(m => ({ default: m.MembershipAdmin })));
const ChamberAmendmentsAdmin  = lazy(() => import('../../components/ChamberAmendmentsAdmin').then(m => ({ default: m.ChamberAmendmentsAdmin })));
const RegistrationApprovalAdmin = lazy(() => import('../../components/RegistrationApprovalAdmin').then(m => ({ default: m.RegistrationApprovalAdmin })));
const SecurityDashboard       = lazy(() => import('../../components/SecurityDashboard').then(m => ({ default: m.SecurityDashboard })));
const PressStatementsAdmin    = lazy(() => import('../../components/PressStatementsAdmin').then(m => ({ default: m.PressStatementsAdmin })));
const EmailAdmin              = lazy(() => import('../../components/EmailAdmin').then(m => ({ default: m.EmailAdmin })));
const SocialCentre = lazy(() => import('../../components/social/SocialCentre').then(m => ({ default: m.SocialCentre })));
const AiAssistantAdmin = lazy(() => import('../../components/AiAssistantAdmin').then(m => ({ default: m.AiAssistantAdmin })));
const WebsiteMessages = lazy(() => import('../../components/WebsiteMessages').then(m => ({ default: m.WebsiteMessages })));
const ReportsAdmin = lazy(() => import('../../components/ReportsAdmin').then(m => ({ default: m.ReportsAdmin })));
const StockAdmin = lazy(() => import('../../components/StockAdmin').then(m => ({ default: m.StockAdmin })));
const TwoStepLogin = lazy(() => import('../../components/TwoStepLogin').then(m => ({ default: m.TwoStepLogin })));
const ExposedPassword = lazy(() => import('../../components/TwoStepLogin').then(m => ({ default: m.ExposedPassword })));
const EmailCampaigns          = lazy(() => import('../../components/EmailCampaigns').then(m => ({ default: m.EmailCampaigns })));
const AdoptionCertAdmin       = lazy(() => import('../../components/AdoptionCertAdmin').then(m => ({ default: m.AdoptionCertAdmin })));
const AppointmentCertAdmin    = lazy(() => import('../../components/AppointmentCertAdmin').then(m => ({ default: m.AppointmentCertAdmin })));
const BallotScanSystem        = lazy(() => import('../../components/BallotScanSystem').then(m => ({ default: m.BallotScanSystem })));
const VoterVerification       = lazy(() => import('../../components/VoterVerification').then(m => ({ default: m.VoterVerification })));
const ResultsApprovalQueue    = lazy(() => import('../../components/ResultsApprovalQueue').then(m => ({ default: m.ResultsApprovalQueue })));
const PresidentialRunoffAdmin = lazy(() => import('../../components/PresidentialRunoffAdmin').then(m => ({ default: m.PresidentialRunoffAdmin })));
const SystemSetupDashboard    = lazy(() => import('../../components/SystemSetupDashboard').then(m => ({ default: m.SystemSetupDashboard })));
const VoterRollUpload         = lazy(() => import('../../components/VoterRollUpload').then(m => ({ default: m.VoterRollUpload })));
const ElectionUserManager     = lazy(() => import('../../components/ElectionUserManager').then(m => ({ default: m.ElectionUserManager })));
const NoticeBoard             = lazy(() => import('../../components/NoticeBoard').then(m => ({ default: m.NoticeBoard })));
const EventsManager           = lazy(() => import('../../components/EventsManager').then(m => ({ default: m.EventsManager })));
const MusicManager            = lazy(() => import('../../components/MusicManager').then(m => ({ default: m.MusicManager })));
const PastElectionsAdmin      = lazy(() => import('../../components/PastElectionsAdmin').then(m => ({ default: m.PastElectionsAdmin })));

function SectionLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-6 h-6 border-2 border-[#CBE6D4] border-t-white rounded-full animate-spin" />
    </div>
  );
}

const A = '#007F3D';
const NAVY = '#14402A';

type SectionKey = 'overview' | 'notice-board' | 'system-setup' | 'election-users' |
  'ecz-figures' | 'results-by-province' | 'admin' | 'candidates' | 'ecz-comparison' |
  'results-approval' | 'live-results' | 'voter-verify' | 'voter-roll-upload' |
  'voter-turnout' | 'ballot-scan' | 'registrations' | 'security-centre' |
  'events' | 'music' | 'shop' | 'news' | 'leadership' | 'membership-admin' | 'adoption-certs' | 'appointment-certs' |
  'press-statements' | 'email' | 'send-emails' | 'social' | 'messages' | 'ai-assistant' | 'reports' | 'stock' | 'chamber-amendments' | 'live-streams' | 'documents' |
  'personal-details' | 'security' | 'presidential-runoff' | 'past-elections';

const NAV: { group: string; items: { key: SectionKey; label: string; icon: React.ReactNode }[] }[] = [
  {
    group: 'MAIN',
    items: [
      { key: 'overview',       label: 'Overview',       icon: <LayoutDashboard size={16} /> },
      { key: 'notice-board',   label: 'Notice Board',   icon: <Activity size={16} /> },
      { key: 'admin',          label: 'Admin Panel',    icon: <ShieldCheck size={16} /> },
    ],
  },

  {
    group: 'PROFILE',
    items: [
      { key: 'personal-details', label: 'Personal Details',  icon: <UserCircle size={16} /> },
      { key: 'security',         label: 'Security Settings', icon: <Lock size={16} /> },
    ],
  },
];

const PROVINCES_TURNOUT = [
  { name: 'Central',        registered: 820079 },
  { name: 'Copperbelt',     registered: 1296446 },
  { name: 'Eastern',        registered: 1129444 },
  { name: 'Luapula',        registered: 694681 },
  { name: 'Lusaka',         registered: 1430889 },
  { name: 'Muchinga',       registered: 435536 },
  { name: 'Northern',       registered: 722403 },
  { name: 'North-Western',  registered: 524195 },
  { name: 'Southern',       registered: 1103275 },
  { name: 'Western',        registered: 629352 },
];

function turnoutColor(pct: number) {
  if (pct >= 70) return '#007F3D';
  if (pct >= 50) return '#f59e0b';
  return '#ef4444';
}

function turnoutLabel(pct: number) {
  if (pct >= 70) return 'High';
  if (pct >= 50) return 'Moderate';
  if (pct > 0)   return 'Low';
  return 'No Data';
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = { Final: '#007F3D', Partial: '#A84708', Counting: A };
  const c = colors[status] || '#6b7280';
  return (
    <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `${c}18`, color: c, border: `1px solid ${c}30`, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
      {status}
    </span>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs mb-1" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>{label}</p>
      <p style={{ color: '#45604F', fontSize: '0.9rem' }}>{value}</p>
    </div>
  );
}

function VoterTurnoutSection() {
  const [votesCast, setVotesCast] = useState<Record<string, number>>(
    Object.fromEntries(PROVINCES_TURNOUT.map(p => [p.name, 0]))
  );
  const [editMode, setEditMode] = useState(false);

  const totalRegistered = PROVINCES_TURNOUT.reduce((s, p) => s + p.registered, 0);
  const totalVotes = Object.values(votesCast).reduce((s, v) => s + v, 0);
  const overallPct = totalRegistered > 0 ? (totalVotes / totalRegistered) * 100 : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', color: '#14402A' }}>Voter Turnout by Provinces</h2>
          <p style={{ color: '#45604F', fontSize: '0.8rem', marginTop: 3 }}>2026 Zambian General Elections · Admin only · ECZ Electoral Register</p>
        </div>
        <button
          onClick={() => setEditMode(v => !v)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
          style={{ background: editMode ? '#007F3D' : '#007F3D', color: '#fff', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.05em' }}
        >
          {editMode ? <><Save size={13} /> SAVE</> : <><Edit2 size={13} /> EDIT VOTES</>}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-6 mt-4">
        {[
          { label: 'Total Registered', value: totalRegistered.toLocaleString(), color: '#007F3D' },
          { label: 'Total Votes Cast', value: totalVotes.toLocaleString(), color: '#007F3D' },
          { label: 'National Turnout', value: `${overallPct.toFixed(1)}%`, color: turnoutColor(overallPct) },
        ].map(s => (
          <div key={s.label} className="rounded-2xl p-4" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
            <p style={{ color: '#45604F', fontSize: '0.72rem', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>{s.label}</p>
            <p style={{ color: s.color, fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', marginTop: 4 }}>{s.value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
        <div className="grid grid-cols-12 px-5 py-3" style={{ borderBottom: '1px solid #CBE6D4' }}>
          {['Province', 'Votes Cast / Registered', 'Turnout %', 'Status'].map(h => (
            <p key={h} className="text-xs col-span-3" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>{h}</p>
          ))}
        </div>
        {PROVINCES_TURNOUT.map((p, idx) => {
          const cast = votesCast[p.name] ?? 0;
          const pct = p.registered > 0 ? (cast / p.registered) * 100 : 0;
          const color = turnoutColor(pct);
          const isLast = idx === PROVINCES_TURNOUT.length - 1;
          return (
            <div key={p.name} className="grid grid-cols-12 items-center px-5 py-4" style={{ borderBottom: isLast ? 'none' : '1px solid #CBE6D4' }}>
              <div className="col-span-3">
                <p style={{ color: '#45604F', fontSize: '0.88rem' }}>{p.name}</p>
              </div>
              <div className="col-span-3 pr-4">
                {editMode ? (
                  <input
                    type="number" min={0} max={p.registered} value={cast}
                    onChange={e => setVotesCast(prev => ({ ...prev, [p.name]: Math.min(p.registered, Math.max(0, Number(e.target.value))) }))}
                    className="w-full px-3 py-1.5 rounded-lg text-sm"
                    style={{ backgroundColor: '#E3F4E9', border: '1px solid #CBE6D4', color: '#14402A', outline: 'none' }}
                  />
                ) : (
                  <div>
                    <p style={{ color: '#45604F', fontSize: '0.75rem' }}>{cast.toLocaleString()} / {p.registered.toLocaleString()}</p>
                    <div className="h-1.5 rounded-full overflow-hidden mt-1.5" style={{ backgroundColor: '#E3F4E9' }}>
                      <div className="h-1.5 rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color, boxShadow: `0 0 6px ${color}60` }} />
                    </div>
                  </div>
                )}
              </div>
              <div className="col-span-3">
                <p style={{ color, fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', letterSpacing: '0.04em' }}>{pct.toFixed(1)}%</p>
              </div>
              <div className="col-span-3">
                <span className="text-xs px-2.5 py-0.5 rounded-full" style={{ backgroundColor: `${color}18`, color, border: `1px solid ${color}30`, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
                  {turnoutLabel(pct)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const ROLE_LABELS: Record<string, string> = {
  super_admin:          'Super National Manager',
  national_manager:     'National Manager',
  provincial_manager:   'Provincial Manager',
  district_manager:     'District Manager',
  constituency_manager: 'Constituency Manager',
  ward_manager:         'Ward Manager',
  admin:                'System Administrator',
};

const ROLE_COLORS: Record<string, string> = {
  super_admin:          '#A84708',
  national_manager:     '#007F3D',
  provincial_manager:   '#007F3D',
  district_manager:     '#005D23',
  constituency_manager: '#005D23',
  ward_manager:         '#65a30d',
  admin:                '#6b7280',
};

function computeProvinceStats() {
  return provinces.map(prov => {
    let regVoters = 0, psCount = 0, wardCount = 0, consCount = 0;
    prov.districts.forEach(d => {
      d.constituencies.forEach(c => {
        consCount++;
        c.wards.forEach(w => {
          wardCount++;
          w.pollingStations.forEach(ps => { psCount++; regVoters += ps.registeredVoters; });
        });
      });
    });
    return { id: prov.id, name: prov.name, districts: prov.districts.length, constituencies: consCount, wards: wardCount, pollingStations: psCount, registeredVoters: regVoters };
  });
}

export default function ManagerDashboard() {
  const navigate = useNavigate();
  const [active, setActive] = useState<SectionKey>('overview');
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function submitPasswordChange() {
    setPwMsg(null);
    if (!pwCurrent || !pwNew) { setPwMsg({ type: 'error', text: 'Enter your current and new password.' }); return; }
    if (pwNew !== pwConfirm) { setPwMsg({ type: 'error', text: "New passwords don't match." }); return; }
    if (pwNew.length < 8) { setPwMsg({ type: 'error', text: 'New password must be at least 8 characters.' }); return; }
    setPwSaving(true);
    try {
      await securityApi.changePassword(pwCurrent, pwNew);
      setPwMsg({ type: 'success', text: 'Password updated.' });
      setPwCurrent(''); setPwNew(''); setPwConfirm('');
    } catch (e) {
      setPwMsg({ type: 'error', text: e instanceof Error ? e.message : 'Failed to update password.' });
    } finally {
      setPwSaving(false);
    }
  }
  const [editing, setEditing] = useState(false);

  const electionUser = (() => {
    try { return JSON.parse(sessionStorage.getItem('boz_election_user') ?? 'null'); } catch { return null; }
  })();

  const [manager, setManager] = useState({
    firstName: electionUser?.name?.split(' ')[0] ?? 'Dr. Grace',
    lastName: electionUser?.name?.split(' ').slice(1).join(' ') ?? 'Mulenga',
    role: ROLE_LABELS[electionUser?.role] ?? 'National Management',
    phone: electionUser?.phone ?? '+260 977 500 600',
    email: electionUser?.email ?? 'g.mulenga@manager.boz.zm',
    province: electionUser?.scopeName ?? 'National',
    clearanceLevel: ROLE_LABELS[electionUser?.role] ?? 'National',
    staffId: electionUser?.username ?? 'MGR-2026-001',
  });

  const provinceStats = useMemo(() => computeProvinceStats(), []);
  const totalRegistered = provinceStats.reduce((s, p) => s + p.registeredVoters, 0);
  const totalPS         = provinceStats.reduce((s, p) => s + p.pollingStations, 0);
  const totalWards      = provinceStats.reduce((s, p) => s + p.wards, 0);
  const totalConst      = provinceStats.reduce((s, p) => s + p.constituencies, 0);
  const totalDistricts  = provinceStats.reduce((s, p) => s + p.districts, 0);

  // These screens use dark text, so they need a light panel on this dark page.
  const LIGHT_SECTIONS = new Set<SectionKey>([
    'election-users', 'candidates', 'leadership', 'news', 'press-statements', 'events', 'music', 'membership-admin',
    'registrations', 'email', 'send-emails', 'social', 'messages', 'ai-assistant', 'reports', 'stock', 'adoption-certs', 'appointment-certs', 'chamber-amendments', 'security-centre',
    'results-approval', 'presidential-runoff', 'shadow-cabinet', 'shop', 'system-setup', 'voter-roll-upload',
  ]);

  const ADMIN_ONLY_SECTIONS = new Set<SectionKey>([
    'system-setup', 'election-users', 'candidates', 'shadow-cabinet', 'shop', 'news', 'leadership',
    'membership-admin', 'registrations', 'press-statements', 'email', 'send-emails', 'social', 'messages', 'ai-assistant', 'reports', 'stock', 'adoption-certs', 'appointment-certs',
    'chamber-amendments', 'security-centre', 'live-streams', 'documents', 'events', 'music',
    'voter-roll-upload', 'past-elections',
  ]);

  function renderSection() {
    if (ADMIN_ONLY_SECTIONS.has(active) && !getSuperAdminToken()) {
      return (
        <SuperAdminGate>
          <div className="flex items-center justify-center py-10">
            <button onClick={() => setActive('admin')} className="text-sm" style={{ color: '#007F3D', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
              &larr; BACK TO ADMIN PANEL
            </button>
          </div>
        </SuperAdminGate>
      );
    }
    switch (active) {
      case 'overview':
        return (
          <div>
            {electionUser && (
              <div className="mb-5 rounded-xl border px-4 py-3 flex items-center gap-3 flex-wrap"
                style={{ borderColor: `${ROLE_COLORS[electionUser.role] ?? '#6b7280'}40`, backgroundColor: `${ROLE_COLORS[electionUser.role] ?? '#6b7280'}10` }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${ROLE_COLORS[electionUser.role] ?? '#6b7280'}20` }}>
                  <Shield size={16} style={{ color: ROLE_COLORS[electionUser.role] ?? '#6b7280' }} />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#14402A]">{ROLE_LABELS[electionUser.role] ?? electionUser.role}</p>
                  <p className="text-xs" style={{ color: '#45604F' }}>
                    {electionUser.name} · Scope: {electionUser.scopeName ?? 'National'} · @{electionUser.username}
                  </p>
                </div>
                <div className="ml-auto flex gap-2 flex-wrap">
                  {['results-approval', 'notice-board'].map(key => (
                    <button key={key} onClick={() => setActive(key as SectionKey)}
                      className="text-xs px-3 py-1.5 rounded-lg font-medium"
                      style={{ backgroundColor: `${ROLE_COLORS[electionUser.role] ?? '#6b7280'}30`, color: ROLE_COLORS[electionUser.role] ?? '#6b7280' }}>
                      {key === 'results-approval' ? 'Approval Queue' : 'Notice Board'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="mb-6">
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', color: '#14402A' }}>Manager Dashboard</h2>
              <p style={{ color: '#45604F', fontSize: '0.82rem', marginTop: 4 }}>2026 Zambian General Elections: National Electoral Register (ECZ Official)</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
              <StatCard label="Registered Voters" value={totalRegistered.toLocaleString()} sub="ECZ Electoral Register 2026" accentColor={A} icon={<Users size={16} />} />
              <StatCard label="Polling Stations" value={totalPS.toLocaleString()} sub="Across all 10 provinces" accentColor={A} />
              <StatCard label="Wards" value={totalWards.toLocaleString()} accentColor={A} />
              <StatCard label="Constituencies" value={totalConst.toLocaleString()} accentColor={A} />
              <StatCard label="Districts" value={totalDistricts.toLocaleString()} accentColor={A} />
              <StatCard label="Provinces" value="10" accentColor={A} />
            </div>
            <DashCard title="Province: Registered Voters">
              <div className="space-y-3">
                {provinceStats.map(p => (
                  <div key={p.id} className="flex items-center gap-3 py-1">
                    <p className="w-36 shrink-0" style={{ color: '#45604F', fontSize: '0.82rem' }}>{p.name}</p>
                    <div className="flex-1 rounded-full h-1.5 overflow-hidden" style={{ backgroundColor: '#E3F4E9' }}>
                      <div className="h-1.5 rounded-full" style={{ width: `${(p.registeredVoters / totalRegistered) * 100}%`, background: '#007F3D', boxShadow: `0 0 6px ${A}60` }} />
                    </div>
                    <p className="w-24 text-right shrink-0" style={{ color: '#45604F', fontSize: '0.75rem' }}>{p.registeredVoters.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </DashCard>
          </div>
        );

      case 'ecz-figures':        return <Suspense fallback={<SectionLoader />}><ECZEntryPage /></Suspense>;
      case 'candidates':         return <Suspense fallback={<SectionLoader />}><CandidateManager /></Suspense>;
      case 'shadow-cabinet':     return <Suspense fallback={<SectionLoader />}><ShadowCabinetManager /></Suspense>;
      case 'ecz-comparison':     return <Suspense fallback={<SectionLoader />}><ECZComparisonDashboard /></Suspense>;
      case 'results-approval':   return <Suspense fallback={<SectionLoader />}><ResultsApprovalQueue /></Suspense>;
      case 'presidential-runoff': return <Suspense fallback={<SectionLoader />}><PresidentialRunoffAdmin /></Suspense>;
      case 'system-setup':       return <Suspense fallback={<SectionLoader />}><SystemSetupDashboard /></Suspense>;
      case 'voter-roll-upload':  return <Suspense fallback={<SectionLoader />}><VoterRollUpload /></Suspense>;
      case 'past-elections':     return <Suspense fallback={<SectionLoader />}><PastElectionsAdmin /></Suspense>;
      case 'election-users':     return <Suspense fallback={<SectionLoader />}><ElectionUserManager /></Suspense>;
      case 'notice-board':       return <Suspense fallback={<SectionLoader />}><NoticeBoard /></Suspense>;
      case 'shop':               return <Suspense fallback={<SectionLoader />}><ShopManager /></Suspense>;
      case 'news':               return <Suspense fallback={<SectionLoader />}><NewsManager /></Suspense>;
      case 'leadership':         return <Suspense fallback={<SectionLoader />}><LeadershipManager /></Suspense>;
      case 'membership-admin':   return <Suspense fallback={<SectionLoader />}><MembershipAdmin /></Suspense>;
      case 'registrations':      return <Suspense fallback={<SectionLoader />}><RegistrationApprovalAdmin /></Suspense>;
      case 'press-statements':   return <Suspense fallback={<SectionLoader />}><PressStatementsAdmin /></Suspense>;
      case 'email':              return <Suspense fallback={<SectionLoader />}><EmailAdmin /></Suspense>;
      case 'social': return <Suspense fallback={<SectionLoader />}><SocialCentre /></Suspense>;
      case 'ai-assistant': return <Suspense fallback={<SectionLoader />}><AiAssistantAdmin /></Suspense>;
      case 'messages': return <Suspense fallback={<SectionLoader />}><WebsiteMessages /></Suspense>;
      case 'reports': return <Suspense fallback={<SectionLoader />}><ReportsAdmin /></Suspense>;
      case 'stock': return <Suspense fallback={<SectionLoader />}><StockAdmin /></Suspense>;
      case 'send-emails':        return <Suspense fallback={<SectionLoader />}><EmailCampaigns /></Suspense>;
      case 'adoption-certs':     return <Suspense fallback={<SectionLoader />}><AdoptionCertAdmin /></Suspense>;
      case 'appointment-certs':  return <Suspense fallback={<SectionLoader />}><AppointmentCertAdmin /></Suspense>;
      case 'ballot-scan':        return <Suspense fallback={<SectionLoader />}><BallotScanSystem /></Suspense>;
      case 'chamber-amendments': return <Suspense fallback={<SectionLoader />}><ChamberAmendmentsAdmin /></Suspense>;
      case 'security-centre':    return <Suspense fallback={<SectionLoader />}><SecurityDashboard /></Suspense>;
      case 'live-streams':       return <Suspense fallback={<SectionLoader />}><LiveStreamAdmin /></Suspense>;
      case 'documents':          return <Suspense fallback={<SectionLoader />}><DocumentLibraryAdmin /></Suspense>;
      case 'events':             return <Suspense fallback={<SectionLoader />}><EventsManager /></Suspense>;
      case 'music':              return <Suspense fallback={<SectionLoader />}><MusicManager /></Suspense>;

      case 'voter-verify':
        return (
          <Suspense fallback={<SectionLoader />}>
            <VoterVerification
              pollingStationId="ps-mapanza-01"
              pollingStationName="National Oversight: All Stations"
              agentName={`${manager.firstName} ${manager.lastName}`}
              accentColor={A}
            />
          </Suspense>
        );

      case 'voter-turnout':
        return <VoterTurnoutSection />;

      case 'live-results':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold" style={{ color: '#45604F' }}>Live Results Engine</h2>
              <p className="text-sm mt-1" style={{ color: '#45604F' }}>Auto-calculated aggregations from all polling station submissions. Refreshes every 30 seconds.</p>
            </div>
            <div className="grid grid-cols-1 gap-8">
              {(['presidential', 'parliament', 'mayoral', 'councillor'] as const).map(et => (
                <div key={et} className="rounded-2xl p-6" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
                  <h3 className="text-base font-semibold capitalize mb-4 pb-3" style={{ color: '#45604F', borderBottom: '1px solid #CBE6D4' }}>
                    {et === 'parliament' ? 'Parliamentary' : et.charAt(0).toUpperCase() + et.slice(1)} Election
                  </h3>
                  <Suspense fallback={<SectionLoader />}>
                    <LiveResultsPanel electionType={et} autoRefreshSeconds={30} showLeaderboard showCoverage showTrend={false} showFeed={et === 'presidential'} compact />
                  </Suspense>
                </div>
              ))}
            </div>
          </div>
        );

      case 'results-by-province':
        return (
          <div>
            <div className="mb-6">
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', color: '#14402A' }}>Electoral Register by Province</h2>
              <p style={{ color: '#45604F', fontSize: '0.82rem', marginTop: 4 }}>Source: ECZ, 2026 General Elections official register</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm rounded-2xl overflow-hidden" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #CBE6D4' }}>
                    {['Province', 'Districts', 'Constituencies', 'Wards', 'Polling Stations', 'Registered Voters'].map(h => (
                      <th key={h} className="text-left px-4 py-3" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', fontSize: '0.7rem', letterSpacing: '0.1em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {provinceStats.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #CBE6D4' }}>
                      <td className="px-4 py-3" style={{ color: '#45604F' }}>{p.name} Province</td>
                      <td className="px-4 py-3" style={{ color: '#45604F' }}>{p.districts}</td>
                      <td className="px-4 py-3" style={{ color: '#45604F' }}>{p.constituencies}</td>
                      <td className="px-4 py-3" style={{ color: '#45604F' }}>{p.wards.toLocaleString()}</td>
                      <td className="px-4 py-3" style={{ color: '#45604F' }}>{p.pollingStations.toLocaleString()}</td>
                      <td className="px-4 py-3" style={{ color: '#007F3D', fontFamily: 'Oswald, sans-serif' }}>{p.registeredVoters.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ borderTop: `1px solid ${A}30`, backgroundColor: `${A}08` }}>
                    <td className="px-4 py-3" style={{ color: '#14402A', fontFamily: 'Oswald, sans-serif', fontSize: '0.8rem', letterSpacing: '0.06em' }}>TOTAL</td>
                    <td className="px-4 py-3" style={{ color: '#14402A' }}>{totalDistricts}</td>
                    <td className="px-4 py-3" style={{ color: '#14402A' }}>{totalConst}</td>
                    <td className="px-4 py-3" style={{ color: '#14402A' }}>{totalWards.toLocaleString()}</td>
                    <td className="px-4 py-3" style={{ color: '#14402A' }}>{totalPS.toLocaleString()}</td>
                    <td className="px-4 py-3" style={{ color: '#007F3D', fontFamily: 'Oswald, sans-serif' }}>{totalRegistered.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'admin':
        return (
          <SuperAdminGate>
            <div>
              <div className="mb-6">
                <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', color: '#14402A' }}>Admin Panel: Management Hub</h2>
                <p style={{ color: '#45604F', fontSize: '0.82rem', marginTop: 4 }}>Manage all content, users, candidates, and system settings</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { key: 'social',            label: 'Social Media',          desc: 'Write, design, plan and publish posts, also automatically.',   icon: <Megaphone size={18} />,   color: '#dc2626' },
                  { key: 'messages',          label: 'Website Messages',      desc: 'Answer people on the website, and share the registration on WhatsApp.',               icon: <MessageCircle size={18} />, color: '#dc2626' },
                  { key: 'ai-assistant',      label: 'AI Assistant',          desc: 'The assistant visitors can speak with: knowledge, voice, limits and costs.', icon: <Mic size={18} />, color: '#dc2626' },
                  { key: 'reports',           label: 'Reports',               desc: 'Visits, sales, membership and posts. Download Excel, CSV or PDF.',  icon: <BarChart3 size={18} />,   color: '#dc2626' },
                  { key: 'stock',             label: 'Stock',                 desc: 'How many of each party product you have left.',                     icon: <Package size={18} />,     color: '#dc2626' },
                  { key: 'system-setup',      label: 'System Setup',         desc: 'Configure backend, check service health.',                          icon: <Server size={18} />,      color: '#007F3D' },
                  { key: 'election-users',    label: 'Election Users',        desc: 'Create & manage all 7 tiers of election staff.',                    icon: <Users size={18} />,       color: '#007F3D' },
                  { key: 'shadow-cabinet',    label: 'Shadow Cabinet',        desc: 'Edit Shadow Ministers: names, roles, bios & photos for male & female pages.', icon: <Users size={18} />, color: '#007F3D' },
                  { key: 'candidates',        label: 'Candidates',            desc: 'Add, edit & remove presidential, MP, mayoral & councillor candidates.', icon: <Shield size={18} />, color: '#007F3D' },
                  { key: 'leadership',        label: 'Party Leadership',      desc: 'Add or remove party leaders and officials.',                        icon: <Crown size={18} />,       color: '#007F3D' },
                  { key: 'news',              label: 'News & Posts',          desc: 'Publish, edit and remove news articles.',                           icon: <Newspaper size={18} />,   color: '#007F3D' },
                  { key: 'shop',              label: 'Shop Manager',          desc: 'Add, edit and remove products in the BOZ shop.',                    icon: <ShoppingBag size={18} />, color: '#007F3D' },
                  { key: 'documents',         label: 'Documents & Letters',   desc: 'Upload official letters and documents.',                            icon: <FileText size={18} />,    color: '#007F3D' },
                  { key: 'press-statements',  label: 'Press Statements',      desc: 'Upload and manage press releases.',                                 icon: <Newspaper size={18} />,   color: '#007F3D' },
                  { key: 'live-streams',      label: 'Live Streaming',        desc: 'Go live and manage stream sessions.',                               icon: <Radio size={18} />,       color: A },
                  { key: 'events',            label: 'Events Manager',        desc: 'Create and manage party events.',                                   icon: <Calendar size={18} />,    color: '#007F3D' },
                  { key: 'music',             label: 'Party Music',           desc: 'Add and manage campaign tracks (YouTube-based).',                    icon: <Music size={18} />,       color: '#007F3D' },
                  { key: 'membership-admin',  label: 'Membership',            desc: 'View and manage party members.',                                    icon: <Users size={18} />,       color: '#007F3D' },
                  { key: 'registrations',     label: 'Registrations',         desc: 'Approve or reject member registrations.',                           icon: <CheckCircle size={18} />, color: '#007F3D' },
                  { key: 'results-approval',  label: 'Results Approval',      desc: 'Verify and approve polling station results.',                       icon: <CheckCircle size={18} />, color: '#007F3D' },
                  { key: 'presidential-runoff', label: 'Presidential Runoff', desc: 'Declare an Article 101 runoff & archive concluded election years.', icon: <Shield size={18} />,      color: '#007F3D' },
                  { key: 'past-elections',    label: 'Previous Elections',    desc: 'Upload official results for past Zambian elections (1964 to 2021).',  icon: <Archive size={18} />,     color: '#007F3D' },
                  { key: 'voter-roll-upload', label: 'Voter Roll Upload',     desc: 'Upload the official ECZ voter roll CSV.',                           icon: <FileText size={18} />,    color: '#007F3D' },
                  { key: 'send-emails',       label: 'Send Emails',           desc: 'Write an email and send it to members or supporters.',              icon: <Send size={18} />,        color: '#dc2626' },
                  { key: 'email',             label: 'Email Settings',        desc: 'Configure Resend email service.',                                   icon: <Mail size={18} />,        color: '#007F3D' },
                  { key: 'security-centre',   label: 'Security Centre',       desc: 'Monitor system security and access logs.',                          icon: <ShieldCheck size={18} />, color: '#007F3D' },
                  { key: 'adoption-certs',    label: 'Adoption Certificates', desc: 'Issue and manage adoption certificates.',                           icon: <Award size={18} />,       color: '#007F3D' },
                  { key: 'appointment-certs', label: 'Appointment Certificates', desc: 'Appoint members to national, provincial, district, constituency, or ward offices.', icon: <Shield size={18} />,      color: '#007F3D' },
                  { key: 'chamber-amendments',label: 'Chamber Amendments',    desc: 'Manage chamber amendment submissions.',                             icon: <Building2 size={18} />,   color: '#007F3D' },
                ].map(card => (
                  <button key={card.key} onClick={() => setActive(card.key as SectionKey)}
                    className="flex items-start gap-3 p-4 rounded-2xl text-left w-full transition-all hover:scale-[1.02]"
                    style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}
                    onMouseEnter={e => (e.currentTarget as HTMLElement).style.border = `1px solid ${card.color}40`}
                    onMouseLeave={e => (e.currentTarget as HTMLElement).style.border = '1px solid #CBE6D4'}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: `${card.color}20`, border: `1px solid ${card.color}30`, color: card.color }}>
                      {card.icon}
                    </div>
                    <div>
                      <p style={{ color: '#14402A', fontSize: '0.88rem', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>{card.label}</p>
                      <p className="mt-1" style={{ color: '#45604F', fontSize: '0.73rem', lineHeight: 1.4 }}>{card.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </SuperAdminGate>
        );

      case 'personal-details':
        return (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', color: '#14402A' }}>Personal Details</h2>
              <button onClick={() => setEditing(!editing)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm"
                style={{ background: '#007F3D', color: '#fff', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
                {editing ? <><Save size={14} /> SAVE</> : <><Edit2 size={14} /> EDIT</>}
              </button>
            </div>
            <DashCard title="Manager Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(Object.keys(manager) as (keyof typeof manager)[]).map(k => {
                  const labels: Record<keyof typeof manager, string> = {
                    firstName: 'FIRST NAME', lastName: 'LAST NAME', role: 'ROLE / TITLE',
                    phone: 'PHONE', email: 'EMAIL', province: 'PROVINCE',
                    clearanceLevel: 'CLEARANCE LEVEL', staffId: 'STAFF ID',
                  };
                  return editing ? (
                    <div key={k}>
                      <label className="block text-xs mb-1" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>{labels[k]}</label>
                      <input className="w-full px-3 py-2.5 rounded-xl text-sm" value={manager[k]}
                        onChange={e => setManager(p => ({ ...p, [k]: e.target.value }))}
                        style={{ backgroundColor: '#E3F4E9', border: `1px solid ${A}40`, color: '#14402A', outline: 'none' }} />
                    </div>
                  ) : (
                    <Field key={k} label={labels[k]} value={manager[k]} />
                  );
                })}
              </div>
            </DashCard>
          </div>
        );

      case 'security':
        return (
          <div>
            <h2 className="mb-6" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.4rem', letterSpacing: '0.04em', color: '#14402A' }}>Security Settings</h2>
            <DashCard title="Change Password">
              <div className="max-w-md space-y-4">
                {[
                  { label: 'Current Password', value: pwCurrent, onChange: setPwCurrent },
                  { label: 'New Password', value: pwNew, onChange: setPwNew },
                  { label: 'Confirm New Password', value: pwConfirm, onChange: setPwConfirm },
                ].map(({ label, value, onChange }) => (
                  <div key={label}>
                    <label className="text-xs mb-1 block" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>{label.toUpperCase()}</label>
                    <input type="password" className="w-full px-3 py-2.5 rounded-xl text-sm" placeholder="••••••••"
                      value={value} onChange={e => onChange(e.target.value)}
                      style={{ backgroundColor: '#E3F4E9', border: '1px solid #CBE6D4', color: '#14402A', outline: 'none' }} />
                  </div>
                ))}
                {pwMsg && <p className="text-sm" style={{ color: pwMsg.type === 'success' ? '#007F3D' : '#B91C1C' }}>{pwMsg.text}</p>}
                <button onClick={submitPasswordChange} disabled={pwSaving} className="px-5 py-2.5 rounded-xl text-sm" style={{ background: '#007F3D', color: '#fff', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em', opacity: pwSaving ? 0.6 : 1 }}>
                  {pwSaving ? 'UPDATING…' : 'UPDATE PASSWORD'}
                </button>
              </div>
            </DashCard>
            <div className="mt-6"><DashCard title="Two-step login"><Suspense fallback={null}><TwoStepLogin /></Suspense></DashCard></div>
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <DashboardShell
      accentColor={A}
      title="Management"
      subtitle="BOZ NATIONAL DASHBOARD"
      user={{ name: `${manager.firstName} ${manager.lastName}`, role: manager.role, id: manager.staffId }}
      navGroups={NAV}
      activeSection={active}
      onNavigate={(key) => setActive(key as SectionKey)}
      notifications={2}
    >
      <PersistenceStatusBanner />
      <Suspense fallback={null}><ExposedPassword /></Suspense>
      {LIGHT_SECTIONS.has(active)
        ? <div className="rounded-2xl p-4 sm:p-6" style={{ backgroundColor: '#F4F8F5', color: '#14251b' }}>{renderSection()}</div>
        : renderSection()}
    </DashboardShell>
  );
}
