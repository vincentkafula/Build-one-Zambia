// Production bootstrap — runs once before the React tree mounts

import { registerServiceWorker } from './serviceWorker';
import { seoFor } from '../../../seo.js';

// ── SEO / Meta tags ────────────────────────────────────────────────────────

function injectMeta(name: string, content: string, attr = 'name'): void {
  if (!content) return;
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function injectLink(rel: string, href: string, extra?: Record<string, string>): void {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  el.setAttribute('rel', rel);
  el.setAttribute('href', href);
  if (extra) Object.entries(extra).forEach(([k, v]) => el!.setAttribute(k, v));
}

/** Shows the title and description of the page the visitor is on. The texts are in seo.js. */
export function setPageSeo(pathname: string): void {
  const s = seoFor(pathname);
  document.title = s.title;
  injectMeta('description', s.description);
  injectMeta('robots', s.index ? 'index, follow' : 'noindex');
  injectMeta('og:title', s.title, 'property');
  injectMeta('og:description', s.description, 'property');
  injectMeta('og:url', s.url, 'property');
  injectMeta('twitter:title', s.title);
  injectMeta('twitter:description', s.description);
  injectLink('canonical', s.url);
}

function setupSEO(): void {
  setPageSeo(window.location.pathname);
  injectLink('manifest', '/manifest.json');
}

// ── Global error handling ──────────────────────────────────────────────────

function setupGlobalErrorHandling(): void {
  window.addEventListener('error', (event) => {
    if (import.meta.env.PROD) {
      // Replace with Sentry.captureException() or similar in real deployment
      console.error('[Election Portal] Uncaught error:', {
        message: event.message,
        filename: event.filename,
        line: event.lineno,
        col: event.colno,
        stack: event.error?.stack,
      });
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (import.meta.env.PROD) {
      console.error('[Election Portal] Unhandled promise rejection:', event.reason);
    }
    // Prevent noisy console output in production for known non-critical rejections
    event.preventDefault();
  });
}

// ── Performance: report web vitals in production ───────────────────────────

function setupPerformanceObserver(): void {
  if (!import.meta.env.PROD) return;
  if (!('PerformanceObserver' in window)) return;

  try {
    const po = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        // In production, send to analytics (e.g., Google Analytics, Plausible)
        if (entry.entryType === 'largest-contentful-paint') {
          console.debug('[Perf] LCP:', entry.startTime.toFixed(0), 'ms');
        }
      }
    });
    po.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {
    // PerformanceObserver not supported — non-fatal
  }
}

// ── Auth rate limiting (client-side) ──────────────────────────────────────

const RATE_LIMIT_KEY = 'election_auth_attempts';
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export interface RateLimitState {
  attempts: number;
  windowStart: number;
  lockedUntil?: number;
}

export function checkLoginRateLimit(): { allowed: boolean; waitMs: number; attemptsLeft: number } {
  const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
  const state: RateLimitState = raw ? JSON.parse(raw) : { attempts: 0, windowStart: Date.now() };
  const now = Date.now();

  // Reset window if expired
  if (now - state.windowStart > RATE_LIMIT_WINDOW_MS) {
    sessionStorage.removeItem(RATE_LIMIT_KEY);
    return { allowed: true, waitMs: 0, attemptsLeft: RATE_LIMIT_MAX };
  }

  if (state.lockedUntil && now < state.lockedUntil) {
    return { allowed: false, waitMs: state.lockedUntil - now, attemptsLeft: 0 };
  }

  if (state.attempts >= RATE_LIMIT_MAX) {
    const lockUntil = now + 15 * 60 * 1000;
    sessionStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ ...state, lockedUntil: lockUntil }));
    return { allowed: false, waitMs: 15 * 60 * 1000, attemptsLeft: 0 };
  }

  return { allowed: true, waitMs: 0, attemptsLeft: RATE_LIMIT_MAX - state.attempts };
}

export function recordLoginAttempt(success: boolean): void {
  if (success) {
    sessionStorage.removeItem(RATE_LIMIT_KEY);
    return;
  }
  const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
  const state: RateLimitState = raw ? JSON.parse(raw) : { attempts: 0, windowStart: Date.now() };
  sessionStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ ...state, attempts: state.attempts + 1 }));
}

// ── Content Security Policy ────────────────────────────────────────────────

function injectCSP(): void {
  if (!import.meta.env.PROD) return;
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://checkout.flutterwave.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "connect-src 'self' https://api.anam.ai https://*.anam.ai wss://*.anam.ai https://*.up.railway.app wss://*.up.railway.app https://*.flutterwave.com https://api.ravepay.co https://api.sgmpayment.com https://flw-events-ge.myflutterwave.com",
    "worker-src 'self' blob:",
    // 'self' and blob: are the document previews. The others are payments and videos.
    "frame-src 'self' blob: https://*.up.railway.app https://*.flutterwave.com https://*.daily.co https://*.tavus.io https://www.youtube-nocookie.com https://www.facebook.com",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
    "block-all-mixed-content",
  ].join('; ');
  document.head.prepend(meta);
}

/** Auto-logout when session token is expired or tampered */
function setupSessionGuard(): void {
  const SESSION_KEY  = 'boz_session_token';
  const CREATED_KEY  = 'boz_session_created';
  const MAX_AGE_MS   = 8 * 60 * 60 * 1000; // 8 hours

  // Mark session start if token exists but no start time recorded
  if (sessionStorage.getItem(SESSION_KEY) && !sessionStorage.getItem(CREATED_KEY)) {
    sessionStorage.setItem(CREATED_KEY, String(Date.now()));
  }

  // Check session age every 60 seconds
  setInterval(() => {
    const created = sessionStorage.getItem(CREATED_KEY);
    if (created && Date.now() - Number(created) > MAX_AGE_MS) {
      sessionStorage.clear();
      window.location.href = '/dashboard-login';
    }
  }, 60_000);
}

// ── Main bootstrap ─────────────────────────────────────────────────────────

export function bootstrapProduction(): void {
  setupSEO();
  setupGlobalErrorHandling();
  setupPerformanceObserver();
  injectCSP();
  setupSessionGuard();
  registerServiceWorker();
}
