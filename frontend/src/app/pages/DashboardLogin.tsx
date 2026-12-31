/**
 * BUILD ONE ZAMBIA — BOZ Portal Login
 *
 * A single, unified sign-in for every dashboard type: Member, Election
 * (polling agents through provincial/national managers), Management
 * (admin/super_admin), Cooperative, Internship, and Chamber of Commerce.
 *
 * There is no "pick your dashboard first" step. The person just signs in
 * with their email/username and password, and the backend's response — the role
 * assigned to their account when it was approved — tells this page which
 * dashboard to send them to. Nobody needs to know or choose their own
 * role; it's detected automatically from their credentials.
 */

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { Mail, Lock, LockOpen, Eye, EyeOff, ArrowRight, ShieldCheck, Users, BarChart3, Loader2, AlertCircle } from 'lucide-react';
import { authApi, setToken } from '../lib/api';
import { PortalLogo, PortalSky, PortalTown } from '../components/PortalScene';
import '../../styles/portal.css';

const GREEN = '#007F3D';
const GREEN_DARK = '#007F3D';
// Sampled directly from the reference design's right panel — a vivid,
// saturated orange, not a darkened/browned-down version of it.
const ORANGE = '#C2570C';
const ORANGE_DARK = '#C2570C';

// Where each backend role lands. Every dashboard-facing role in the system
// must resolve to something here — if a role isn't listed, the person sees
// a clear "contact an administrator" message instead of a silent failure.
function routeForRole(role: string): string | null {
  const ELECTION_ROLES = [
    'polling_agent', 'agent', 'election_agent',
    'ward_manager', 'constituency_manager', 'district_manager',
    'provincial_manager', 'province_manager', 'national_manager',
  ];
  const MANAGEMENT_ROLES = ['super_admin', 'admin', 'manager'];

  if (role === 'member') return '/dashboard/member';
  if (role === 'cooperative') return '/dashboard/cooperative';
  if (role === 'internship') return '/dashboard/internship';
  if (role === 'chamber') return '/dashboard/chamber';
  if (role === 'intl_party') return '/dashboard/intl-party';
  if (ELECTION_ROLES.includes(role)) return '/dashboard/election';
  if (MANAGEMENT_ROLES.includes(role)) return '/dashboard/manager';
  return null;
}

const REMEMBERED_EMAIL_KEY = 'boz_remembered_email';

const FEATURES = [
  { icon: ShieldCheck, title: 'Secure & Trusted', text: 'Enterprise-grade security protects your data and privacy.' },
  { icon: Users, title: 'Role-Based Access', text: 'Your account automatically opens the right dashboard for your role.' },
  { icon: BarChart3, title: 'All in One Platform', text: 'Membership, elections, cooperatives, and more in one secure place.' },
];

const WORDS = ['membership', 'elections', 'cooperatives', 'your party'];

export default function DashboardLogin() {
  // One clock for the promises on the left and the changing word.
  const [turn, setTurn] = useState(0);
  useEffect(() => { const t = setInterval(() => setTurn(n => n + 1), 3200); return () => clearInterval(t); }, []);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (saved) {
      setEmail(saved);
      setRemember(true);
    }
  }, []);

  const [code, setCode] = useState('');
  const [codeNeeded, setCodeNeeded] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email/username and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.login(email.trim(), password, code.trim());
      const user = res.user as unknown as { role: string; active?: boolean };

      if (user.active === false) {
        setError('Your account is pending approval. You\u2019ll be able to sign in once an administrator approves your application.');
        setLoading(false);
        return;
      }

      const destination = routeForRole(user.role);
      if (!destination) {
        setError(`Your account role ("${user.role}") isn\u2019t linked to a dashboard yet. Please contact an administrator.`);
        setLoading(false);
        return;
      }

      setToken(res.token);
      sessionStorage.setItem('boz_session_token', res.token);
      sessionStorage.setItem('boz_election_user', JSON.stringify(res.user));

      if (remember) localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
      else localStorage.removeItem(REMEMBERED_EMAIL_KEY);

      navigate(destination);
    } catch (err) {
      if ((err as { codeNeeded?: boolean }).codeNeeded) setCodeNeeded(true);
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
      setLoading(false);
    }
  }

  return (
    <div className="pt min-h-screen flex items-center justify-center p-4" style={{ background: `linear-gradient(160deg, ${ORANGE} 0%, ${ORANGE_DARK} 100%)` }}>
      <PortalSky />
      <div
        className="pt-card w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 overflow-hidden"
        style={{ borderRadius: '24px', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6)', minHeight: '640px' }}
      >
        {/* Left — brand panel */}
        <div className="relative hidden lg:flex flex-col p-10 overflow-hidden" style={{ background: `linear-gradient(160deg, ${GREEN} 0%, ${GREEN_DARK} 100%)` }}>
          {/* dotted world-map texture */}
          <svg aria-hidden="true" className="pt-dots absolute -inset-7 opacity-[0.16] pointer-events-none" style={{ width: 'calc(100% + 56px)', height: 'calc(100% + 56px)' }} preserveAspectRatio="xMidYMid slice">
            <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.4" fill="#ffffff" />
            </pattern>
            <rect width="100%" height="100%" fill="url(#dots)" />
          </svg>

          <div className="relative z-10 flex flex-col h-full">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="pt-in mb-3"><PortalLogo /></div>
              <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '2.2rem', letterSpacing: '0.02em', color: '#ffffff' }}>
                <span className="sr-only">BOZ PORTAL</span>
                <span className="pt-title" aria-hidden="true">{[...'BOZ PORTAL'].map((c, i) => <span key={i} style={{ '--i': i, color: i > 3 ? 'var(--boz-gold)' : undefined } as React.CSSProperties}>{c}</span>)}</span>
              </h1>
              <p className="text-sm mt-2 max-w-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>
                <span className="sr-only">Your gateway to membership, elections and cooperatives.</span>
                <span aria-hidden="true">Your gateway to <span key={turn} className="pt-word">{WORDS[turn % WORDS.length]}</span></span>
              </p>
            </div>

            <div className="h-px w-full mb-5" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }} />

            <div className="flex flex-col gap-2">
              {FEATURES.map((f, i) => (
                <div key={f.title} className="pt-in" style={{ '--i': i + 5 } as React.CSSProperties}><div className="pt-feature flex items-start gap-4" data-on={turn % FEATURES.length === i}>
                  <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#ffffff' }}>
                    <f.icon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold mb-0.5" style={{ color: '#ffffff' }}>{f.title}</p>
                    <p className="text-xs leading-relaxed" style={{ color: 'rgba(255,255,255,0.95)' }}>{f.text}</p>
                  </div>
                </div></div>
              ))}
            </div>

            <div className="mt-auto pt-6 -mx-4"><PortalTown /></div>
          </div>
        </div>

        {/* Right — login form */}
        <div className="flex flex-col justify-center px-6 py-12 sm:px-14" style={{ background: `linear-gradient(200deg, ${ORANGE} 0%, ${ORANGE_DARK} 100%)` }}>
          <div className="w-full max-w-sm mx-auto">
            <div className="flex flex-col items-center text-center mb-8">
              <div className="lg:hidden pt-in mb-1"><PortalLogo small /></div>
              <p className="lg:hidden pt-in mb-5" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.7rem', color: '#fff' }}>BOZ <span style={{ color: 'var(--boz-gold)' }}>PORTAL</span></p>
              <div className="pt-in pt-lock hidden lg:flex w-14 h-14 rounded-full items-center justify-center mb-4" data-ready={!!email.trim() && !!password} style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}>
                {email.trim() && password ? <LockOpen className="w-6 h-6" style={{ color: '#fff' }} /> : <Lock className="w-6 h-6" style={{ color: '#fff' }} />}
              </div>
              <h2 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.5rem', color: '#fff' }}>Welcome Back</h2>
              <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.95)' }}>Sign in to access your dashboard</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="pt-in pt-field" style={{ '--i': 2 } as React.CSSProperties}>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'rgba(255,255,255,0.95)' }}>Email or Username</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'rgba(255,255,255,0.95)' }} />
                  <input
                    type="text"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="youremail@example.com or username"
                    autoComplete="username"
                    className="w-full pl-10 pr-4 py-3 rounded-lg text-sm"
                    style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', outline: 'none' }}
                    onFocus={e => { e.currentTarget.style.borderColor = '#ffffff'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(255,255,255,0.25)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.35)'; e.currentTarget.style.boxShadow = 'none'; }}
                  />
                </div>
              </div>

              <div className="pt-in pt-field" style={{ '--i': 3 } as React.CSSProperties}>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'rgba(255,255,255,0.95)' }}>Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'rgba(255,255,255,0.95)' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-11 py-3 rounded-lg text-sm"
                    style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', outline: 'none' }}
                    onFocus={e => { e.currentTarget.style.borderColor = '#ffffff'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(255,255,255,0.25)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.35)'; e.currentTarget.style.boxShadow = 'none'; }}
                  />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(s => !s)} className="absolute right-3.5 top-1/2 -translate-y-1/2" style={{ color: 'rgba(255,255,255,0.95)' }}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {codeNeeded && (
                <div>
                  <label htmlFor="login-code" className="block text-xs font-medium mb-1.5" style={{ color: '#ffffff' }}>Code from your authenticator app</label>
                  <input id="login-code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={e => setCode(e.target.value)} className="w-full px-4 py-3 rounded-lg text-sm" style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff' }} />
                </div>
              )}

              <div className="pt-in flex items-center justify-between text-xs" style={{ '--i': 4 } as React.CSSProperties}>
                <label className="flex items-center gap-2" style={{ color: 'rgba(255,255,255,0.95)' }}>
                  <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ accentColor: GREEN }} />
                  Remember me
                </label>
                <Link to="/contact" className="hover:underline" style={{ color: '#ffffff' }}>Forgot password?</Link>
              </div>

              {error && (
                <div className="pt-shake flex items-start gap-2 px-3 py-2.5 rounded-lg text-xs" role="alert" style={{ backgroundColor: '#ffffff', border: '1px solid #fecaca', color: '#991b1b' }}>
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="pt-go w-full flex items-center justify-center gap-2 py-3.5 rounded-lg font-semibold text-sm disabled:opacity-60"
                style={{ background: `linear-gradient(135deg, ${GREEN} 0%, ${GREEN_DARK} 100%)`, color: '#fff' }}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Sign In <ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>

            <div className="mt-8 text-center text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>
              New to Build One Zambia?{' '}
              <Link to="/home/opportunities#registration-options" className="font-medium hover:underline" style={{ color: '#ffffff' }}>Register here</Link>
            </div>
            <div className="mt-2 text-center text-xs" style={{ color: 'rgba(255,255,255,0.95)' }}>
              Trouble signing in?{' '}
              <Link to="/contact" className="font-medium hover:underline" style={{ color: '#ffffff' }}>Contact Administrator</Link>
            </div>
            <div className="lg:hidden mt-8"><PortalTown /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
