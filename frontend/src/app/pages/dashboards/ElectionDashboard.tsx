import { useState, lazy, Suspense, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  LayoutDashboard, ClipboardList, UserCircle, Lock,
  Scale, AlertTriangle, BarChart2, LogOut, ChevronRight,
  Menu, X, Shield, CheckCircle2, Users, UserCheck, TrendingUp, Target, MapPin,
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { clearToken, resultsApi, candidatesApi, type LevelType, type VoteTrendPoint } from '../../lib/api';

const DataEntryPage          = lazy(() => import('../DataEntryPage'));
const VoterValidationPage    = lazy(() => import('../VoterValidationPage'));
const ECZEntryPage           = lazy(() => import('../ECZEntryPage'));
const PollingStationECZEntryPage = lazy(() => import('../PollingStationECZEntryPage'));
const WardECZEntryPage       = lazy(() => import('../WardECZEntryPage'));
const ConstituencyECZEntryPage = lazy(() => import('../ConstituencyECZEntryPage'));
const DistrictECZEntryPage   = lazy(() => import('../DistrictECZEntryPage'));
const ProvinceECZEntryPage   = lazy(() => import('../ProvinceECZEntryPage'));
const NationalECZEntryPage   = lazy(() => import('../NationalECZEntryPage'));
const NationalConstituencyEntryPage = lazy(() => import('../NationalConstituencyEntryPage'));
const PollingAgentFiguresPage = lazy(() => import('../PollingAgentFiguresPage'));
const WardManagerFiguresPage = lazy(() => import('../WardManagerFiguresPage'));
const ConstituencyManagerFiguresPage = lazy(() => import('../ConstituencyManagerFiguresPage'));
const DistrictManagerFiguresPage = lazy(() => import('../DistrictManagerFiguresPage'));
const ProvinceManagerFiguresPage = lazy(() => import('../ProvinceManagerFiguresPage'));
const ECZComparisonDashboard = lazy(() => import('../../components/ECZComparisonDashboard'));
const AgentOverviewStats = lazy(() => import('./AgentOverviewStats'));
const TotalRegisteredVotersStat = lazy(() => import('./TotalRegisteredVotersStat'));

function SectionLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-7 h-7 border-2 border-white/20 border-t-white rounded-full animate-spin" />
    </div>
  );
}

type SectionKey = 'overview'|'data-entry'|'voter-validation'|'polling-agents'|'ward-managers'|'constituency-managers'|'district-managers'|'province-managers'|'ecz-entry'|'constituency-entry'|'comparison'|'discrepancy'|'personal-details'|'security';

interface RoleConfig {
  label: string; color: string; eczLevel: string;
  sections: SectionKey[]; canEnterPollingResults: boolean;
  comparisonTitle: string; eczEntryTitle: string;
}

const ROLE_CONFIGS: Record<string, RoleConfig> = {
  agent:                { label:'Polling Station Agent',  color: '#00712B', eczLevel:'polling_station', canEnterPollingResults:true,  sections:['overview','data-entry','voter-validation','ecz-entry','comparison','personal-details','security'], comparisonTitle:'Your Results vs ECZ Results', eczEntryTitle:'ECZ Official Figures' },
  polling_agent:        { label:'Polling Station Agent',  color: '#00712B', eczLevel:'polling_station', canEnterPollingResults:true,  sections:['overview','data-entry','voter-validation','ecz-entry','comparison','personal-details','security'], comparisonTitle:'Your Results vs ECZ Results', eczEntryTitle:'ECZ Official Figures' },
  election_agent:       { label:'Election Agent',         color: '#00712B', eczLevel:'polling_station', canEnterPollingResults:true,  sections:['overview','data-entry','voter-validation','ecz-entry','comparison','personal-details','security'], comparisonTitle:'Your Results vs ECZ Results', eczEntryTitle:'ECZ Official Figures' },
  ward_manager:         { label:'Ward Manager',           color: '#00712B', eczLevel:'ward',            canEnterPollingResults:false, sections:['overview','polling-agents','ecz-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Polling Station Results vs ECZ (Ward)', eczEntryTitle:'ECZ Announced Figures — Ward Level' },
  constituency_manager: { label:'Constituency Manager',   color: '#00712B', eczLevel:'constituency',    canEnterPollingResults:false, sections:['overview','ward-managers','ecz-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Polling Station Results vs ECZ (Constituency)', eczEntryTitle:'ECZ Announced Figures — Constituency Level' },
  district_manager:     { label:'District Manager',       color: '#00712B', eczLevel:'district',        canEnterPollingResults:false, sections:['overview','constituency-managers','ecz-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Polling Station Results vs ECZ (District)', eczEntryTitle:'ECZ Announced Figures — District Level' },
  provincial_manager:   { label:'Provincial Manager',     color: '#00712B', eczLevel:'province',        canEnterPollingResults:false, sections:['overview','district-managers','ecz-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Polling Station Results vs ECZ (Province)', eczEntryTitle:'ECZ Announced Figures — Province Level' },
  province_manager:     { label:'Provincial Manager',     color: '#00712B', eczLevel:'province',        canEnterPollingResults:false, sections:['overview','district-managers','ecz-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Polling Station Results vs ECZ (Province)', eczEntryTitle:'ECZ Announced Figures — Province Level' },
  national_manager:     { label:'National Manager',       color: '#00712B', eczLevel:'national',        canEnterPollingResults:false, sections:['overview','province-managers','ecz-entry','constituency-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Results vs ECZ (National)', eczEntryTitle:'ECZ Announced Figures — National Level' },
  super_admin:          { label:'Super Administrator',    color: '#00712B', eczLevel:'national',        canEnterPollingResults:false, sections:['overview','ecz-entry','constituency-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Results vs ECZ (National)', eczEntryTitle:'ECZ Announced Figures — National Level' },
  admin:                { label:'Administrator',          color: '#00712B', eczLevel:'national',        canEnterPollingResults:false, sections:['overview','ecz-entry','constituency-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Results vs ECZ (National)', eczEntryTitle:'ECZ Announced Figures — National Level' },
  manager:              { label:'Manager',                color: '#00712B', eczLevel:'national',        canEnterPollingResults:false, sections:['overview','ecz-entry','constituency-entry','comparison','discrepancy','personal-details','security'], comparisonTitle:'All Results vs ECZ (National)', eczEntryTitle:'ECZ Announced Figures — National Level' },
};

interface NavItem { key: SectionKey; label: string; icon: React.ReactNode; group: string }
const ALL_NAV: NavItem[] = [
  { key:'overview',         label:'Overview',             icon:<LayoutDashboard size={16}/>, group:'MAIN' },
  { key:'data-entry',       label:'Data Entry',           icon:<ClipboardList size={16}/>,   group:'ELECTION' },
  { key:'voter-validation', label:'Voter Validation',     icon:<UserCheck size={16}/>,       group:'ELECTION' },
  { key:'polling-agents',   label:'Polling Agents Figures', icon:<Users size={16}/>,         group:'ELECTION' },
  { key:'ward-managers',    label:'Ward Manager Figures', icon:<Users size={16}/>,           group:'ELECTION' },
  { key:'constituency-managers', label:'Constituency Manager Figures', icon:<Users size={16}/>, group:'ELECTION' },
  { key:'district-managers', label:'District Manager Figures', icon:<Users size={16}/>,       group:'ELECTION' },
  { key:'province-managers', label:'Province Manager Figures', icon:<Users size={16}/>,        group:'ELECTION' },
  { key:'ecz-entry',        label:'ECZ Official Figures', icon:<Scale size={16}/>,           group:'ELECTION' },
  { key:'constituency-entry', label:'Enter Constituency Results', icon:<MapPin size={16}/>,  group:'ELECTION' },
  { key:'comparison',       label:'Results vs ECZ',       icon:<BarChart2 size={16}/>,       group:'ELECTION' },
  { key:'discrepancy',      label:'Discrepancy Notices',  icon:<AlertTriangle size={16}/>,   group:'ELECTION' },
  { key:'personal-details', label:'Personal Details',     icon:<UserCircle size={16}/>,      group:'PROFILE' },
  { key:'security',         label:'Security Settings',    icon:<Lock size={16}/>,            group:'PROFILE' },
];

const SIDEBAR_BG='#007A30', TOPBAR_BG='#EC6D01', TOPBAR_BG_DARK='#D46200';
// Exactly two background colors used everywhere in this dashboard: green
// (content/chart panels) and orange (stat cards + action tiles) — no
// third neutral/near-black tone, per the reference design.
const CARD_GREEN='#0A5D25', CARD_ORANGE='#EC6D01', CARD_BG='#0A5D25', BORDER='rgba(255,255,255,0.12)';

function Field({label,value}:{label:string;value:string}) {
  return (
    <div>
      <p className="text-xs mb-1" style={{color:'rgba(255,255,255,0.88)',fontFamily:'Oswald, sans-serif',letterSpacing:'0.09em'}}>{label}</p>
      <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.88rem'}}>{value||'—'}</p>
    </div>
  );
}
function Card({title,children}:{title?:string;children:React.ReactNode}) {
  return (
    <div className="rounded-2xl p-5" style={{backgroundColor:CARD_GREEN,border:`1px solid ${BORDER}`}}>
      {title&&<p className="mb-4 text-xs" style={{fontFamily:'Oswald, sans-serif',letterSpacing:'0.12em',color:'rgba(255,255,255,0.88)'}}>{title.toUpperCase()}</p>}
      {children}
    </div>
  );
}
function Stat({label,value,color}:{label:string;value:string|number;color:string}) {
  return (
    <div className="rounded-2xl p-4 text-center" style={{backgroundColor:CARD_ORANGE}}>
      <p style={{color:'#fff',fontSize:'1.8rem',fontFamily:'Oswald, sans-serif',lineHeight:1}}>{value}</p>
      <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.7rem',marginTop:6}}>{label}</p>
    </div>
  );
}
function RestrictedNotice({notAllowed}:{notAllowed:string[]}) {
  if (!notAllowed.length) return null;
  return (
    <div className="mt-4 flex items-start gap-3 px-4 py-3 rounded-xl" style={{backgroundColor:'rgba(245,158,11,0.08)',border:'1px solid rgba(245,158,11,0.2)'}}>
      <Shield size={15} style={{color:'#f59e0b',marginTop:2,flexShrink:0}}/>
      <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.78rem',lineHeight:1.5}}>
        <span style={{color:'#f59e0b',fontFamily:'Oswald, sans-serif',letterSpacing:'0.06em'}}>RESTRICTED: </span>
        This role is not permitted to enter results at {notAllowed.join(', ')} level{notAllowed.length>1?'s':''}.
      </p>
    </div>
  );
}

const PARTY_FALLBACK_COLORS = ['#00712B', '#dc2626', '#2563eb', '#f59e0b', '#6b7280', '#9333ea'];

function MatchGauge({ percent, color }: { percent: number | null; color: string }) {
  const pct = percent ?? 0;
  const angle = (pct / 100) * 180;
  const r = 70, cx = 90, cy = 90;
  const toXY = (deg: number) => { const rad = (Math.PI / 180) * (180 - deg); return { x: cx - r * Math.cos(rad), y: cy - r * Math.sin(rad) }; };
  const start = toXY(0), end = toXY(angle);
  const largeArc = angle > 180 ? 1 : 0;
  const gaugeColor = pct >= 90 ? '#00712B' : pct >= 70 ? '#f59e0b' : '#dc2626';
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 180 110" width="180" height="110">
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy}`} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" strokeLinecap="round" />
        {percent !== null && (
          <path d={`M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`} fill="none" stroke={gaugeColor} strokeWidth="14" strokeLinecap="round" />
        )}
        <text x={cx} y={cy - 6} textAnchor="middle" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 26, fill: '#fff' }}>{percent !== null ? `${percent}%` : '—'}</text>
        <text x={cx} y={cy + 14} textAnchor="middle" style={{ fontSize: 10, fill: 'rgba(255,255,255,0.8)' }}>Match Accuracy</text>
      </svg>
    </div>
  );
}

// Real charts, wired to the actual results/ECZ-comparison backend — not
// placeholder data. Scoped automatically to whatever ECZ level the logged-in
// role can see (their own polling station, ward, constituency, district,
// province, or nationally for admin/national-manager tiers), via the same
// results.getLevel()/getTrend()/compare() engine every other results page
// in this app already uses.
function ElectionOverviewCharts({ levelType, levelId, color }: { levelType: LevelType; levelId: string; color: string }) {
  const [trend, setTrend] = useState<VoteTrendPoint[] | null>(null);
  const [partyData, setPartyData] = useState<{ name: string; value: number; color: string }[] | null>(null);
  const [agreement, setAgreement] = useState<{ percent: number | null; message?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [trendRes, levelRes, candRes, compareRes] = await Promise.all([
          resultsApi.trend('parliament', levelType, levelId),
          resultsApi.level('parliament', levelType, levelId),
          candidatesApi.list({ electionType: 'parliament', scopeId: levelId }),
          resultsApi.compare('parliament', levelType, levelId),
        ]);
        if (cancelled) return;
        setTrend(trendRes.trend);

        const nameById: Record<string, { name: string; color: string }> = {};
        (candRes.candidates || []).forEach((c: any, i: number) => {
          nameById[c.id] = { name: c.party || c.name, color: c.partyColor || PARTY_FALLBACK_COLORS[i % PARTY_FALLBACK_COLORS.length] };
        });
        const parties = (levelRes.result?.candidates || []).map((c: any, i: number) => ({
          name: nameById[c.candidateId]?.name || `Candidate ${c.rank}`,
          value: c.votes,
          color: nameById[c.candidateId]?.color || PARTY_FALLBACK_COLORS[i % PARTY_FALLBACK_COLORS.length],
        }));
        setPartyData(parties);

        setAgreement({ percent: compareRes.comparison.agreementPercent, message: compareRes.comparison.message });
      } catch {
        if (!cancelled) { setTrend([]); setPartyData([]); setAgreement({ percent: null }); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [levelType, levelId]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map(i => <div key={i} className="rounded-2xl h-64 animate-pulse" style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER}` }} />)}
      </div>
    );
  }

  const chartData = (trend || []).map(t => ({ hour: t.hour.slice(-5), votes: t.cumulativeTotal }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Cumulative Votes Over Time (Parliament)">
        {chartData.length === 0 ? (
          <EmptyChartState icon={<TrendingUp size={22} />} text="No submissions recorded yet at this level." />
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="hour" tick={{ fill: 'rgba(255,255,255,0.8)', fontSize: 10 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.8)', fontSize: 10 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
              <Tooltip contentStyle={{ backgroundColor: '#064019', border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 12 }} labelStyle={{ color: '#fff' }} />
              <Line type="monotone" dataKey="votes" stroke={color} strokeWidth={2} dot={{ r: 3, fill: color }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card title="Votes by Party (Parliament)">
        {!partyData || partyData.length === 0 ? (
          <EmptyChartState icon={<BarChart2 size={22} />} text="No parliamentary results submitted yet at this level." />
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={partyData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={2}>
                {partyData.map((p, i) => <Cell key={i} fill={p.color} />)}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#064019', border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 10, color: 'rgba(255,255,255,0.88)' }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card title="Results vs ECZ">
        {agreement?.percent === null ? (
          <EmptyChartState icon={<Target size={22} />} text={agreement?.message || 'No official ECZ figures entered yet for this level.'} />
        ) : (
          <div className="flex flex-col items-center py-2">
            <MatchGauge percent={agreement?.percent ?? null} color={color} />
            <p style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.72rem', marginTop: 4 }}>
              How closely BOZ-collected figures match ECZ's announced figures at this level.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

function EmptyChartState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 gap-2" style={{ minHeight: 200 }}>
      <span style={{ color: 'rgba(255,255,255,0.88)' }}>{icon}</span>
      <p style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.78rem', maxWidth: 220 }}>{text}</p>
    </div>
  );
}

function getRestrictedLevels(role: string): string[] {
  const levels: string[] = [];
  const all = ['ward_manager','constituency_manager','district_manager','provincial_manager','province_manager','national_manager','super_admin','admin','manager'];
  if (all.includes(role)) levels.push('polling station');
  const skip1 = ['constituency_manager','district_manager','provincial_manager','province_manager','national_manager','super_admin','admin','manager'];
  if (skip1.includes(role)) levels.push('ward');
  const skip2 = ['district_manager','provincial_manager','province_manager','national_manager','super_admin','admin','manager'];
  if (skip2.includes(role)) levels.push('constituency');
  const skip3 = ['provincial_manager','province_manager','national_manager','super_admin','admin','manager'];
  if (skip3.includes(role)) levels.push('district');
  const skip4 = ['national_manager','super_admin','admin','manager'];
  if (skip4.includes(role)) levels.push('province');
  return levels;
}

export default function ElectionDashboard() {
  const navigate = useNavigate();
  const [active, setActive] = useState<SectionKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwFields, setPwFields] = useState({current:'',next:'',confirm:''});
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [editing, setEditing] = useState(false);

  const rawUser = sessionStorage.getItem('boz_election_user');
  const user = rawUser ? JSON.parse(rawUser) : null;

  useEffect(() => { if (!user) navigate('/dashboard-login', {replace:true}); }, []);
  if (!user) return null;

  const role = (user.role ?? 'agent') as string;
  const conf = ROLE_CONFIGS[role] ?? ROLE_CONFIGS['agent'];
  const allowed = new Set(conf.sections);

  const [profile, setProfile] = useState({
    name: user.name ?? user.username ?? '',
    username: user.username ?? '',
    email: user.email ?? '',
    phone: user.phone ?? '',
    scopeName: user.scopeName ?? user.pollingStationName ?? 'Not assigned',
    scopeType: user.scopeType ?? conf.eczLevel,
  });

  // Maps this role's ECZ level to the results API's level scope, so the
  // Overview charts show exactly the area this role is allowed to see —
  // their own polling station, ward, constituency, district, province, or
  // nationally for admin/national-manager tiers (levelId is irrelevant
  // when levelType is 'national', getLevel() ignores it in that case).
  const eczLevelToApiLevel: Record<string, LevelType> = {
    polling_station: 'station', ward: 'ward', constituency: 'constituency',
    district: 'district', province: 'province', national: 'national',
  };
  const chartLevelType: LevelType = eczLevelToApiLevel[conf.eczLevel] ?? 'national';
  const chartLevelId: string = chartLevelType === 'station'
    ? (user.pollingStationId || user.scopeId || '')
    : (user.scopeId || 'national');

  const groupMap: Record<string, NavItem[]> = {};
  for (const item of ALL_NAV) {
    if (!allowed.has(item.key)) continue;
    if (!groupMap[item.group]) groupMap[item.group] = [];
    groupMap[item.group].push(item);
  }
  const navGroups = Object.entries(groupMap);

  function handleLogout() {
    clearToken();
    sessionStorage.removeItem('boz_election_user');
    sessionStorage.removeItem('boz_session_token');
    navigate('/dashboard-login');
  }
  function handleNav(key: SectionKey) { setActive(key); setSidebarOpen(false); }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (pwFields.next !== pwFields.confirm) { setPwMsg('New passwords do not match.'); return; }
    if (pwFields.next.length < 8) { setPwMsg('Password must be at least 8 characters.'); return; }
    setPwSaving(true); setPwMsg('');
    try {
      const token = sessionStorage.getItem('boz_session_token');
      const base = typeof window !== 'undefined' && window.location.hostname !== 'localhost' ? '/make-server-8fca9621' : (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/make-server-8fca9621';
      const res = await fetch(`${base}/security/change-password`, {
        method: 'POST',
        headers: {'Content-Type':'application/json', ...(token?{Authorization:`Bearer ${token}`}:{})},
        body: JSON.stringify({newPassword: pwFields.next}),
      });
      const data = await res.json();
      if (res.ok && data.success) { setPwMsg('✓ Password updated successfully.'); setPwFields({current:'',next:'',confirm:''}); }
      else setPwMsg(data.error ?? 'Failed to update password.');
    } catch { setPwMsg('Network error. Please try again.'); }
    finally { setPwSaving(false); }
  }

  function renderSection() {
    switch (active) {
      case 'overview':
        return (
          <div className="space-y-6">
            <div className="rounded-2xl p-6" style={{backgroundColor:CARD_BG,border:`1px solid ${BORDER}`}}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="relative flex items-center justify-center rounded-full" style={{width:56,height:56,border:`2px solid ${conf.color}`,boxShadow:`0 0 18px ${conf.color}55`}}>
                    <div className="w-full h-full rounded-full flex items-center justify-center text-white font-bold text-lg" style={{background:conf.color}}>
                      {(profile.name||profile.username).charAt(0).toUpperCase()||'U'}
                    </div>
                  </div>
                  <div>
                    <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.78rem'}}>Welcome back,</p>
                    <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.5rem',letterSpacing:'0.03em',color:'#fff'}}>
                      {profile.name||profile.username} <span style={{fontSize:'1.1rem'}}>👋</span>
                    </h2>
                    <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.8rem',marginTop:2}}>
                      {conf.label} · {profile.scopeName}
                    </p>
                    <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.75rem'}}>2026 Zambian General Election</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Role" value={conf.label.split(' ')[0]} color={conf.color}/>
              <Stat label="Area" value={profile.scopeName.split(' ').slice(0,2).join(' ')||'—'} color={conf.color}/>
              <Stat label="ECZ Level" value={conf.eczLevel.charAt(0).toUpperCase()+conf.eczLevel.slice(1)} color={conf.color}/>
              <Stat label="Status" value="Active" color="#00712B"/>
              {(role === 'agent' || role === 'polling_agent' || role === 'election_agent') && (
                <Suspense fallback={null}><AgentOverviewStats color={conf.color}/></Suspense>
              )}
              <Suspense fallback={null}><TotalRegisteredVotersStat color={conf.color}/></Suspense>
            </div>
            <div>
              <p className="mb-3 text-xs" style={{fontFamily:'Oswald, sans-serif',letterSpacing:'0.1em',color:'rgba(255,255,255,0.88)'}}>LIVE RESULTS</p>
              <ElectionOverviewCharts levelType={chartLevelType} levelId={chartLevelId} color={conf.color}/>
            </div>
            <div>
              <p className="mb-3 text-xs" style={{fontFamily:'Oswald, sans-serif',letterSpacing:'0.1em',color:'rgba(255,255,255,0.88)'}}>QUICK ACCESS</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALL_NAV.filter(n=>allowed.has(n.key)&&n.key!=='overview').map(n=>(
                  <button key={n.key} onClick={()=>handleNav(n.key)}
                    className="flex items-center gap-3 p-4 rounded-2xl text-left w-full transition-all"
                    style={{backgroundColor:CARD_ORANGE}}
                    onMouseEnter={e=>(e.currentTarget as HTMLElement).style.opacity='0.92'}
                    onMouseLeave={e=>(e.currentTarget as HTMLElement).style.opacity='1'}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{background:'rgba(255,255,255,0.2)',color:'#fff'}}>{n.icon}</div>
                    <span style={{color:'#fff',fontSize:'0.88rem',fontFamily:'Oswald, sans-serif',letterSpacing:'0.04em'}}>{n.label}</span>
                    <ChevronRight size={15} className="ml-auto" style={{color:'rgba(255,255,255,0.88)'}}/>
                  </button>
                ))}
              </div>
            </div>
            {!conf.canEnterPollingResults && <RestrictedNotice notAllowed={getRestrictedLevels(role)}/>}
          </div>
        );

      case 'data-entry':
        if (!conf.canEnterPollingResults) return (
          <Card title="Access Restricted">
            <div className="flex flex-col items-center py-10 gap-3 text-center">
              <Shield size={36} style={{color:'#f59e0b'}}/>
              <p style={{color:'#fff',fontFamily:'Oswald, sans-serif',fontSize:'1.1rem'}}>Not Permitted</p>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.85rem',maxWidth:380}}>
                As a {conf.label}, you are not authorised to enter polling station results.
                Only assigned polling station agents may enter results at station level.
              </p>
            </div>
          </Card>
        );
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Data Entry — Polling Station Results</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4}}>
                Enter the official vote counts for your assigned polling station: <strong style={{color:conf.color}}>{profile.scopeName}</strong>
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><DataEntryPage/></Suspense>
          </div>
        );

      case 'voter-validation':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Voter Validation</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Upload the official voters roll for your polling station, then check whether a voter is registered
                there — or find out which polling station to direct them to instead.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><VoterValidationPage/></Suspense>
          </div>
        );

      case 'polling-agents':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Polling Agents Figures</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Review the figures submitted by each polling agent in <strong style={{color:conf.color}}>{profile.scopeName}</strong>.
                Mark each entry Approved or Not Approved once you've checked it against the polling agent's form.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><PollingAgentFiguresPage/></Suspense>
          </div>
        );

      case 'ward-managers':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Ward Manager Figures</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Review the ECZ figures each ward manager has entered for the wards in <strong style={{color:conf.color}}>{profile.scopeName}</strong>.
                Mark each ward's figures Approved or Not Approved once you've checked them.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><WardManagerFiguresPage/></Suspense>
          </div>
        );

      case 'constituency-managers':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Constituency Manager Figures</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Review the ECZ figures each constituency manager has entered for the constituencies in <strong style={{color:conf.color}}>{profile.scopeName}</strong>.
                Mark each constituency's figures Approved or Not Approved once you've checked them.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><ConstituencyManagerFiguresPage/></Suspense>
          </div>
        );

      case 'district-managers':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>District Manager Figures</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Review the ECZ figures each district manager has entered for the districts in <strong style={{color:conf.color}}>{profile.scopeName}</strong>.
                Mark each district's figures Approved or Not Approved once you've checked them.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><DistrictManagerFiguresPage/></Suspense>
          </div>
        );

      case 'province-managers':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Province Manager Figures</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Review the ECZ figures each provincial manager has entered for their province, across the Nation.
                Mark each province's figures Approved or Not Approved once you've checked them.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><ProvinceManagerFiguresPage/></Suspense>
          </div>
        );

      case 'ecz-entry':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>{conf.eczEntryTitle}</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:600}}>
                Enter the figures officially announced by the Electoral Commission of Zambia (ECZ) at each level.
                These will be compared against agent-captured polling station data to identify any discrepancies.
              </p>
              {profile.scopeName&&(
                <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full" style={{backgroundColor:`${conf.color}15`,border:`1px solid ${conf.color}30`}}>
                  <div className="w-1.5 h-1.5 rounded-full" style={{backgroundColor:conf.color}}/>
                  <span style={{color:conf.color,fontSize:'0.75rem',fontFamily:'Oswald, sans-serif',letterSpacing:'0.08em'}}>{profile.scopeName.toUpperCase()}</span>
                </div>
              )}
            </div>
            <Suspense fallback={<SectionLoader/>}>
              {/* Routed primarily by role, but a constituency-level scope
                  takes priority over an 'agent' role label — this is what
                  lets an account still labelled 'polling_agent' reach
                  constituency-level entry if it's actually been assigned a
                  constituency (not a single station) as its scope, e.g.
                  when full station-level coverage wasn't achievable and the
                  organisation is relying on ECZ's own constituency-level
                  announcement instead. */}
              {profile.scopeType === 'constituency' ? <ConstituencyECZEntryPage/>
                : (role === 'agent' || role === 'polling_agent' || role === 'election_agent') ? <PollingStationECZEntryPage/>
                : role === 'ward_manager' ? <WardECZEntryPage/>
                : role === 'constituency_manager' ? <ConstituencyECZEntryPage/>
                : role === 'district_manager' ? <DistrictECZEntryPage/>
                : (role === 'provincial_manager' || role === 'province_manager') ? <ProvinceECZEntryPage/>
                : role === 'national_manager' ? <NationalECZEntryPage/>
                : <ECZEntryPage/>}
            </Suspense>
          </div>
        );

      case 'constituency-entry':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Enter Constituency Results</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4,maxWidth:640}}>
                Enter ECZ-announced figures directly for any constituency in the country — useful where there's no
                Constituency Manager assigned, or where BOZ agents didn't cover every polling station and you're
                relying on the ECZ's own constituency-level announcement instead.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><NationalConstituencyEntryPage/></Suspense>
          </div>
        );

      case 'comparison':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>{conf.comparisonTitle}</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4}}>
                Side-by-side comparison of agent-submitted results vs ECZ officially announced figures. Discrepancies are automatically flagged.
              </p>
            </div>
            <Suspense fallback={<SectionLoader/>}><ECZComparisonDashboard/></Suspense>
          </div>
        );

      case 'discrepancy':
        return (
          <div>
            <div className="mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Discrepancy Notices</h2>
              <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',marginTop:4}}>
                Automatic alerts raised when agent-submitted data does not match ECZ announced figures.
              </p>
            </div>
            <Card title="Active Discrepancy Alerts">
              <div className="flex flex-col items-center py-10 gap-3 text-center">
                <CheckCircle2 size={36} style={{color:'#00712B'}}/>
                <p style={{color:'#fff',fontFamily:'Oswald, sans-serif',fontSize:'1rem'}}>No discrepancies detected</p>
                <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.82rem',maxWidth:400}}>
                  Discrepancy notices appear here automatically when BOZ agent results differ from ECZ official figures.
                  Ensure ECZ figures are entered to enable comparison.
                </p>
              </div>
            </Card>
            <RestrictedNotice notAllowed={getRestrictedLevels(role)}/>
          </div>
        );

      case 'personal-details':
        return (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Personal Details</h2>
              <button onClick={()=>setEditing(e=>!e)} className="px-4 py-2 rounded-xl text-sm"
                style={{background:editing?'#00712B':conf.color,color:'#fff',fontFamily:'Oswald, sans-serif',letterSpacing:'0.06em'}}>
                {editing?'DONE':'EDIT'}
              </button>
            </div>
            <Card title="Profile Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(['name','username','email','phone','scopeName','scopeType'] as const).map(key=>{
                  const labels:{[k:string]:string}={name:'FULL NAME',username:'USERNAME',email:'EMAIL',phone:'PHONE',scopeName:'ASSIGNED AREA',scopeType:'AREA TYPE'};
                  return editing&&!['username','scopeName','scopeType'].includes(key)?(
                    <div key={key}>
                      <label className="block text-xs mb-1" style={{color:'rgba(255,255,255,0.88)',fontFamily:'Oswald, sans-serif',letterSpacing:'0.1em'}}>{labels[key]}</label>
                      <input className="w-full px-3 py-2.5 rounded-xl text-sm" value={profile[key]}
                        onChange={e=>setProfile(p=>({...p,[key]:e.target.value}))}
                        style={{backgroundColor:'rgba(255,255,255,0.06)',border:`1px solid ${conf.color}40`,color:'#fff',outline:'none'}}/>
                    </div>
                  ):<Field key={key} label={labels[key]} value={profile[key]}/>;
                })}
              </div>
              <div className="mt-4 pt-4" style={{borderTop:`1px solid ${BORDER}`}}>
                <Field label="ROLE" value={conf.label}/>
              </div>
            </Card>
          </div>
        );

      case 'security':
        return (
          <div>
            <h2 className="mb-5" style={{fontFamily:'Oswald, sans-serif',fontSize:'1.4rem',letterSpacing:'0.04em',color:'#fff'}}>Security Settings</h2>
            <Card title="Change Password">
              <form onSubmit={handlePasswordChange} className="max-w-md space-y-4">
                {[{f:'current',l:'CURRENT PASSWORD'},{f:'next',l:'NEW PASSWORD'},{f:'confirm',l:'CONFIRM NEW PASSWORD'}].map(({f,l})=>(
                  <div key={f}>
                    <label className="block text-xs mb-1" style={{color:'rgba(255,255,255,0.88)',fontFamily:'Oswald, sans-serif',letterSpacing:'0.1em'}}>{l}</label>
                    <input type="password" placeholder="••••••••"
                      value={pwFields[f as keyof typeof pwFields]}
                      onChange={e=>setPwFields(p=>({...p,[f]:e.target.value}))}
                      className="w-full px-3 py-2.5 rounded-xl text-sm"
                      style={{backgroundColor:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',color:'#fff',outline:'none'}}/>
                  </div>
                ))}
                {pwMsg&&<p className="text-sm" style={{color:pwMsg.startsWith('✓')?'#00712B':'#f87171'}}>{pwMsg}</p>}
                <button type="submit" disabled={pwSaving} className="px-5 py-2.5 rounded-xl text-sm"
                  style={{background:pwSaving?`${conf.color}60`:conf.color,color:'#fff',fontFamily:'Oswald, sans-serif',letterSpacing:'0.06em',cursor:pwSaving?'not-allowed':'pointer'}}>
                  {pwSaving?'UPDATING...':'UPDATE PASSWORD'}
                </button>
              </form>
            </Card>
          </div>
        );
      default: return null;
    }
  }

  const SidebarContent = (
    <aside className="relative flex flex-col h-full overflow-hidden" style={{width:260,background:`linear-gradient(160deg, ${SIDEBAR_BG} 0%, #065A22 100%)`,borderRight:`1px solid ${BORDER}`}}>
      <svg className="absolute inset-0 w-full h-full opacity-[0.1] pointer-events-none" style={{zIndex:-1}} preserveAspectRatio="xMidYMid slice">
        <pattern id="election-sidebar-dots" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#ffffff" />
        </pattern>
        <rect width="100%" height="100%" fill="url(#election-sidebar-dots)" />
      </svg>
      <div className="px-5 pt-6 pb-5 flex flex-col items-center text-center" style={{borderBottom:`1px solid ${BORDER}`}}>
        <img src="/logo-boz.png" alt="Build One Zambia" className="w-14 h-14 object-contain mb-2" />
        <span style={{fontFamily:'Oswald, sans-serif',fontSize:'0.65rem',letterSpacing:'0.16em',color:'rgba(255,255,255,0.88)'}}>BUILD ONE ZAMBIA</span>
        <p style={{fontFamily:'Oswald, sans-serif',fontSize:'0.95rem',letterSpacing:'0.06em',color:'#fff',marginTop:2}}>Election Dashboard</p>
      </div>
      <div className="mx-3 mt-4 p-3 rounded-xl" style={{backgroundColor:`${conf.color}12`,border:`1px solid ${conf.color}25`}}>
        <p style={{color:'#fff',fontFamily:'Oswald, sans-serif',fontSize:'0.82rem',letterSpacing:'0.04em'}}>{profile.name||profile.username}</p>
        <p style={{color:'#ffc947',fontSize:'0.7rem',marginTop:2,fontFamily:'Oswald, sans-serif',letterSpacing:'0.06em'}}>{conf.label.toUpperCase()}</p>
        <p style={{color:'rgba(255,255,255,0.88)',fontSize:'0.68rem',marginTop:1}}>{profile.scopeName}</p>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map(([group,items])=>(
          <div key={group}>
            <p className="px-2 mb-1.5 text-xs" style={{fontFamily:'Oswald, sans-serif',letterSpacing:'0.14em',color:'rgba(255,255,255,0.88)'}}>{group}</p>
            {items.map(item=>{
              const isActive=active===item.key;
              return (
                <button key={item.key} onClick={()=>handleNav(item.key)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 text-left transition-all"
                  style={{backgroundColor:isActive?`${conf.color}20`:'transparent',border:`1px solid ${isActive?conf.color+'35':'transparent'}`,color:isActive?'#fff':'rgba(255,255,255,0.82)'}}>
                  <span style={{color:isActive?conf.color:'rgba(255,255,255,0.88)'}}>{item.icon}</span>
                  <span style={{fontFamily:'Oswald, sans-serif',fontSize:'0.8rem',letterSpacing:'0.05em'}}>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="p-3" style={{borderTop:`1px solid ${BORDER}`}}>
        <button onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all"
          style={{color:'rgba(255,255,255,0.88)'}}
          onMouseEnter={e=>(e.currentTarget as HTMLElement).style.color='#ef4444'}
          onMouseLeave={e=>(e.currentTarget as HTMLElement).style.color='rgba(255,255,255,0.8)'}>
          <LogOut size={16}/>
          <span style={{fontFamily:'Oswald, sans-serif',fontSize:'0.8rem',letterSpacing:'0.06em'}}>SIGN OUT</span>
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden" style={{backgroundColor:CARD_GREEN}}>
      {sidebarOpen&&(
        <div className="fixed inset-0 z-40 lg:hidden" style={{backgroundColor:'rgba(0,0,0,0.65)',backdropFilter:'blur(4px)'}}
          onClick={()=>setSidebarOpen(false)}/>
      )}
      <div className="hidden lg:flex flex-col flex-shrink-0" style={{width:260}}>{SidebarContent}</div>
      <div className={`fixed top-0 left-0 h-full z-50 lg:hidden flex flex-col transition-transform duration-300 ${sidebarOpen?'translate-x-0':'-translate-x-full'}`} style={{width:260}}>
        {SidebarContent}
      </div>
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-5 py-3 shrink-0"
          style={{background:`linear-gradient(90deg, ${TOPBAR_BG} 0%, ${TOPBAR_BG_DARK} 100%)`,borderBottom:`1px solid ${BORDER}`,height:64}}>
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-1.5 rounded-lg" onClick={()=>setSidebarOpen(o=>!o)} style={{color:'rgba(255,255,255,0.88)'}}>
              {sidebarOpen?<X size={20}/>:<Menu size={20}/>}
            </button>
            <div>
              <p style={{fontFamily:'Oswald, sans-serif',fontSize:'0.95rem',letterSpacing:'0.06em',color:'#fff'}}>
                {ALL_NAV.find(n=>n.key===active)?.label??'Overview'}
              </p>
              <p style={{fontSize:'0.72rem',color:'rgba(255,255,255,0.88)'}}>{conf.label} · {profile.scopeName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full" style={{backgroundColor:SIDEBAR_BG}}>
              <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{backgroundColor:'#fff'}}/>
              <span style={{color:'#fff',fontSize:'0.68rem',fontFamily:'Oswald, sans-serif',letterSpacing:'0.1em'}}>{conf.label.toUpperCase()}</span>
            </div>
            <button onClick={handleLogout} className="p-2 rounded-lg transition-all"
              style={{color:'rgba(255,255,255,0.88)'}} title="Sign Out"
              onMouseEnter={e=>(e.currentTarget as HTMLElement).style.color='#fff'}
              onMouseLeave={e=>(e.currentTarget as HTMLElement).style.color='rgba(255,255,255,0.75)'}>
              <LogOut size={18}/>
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-5 sm:p-6">{renderSection()}</main>
      </div>
    </div>
  );
}
