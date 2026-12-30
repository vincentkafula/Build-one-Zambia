/**
 * SuperAdminGate
 * Renders a full-screen login wall when the user tries to access the Admin Panel.
 * On success, stores the super-admin JWT in sessionStorage under 'boz_super_admin_token'
 * and renders children. The session expires when the browser tab closes.
 */
import { useState, useEffect, useCallback } from 'react';
import { Shield, Eye, EyeOff, LogOut, AlertCircle, Lock } from 'lucide-react';
import { getApiBase } from '../lib/apiBase';

const SESSION_KEY = 'boz_super_admin_token';
const SESSION_USER_KEY = 'boz_super_admin_user';

interface SuperAdminSession {
  username: string;
  name: string;
  role: string;
  token: string;
  expiresAt: number;
}

function getStoredSession(): SuperAdminSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s: SuperAdminSession = JSON.parse(raw);
    if (Date.now() > s.expiresAt) {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_USER_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

function storeSession(session: SuperAdminSession) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify({ username: session.username, name: session.name, role: session.role }));
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_USER_KEY);
}

export function getSuperAdminToken(): string | null {
  const s = getStoredSession();
  return s?.token ?? null;
}

export function getSuperAdminUser(): { username: string; name: string; role: string } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

interface Props {
  children: React.ReactNode;
}

export function SuperAdminGate({ children }: Props) {
  const [session, setSession] = useState<SuperAdminSession | null>(() => getStoredSession());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [codeNeeded, setCodeNeeded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  // Auto-clear expired lockout
  useEffect(() => {
    if (!lockedUntil) return;
    const ms = lockedUntil - Date.now();
    if (ms <= 0) { setLockedUntil(null); return; }
    const t = setTimeout(() => setLockedUntil(null), ms);
    return () => clearTimeout(t);
  }, [lockedUntil]);

  const handleLogin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockedUntil && Date.now() < lockedUntil) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${getApiBase()}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, code: code.trim() || undefined }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.codeNeeded) setCodeNeeded(true);
        if (data.codeNeeded && !code.trim()) { setError(data.error); setLoading(false); return; }
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        if (newAttempts >= 5) {
          const lockMs = 5 * 60 * 1000; // 5 minutes
          setLockedUntil(Date.now() + lockMs);
          setError('Too many failed attempts. Locked for 5 minutes.');
        } else {
          setError(data.error || 'Invalid credentials. Access denied.');
        }
        setLoading(false);
        return;
      }

      // Verify the authenticated user is super_admin
      const role = data.user?.role ?? data.role ?? '';
      if (role !== 'super_admin') {
        setError('Access denied. Only Super Administrators can access the Admin Panel.');
        setAttempts(a => a + 1);
        setLoading(false);
        return;
      }

      const newSession: SuperAdminSession = {
        username: data.user?.username ?? username,
        name: data.user?.name ?? 'Super Administrator',
        role,
        token: data.token,
        expiresAt: Date.now() + 8 * 60 * 60 * 1000, // 8 hours
      };
      storeSession(newSession);
      setSession(newSession);
      setAttempts(0);
    } catch {
      setError('Connection error. Please try again.');
    }

    setLoading(false);
  }, [username, password, code, attempts, lockedUntil]);

  const handleLogout = useCallback(() => {
    clearSession();
    setSession(null);
    setUsername('');
    setPassword('');
    setError('');
  }, []);

  // ── Authenticated: render children with a logout bar ────────────────────
  if (session) {
    return (
      <div>
        <div
          className="flex items-center justify-between px-5 py-3 rounded-xl mb-6"
          style={{ backgroundColor: '#A8470818', border: '1px solid #A8470840' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#A8470830' }}>
              <Shield size={15} style={{ color: '#A84708' }} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#14402A]">Admin Panel (Super Administrator)</p>
              <p className="text-xs" style={{ color: '#45604F' }}>
                Signed in as <span style={{ color: '#A84708' }}>@{session.username}</span> · Session expires when tab closes
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
            style={{ backgroundColor: '#A8470820', color: '#A84708', border: '1px solid #A8470840' }}
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
        {children}
      </div>
    );
  }

  // ── Unauthenticated: login wall ──────────────────────────────────────────
  const isLocked = lockedUntil !== null && Date.now() < lockedUntil;
  const lockSecondsLeft = isLocked ? Math.ceil((lockedUntil! - Date.now()) / 1000) : 0;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
      <div
        className="w-full max-w-md rounded-2xl p-8"
        style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}
      >
        {/* Header */}
        <div className="flex flex-col items-center mb-8">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
            style={{ backgroundColor: '#A8470820', border: '1px solid #A8470840' }}
          >
            <Lock size={28} style={{ color: '#A84708' }} />
          </div>
          <h2
            className="text-2xl text-[#14402A] text-center"
            style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}
          >
            ADMIN PANEL ACCESS
          </h2>
          <p className="text-sm text-center mt-2" style={{ color: '#45604F' }}>
            Restricted to authorised Super Administrators only
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            className="flex items-start gap-3 px-4 py-3 rounded-xl mb-6"
            style={{ backgroundColor: '#ef444418', border: '1px solid #ef444440' }}
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" style={{ color: '#B91C1C' }} />
            <p className="text-sm" style={{ color: '#B91C1C' }}>{error}</p>
          </div>
        )}

        {/* Lockout countdown */}
        {isLocked && (
          <div
            className="px-4 py-3 rounded-xl mb-6 text-center"
            style={{ backgroundColor: '#f59e0b18', border: '1px solid #f59e0b40' }}
          >
            <p className="text-sm" style={{ color: '#A84708' }}>
              Account locked. Try again in <strong>{Math.floor(lockSecondsLeft / 60)}:{String(lockSecondsLeft % 60).padStart(2, '0')}</strong>
            </p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label
              className="block text-xs mb-2"
              style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}
            >
              ADMIN USERNAME
            </label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              disabled={isLocked || loading}
              autoComplete="username"
              className="w-full px-4 py-3 rounded-xl text-sm text-[#14402A] outline-none transition-all"
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #CBE6D4',
              }}
              onFocus={e => (e.target.style.borderColor = '#7CC596')}
              onBlur={e => (e.target.style.borderColor = '#7CC596')}
              placeholder="Enter admin username"
            />
          </div>

          <div>
            <label
              className="block text-xs mb-2"
              style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}
            >
              ADMIN PASSWORD
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={isLocked || loading}
                autoComplete="current-password"
                className="w-full px-4 py-3 pr-12 rounded-xl text-sm text-[#14402A] outline-none transition-all"
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #CBE6D4',
                }}
                onFocus={e => (e.target.style.borderColor = '#7CC596')}
                onBlur={e => (e.target.style.borderColor = '#7CC596')}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                style={{ color: '#45604F' }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {codeNeeded && (
            <label className="block text-xs" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.1em' }}>
              CODE FROM YOUR AUTHENTICATOR APP
              <input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={e => setCode(e.target.value)} className="mt-2 w-full px-4 py-3 rounded-xl text-sm text-[#14402A]" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }} />
            </label>
          )}

          <button
            type="submit"
            disabled={!username.trim() || !password || loading || isLocked}
            className="w-full py-3 rounded-xl text-sm font-semibold transition-all"
            style={{
              background: (!username.trim() || !password || loading || isLocked)
                ? 'rgba(0,122,48,0.45)'
                : '#007F3D',
              color: '#fff',
              fontFamily: 'Oswald, sans-serif',
              letterSpacing: '0.08em',
              cursor: (!username.trim() || !password || loading || isLocked) ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'VERIFYING...' : 'SIGN IN TO ADMIN PANEL'}
          </button>
        </form>

        <p className="text-xs text-center mt-6" style={{ color: '#45604F' }}>
          All access attempts are logged and monitored · Unauthorised access is prohibited
        </p>
      </div>
    </div>
  );
}

export default SuperAdminGate;
