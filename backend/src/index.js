/**
 * Build One Zambia Portal — Node.js / Express Backend
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import { isIP } from 'net';

import * as auth from './auth.js';
import * as leadership from './leadership.js';
import * as news from './news.js';
import * as candidates from './candidates.js';
import * as registrations from './registrations.js';
import * as orgResources from './orgResources.js';
import * as press from './press.js';
import * as elections from './elections.js';
import * as docs from './documents.js';
import * as results from './results.js';
import * as shop from './shop.js';
import * as cj from './cj.js';
import { priceOrder } from './shopPricing.js';
import * as access from './access.js';
import * as security from './security.js';
import { isGenuineNotification, paymentTarget } from './flutterwaveWebhook.js';
import * as pastElections from './pastElections.js';
import * as campaigns from './campaigns.js';
import * as posts from './social/posts.js';
import * as platforms from './social/platforms.js';
import * as autopilot from './social/autopilot.js';
import * as videos from './social/videos.js';
import * as library from './social/library.js';
import * as manifesto from './social/manifesto.js';
import * as monitor from './social/monitor.js';
import * as images from './social/images.js';
import * as media from './social/media.js';
import * as facts from './social/facts.js';
import * as ai from './social/ai.js';
import * as vault from './social/vault.js';
import * as assistant from './assistant.js';
import * as talk from './talk/talk.js';
import * as talkKnowledge from './talk/knowledge.js';
import * as talkClips from './talk/clips.js';
import * as reports from './reports.js';
import * as mfa from './mfa.js';
import * as stock from './stock.js';
import { listGeographies } from './geography.js';
import * as streams from './streams.js';
import * as voterRoll from './voterRoll.js';
import * as voterRegister from './voterRegister.js';
import * as memberCert from './membershipCertificate.js';
import * as memberCard from './membershipCard.js';
import * as adoptionCert from './adoptionCertificate.js';
import * as appointmentCert from './appointmentCertificate.js';
import { kv, getPersistenceStatus } from './db.js';
import { findExactVoterMatch } from './voterRollVerify.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '3001', 10);
const BASE = '/make-server-8fca9621';

const app = express();

// ─── Security & parsing ──────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));

const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    const allowed = ['https://bozplans.org','https://www.bozplans.org','https://glorious-sparkle-production-b0a3.up.railway.app',...EXTRA_ORIGINS];
    // Anyone can host a website on *.up.railway.app, so only the addresses in
    // this list are trusted. Add others with ALLOWED_ORIGINS.
    if (!origin || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) cb(null, true);
    else { console.warn(`[CORS] Blocked: ${origin}`); cb(null, false); }
  },
  credentials: true,
  allowedHeaders: ['Content-Type','Authorization','X-Requested-With'],
}));
// Only the application forms (they carry documents) and signed-in people may
// send big requests: everybody else could fill the server's memory with them.
const bigJson = express.json({ limit: '25mb' }), smallJson = express.json({ limit: '1mb' });
app.use((req, res, next) => {
  const form = /^\/make-server-8fca9621\/(register|registrations|membership\/register)(\/|$)/.test(req.path);
  (form || auth.verifyToken(String(req.headers.authorization || '').replace(/^Bearer /, '')) ? bigJson : smallJson)(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
// express.json() throws a SyntaxError, handled by Express's own error
// pipeline, when the request body isn't valid JSON — this happens BEFORE
// any route handler runs, so a per-route try/catch never sees it. That's
// exactly the shape of error reported: "Unexpected token '"'... is not
// valid JSON", surfaced through the *global* catch-all rather than any
// route-specific one. Handling it explicitly here, right after the
// parser that throws it, makes this diagnosable instead of a generic
// 500 — and logs the actual request body Express received, which is the
// key piece of information for finding what's sending malformed JSON.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError && 'body' in err) {
    console.error(`[body-parse] ${req.method} ${req.path}: malformed JSON body:`, err.message, '| raw body received:', err.body);
    return res.status(400).json({ error: 'Request body was not valid JSON', message: err.message });
  }
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'This is too big to send. Please make it shorter, or use a smaller file.' });
  next(err);
});
app.set('trust proxy', 1);
app.use(security.refuseBlocked);

// ─── Rate limiting ────────────────────────────────────────────────────────────
// No rate limiting existed anywhere in this API before — every endpoint,
// including login, could be hit as fast as a script could send requests.
// A coarse global limit plus a strict one on login specifically (the door
// to every election-manager and super-admin account) closes the most
// obvious brute-force and denial-of-service paths.
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  // Mobile networks put many people behind one address, so reading pages is
  // allowed far more often than sending something.
  max: (req) => (['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? 12_000 : 1_500),
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? 'read' : 'write'}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
}));

const adminOnly = auth.requireRole(...access.ADMIN_ROLES);
/** Switches on the account that was made with this application, and no other. */
function activateApplicant(reg) {
  if (auth.getUser(reg.username)?.registrationId !== reg.id) throw new Error('This username belongs to another account.');
  auth.activateUser(reg.username);
}
const staffOnly = auth.requireRole(...access.STAFF_ROLES);
const notAllowed = (res, message) => res.status(403).json({ error: message });
/** The full account behind a request (the Railway admin login has no record). */
const accountOf = (req) => auth.getUser(req.user.username) || req.user;
const isAdmin = (req) => access.ADMIN_ROLES.includes(req.user?.role);

const limiter = (minutes, max, error) => rateLimit({ windowMs: minutes * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { error } });
// Public forms. Generous, because a whole office or registration drive can
// share one internet address.
const formLimiter = limiter(60, 200, 'Too many submissions from this connection. Please try again later.');
const contactLimiter = limiter(60, 60, 'Too many messages from this connection. Please try again later.');
const codeLimiter = limiter(15, 150, 'Too many verification attempts. Please wait 15 minutes and try again.');
const resendLoginLimiter = limiter(60, 50, 'Too many requests. Please try again in an hour.');
const lookupLimiter = limiter(15, 600, 'Too many lookups. Please wait and try again.');

// An applicant who ticks "send me campaign news" on any registration form is
// added to the news list, once the application itself has been accepted.
app.use([`${BASE}/register`, `${BASE}/registrations`], (req, res, next) => {
  if (req.method === 'POST' && req.body?.newsConsent === true && !req.headers.authorization) {
    const { email, fullName, firstName, lastName, contactPerson, province } = req.body;
    const name = fullName || `${firstName || ''} ${lastName || ''}`.trim() || contactPerson;
    res.on('finish', () => { if (res.statusCode === 200) campaigns.subscribeFromForm({ email, name, province }).catch(e => console.error('[mail] sign-up:', e.message)); });
  }
  next();
});

/** At most `max` uses per key (an email, a phone, an account) in a window. */
const useCounts = new Map();
function overLimit(key, max, minutes) {
  const now = Date.now();
  if (useCounts.size > 5000) for (const [k, v] of useCounts) if (v.until < now) useCounts.delete(k);
  const entry = useCounts.get(key);
  if (!entry || entry.until < now) { useCounts.set(key, { count: 1, until: now + minutes * 60 * 1000 }); return false; }
  return ++entry.count > max;
}

// Ten wrong passwords per account and address, so one person's mistakes (or an
// attacker) do not lock out everyone else on the same mobile network. A second,
// higher limit per address stops one password being tried on many accounts.
const loginOptions = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Too many login attempts. Please wait 15 minutes before trying again.' },
};
const loginLimiter = [
  rateLimit({ ...loginOptions, max: 10, keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.username || req.body?.email || req.user?.username || '').trim().toLowerCase().slice(0, 100)}` }),
  rateLimit({ ...loginOptions, max: 100 }),
];

// SECURITY: the registration-credentials-by-id endpoints below are
// unauthenticated by design (an applicant has no login yet), and return a
// plaintext one-time password once approved. Their only protection is the
// reference number being hard to guess — but that number is only a
// timestamp plus 6 random hex chars, which is brute-forceable without a
// tight limiter. This caps guesses per IP the same way login attempts are
// capped.
const credentialsLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many lookup attempts. Please wait before trying again.' },
});

// ─── Uploads ─────────────────────────────────────────────────────────────────
const IS_RAILWAY = !!process.env.RAILWAY_ENVIRONMENT || !!process.env.RAILWAY_PROJECT_ID;
const UPLOADS_DIR = IS_RAILWAY ? '/tmp/boz-uploads' : path.join(__dirname, '..', 'uploads');
if (IS_RAILWAY) {
  const srcLeaders = path.join(__dirname, '..', 'uploads', 'leaders');
  const dstLeaders = path.join(UPLOADS_DIR, 'leaders');
  fs.mkdirSync(dstLeaders, { recursive: true });
  try { const files = fs.readdirSync(srcLeaders); for (const f of files) { const dst = path.join(dstLeaders, f); if (!fs.existsSync(dst)) fs.copyFileSync(path.join(srcLeaders, f), dst); } console.log(`   🖼   Copied ${files.length} leader images`); } catch (e) { console.warn('   ⚠  Could not copy leader images:', e.message); }
} else { fs.mkdirSync(path.join(UPLOADS_DIR, 'leaders'), { recursive: true }); }
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

// ─── Auto-seed presidential candidates ───────────────────────────────────────
async function autoSeedCandidates() {
  const existing = candidates.listCandidates({ electionType: 'presidential' });
  if (existing.length > 0) return;
  const list = [
    { id: 'gmc', name: 'Mr Given Mwenya Chansa', party: 'MEE', partyColor: '#16a34a', ballotNumber: 1 },
    { id: 'rs', name: 'Dr Richard Silumbe', party: 'LM', partyColor: '#0891b2', ballotNumber: 2 },
    { id: 'hk', name: 'Mr Harry Kalaba', party: 'CF', partyColor: '#d97706', ballotNumber: 3 },
    { id: 'fm', name: "Dr Fred M'membe", party: 'SP', partyColor: '#dc2626', ballotNumber: 4 },
    { id: 'kbf', name: 'Mr Kelvin Fube Bwalya (KBF)', party: 'ZMP', partyColor: '#7c3aed', ballotNumber: 5 },
    { id: 'bm', name: 'Mr Brian Mundubile', party: 'NRPUP', partyColor: '#0f766e', ballotNumber: 6 },
    { id: 'hkunda', name: 'Mr Howard Kunda', party: 'ZAWAPA', partyColor: '#b45309', ballotNumber: 7 },
    { id: 'bmush', name: 'Dr Brian Mushimba', party: 'OPP', partyColor: '#0369a1', ballotNumber: 8 },
    { id: 'gk', name: 'Ms Given Katuta', party: 'Independent', partyColor: '#6b7280', ballotNumber: 9 },
    { id: 'xc', name: 'Mr Xavier Chungu', party: 'LDP', partyColor: '#9333ea', ballotNumber: 10 },
    { id: 'hh', name: 'Mr Hakainde Hichilema', party: 'UPND', partyColor: '#e11d48', ballotNumber: 11 },
    { id: 'dp', name: 'Dr Dan Pule', party: 'CDP', partyColor: '#1d4ed8', ballotNumber: 12 },
    { id: 'rs2', name: 'Mr Richwell Siamunene', party: 'NFP', partyColor: '#065f46', ballotNumber: 13 },
    { id: 'aan', name: 'Mr Ackim Antony Njobvu', party: 'DU', partyColor: '#92400e', ballotNumber: 14 },
  ];
  const ids = [];
  for (const c of list) {
    kv.set(`boz:candidates:cand:${c.id}`, { ...c, electionType: 'presidential', scopeId: 'national', scopeName: 'National', gender: c.name.startsWith('Ms') ? 'female' : 'male', active: true, hasPhoto: false, addedBy: 'system', addedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    ids.push(c.id);
  }
  const existing2 = kv.get('boz:candidates:index') || [];
  kv.set('boz:candidates:index', [...new Set([...existing2, ...ids])]);
  console.log(`[auto-seed] Seeded ${list.length} presidential candidates`);
}
autoSeedCandidates().catch(e => console.error('[auto-seed]', e.message));

// ─── Auto-seed 2026 parliamentary candidates (from ECZ nomination notice) ────
async function autoSeedParliamentaryCandidates() {
  const existing = candidates.listCandidates({ electionType: 'parliament' });
  if (existing.length > 0) return;
  let list = [];
  try {
    const dataPath = path.join(__dirname, '..', 'seed', 'parliamentary_candidates_2026.json');
    list = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  } catch (e) {
    console.warn('[auto-seed] Could not load parliamentary_candidates_2026.json:', e.message);
    return;
  }
  const ids = [];
  const now = new Date().toISOString();
  for (const c of list) {
    kv.set(`boz:candidates:cand:${c.id}`, { ...c, active: true, hasPhoto: false, addedBy: 'system', addedAt: now, updatedAt: now });
    ids.push(c.id);
  }
  const existing2 = kv.get('boz:candidates:index') || [];
  kv.set('boz:candidates:index', [...new Set([...existing2, ...ids])]);
  console.log(`[auto-seed] Seeded ${list.length} parliamentary candidates (2026, ECZ nomination notice)`);
}
autoSeedParliamentaryCandidates().catch(e => console.error('[auto-seed]', e.message));

// ─── One-time correction: watermark-obscured MP candidate names ─────────────
// The original ECZ nomination source had a watermark obscuring several
// candidate surnames in some constituencies; those got seeded as literal
// "(name Obscured By Watermark)" placeholders. As the real names are
// confirmed constituency by constituency, add their fixes to OBSCURED_NAME_FIXES
// below. Auto-seeding only runs once (skipped once candidates already
// exist), so fixing the seed JSON alone doesn't correct records already
// written to the live database on a prior deploy — this runs
// unconditionally on every boot, matches only the specific old placeholder
// ids listed, and is a no-op for anything already fixed.
const OBSCURED_NAME_FIXES = [
  // Munali (082)
  { oldId: 'p26-082-name-obscured-by-watermark-chrispin', newId: 'p26-082-chiinda-chrispin', name: 'Chiinda Chrispin' },
  { oldId: 'p26-082-name-obscured-by-watermark-m', newId: 'p26-082-chomba-obbie-m', name: 'Chomba Obbie M' },
  { oldId: 'p26-082-name-obscured-by-watermark-anwa-v', newId: 'p26-082-kasanda-mpomwa-v', name: 'Kasanda Mpomwa V' },
  { oldId: 'p26-082-name-obscured-by-watermark', newId: 'p26-082-mankishi-kisulo', name: 'Mankishi Kisulo' },
  { oldId: 'p26-082-name-obscured-by-watermark-mwenya-r', newId: 'p26-082-matafwali-mwenya-r', name: 'Matafwali Mwenya R' },
  { oldId: 'p26-082-name-obscured-by-watermark-2', newId: 'p26-082-mutila-andrew', name: 'Mutila Andrew' },
  { oldId: 'p26-082-name-obscured-by-watermark-agaton-m', newId: 'p26-082-mvunga-agaton-m', name: 'Mvunga Agaton M' },
  // Kanyama (078)
  { oldId: 'p26-078-name-obscured-by-watermark-joseph', newId: 'p26-078-chibesa-joseph', name: 'Chibesa Joseph' },
  { oldId: 'p26-078-name-obscured-by-watermark-muhammed-k', newId: 'p26-078-dambele-muhammed-k', name: 'Dambele Muhammed K' },
];

function correctObscuredCandidateNames() {
  let fixedCount = 0;
  const index = kv.get('boz:candidates:index') || [];
  let newIndex = index;
  for (const { oldId, newId, name } of OBSCURED_NAME_FIXES) {
    const existing = kv.get(`boz:candidates:cand:${oldId}`);
    if (!existing) continue; // already fixed, or never seeded under the old id
    kv.set(`boz:candidates:cand:${newId}`, { ...existing, id: newId, name, updatedAt: new Date().toISOString() });
    kv.del(`boz:candidates:cand:${oldId}`);
    newIndex = newIndex.map(id => (id === oldId ? newId : id));
    fixedCount++;
  }
  if (fixedCount > 0) {
    kv.set('boz:candidates:index', newIndex);
    console.log(`[correction] Fixed ${fixedCount} MP candidate name(s) previously obscured by a source-document watermark.`);
  }
}
// Runs after a short delay rather than immediately at boot, so the
// PostgreSQL connection (which happens asynchronously) has time to finish
// loading existing records into memory first — otherwise this could run
// before a previously-seeded record is even visible to kv.get() and
// wrongly conclude there's nothing to fix.
setTimeout(correctObscuredCandidateNames, 3000);

// ─── Auto-seed 2026 mayoral/chairperson candidates (from ECZ nomination notice) ──
async function autoSeedMayoralCandidates() {
  const existing = candidates.listCandidates({ electionType: 'mayoral' });
  if (existing.length > 0) return;
  let list = [];
  try {
    const dataPath = path.join(__dirname, '..', 'seed', 'mayoral_candidates_2026.json');
    list = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  } catch (e) {
    console.warn('[auto-seed] Could not load mayoral_candidates_2026.json:', e.message);
    return;
  }
  const ids = [];
  const now = new Date().toISOString();
  for (const c of list) {
    kv.set(`boz:candidates:cand:${c.id}`, { ...c, active: true, hasPhoto: false, addedBy: 'system', addedAt: now, updatedAt: now });
    ids.push(c.id);
  }
  const existing2 = kv.get('boz:candidates:index') || [];
  kv.set('boz:candidates:index', [...new Set([...existing2, ...ids])]);
  console.log(`[auto-seed] Seeded ${list.length} mayoral/chairperson candidates (2026, ECZ nomination notice)`);
}
autoSeedMayoralCandidates().catch(e => console.error('[auto-seed]', e.message));

// ─── Health ───────────────────────────────────────────────────────────────────
app.get(`${BASE}/health`, (req, res) => res.json({ name: 'Build One Zambia API', status: 'ok', server: 'node-express', version: '2.2.0', timestamp: new Date().toISOString(), persistence: getPersistenceStatus() }));
{ const cleaned = registrations.removeStoredPasswords(); if (cleaned) console.log(`[security] Removed readable passwords from ${cleaned} stored application(s).`); }
app.get('/ping', (req, res) => res.json({ status: 'ok', service: 'boz-backend', port: PORT, timestamp: new Date().toISOString() }));

// ─── Auth ─────────────────────────────────────────────────────────────────────
// A super admin account can only be created or changed by a super admin.
const ONLY_SUPER = 'Only a super admin can create or change a super admin account.';
function mayManage(req, ...accounts) {
  return req.user.role === 'super_admin' || !accounts.some(a => a?.role === 'super_admin');
}
const findAccount = (idOrUsername) => auth.listUsers().find(u => u.id === idOrUsername || u.username === idOrUsername);

app.post(`${BASE}/auth/login`, loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'username and password required' });
    const user = await auth.loginUser(username, password);
    if (!user) {
      security.recordEvent(req, 'login_failed', { actor: username, severity: 'warn' });
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (user.active !== false && mfa.enabled(user.username)) {
      if (!req.body.code) return res.status(401).json({ error: 'Please enter the 6-digit code from your authenticator app.', codeNeeded: true });
      if (!mfa.verify(user.username, req.body.code)) {
        security.recordEvent(req, 'login_failed', { actor: username, detail: 'wrong two-step code', severity: 'warn' });
        return res.status(401).json({ error: 'This code is not right. Please use the newest code.', codeNeeded: true });
      }
    }
    const token = auth.createToken(user.username, user.role);
    auth.noteExposedPassword(user.username, password);
    security.recordEvent(req, 'login_success', { actor: user.username, detail: user.role });
    security.recordSession(req, user, 24 * 60 * 60 * 1000);
    const { id, username: uname, role, name, email, phone, scopeId, scopeName, scopeType, pollingStationId, pollingStationName, active, createdAt, lastLogin } = user;
    res.json({ token, user: { id, username: uname, role, name, email, phone, scopeId, scopeName, scopeType, pollingStationId, pollingStationName, active, createdAt, lastLogin } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.post(`${BASE}/auth/logout`, (req, res) => res.json({ success: true }));
app.get(`${BASE}/auth/me`, auth.requireAuth, (req, res) => res.json({ user: auth.getUser(req.user.username) || { username: req.user.username, role: req.user.role } }));
app.post(`${BASE}/auth/register`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), async (req, res) => {
  try { if (!mayManage(req, req.body)) return notAllowed(res, ONLY_SUPER); const { password, ...userData } = req.body; const user = await auth.registerUser(userData, password); security.recordEvent(req, 'user_created', { target: user.username, detail: user.role }); res.json({ user }); } catch (err) { res.status(400).json({ error: err.message }); }
});
app.get(`${BASE}/auth/users`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ users: auth.listUsers() }));

// Lets an admin/super_admin set or change the PIN used as a second factor
// on top of their password for irreversible actions (e.g. resetting
// election results). Requires the current password to change it, same as
// any sensitive account-security change.
// Self-service password change — available to every role (unlike set-pin,
// which is admin/super_admin only), since every account should be able to
// change their own password. changePassword() in auth.js just sets a new
// hash unconditionally; this route is what actually verifies the current
// password first, the same direct-hash-check pattern set-pin uses below.
app.post(`${BASE}/auth/change-password`, auth.requireAuth, loginLimiter, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current password and a new password are required.' });
    if (String(newPassword).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });

    const isEnvAdmin = req.user.username === (process.env.ADMIN_USERNAME || 'superadmin');
    if (isEnvAdmin) {
      return res.status(400).json({ error: `The '${req.user.username}' shortcut login's password is set via the ADMIN_PASSWORD environment variable on Railway, not here.` });
    }
    const storedHash = kv.get(`password:${req.user.username}`);
    const passOk = storedHash && await auth.verifyPassword(currentPassword, storedHash);
    if (!passOk) return res.status(401).json({ error: 'Incorrect current password.' });

    await auth.changePassword(req.user.username, String(newPassword));
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post(`${BASE}/auth/set-pin`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), loginLimiter, async (req, res) => {
  try {
    const { currentPassword, newPin } = req.body || {};
    if (!currentPassword || !newPin) return res.status(400).json({ error: 'Current password and a new PIN are required.' });
    if (!/^\d{4,8}$/.test(String(newPin))) return res.status(400).json({ error: 'PIN must be 4 to 8 digits.' });

    const isEnvAdmin = req.user.username === (process.env.ADMIN_USERNAME || 'superadmin');
    if (isEnvAdmin) {
      return res.status(400).json({ error: `The '${req.user.username}' shortcut login's PIN is set via the ADMIN_PIN environment variable on Railway, not here.` });
    }
    const storedHash = kv.get(`password:${req.user.username}`);
    const passOk = storedHash && await auth.verifyPassword(currentPassword, storedHash);
    if (!passOk) return res.status(401).json({ error: 'Incorrect current password.' });

    await auth.setPin(req.user.username, newPin);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Cooperative Registration Certificate ──────────────────────────────────
// Populates a certificate from the actual online application a cooperative
// submitted — cooperative name, the 20 BOZ member names (resolved from
// their membership numbers), contact person, address, and approval date —
// rather than a static uploaded document. A cooperative account sees their
// own certificate; super_admin/admin can look up any coop via ?coopId=.
app.get(`${BASE}/coop/certificate`, auth.requireAuth, (req, res) => {
  const isAdmin = req.user.role === 'super_admin' || req.user.role === 'admin';
  let coopId = isAdmin ? (req.query.coopId || null) : null;

  if (!coopId) {
    const fullUser = auth.getUser(req.user.username);
    const hasRealApplication = fullUser && fullUser.registrationType === 'cooperative' && fullUser.registrationId;

    if (!hasRealApplication) {
      // Not linked to a real application. A real cooperative account should
      // never hit this — but an admin previewing the feature should still
      // be able to see what the template looks like, clearly marked as a
      // sample so it's never mistaken for a real, issued certificate.
      if (isAdmin) {
        return res.json({
          certificate: {
            isSample: true,
            certificateNo: 'BOZ/COOP/2026/00000',
            registrationNumber: '00000',
            dateOfIssue: new Date().toISOString(),
            dateOfRegistration: new Date().toISOString(),
            cooperativeName: 'Sample Cooperative Society (Preview Only)',
            legalStatus: 'Cooperative Society Limited',
            typeOfCooperative: 'Multi-Purpose Cooperative',
            registeredOffice: 'Sample Village, Chief Sample, Sample District',
            contactPerson: 'Sample Chairperson',
            contactPhone: '+260 900 000 000',
            memberCount: 20,
            members: Array.from({ length: 20 }, (_, i) => ({
              position: i + 1,
              membershipNumber: `BOZ-SAMPLE-${String(i + 1).padStart(3, '0')}`,
              fullName: `Sample Member ${i + 1}`,
            })),
          },
        });
      }
      return res.status(404).json({ error: 'No cooperative application linked to this account.' });
    }
    coopId = fullUser.registrationId;
  }

  const coop = registrations.getCoop(coopId);
  if (!coop) return res.status(404).json({ error: 'Cooperative application not found.' });
  if (coop.status !== 'approved') {
    return res.status(400).json({ error: `Certificate is only available once the application is approved. Current status: ${coop.status}.` });
  }

  const members = (coop.membershipNumbers || []).map((num, i) => {
    const m = registrations.getMemberByMembershipNumber(num);
    return { position: i + 1, membershipNumber: num, fullName: m ? `${m.firstName} ${m.lastName}` : null };
  });

  const TYPE_LABELS = { agricultural: 'Agricultural Cooperative', 'multi-purpose': 'Multi-Purpose Cooperative' };
  const approvedAt = coop.updatedAt || coop.createdAt;
  const year = new Date(approvedAt).getFullYear();
  // Deterministic certificate number from the registration id, so the same
  // application always produces the same number rather than a random one.
  const seq = String(Math.abs([...coopId].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)) % 100000).padStart(5, '0');

  res.json({
    certificate: {
      isSample: false,
      certificateNo: `BOZ/COOP/${year}/${seq}`,
      registrationNumber: seq,
      dateOfIssue: approvedAt,
      dateOfRegistration: approvedAt,
      cooperativeName: coop.cooperativeName,
      legalStatus: 'Cooperative Society Limited',
      typeOfCooperative: TYPE_LABELS[coop.type] || 'Multi-Purpose Cooperative',
      registeredOffice: coop.address || '',
      contactPerson: coop.contactPerson || '',
      contactPhone: coop.contactPhone || '',
      memberCount: members.length,
      members,
    },
  });
});

// ─── Cooperative Equipment Applications ──────────────────────────────────
// Real replacement for the website's old hardcoded EQUIPMENT_APPROVED /
// EQUIPMENT_APPLIED mock arrays. Same self-service-by-own-token pattern as
// /coop/certificate above — a cooperative applies for equipment and sees
// its own applications; "approved" and "applied/pending" are just this
// same list filtered by status, not two separate systems.
function requireOwnCoop(req, res) {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'cooperative' || !fullUser.registrationId) {
    res.status(404).json({ error: 'No cooperative application linked to this account.' });
    return null;
  }
  const coop = registrations.getCoop(fullUser.registrationId);
  if (!coop) { res.status(404).json({ error: 'Cooperative application not found.' }); return null; }
  return coop;
}

app.get(`${BASE}/coop/equipment`, auth.requireAuth, (req, res) => {
  const coop = requireOwnCoop(req, res);
  if (!coop) return;
  res.json({ equipment: orgResources.listEquipmentForCoop(coop.id) });
});
app.post(`${BASE}/coop/equipment`, auth.requireAuth, (req, res) => {
  const coop = requireOwnCoop(req, res);
  if (!coop) return;
  if (!req.body?.name || !req.body?.category) return res.status(400).json({ error: 'Equipment name and category are required.' });
  const record = orgResources.applyForEquipment(coop.id, coop.cooperativeName, req.body);
  res.json({ success: true, equipment: record });
});
app.get(`${BASE}/admin/equipment`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  res.json({ equipment: orgResources.listAllEquipment({ status: req.query.status }) });
});
app.patch(`${BASE}/admin/equipment/:id/status`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const updated = orgResources.updateEquipmentStatus(req.params.id, req.body.status, { assignedBy: req.body.assignedBy || req.user.username, reviewNotes: req.body.reviewNotes });
  if (!updated) return res.status(404).json({ error: 'Equipment application not found.' });
  res.json({ success: true, equipment: updated });
});

// ─── Cooperative Export Records ──────────────────────────────────────────
// Real replacement for the old hardcoded EXPORTS array — the cooperative's
// own self-reported export ledger, not admin-gated (this is their own
// record-keeping, same as any business logging its own shipments).
app.get(`${BASE}/coop/exports`, auth.requireAuth, (req, res) => {
  const coop = requireOwnCoop(req, res);
  if (!coop) return;
  res.json({ exports: orgResources.listExportsForCoop(coop.id) });
});
app.post(`${BASE}/coop/exports`, auth.requireAuth, (req, res) => {
  const coop = requireOwnCoop(req, res);
  if (!coop) return;
  if (!req.body?.product || !req.body?.destination) return res.status(400).json({ error: 'Product and destination are required.' });
  const record = orgResources.logExport(coop.id, coop.cooperativeName, req.body);
  res.json({ success: true, export: record });
});
app.patch(`${BASE}/coop/exports/:id`, auth.requireAuth, (req, res) => {
  const coop = requireOwnCoop(req, res);
  if (!coop) return;
  const updated = orgResources.updateExport(req.params.id, coop.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Export record not found.' });
  res.json({ success: true, export: updated });
});

// ─── Investor Directory (admin-managed, linked to a coop/chamber/ward) ──
// Real replacement for the old hardcoded INVESTORS arrays on both the
// Cooperative and Chamber dashboards. BOZ's investor-relations team
// manages the real contacts; a cooperative/chamber only ever sees the
// ones actually connected to them, never all of them.
app.get(`${BASE}/coop/investors`, auth.requireAuth, (req, res) => {
  const coop = requireOwnCoop(req, res);
  if (!coop) return;
  res.json({ investors: orgResources.listInvestorsFor({ type: 'cooperative', id: coop.id, wardId: coop.ward }) });
});
app.get(`${BASE}/chamber/investors`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'chamber' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No chamber application linked to this account.' });
  }
  const chamber = registrations.getChamber(fullUser.registrationId);
  if (!chamber) return res.status(404).json({ error: 'Chamber application not found.' });
  res.json({ investors: orgResources.listInvestorsFor({ type: 'chamber', id: chamber.id, wardId: chamber.ward }) });
});
app.get(`${BASE}/admin/investors`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  res.json({ investors: orgResources.listAllInvestors() });
});
app.post(`${BASE}/admin/investors`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Investor name is required.' });
  res.json({ success: true, investor: orgResources.createInvestor(req.body, req.user.username) });
});
app.patch(`${BASE}/admin/investors/:id`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const updated = orgResources.updateInvestor(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Investor not found.' });
  res.json({ success: true, investor: updated });
});
app.delete(`${BASE}/admin/investors/:id`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  orgResources.deleteInvestor(req.params.id);
  res.json({ success: true });
});

// ─── Real cooperatives in my ward/district (Chamber + Internship dashboards) ─
// Real replacement for the old hardcoded COOPERATIVES mock arrays on both
// dashboards. Chamber registrations collect a ward, so chamber matches by
// ward; internship registrations only ever collect a district (no ward
// field exists on that form), so internship matches by district instead —
// matching on a field that doesn't exist on the record would silently
// return nothing for every real intern.
function coopsInWard(wardId) {
  if (!wardId) return [];
  return registrations.listCoops({ status: 'approved' }).filter(c => c.ward === wardId);
}
function coopsInDistrict(district) {
  if (!district) return [];
  return registrations.listCoops({ status: 'approved' }).filter(c => c.district === district);
}
app.get(`${BASE}/chamber/cooperatives`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'chamber' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No chamber application linked to this account.' });
  }
  const chamber = registrations.getChamber(fullUser.registrationId);
  if (!chamber) return res.status(404).json({ error: 'Chamber application not found.' });
  res.json({ cooperatives: coopsInWard(chamber.ward).map(access.publicOrg), ward: chamber.ward });
});
app.get(`${BASE}/internship/cooperatives`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'internship' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No internship application linked to this account.' });
  }
  const intern = registrations.getIntern(fullUser.registrationId);
  if (!intern) return res.status(404).json({ error: 'Internship application not found.' });
  res.json({ cooperatives: coopsInDistrict(intern.district).map(access.publicOrg), district: intern.district });
});
// Real replacement for Internship's old hardcoded chamber mock — the
// actual approved chamber in the intern's own district, if one exists.
app.get(`${BASE}/internship/chamber`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'internship' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No internship application linked to this account.' });
  }
  const intern = registrations.getIntern(fullUser.registrationId);
  if (!intern) return res.status(404).json({ error: 'Internship application not found.' });
  const chamber = registrations.listChambers({ status: 'approved' }).find(c => c.district === intern.district);
  res.json({ chamber: access.publicOrg(chamber), district: intern.district });
});


// Real replacement for the old hardcoded INTERN constant on the Chamber
// dashboard — the actual BOZ contact assigned to that chamber's ward.
app.get(`${BASE}/chamber/ward-coordinator`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'chamber' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No chamber application linked to this account.' });
  }
  const chamber = registrations.getChamber(fullUser.registrationId);
  if (!chamber) return res.status(404).json({ error: 'Chamber application not found.' });
  const coordinator = orgResources.getWardCoordinator(chamber.ward);
  if (!coordinator) return res.status(404).json({ error: 'No intern coordinator has been assigned to your ward yet.' });
  res.json({ coordinator });
});
app.post(`${BASE}/admin/ward-coordinator/:wardId`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Coordinator name is required.' });
  res.json({ success: true, coordinator: orgResources.setWardCoordinator(req.params.wardId, req.body) });
});

// Passwords and PINs are hashed (auth.js/PBKDF2) — there is no original
// value to "resend", ever. This resets both to new random values and
// emails the new credentials, same as any standard account-recovery flow.
// Always responds with the same generic message regardless of whether a
// matching account was found, so this can't be used to check which
// emails/usernames have accounts (account enumeration).
app.post(`${BASE}/auth/resend-login`, resendLoginLimiter, async (req, res) => {
  const { email, username } = req.body || {};
  const generic = { success: true, message: 'If an account matches those details, new login credentials have been emailed to the address on file.' };
  if (!email && !username) return res.status(400).json({ error: 'email or username is required' });

  try {
    const users = auth.listUsers();
    const match = users.find(u =>
      (username && u.username === username) ||
      (email && u.email && u.email.toLowerCase() === String(email).toLowerCase())
    );
    if (!match) return res.json(generic);

    // Nothing to send without an address, and no flooding of one inbox.
    if (!match.email || overLimit(`resend:${match.username}`, 3, 60)) return res.json(generic);

    const newPassword = generatePassword();
    await auth.setTemporaryPassword(match.username, newPassword);
    security.recordEvent(req, 'login_details_requested', { actor: match.username });
    await sendCredentialsResetEmail(match, newPassword, { temporary: true });
    res.json(generic);
  } catch (err) {
    console.error('[resend-login] error:', err.message);
    // Still return the generic message — never reveal whether something
    // failed internally vs. no account existed at all.
    res.json(generic);
  }
});

// ─── Leadership ───────────────────────────────────────────────────────────────
let seeded = false;
function ensureSeeded(req) { if (!seeded) { leadership.seedLeaders(`${req.protocol}://${req.get('host')}`); seeded = true; } }

app.get(`${BASE}/leadership`, (req, res) => { ensureSeeded(req); res.json({ leaders: leadership.listLeaders({ tier: req.query.tier, province: req.query.province }) }); });
app.get(`${BASE}/leadership/:id`, (req, res) => { const l = leadership.getLeader(req.params.id); if (!l) return res.status(404).json({ error: 'Not found' }); res.json({ leader: l }); });
app.get(`${BASE}/leadership/:id/image`, (req, res) => { const img = leadership.getLeaderImage(req.params.id); if (!img) return res.status(404).json({ error: 'No image' }); const [meta, b64] = img.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/leadership`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { try { res.json({ leader: leadership.createLeader(req.body) }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.patch(`${BASE}/leadership/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const l = leadership.updateLeader(req.params.id, req.body); if (!l) return res.status(404).json({ error: 'Not found' }); res.json({ leader: l }); });
app.patch(`${BASE}/leadership/:id/image`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const l = leadership.updateLeaderImage(req.params.id, req.body.imageDataUrl); if (!l) return res.status(404).json({ error: 'Not found' }); res.json({ leader: l }); });
app.post(`${BASE}/leadership/reorder`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { leadership.reorderLeaders(req.body.orderings || []); res.json({ success: true }); });
app.delete(`${BASE}/leadership/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { leadership.deleteLeader(req.params.id); res.json({ success: true }); });
app.delete(`${BASE}/leadership/:id/hard`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => { leadership.hardDeleteLeader(req.params.id); res.json({ success: true }); });
app.get(`${BASE}/leadership/seed`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => res.json({ seeded: false, message: 'Use POST /leadership/seed' }));
app.post(`${BASE}/leadership/seed`, auth.requireAuth, auth.requireRole('super_admin'), async (req, res) => { try { res.json({ success: true, ...(await leadership.seedLeaders(process.env.BACKEND_URL || '')) }); } catch (err) { res.status(500).json({ error: err.message }); } });

// ─── News ─────────────────────────────────────────────────────────────────────
app.get(`${BASE}/news/posts`, (req, res) => {
  const requestedStatus = req.query.status;
  // Only an authenticated admin/super_admin may see drafts, archived posts,
  // or 'all' — everyone else (the public news page) always gets published
  // posts only, regardless of what status is requested.
  let status = undefined;
  if (requestedStatus && requestedStatus !== 'published') {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const payload = token ? auth.verifyToken(token) : null;
    if (payload && ['admin', 'super_admin'].includes(payload.role)) status = requestedStatus;
  } else if (requestedStatus === 'published') {
    status = 'published';
  }
  const posts = news.listPosts({ status, category: req.query.category, limit: parseInt(req.query.limit || '50', 10) });
  // The list on the public page does not need the full text of every article.
  res.json({ posts: requestedStatus === 'published' ? posts.map(({ body, sources, ...p }) => p) : posts });
});
app.get(`${BASE}/news/posts/stats`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json(news.getStats()));
app.get(`${BASE}/news/posts/:id`, (req, res) => { const p = news.getPost(req.params.id); if (!p || (p.status && p.status !== 'published' && !access.ADMIN_ROLES.includes(signedInRole(req)))) return res.status(404).json({ error: 'Not found' }); res.json({ post: p }); });
app.get(`${BASE}/news/posts/:id/image`, (req, res) => { const img = news.getPostImage(req.params.id); if (!img) return res.status(404).json({ error: 'No image' }); const [meta, b64] = img.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/news/posts`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ post: news.createPost(req.body, req.user.username) }));
app.patch(`${BASE}/news/posts/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = news.updatePost(req.params.id, req.body); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ post: p }); });
app.patch(`${BASE}/news/posts/:id/image`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = news.getPost(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ post: news.updatePost(req.params.id, { hasCustomImage: true, imageDataUrl: req.body.imageDataUrl }) }); });
app.patch(`${BASE}/news/posts/:id/publish`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = news.publishPost(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ post: p }); });
app.patch(`${BASE}/news/posts/:id/unpublish`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = news.unpublishPost(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ post: p }); });
app.patch(`${BASE}/news/posts/:id/restore`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = news.restorePost(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ post: p }); });
// Soft archive (reversible) — this is what the admin UI's "delete"/"archive" action calls.
app.delete(`${BASE}/news/posts/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = news.archivePost(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, post: p }); });
// Permanent, irreversible delete — deliberately restricted to super_admin only.
app.delete(`${BASE}/news/posts/:id/hard`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => { news.hardDeletePost(req.params.id); res.json({ success: true, deleted: 'permanent' }); });

// ─── Candidates ───────────────────────────────────────────────────────────────
app.get(`${BASE}/candidates`, (req, res) => res.json({ candidates: candidates.listCandidates({ electionType: req.query.electionType, scopeId: req.query.scopeId, party: req.query.party, gender: req.query.gender }) }));
app.get(`${BASE}/candidates/stats`, auth.requireAuth, adminOnly, (req, res) => res.json(candidates.getStats()));
app.get(`${BASE}/candidates/scope/:electionType/:scopeId`, (req, res) => res.json({ candidates: candidates.listCandidates({ electionType: req.params.electionType, scopeId: req.params.scopeId }) }));
app.get(`${BASE}/candidates/seed`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => res.json({ seeded: false }));
app.post(`${BASE}/candidates/seed`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { res.json({ success: true, seeded: await candidates.seedDefault() }); } catch (e) { res.status(500).json({ error: e.message }); } });
app.get(`${BASE}/candidates/audit`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => res.json({ log: [], count: 0 }));
app.get(`${BASE}/candidates/:id`, (req, res) => { const c = candidates.getCandidate(req.params.id); if (!c) return res.status(404).json({ error: 'Not found' }); res.json({ candidate: c }); });
app.get(`${BASE}/candidates/:id/photo`, (req, res) => { const photo = candidates.getCandidatePhoto(req.params.id); if (!photo) return res.status(404).json({ error: 'No photo' }); const [meta, b64] = photo.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/candidates`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ candidate: candidates.createCandidate(req.body, req.user.username) }));
app.patch(`${BASE}/candidates/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const c = candidates.updateCandidate(req.params.id, req.body); if (!c) return res.status(404).json({ error: 'Not found' }); res.json({ candidate: c }); });
app.patch(`${BASE}/candidates/:id/photo`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const c = candidates.updateCandidatePhoto(req.params.id, req.body.photoDataUrl); if (!c) return res.status(404).json({ error: 'Not found' }); res.json({ candidate: c }); });
app.delete(`${BASE}/candidates/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { candidates.deleteCandidate(req.params.id); res.json({ success: true }); });
app.delete(`${BASE}/candidates/:id/hard`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => { candidates.deleteCandidate(req.params.id); res.json({ success: true }); });
app.post(`${BASE}/candidates/:id/restore`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => res.json({ success: true, id: req.params.id }));

// ─── Shop ─────────────────────────────────────────────────────────────────────
// ─── CJ Dropshipping (key stays on the backend: env CJ_API_KEY) ─────────────
app.get(`${BASE}/shop/cj/products`, (req, res) => { const products = cj.listPublicCjProducts(); res.set('Cache-Control', 'public, max-age=300'); res.json({ products, count: products.length }); });
app.get(`${BASE}/shop/cj/status`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json(cj.getCjStatus()));
app.get(`${BASE}/shop/cj/admin/products`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const products = cj.listAdminCjProducts(); res.json({ products, count: products.length }); });
app.post(`${BASE}/shop/cj/sync`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), async (req, res) => { const r = await cj.syncCjProducts(); res.status(r.ok ? 200 : 400).json(r); });
app.post(`${BASE}/shop/cj/products/:pid/hide`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ success: true, ...cj.setCjHidden(req.params.pid, true) }));
app.post(`${BASE}/shop/cj/products/:pid/unhide`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ success: true, ...cj.setCjHidden(req.params.pid, false) }));
app.get(`${BASE}/shop/products`, (req, res) => { const products = shop.listProducts({ category: req.query.category, search: req.query.search, featured: req.query.featured === 'true', includeInactive: req.query.includeInactive === 'true' }); res.json({ products, count: products.length }); });
app.get(`${BASE}/shop/products/:id`, (req, res) => { const p = shop.getProduct(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ product: p }); });
app.get(`${BASE}/shop/products/:id/image`, (req, res) => { const img = shop.getProductImage(req.params.id); if (!img) return res.status(404).json({ error: 'No image' }); const [meta, b64] = img.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/shop/products`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { try { res.json({ success: true, product: shop.createProduct(req.body) }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.patch(`${BASE}/shop/products/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = shop.updateProduct(req.params.id, req.body); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, product: p }); });
app.patch(`${BASE}/shop/products/:id/image`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = shop.updateProduct(req.params.id, { imageDataUrl: req.body.imageDataUrl }); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, product: p }); });
app.delete(`${BASE}/shop/products/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { shop.deleteProduct(req.params.id); res.json({ success: true }); });
app.post(`${BASE}/shop/products/:id/restore`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = shop.restoreProduct(req.params.id); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, product: p }); });
app.post(`${BASE}/shop/products/seed`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ success: true, ...shop.seedProducts() }));
app.post(`${BASE}/shop/payments/initiate`, formLimiter, (req, res) => { try { res.json({ success: true, payment: shop.initiatePayment(req.body) }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/shop/payments/:ref`, (req, res) => { const p = shop.getPayment(req.params.ref); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ payment: p }); });
// Admin only: this marks an order as paid without checking with Flutterwave.
app.post(`${BASE}/shop/payments/:ref/confirm`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = shop.confirmPayment(req.params.ref, req.body.gatewayRef); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, payment: p }); });
app.post(`${BASE}/shop/payments/:ref/fail`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const p = shop.failPayment(req.params.ref, req.body.reason); if (!p) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, payment: p }); });
app.get(`${BASE}/shop/payments`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const payments = shop.listPayments({ status: req.query.status, method: req.query.method }); res.json({ payments, count: payments.length }); });
app.get(`${BASE}/shop/stats`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json(shop.getStats()));
// Orders belong to the account that placed them. Orders from before this was
// recorded are matched by email, but only if the account already existed:
// otherwise anyone could register with a customer's address and read them.
function signedInUsername(req) {
  const header = req.headers.authorization || '';
  const payload = header.startsWith('Bearer ') ? auth.verifyToken(header.slice(7)) : null;
  return payload?.username || null;
}
function signedInRole(req) {
  const header = req.headers.authorization || '';
  const payload = header.startsWith('Bearer ') ? auth.verifyToken(header.slice(7)) : null;
  if (!payload) return null;
  // The account as it is now: a token can outlive a demotion or a block.
  const user = auth.getUser(payload.username);
  return user ? (user.active === false ? null : user.role) : payload.role;
}
function ownsOrder(user, order) {
  if (!user || !order) return false;
  // Null means ordered without signing in. Nobody has proved that an email
  // address is theirs, so such an order is never shown to an account.
  if (order.placedBy !== undefined) return order.placedBy === user.username;
  return !!user.email && String(order.customerEmail || '').toLowerCase() === user.email.toLowerCase()
    && Date.parse(order.submittedAt) >= Date.parse(user.createdAt || 0);
}
app.post(`${BASE}/orders`, formLimiter, (req, res) => { try { const order = shop.createOrder(stock.checkStock(priceOrder(req.body))); const placedBy = signedInUsername(req); res.json({ success: true, message: 'Order received', order: shop.updateOrder(order.id, { placedBy }) }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/orders`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const orders = shop.listOrders({ status: req.query.status }); res.json({ orders, count: orders.length }); });
app.patch(`${BASE}/orders/:id/status`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const o = shop.updateOrderStatus(req.params.id, req.body.status, req.body.paymentRef); if (!o) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, order: o }); });
// Admin-only, and deliberately did not exist before — the only way to
// touch an order used to be changing its status, which never actually
// removed it from a customer's own order history. For cleaning out
// test/erroneous orders (e.g. from development testing) rather than
// disputing a real customer's order, delete is what's actually needed.
app.delete(`${BASE}/orders/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  const order = shop.getOrder(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  shop.deleteOrder(req.params.id);
  dataEntryStore.auditLog.push({ id: `audit-${Date.now()}`, action: 'delete_order', by: req.user.username, at: new Date().toISOString(), orderId: req.params.id, orderSummary: `${order.customerName || order.customerEmail || 'unknown'} · K${order.total}` });
  saveDataEntry();
  res.json({ success: true });
});

// ─── Streams ──────────────────────────────────────────────────────────────────
app.get(`${BASE}/streams`, (req, res) => { const list = streams.listStreams({ status: req.query.status, category: req.query.category }); res.json({ streams: list, count: list.length }); });
app.get(`${BASE}/streams/stats`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json(streams.getStats()));
app.get(`${BASE}/streams/:id`, (req, res) => { const s = streams.getStream(req.params.id); if (!s) return res.status(404).json({ error: 'Not found' }); res.json({ stream: s }); });
app.post(`${BASE}/streams`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { try { res.json({ success: true, stream: streams.createStream(req.body) }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.patch(`${BASE}/streams/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const s = streams.updateStream(req.params.id, req.body); if (!s) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, stream: s }); });
app.patch(`${BASE}/streams/:id/status`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const s = streams.setStreamStatus(req.params.id, req.body.status); if (!s) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, stream: s }); });
app.delete(`${BASE}/streams/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { streams.deleteStream(req.params.id); res.json({ success: true }); });
app.post(`${BASE}/streams/:id/view`, (req, res) => { streams.recordView(req.params.id); res.json({ success: true }); });
app.get(`${BASE}/streams/:id/comments`, (req, res) => { const c = streams.listComments(req.params.id); res.json({ comments: c, count: c.length }); });
app.post(`${BASE}/streams/:id/comments`, (req, res) => {
  if (!streams.getStream(req.params.id)) return res.status(404).json({ error: 'Not found' });
  if (typeof req.body?.message !== 'string' || !req.body.message.trim()) return res.status(400).json({ error: 'Please write a comment first.' });
  if (overLimit(`comment:${req.ip}`, 20, 10)) return res.status(429).json({ error: 'You are commenting too quickly. Please wait a few minutes.' });
  res.json({ success: true, comment: streams.postComment(req.params.id, String(req.body.name || ''), req.body.message) });
});
app.delete(`${BASE}/streams/:streamId/comments/:commentId`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { streams.deleteComment(req.params.streamId, req.params.commentId); res.json({ success: true }); });

// ─── Register (legacy endpoints) ─────────────────────────────────────────────
app.post(`${BASE}/register/member`, formLimiter, async (req, res) => { try { const registration = await registrations.registerMember(access.applicantFields(req.body)); setImmediate(() => notifyNewApplication('member', registration)); res.json({ registration }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/register/members`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ members: registrations.listMembers({ status: req.query.status }) }));
app.get(`${BASE}/register/members/stats`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json(registrations.getMemberStats()));
app.patch(`${BASE}/register/members/:id/status`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const m = registrations.updateMemberStatus(req.params.id, req.body.status, req.body.note); if (!m) return res.status(404).json({ error: 'Not found' }); res.json({ member: m }); });
app.post(`${BASE}/register/internship`, formLimiter, async (req, res) => { try { const registration = await registrations.registerIntern(access.applicantFields(req.body, { keep: ['membershipNumber'] })); setImmediate(() => notifyNewApplication('internship', registration)); res.json({ registration }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/register/interns`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ interns: registrations.listInterns() }));
app.post(`${BASE}/register/agent`, formLimiter, async (req, res) => { try { const registration = await registrations.registerAgent(access.applicantFields(req.body)); setImmediate(() => notifyNewApplication('agent', registration)); res.json({ registration }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/register/agents`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ agents: registrations.listAgents() }));
app.delete(`${BASE}/register/agent/:id`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => { const ok = registrations.deleteAgent(req.params.id); if (!ok) return res.status(404).json({ error: 'Agent registration not found' }); res.json({ success: true }); });

// ─── Public application form (all 7 tiers: national through polling_station) ─
// This is the endpoint frontend/src/app/pages/registration/PollingAgentRegistration.tsx
// actually calls. It previously didn't exist at all — the form only had a
// matching GET .../capacity and a permanently-stubbed GET .../validate,
// meaning every application silently failed to reach the server and was
// quietly queued in the applicant's own browser localStorage instead,
// looking like a successful submission with nothing ever really submitted.
app.post(`${BASE}/registrations/agent`, formLimiter, async (req, res) => {
  try {
    const { role, scopeId, scopeName, dateOfBirth, nrcNumber, voterCardNumber, email, username, password } = req.body;
    if (!role || !scopeId) return res.status(400).json({ error: 'role and scopeId are required' });

    // Applicant chooses their own username and password on the form now.
    if (!username || !String(username).trim()) return res.status(400).json({ error: 'Please choose a username.' });
    if (!/^[a-zA-Z0-9_.]{4,20}$/.test(username)) {
      return res.status(400).json({ error: 'Username must be 4-20 characters, letters/numbers/underscore/period only.' });
    }
    if (!password || String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    if (auth.getUser(username)) {
      return res.status(409).json({ error: 'That username is already taken. Please choose a different one.' });
    }

    // Applicants under 16 are refused outright.
    if (dateOfBirth) {
      const dob = new Date(dateOfBirth);
      if (!Number.isNaN(dob.getTime())) {
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        const monthDiff = today.getMonth() - dob.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) age--;
        if (age < 16) {
          return res.status(400).json({ error: 'Applicants must be at least 16 years old. This application cannot be accepted.' });
        }
      }
    }

    // NRC number, voter's card number, and email may each only be on
    // record for one person — a new application reusing any of them from
    // an existing (non-rejected) application is refused.
    const dup = registrations.findDuplicateIdentity({ nrcNumber, voterCardNumber, email });
    if (dup) {
      return res.status(409).json({
        error: `This ${dup.field} is already on record for another application. Each ${dup.field} may only be used once. Please contact BOZ if you believe this is an error.`,
      });
    }

    // The actual fix for "an applicant must only apply if no one else has
    // applied for that polling station" — checked per role+scope, not as a
    // single national aggregate. A pending OR approved application for this
    // exact position blocks further applications; a rejected/withdrawn one
    // frees it back up.
    if (registrations.isRoleScopeTaken(role, scopeId)) {
      return res.status(409).json({
        error: `An application has already been submitted for ${scopeName || 'this position'}. Please choose a different position, or contact BOZ if you believe this is an error.`,
      });
    }

    const withAccount = await registrations.registerAgent(access.applicantFields(req.body));
    setImmediate(() => notifyNewApplication('agent', withAccount));
    setImmediate(() => sendApplicantWelcomeEmail(withAccount, withAccount.roleLabel || withAccount.role));
    res.json({ registration: withAccount });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get(`${BASE}/registrations/agent/capacity`, (req, res) => res.json({ capacity: registrations.getRoleCapacity() }));

// Which scopeIds (e.g. which polling stations within a ward) are already
// taken for a given role, so the form can grey them out before the
// applicant even picks one instead of only finding out on submit.
app.get(`${BASE}/registrations/agent/taken`, (req, res) => {
  const role = req.query.role;
  if (!role) return res.status(400).json({ error: 'role is required' });
  res.json({ taken: Array.from(registrations.takenScopeIdsForRole(role)) });
});

app.get(`${BASE}/registrations/agent/validate`, (req, res) => {
  const { role, scopeId } = req.query;
  if (!role || !scopeId) return res.json({ valid: false, message: 'role and scopeId are required' });
  const taken = registrations.isRoleScopeTaken(role, scopeId);
  res.json({ valid: !taken, message: taken ? 'An application has already been submitted for this position.' : 'Position is available.' });
});

// This is what RegistrationApprovalAdmin.tsx (the super-admin approval
// screen) actually calls — it didn't exist before, so submitted
// applications had nowhere to be listed for review even after the POST
// endpoint above was fixed to actually accept them.
app.get(`${BASE}/registrations/agent`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const regs = registrations.listAgents({ status: req.query.status });
  res.json({ registrations: regs, applications: regs, count: regs.length });
});

app.patch(`${BASE}/registrations/agent/:id/status`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
  const { status, notes } = req.body;
  let reg = registrations.updateAgentStatus(req.params.id, status);
  if (!reg) return res.status(404).json({ error: 'Registration not found' });
  reg = registrations.updateAgent(req.params.id, { notes, reviewedAt: new Date().toISOString(), reviewedBy: req.user?.username });

  let activated = false;
  if (status === 'approved') {
    // Approving an application is now purely a status action — it does
    // not generate, show, or send any password. Applicants create their
    // own username and password at application time
    // (registrations.createPendingAccount); approval just switches that
    // already-existing (inactive) account on and lets them know by
    // email. Nothing here ever displays a password to an admin.
    if (reg.username && !reg.loginGranted) {
      try {
        activateApplicant(reg);
        reg = registrations.updateAgent(req.params.id, { loginGranted: true, loginActivatedAt: new Date().toISOString() });
        activated = true;
        console.log(`[activate] Enabled login for agent/${reg.id}: ${reg.username}`);
        setImmediate(() => sendApprovalNotificationEmail(reg));
      } catch (e) { console.error(`[activate] Failed for agent/${req.params.id}:`, e.message); }
    } else if (!reg.username) {
      // Legacy record from before applicants chose their own credentials
      // at signup — has nothing to activate. Deliberately does NOT
      // auto-generate a password here; an admin must use the separate
      // "Grant Login" action for these specific old records, so
      // approving never silently creates credentials as a side effect.
      console.warn(`[activate] agent/${req.params.id} has no self-chosen username: approved, but needs manual "Grant Login" (legacy record).`);
    }
  }
  res.json({ success: true, application: reg, registration: reg, activated });
});

app.post(`${BASE}/registrations/agent/:id/grant-login`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
  try {
    const id = req.params.id;
    const reg = registrations.getAgent(id);
    if (!reg) return res.status(404).json({ error: `Registration ${id} not found` });
    const name = reg.fullName || reg.name || ((reg.firstName || '') + ' ' + (reg.lastName || '')).trim() || 'user';
    const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'user';
    const suffix = reg.id.replace(/[^a-z0-9]/g, '').slice(-4);
    // Prefer the username already on this registration (set by
    // createPendingAccount at submission time, when the applicant chose
    // their own password) over recomputing one from scratch. Recomputing
    // can drift from the original for reasons as small as a name field
    // changing — auth.getUser() then finds nothing under the new guess,
    // falls through to creating a *second* account for the same area, and
    // the area-lock correctly (but confusingly) rejects it as already
    // taken by the applicant's own real, existing account.
    const username = reg.username || req.body.username || `agent_${safeName}_${suffix}`;
    const password = req.body.password || generatePassword();
    const role = registrations.AGENT_FORM_TIER_TO_ROLE[reg.role] || TYPE_ROLES.agent;
    const existingUser = auth.getUser(username);
    if (existingUser && existingUser.registrationId !== reg.id) return res.status(409).json({ error: 'That username belongs to another account. Please choose a different one.' });
    if (existingUser) { await auth.resetPassword(existingUser.id, password); await auth.activateUser(username); }
    else { await auth.registerUser({ username, role, name, email: reg.email || '', phone: reg.phone || reg.cellNumber || '', scopeId: reg.scopeId || '', scopeName: reg.scopeName || reg.pollingStationName || reg.ward || reg.constituency || reg.district || reg.province || 'National', active: true, registrationId: reg.id, registrationType: 'agent' }, password); }
    registrations.updateAgent(id, { status: reg.status === 'pending' ? 'approved' : reg.status, username, loginGranted: true, loginCreatedAt: new Date().toISOString(), loginGrantedBy: req.user?.username, pendingPassword: password });
    // This is a manual admin override for genuine edge cases (a legacy
    // record with no self-chosen password, or an admin needing to reset
    // one) — not part of normal approval. The new password still goes
    // straight to the applicant's email rather than only being shown in
    // the admin UI, same reasoning as everywhere else: an admin should
    // never be the one holding/relaying someone else's password.
    if (reg.email) setImmediate(() => sendCredentialsResetEmail({ username, name, email: reg.email }, password));
    res.json({ success: true, credentials: { username, password, role, generatedAt: new Date().toISOString(), name, alreadyExists: !!existingUser }, message: `Login granted for ${name}${reg.email ? `. Credentials emailed to ${reg.email}` : ''}` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Public by design, same reasoning as the equivalent member endpoint above:
// the applicant has no login yet at this point, and the registration id
// doubles as their reference number to retrieve credentials once approved.
app.get(`${BASE}/registrations/agent/:id/credentials`, credentialsLookupLimiter, (req, res) => {
  const reg = registrations.getAgent(req.params.id);
  if (!reg) return res.status(404).json({ success: false, credentials: null, error: 'Registration not found' });
  if (!reg.loginGranted || !reg.username) {
    return res.json({ success: false, credentials: null, message: 'Not approved yet. Check back after an admin reviews your application.' });
  }
  if (!reg.pendingPassword) {
    return res.json({ success: true, credentials: null, activated: true, username: reg.username, message: 'Your application has been approved and your account is now active. Log in with the username above and the password you created when you applied.' });
  }
  const credentials = { username: reg.username, password: reg.pendingPassword };
  registrations.updateAgent(req.params.id, { pendingPassword: null });
  res.json({ success: true, credentials, activated: false });
});
app.post(`${BASE}/register/cooperative`, formLimiter, async (req, res) => { try { const registration = await registrations.registerCoop(access.applicantFields(req.body)); setImmediate(() => notifyNewApplication('cooperative', registration)); res.json({ registration }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/register/coops`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ coops: registrations.listCoops ? registrations.listCoops() : [] }));

// ─── Voter Register (authoritative ECZ registered-voter totals) ───────────────
// Source: rptPDListing20260508.md — ECZ Registered Voters per Polling Station
// 2026. See backend/src/voterRegister.js for details. Unlike results.js /
// elections.js (which sum whatever agents submitted), these figures are read
// straight from ECZ's own published totals, so they're correct regardless of
// submission status.
app.get(`${BASE}/voter-register/me`, auth.requireAuth, (req, res) => res.json(voterRegister.getTotalsForUser(accountOf(req))));
app.get(`${BASE}/voter-register/national`, (req, res) => res.json({ level: 'national', ...voterRegister.getNational() }));
app.get(`${BASE}/voter-register/:level/:id/children`, (req, res) => res.json({ children: voterRegister.getChildren(req.params.level, decodeURIComponent(req.params.id)) }));
app.get(`${BASE}/voter-register/ward/:wardId/stations`, (req, res) => res.json({ stations: voterRegister.getStationsForWard(decodeURIComponent(req.params.wardId)) }));
app.get(`${BASE}/voter-register/search/:level`, (req, res) => res.json({ results: voterRegister.search(req.params.level, req.query.q) }));
app.get(`${BASE}/voter-register/:level/:id`, (req, res) => { const rec = voterRegister.getByLevel(req.params.level, decodeURIComponent(req.params.id)); if (!rec) return res.status(404).json({ error: 'Not found in ECZ register' }); res.json(rec); });

// ─── Elections (legacy) ───────────────────────────────────────────────────────
app.post(`${BASE}/results/submit`, auth.requireAuth, staffOnly, (req, res) => { if (!access.canActForStation(accountOf(req), req.body?.pollingStationId)) return notAllowed(res, 'You can only submit results for your own polling station.'); res.json({ result: elections.submitResult(req.body, req.user.username) }); });
app.get(`${BASE}/results/station/:stationId/:category`, (req, res) => { const r = elections.getStationResult(req.params.stationId, req.params.category); if (!r) return res.status(404).json({ error: 'No results yet' }); res.json({ result: r }); });
app.post(`${BASE}/results/verify/:stationId/:category`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const r = elections.verifyResult(req.params.stationId, req.params.category, req.user.username); if (!r) return res.status(404).json({ error: 'Not found' }); res.json({ result: r }); });
app.get(`${BASE}/results/aggregated/:category/:level/:id?`, (req, res) => res.json(elections.getAggregated(req.params.category, req.params.level, req.params.id)));
app.get(`${BASE}/results/summary/:category`, (req, res) => res.json(elections.getSummary(req.params.category)));

// ─── Press ────────────────────────────────────────────────────────────────────
app.get(`${BASE}/press`, (req, res) => res.json({ statements: press.listStatements() }));
app.get(`${BASE}/press/years`, (req, res) => res.json({ years: press.getYears() }));
app.get(`${BASE}/press/admin`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ statements: press.listStatements({ includeUnpublished: true }) }));
app.get(`${BASE}/press/:id`, (req, res) => { const s = press.getStatement(req.params.id); if (!s) return res.status(404).json({ error: 'Not found' }); res.json({ statement: s }); });
app.get(`${BASE}/press/:id/download`, (req, res) => { const s = press.getStatement(req.params.id); if (!s) return res.status(404).json({ error: 'Not found' }); const file = press.getStatementFile(req.params.id); if (!file) return res.status(404).json({ error: 'No file' }); press.updateStatement(req.params.id, { downloadCount: ((s.downloadCount) || 0) + 1 }); const [meta, b64] = file.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.setHeader('Content-Disposition', `attachment; filename="${s.title || 'statement'}.pdf"`); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/press`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ statement: press.createStatement(req.body, req.user.username) }));
app.patch(`${BASE}/press/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const s = press.updateStatement(req.params.id, req.body); if (!s) return res.status(404).json({ error: 'Not found' }); res.json({ statement: s }); });
app.delete(`${BASE}/press/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { press.deleteStatement(req.params.id); res.json({ success: true }); });

// ─── Documents ────────────────────────────────────────────────────────────────
app.get(`${BASE}/documents`, (req, res) => res.json({ documents: docs.listDocuments({ category: req.query.category, published: true }) }));
app.get(`${BASE}/documents/stats`, auth.requireAuth, adminOnly, (req, res) => { try { const list = docs.list ? docs.list() : []; res.json({ total: list.length, byType: {} }); } catch (e) { res.json({ total: 0, byType: {} }); } });
app.get(`${BASE}/documents/:id/meta`, auth.requireAuth, (req, res) => res.json({ meta: { id: req.params.id, size: 0, pages: 1, mimeType: 'application/pdf' } }));
app.get(`${BASE}/documents/:id`, (req, res) => { const d = docs.getDocument(req.params.id); if (!d || d.published === false) return res.status(404).json({ error: 'Not found' }); res.json({ document: d }); });
app.get(`${BASE}/documents/:id/download`, (req, res) => { const d = docs.getDocument(req.params.id); if (!d || d.published === false) return res.status(404).json({ error: 'Not found' }); const file = docs.getDocumentFile(req.params.id); if (!file) return res.status(404).json({ error: 'No file' }); docs.incrementDownload(req.params.id); const [meta, b64] = file.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.setHeader('Content-Disposition', `attachment; filename="${d.fileName || d.title}.${d.fileType || 'pdf'}"`); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/documents`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ document: docs.createDocument(req.body, req.user.username) }));
app.patch(`${BASE}/documents/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const d = docs.updateDocument(req.params.id, req.body); if (!d) return res.status(404).json({ error: 'Not found' }); res.json({ document: d }); });
app.delete(`${BASE}/documents/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { docs.deleteDocument(req.params.id); res.json({ success: true }); });

// ─── Membership ───────────────────────────────────────────────────────────────
app.get(`${BASE}/membership/my-profile`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'member' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No member profile linked to this account' });
  }
  const member = registrations.getMember(fullUser.registrationId);
  if (!member) return res.status(404).json({ error: 'Member record not found' });
  // Never return the one-time plaintext password (or other internal
  // bookkeeping fields) through a member-facing endpoint.
  const { pendingPassword, ...safeMember } = member;
  res.json({ member: safeMember });
});

// Self-service member profile edit — this genuinely did not exist before.
// The website's Personal Details "SAVE CHANGES" button only ever called
// setEditMode(false); it never sent the edited fields anywhere, so a
// member typing in new details and clicking Save saw the form close with
// nothing actually persisted. Same denylist pattern as
// PATCH /registrations/:type/my — blocks status/credentials/admin-granted
// fields (membershipNumber, tier, status, adoption/appointment grants,
// timestamps), everything else the member can edit themselves.
const MEMBER_SELF_EDIT_BLOCKED_FIELDS = new Set([
  'id', 'status', 'username', 'password', 'pendingPassword', 'pin',
  'membershipNumber', 'tier', 'role',
  'adoptionGranted', 'adoptionGrantedAt', 'adoptionGrantedBy', 'adoptionCertNumber', 'adoptionRevokedAt', 'adoptionRevokedBy',
  'appointmentGranted', 'appointmentGrantedAt', 'appointmentGrantedBy', 'appointmentNumber', 'appointmentRevokedAt', 'appointmentRevokedBy',
  'certificateIssuedAt', 'createdAt', 'updatedAt',
]);
app.patch(`${BASE}/membership/my-profile`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'member' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No member profile linked to this account' });
  }
  const existing = registrations.getMember(fullUser.registrationId);
  if (!existing) return res.status(404).json({ error: 'Member record not found' });

  const patch = {};
  for (const [key, value] of Object.entries(access.applicantFields(req.body))) {
    if (!MEMBER_SELF_EDIT_BLOCKED_FIELDS.has(key)) patch[key] = value;
  }
  if (Object.keys(patch).length === 0) {
    return res.status(400).json({ error: 'No editable fields were provided.' });
  }
  const updated = registrations.updateMember(fullUser.registrationId, patch);
  const { pendingPassword, ...safeMember } = updated;
  res.json({ success: true, member: safeMember });
});

app.get(`${BASE}/shop/my-orders`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'member' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No member profile linked to this account' });
  }
  const member = registrations.getMember(fullUser.registrationId);
  if (!member) return res.json({ orders: [], payments: [] });
  const orders = shop.listOrders().filter(o => ownsOrder(fullUser, o));
  const payments = shop.listPayments({ orderIds: orders.map(o => o.id) });
  res.json({ orders, payments });
});

app.post(`${BASE}/shop/my-orders/:orderId/request-return`, auth.requireAuth, (req, res) => {
  const fullUser = auth.getUser(req.user.username);
  if (!fullUser || fullUser.registrationType !== 'member' || !fullUser.registrationId) {
    return res.status(404).json({ error: 'No member profile linked to this account' });
  }
  const member = registrations.getMember(fullUser.registrationId);
  const order = shop.getOrder(req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  // A member can only request a return on their own order.
  if (!ownsOrder(fullUser, order)) {
    return res.status(403).json({ error: 'This order does not belong to your account' });
  }
  const { order: updated, error } = shop.requestReturn(req.params.orderId, req.body.reason);
  if (error) return res.status(400).json({ error });
  res.json({ success: true, order: updated });
});

// ─── Shop Buyer Accounts ───────────────────────────────────────────────────
// Lightweight customer accounts for people buying merchandise who are NOT
// (necessarily) BOZ party members — a much simpler registration than
// membership/registrationApi (no NRC, no approval queue, no area locking).
// Reuses the same auth.js primitives (PBKDF2 password hashing + JWT) as
// every other account type in this app, just under role: 'buyer'.

function requireBuyer(req, res, next) {
  if (!req.user || req.user.role !== 'buyer') {
    return res.status(403).json({ error: 'A buyer account is required for this action.' });
  }
  next();
}

function safeBuyer(user) {
  return {
    name: user.name || '', email: user.email || '', phone: user.phone || '',
    addressLine1: user.addressLine1 || '', addressLine2: user.addressLine2 || '',
    city: user.city || '', province: user.province || '',
  };
}

app.post(`${BASE}/shop/buyer/register`, formLimiter, async (req, res) => {
  try {
    const { name, email, phone, password, addressLine1, addressLine2, city, province } = req.body;
    if (!name || !email || !phone || !password || !addressLine1 || !city || !province) {
      return res.status(400).json({ error: 'Please fill in your name, email, phone, password, and delivery address.' });
    }
    if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    const username = String(email).toLowerCase().trim();
    if (auth.getUser(username)) {
      return res.status(400).json({ error: 'An account with this email already exists. Please sign in instead.' });
    }
    const user = await auth.registerUser({
      username, role: 'buyer', name, email: username, phone,
      addressLine1, addressLine2: addressLine2 || '', city, province,
      active: true,
    }, password);
    const token = auth.createToken(user.username, user.role);
    res.json({ success: true, token, buyer: safeBuyer(user) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post(`${BASE}/shop/buyer/login`, loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
    const username = String(email).toLowerCase().trim();
    const user = await auth.loginUser(username, password);
    if (!user || user.role !== 'buyer') return res.status(401).json({ error: 'Invalid email or password.' });
    const token = auth.createToken(user.username, user.role);
    res.json({ success: true, token, buyer: safeBuyer(user) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get(`${BASE}/shop/buyer/me`, auth.requireAuth, requireBuyer, (req, res) => {
  const user = auth.getUser(req.user.username);
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  res.json({ buyer: safeBuyer(user) });
});

app.patch(`${BASE}/shop/buyer/me`, auth.requireAuth, requireBuyer, async (req, res) => {
  try {
    const patch = {};
    for (const key of ['name', 'phone', 'addressLine1', 'addressLine2', 'city', 'province']) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }
    const updated = await auth.updateUser(req.user.username, patch);
    res.json({ success: true, buyer: safeBuyer(updated) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get(`${BASE}/shop/buyer/orders`, auth.requireAuth, requireBuyer, (req, res) => {
  const user = auth.getUser(req.user.username);
  const orders = shop.listOrders().filter(o => ownsOrder(user, o));
  const payments = shop.listPayments({ orderIds: orders.map(o => o.id) });
  res.json({ orders, payments });
});

app.post(`${BASE}/shop/buyer/orders/:orderId/request-return`, auth.requireAuth, requireBuyer, (req, res) => {
  const user = auth.getUser(req.user.username);
  const order = shop.getOrder(req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (!ownsOrder(user, order)) {
    return res.status(403).json({ error: 'This order does not belong to your account' });
  }
  const { order: updated, error } = shop.requestReturn(req.params.orderId, req.body.reason);
  if (error) return res.status(400).json({ error });
  res.json({ success: true, order: updated });
});

app.post(`${BASE}/membership/register`, formLimiter, async (req, res) => { try { const member = await registrations.registerMember(access.applicantFields(req.body)); setImmediate(() => notifyNewApplication('member', member)); res.json({ member }); } catch (err) { res.status(400).json({ error: err.message }); } });
// Members see their own record; administrators may look anyone up.
function ownMember(req) {
  const user = auth.getUser(req.user.username);
  return user?.registrationType === 'member' && user.registrationId ? registrations.getMember(user.registrationId) : null;
}
const mayOpenMember = (req, res, next) => {
  if (isAdmin(req) || ownMember(req)?.id === req.params.id) return next();
  return notAllowed(res, 'You can only open your own membership documents.');
};
app.get(`${BASE}/membership/me`, auth.requireAuth, (req, res) => {
  const m = isAdmin(req) ? findMemberByEmailOrNumber({ number: req.query.membershipNumber || req.query.number, email: req.query.email }) : ownMember(req);
  if (!m) return res.status(404).json({ error: 'Member not found' });
  const { pendingPassword, ...member } = m;
  res.json({ member });
});
app.get(`${BASE}/membership/members`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json({ members: registrations.listMembers() }));
app.get(`${BASE}/membership/members/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => { const m = registrations.getMember(req.params.id); if (!m) return res.status(404).json({ error: 'Not found' }); res.json({ member: m }); });
app.get(`${BASE}/membership/stats`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => res.json(registrations.getMemberStats()));
app.patch(`${BASE}/membership/members/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  let m = registrations.updateMember(req.params.id, req.body);
  if (!m) return res.status(404).json({ error: 'Not found' });
  if (m.status === 'active' && !m.membershipNumber) {
    m = registrations.assignMembershipNumberIfNeeded(m.id);
  }
  res.json({ member: m });
});
app.post(`${BASE}/membership/members/:id/grant-adoption`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  try {
    const certNumber = `BOZ-ADOPT-${req.body.electionYear || new Date().getFullYear()}-${req.params.id.slice(-6).toUpperCase()}`;
    const member = registrations.updateMember(req.params.id, { adoptionGranted: true, adoptionGrantedAt: new Date().toISOString(), adoptionGrantedBy: req.user?.username, ...req.body, adoptionCertNumber: certNumber });
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json({ success: true, member });
  } catch (err) {
    console.error('[grant-adoption] failed:', err);
    res.status(500).json({ error: 'Failed to grant adoption certificate', message: err.message });
  }
});
app.post(`${BASE}/membership/members/:id/revoke-adoption`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  try {
    const member = registrations.updateMember(req.params.id, { adoptionGranted: false, adoptionRevokedAt: new Date().toISOString(), adoptionRevokedBy: req.user?.username });
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json({ success: true, member });
  } catch (err) {
    console.error('[revoke-adoption] failed:', err);
    res.status(500).json({ error: 'Failed to revoke adoption certificate', message: err.message });
  }
});

app.post(`${BASE}/membership/members/:id/grant-appointment`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  try {
    const appointmentNumber = `BOZ-APPT-${new Date().getFullYear()}-${req.params.id.slice(-6).toUpperCase()}`;
    const member = registrations.updateMember(req.params.id, { appointmentGranted: true, appointmentGrantedAt: new Date().toISOString(), appointmentGrantedBy: req.user?.username, ...req.body, appointmentNumber });
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json({ success: true, member });
  } catch (err) {
    console.error('[grant-appointment] failed:', err);
    res.status(500).json({ error: 'Failed to grant appointment certificate', message: err.message });
  }
});
app.post(`${BASE}/membership/members/:id/revoke-appointment`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  try {
    const member = registrations.updateMember(req.params.id, { appointmentGranted: false, appointmentRevokedAt: new Date().toISOString(), appointmentRevokedBy: req.user?.username });
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json({ success: true, member });
  } catch (err) {
    console.error('[revoke-appointment] failed:', err);
    res.status(500).json({ error: 'Failed to revoke appointment certificate', message: err.message });
  }
});
app.post(`${BASE}/membership/members/:id/link-order`, auth.requireAuth, adminOnly, (req, res) => { const member = registrations.updateMember(req.params.id, { orderId: req.body.orderId }); if (!member) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, member }); });

// ─── Membership certificates ────────────────────────────────────────────────
const VERIFY_BASE_URL = process.env.VERIFY_BASE_URL || 'https://www.bozplans.org/verify';

function findMemberByEmailOrNumber(query) {
  if (query.number) return registrations.getMemberByMembershipNumber(query.number);
  if (query.email) return registrations.listMembers().find(m => m.email === query.email) || null;
  return null;
}

app.get(`${BASE}/membership/certificate/membership`, auth.requireAuth, (req, res) => {
  const member = isAdmin(req) ? findMemberByEmailOrNumber(req.query) : ownMember(req);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (!member.membershipNumber) {
    return res.status(403).json({ error: 'Membership is not active yet' });
  }
  res.json({
    certificateType: 'membership',
    membershipNumber: member.membershipNumber,
    fullName: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
    tier: member.tier || 'standard',
    province: member.province, district: member.district,
    constituency: member.constituency, ward: member.ward,
    joinDate: member.joinDate || member.createdAt,
    status: member.status,
    issuedAt: member.certificateIssuedAt || member.updatedAt,
  });
});

app.get(`${BASE}/membership/certificate/card`, auth.requireAuth, (req, res) => {
  const member = isAdmin(req) ? findMemberByEmailOrNumber(req.query) : ownMember(req);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (!member.membershipNumber) {
    return res.status(403).json({ error: 'Your card has not been issued yet because your membership is not approved yet.' });
  }
  res.json({
    id: member.id,
    certificateType: 'card',
    membershipNumber: member.membershipNumber,
    fullName: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
    tier: member.tier || 'standard',
    joinDate: member.joinDate || member.createdAt,
    photoDataUrl: member.selfieDataUrl || null,
  });
});

app.get(`${BASE}/membership/certificate/adoption`, auth.requireAuth, (req, res) => {
  const member = isAdmin(req) ? findMemberByEmailOrNumber(req.query) : ownMember(req);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (!member.adoptionGranted) {
    return res.status(403).json({ error: 'Not qualified yet. The admin has not granted adoption.' });
  }
  res.json({
    eligible: true,
    certificateType: 'adoption',
    membershipNumber: member.membershipNumber,
    adoptionCertNumber: member.adoptionCertNumber,
    fullName: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
    tier: member.tier || 'standard',
    province: member.province, district: member.district,
    constituency: member.constituency, ward: member.ward,
    joinDate: member.joinDate || member.createdAt,
    electionPosition: member.electionPosition, electionYear: member.electionYear,
    adoptionProvince: member.adoptionProvince, adoptionDistrict: member.adoptionDistrict,
    adoptionConstituency: member.adoptionConstituency, adoptionWard: member.adoptionWard,
    adoptionGrantedAt: member.adoptionGrantedAt, adoptionGrantedBy: member.adoptionGrantedBy,
    adoptionGrantedByTitle: member.adoptionGrantedByTitle, adoptionReason: member.adoptionReason,
    issuedAt: member.adoptionGrantedAt,
  });
});

app.get(`${BASE}/membership/certificate/appointment`, auth.requireAuth, (req, res) => {
  const member = isAdmin(req) ? findMemberByEmailOrNumber(req.query) : ownMember(req);
  if (!member) return res.status(404).json({ error: 'Member not found' });
  if (!member.appointmentGranted) {
    return res.status(403).json({ error: 'No active appointment. The admin has not granted one.' });
  }
  res.json({
    eligible: true,
    certificateType: 'appointment',
    membershipNumber: member.membershipNumber,
    appointmentNumber: member.appointmentNumber,
    fullName: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
    appointmentPosition: member.appointmentPosition,
    appointmentLevel: member.appointmentLevel,
    appointmentProvince: member.appointmentProvince, appointmentDistrict: member.appointmentDistrict,
    appointmentConstituency: member.appointmentConstituency, appointmentWard: member.appointmentWard,
    appointmentTermYears: member.appointmentTermYears,
    appointmentEffectiveDate: member.appointmentEffectiveDate,
    appointmentGrantedAt: member.appointmentGrantedAt, appointmentGrantedBy: member.appointmentGrantedBy,
    appointmentGrantedByTitle: member.appointmentGrantedByTitle,
    issuedAt: member.appointmentGrantedAt,
  });
});

app.get(`${BASE}/membership/members/:id/certificate.pdf`, auth.requireAuth, mayOpenMember, async (req, res) => {
  try {
    const member = registrations.getMember(req.params.id);
    if (!member) return res.status(404).json({ error: 'Not found' });
    if (!member.membershipNumber) {
      return res.status(403).json({ error: 'Certificate not yet issued' });
    }
    const dataUrl = await memberCert.getOrCreateCertificatePdf(member, VERIFY_BASE_URL);
    const [, b64] = dataUrl.split(',');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${member.membershipNumber}.pdf"`);
    res.send(Buffer.from(b64, 'base64'));
  } catch (err) {
    console.error('Certificate PDF generation failed:', err);
    res.status(500).json({ error: 'Failed to generate certificate' });
  }
});

app.get(`${BASE}/membership/members/:id/card.pdf`, auth.requireAuth, mayOpenMember, async (req, res) => {
  try {
    const member = registrations.getMember(req.params.id);
    if (!member) return res.status(404).json({ error: 'Not found' });
    if (!member.membershipNumber) {
      return res.status(403).json({ error: 'Card not issued yet because membership is not approved yet' });
    }
    const dataUrl = await memberCard.getOrCreateCardPdf(member);
    const [, b64] = dataUrl.split(',');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${member.membershipNumber}-card.pdf"`);
    res.send(Buffer.from(b64, 'base64'));
  } catch (err) {
    console.error('Membership card PDF generation failed:', err);
    res.status(500).json({ error: 'Failed to generate membership card' });
  }
});

app.get(`${BASE}/membership/verify/:code`, lookupLimiter, (req, res) => {
  const code = req.params.code;
  // Membership numbers look like BOZ-YYYY-XXXXXX; adoption ones look like
  // BOZ-ADOPT-YYYY-XXXXXX; appointment ones look like BOZ-APPT-YYYY-XXXXXX.
  // Try each in turn.
  const member = registrations.getMemberByMembershipNumber(code);
  if (member && member.membershipNumber) {
    return res.json({
      valid: true,
      type: 'membership',
      fullName: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
      membershipNumber: member.membershipNumber,
      tier: member.tier || 'standard',
      ward: member.ward, constituency: member.constituency,
      issuedAt: member.certificateIssuedAt || member.joinDate,
    });
  }
  const adoptedMember = registrations.listMembers().find(m => m.adoptionCertNumber === code);
  if (adoptedMember && adoptedMember.adoptionGranted) {
    return res.json({
      valid: true,
      type: 'adoption',
      fullName: `${adoptedMember.firstName || ''} ${adoptedMember.lastName || ''}`.trim(),
      adoptionCertNumber: adoptedMember.adoptionCertNumber,
      position: adoptedMember.electionPosition,
      constituency: adoptedMember.adoptionConstituency,
      issuedAt: adoptedMember.adoptionGrantedAt,
    });
  }
  const appointedMember = registrations.listMembers().find(m => m.appointmentNumber === code);
  if (appointedMember && appointedMember.appointmentGranted) {
    return res.json({
      valid: true,
      type: 'appointment',
      fullName: `${appointedMember.firstName || ''} ${appointedMember.lastName || ''}`.trim(),
      appointmentNumber: appointedMember.appointmentNumber,
      position: appointedMember.appointmentPosition,
      district: appointedMember.appointmentDistrict,
      issuedAt: appointedMember.appointmentGrantedAt,
    });
  }
  res.json({ valid: false });
});
app.get(`${BASE}/membership/members/:id/adoption-certificate.pdf`, auth.requireAuth, mayOpenMember, async (req, res) => {
  try {
    const member = registrations.getMember(req.params.id);
    if (!member) return res.status(404).json({ error: 'Not found' });
    if (!member.adoptionGranted || !member.adoptionCertNumber) {
      return res.status(403).json({ error: 'Adoption certificate not yet issued' });
    }
    const dataUrl = await adoptionCert.getOrCreateAdoptionCertificatePdf(member, VERIFY_BASE_URL);
    const [, b64] = dataUrl.split(',');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${member.adoptionCertNumber}.pdf"`);
    res.send(Buffer.from(b64, 'base64'));
  } catch (err) {
    console.error('Adoption certificate PDF generation failed:', err);
    res.status(500).json({ error: 'Failed to generate adoption certificate' });
  }
});

app.get(`${BASE}/membership/members/:id/appointment-certificate.pdf`, auth.requireAuth, mayOpenMember, async (req, res) => {
  try {
    const member = registrations.getMember(req.params.id);
    if (!member) return res.status(404).json({ error: 'Not found' });
    if (!member.appointmentGranted || !member.appointmentNumber) {
      return res.status(403).json({ error: 'Appointment certificate not yet issued' });
    }
    const dataUrl = await appointmentCert.getOrCreateAppointmentCertificatePdf(member, VERIFY_BASE_URL);
    const [, b64] = dataUrl.split(',');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${member.appointmentNumber}.pdf"`);
    res.send(Buffer.from(b64, 'base64'));
  } catch (err) {
    console.error('Appointment certificate PDF generation failed:', err);
    res.status(500).json({ error: 'Failed to generate appointment certificate' });
  }
});

// ─── Election Users ────────────────────────────────────────────────────────────
app.post(`${BASE}/election-users`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { if (!mayManage(req, req.body)) return notAllowed(res, ONLY_SUPER); const { password, ...userData } = req.body; const user = await auth.registerUser(userData, password); security.recordEvent(req, 'user_created', { target: user.username, detail: user.role }); res.json({ user }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/election-users`, auth.requireAuth, auth.requireRole('super_admin', 'admin', 'national_manager'), (req, res) => res.json({ users: isAdmin(req) ? auth.listUsers() : auth.listUsers().filter(u => access.STAFF_ROLES.includes(u.role)) }));
app.get(`${BASE}/election-users/stats`, auth.requireAuth, auth.requireRole('super_admin', 'admin', 'national_manager'), (req, res) => { const users = auth.listUsers(); const byRole = {}; for (const u of users) { byRole[u.role] = (byRole[u.role] || 0) + 1; } const stats = { total: users.length, active: users.filter(u => u.active !== false).length, byRole }; res.json({ ...stats, stats }); });
app.get(`${BASE}/election-users/:id`, auth.requireAuth, auth.requireRole('super_admin', 'admin', 'national_manager'), (req, res) => { const user = auth.listUsers().find(u => u.id === req.params.id); if (!user) return res.status(404).json({ error: 'Not found' }); res.json({ user }); });
app.patch(`${BASE}/election-users/:id`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { if (!mayManage(req, req.body, findAccount(req.params.id))) return notAllowed(res, ONLY_SUPER); const user = await auth.updateUser(req.params.id, req.body); security.recordEvent(req, 'user_updated', { target: user.username, detail: Object.keys(req.body || {}).join(', ') }); res.json({ user }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.post(`${BASE}/election-users/:id/reset-password`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { const pw = req.body.password || req.body.newPassword; if (!pw) return res.status(400).json({ error: 'Password required' }); const user = auth.listUsers().find(u => u.id === req.params.id || u.username === req.params.id); if (!user) return res.status(404).json({ error: 'Not found' }); if (!mayManage(req, user)) return notAllowed(res, ONLY_SUPER); if (String(pw).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' }); await auth.resetPassword(user.id, pw); security.recordEvent(req, 'password_reset', { target: user.username, severity: 'warn' }); res.json({ success: true }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.delete(`${BASE}/election-users/:id`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => { try { const user = auth.listUsers().find(u => u.id === req.params.id || u.username === req.params.id); if (!user) return res.status(404).json({ error: 'Not found' }); auth.deleteUser(user.id); security.recordEvent(req, 'user_deleted', { target: user.username, severity: 'warn' }); res.json({ success: true }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.post(`${BASE}/election-users/bulk`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { const { users = [] } = req.body; let created = 0, skipped = 0; const errors = []; for (const u of users) { try { if (!mayManage(req, u)) throw new Error(ONLY_SUPER); const { password, ...userData } = u; if (!password || password.length < 8) throw new Error('needs a password of at least 8 characters'); await auth.registerUser(userData, password); created++; } catch (e) { if (e.message.includes('already exists')) skipped++; else errors.push(`${u.username}: ${e.message}`); } } res.json({ created, skipped, errors }); });

// ─── Results Engine ────────────────────────────────────────────────────────────
app.get(`${BASE}/results/dashboard`, (req, res) => res.json({ summary: results.getDashboard() }));
app.get(`${BASE}/results/national/:electionType`, (req, res) => res.json({ result: results.getNational(req.params.electionType, req.query.stage, req.query.round) }));
app.get(`${BASE}/results/level/:electionType/:levelType/:levelId`, (req, res) => res.json({ result: results.getLevel(req.params.electionType, req.params.levelType, decodeURIComponent(req.params.levelId), req.query.stage, req.query.round) }));

// ─── Presidential runoff config (public read, admin write) ──────────────────
app.get(`${BASE}/elections/presidential/config`, (req, res) => res.json({ config: electionConfigStore.presidential }));

app.patch(`${BASE}/elections/presidential/config`, auth.requireAuth, auth.requireRole('national_manager', 'admin', 'super_admin'), (req, res) => {
  const { round, runoffCandidateIds, year } = req.body || {};
  if (round && !['round1', 'runoff'].includes(round)) return res.status(400).json({ error: "round must be 'round1' or 'runoff'" });
  if (round === 'runoff' && (!Array.isArray(runoffCandidateIds) || runoffCandidateIds.length !== 2)) {
    return res.status(400).json({ error: 'Declaring a runoff requires exactly two runoffCandidateIds.' });
  }
  const now = new Date().toISOString();
  electionConfigStore.presidential = {
    ...electionConfigStore.presidential,
    ...(round ? { round } : {}),
    ...(Array.isArray(runoffCandidateIds) ? { runoffCandidateIds } : {}),
    ...(year ? { year: Number(year) } : {}),
    updatedAt: now,
    updatedBy: req.user.username,
  };
  saveElectionConfig();
  res.json({ success: true, config: electionConfigStore.presidential });
});

// ─── Previous Zambian elections (uploaded historical ECZ results) ──────────
const historyAdmin = [auth.requireAuth, auth.requireRole('admin', 'super_admin')];
app.get(`${BASE}/results/history`, (req, res) => res.json({ elections: pastElections.listElections() }));
app.get(`${BASE}/results/history/admin/all`, ...historyAdmin, (req, res) => res.json({ elections: pastElections.listElections({ includeDrafts: true }) }));
app.get(`${BASE}/results/history/admin/raw/:id`, ...historyAdmin, (req, res) => { const r = pastElections.getRaw(req.params.id); if (!r) return res.status(404).json({ error: 'Not found' }); res.json({ election: r }); });
app.get(`${BASE}/results/history/:id/race/:race`, (req, res) => { const d = pastElections.raceDrill(req.params.id, req.params.race, req.query); if (!d) return res.status(404).json({ error: 'Not found' }); res.json(d); });
app.get(`${BASE}/results/history/:id/presidential`, (req, res) => { const d = pastElections.drillDown(req.params.id, req.query); if (!d) return res.status(404).json({ error: 'Not found' }); res.json(d); });
app.get(`${BASE}/results/history/:id`, (req, res) => { const e = pastElections.getElection(req.params.id); if (!e) return res.status(404).json({ error: 'Results for this election have not been published yet' }); res.json({ election: e }); });
app.get(`${BASE}/results/history/:id/preview`, ...historyAdmin, (req, res) => { const e = pastElections.getElection(req.params.id, { includeDrafts: true }); if (!e) return res.status(404).json({ error: 'Not found' }); res.json({ election: e }); });
app.put(`${BASE}/results/history`, ...historyAdmin, (req, res) => { try { const election = pastElections.upsertElection(req.body, req.user?.username); res.json({ success: true, election, placement: pastElections.placementReport(election.id) }); } catch (err) { res.status(400).json({ error: err.message }); } });
app.get(`${BASE}/results/history/admin/geographies`, ...historyAdmin, (req, res) => res.json({ geographies: listGeographies() }));
app.post(`${BASE}/results/history/:id/publish`, ...historyAdmin, (req, res) => { const e = pastElections.setPublished(req.params.id, req.body?.published !== false); if (!e) return res.status(404).json({ error: 'Not found' }); res.json({ success: true, election: e }); });
app.delete(`${BASE}/results/history/:id`, ...historyAdmin, (req, res) => { if (!pastElections.deleteElection(req.params.id)) return res.status(404).json({ error: 'Not found' }); res.json({ success: true }); });

// ─── Concluded election archive ──────────────────────────────────────────────
app.get(`${BASE}/elections/:electionType/archive`, (req, res) => {
  const entries = electionArchiveStore.entries
    .filter(e => e.electionType === req.params.electionType)
    .map(({ id, electionType, year, round, label, archivedAt, archivedBy }) => ({ id, electionType, year, round, label, archivedAt, archivedBy }))
    .sort((a, b) => b.year - a.year || (a.round === 'round1' ? -1 : 1));
  res.json({ entries });
});

app.get(`${BASE}/elections/:electionType/archive/:id`, (req, res) => {
  const entry = electionArchiveStore.entries.find(e => e.id === req.params.id && e.electionType === req.params.electionType);
  if (!entry) return res.status(404).json({ error: 'Archive entry not found' });
  res.json({ entry });
});

app.post(`${BASE}/elections/:electionType/archive`, auth.requireAuth, auth.requireRole('national_manager', 'admin', 'super_admin'), (req, res) => {
  const { year, round, label } = req.body || {};
  if (!year) return res.status(400).json({ error: 'year is required' });
  const electionType = req.params.electionType;
  const resolvedRound = electionType === 'presidential' && round === 'runoff' ? 'runoff' : 'round1';
  const snapshot = results.getNational(electionType, 'official', resolvedRound);
  const now = new Date().toISOString();
  const id = `arc-${electionType}-${year}-${resolvedRound}-${Date.now()}`;
  // Replace any prior archive for the same electionType+year+round (re-archiving overwrites, doesn't duplicate)
  electionArchiveStore.entries = electionArchiveStore.entries.filter(
    e => !(e.electionType === electionType && e.year === Number(year) && e.round === resolvedRound)
  );
  const entry = { id, electionType, year: Number(year), round: resolvedRound, label: label || `${year} ${resolvedRound === 'runoff' ? 'Runoff' : 'General Election'}`, result: snapshot, archivedAt: now, archivedBy: req.user.username };
  electionArchiveStore.entries.push(entry);
  saveElectionArchive();
  res.json({ success: true, entry });
});
app.get(`${BASE}/results/breakdown/:electionType/province`, (req, res) => res.json({ breakdown: results.getBreakdown(req.params.electionType, 'provinceId', null, null) }));
app.get(`${BASE}/results/breakdown/:electionType/district/:provinceId`, (req, res) => res.json({ breakdown: results.getBreakdown(req.params.electionType, 'districtId', 'provinceId', decodeURIComponent(req.params.provinceId)) }));
app.get(`${BASE}/results/breakdown/:electionType/constituency/:districtId`, (req, res) => res.json({ breakdown: results.getBreakdown(req.params.electionType, 'constituencyId', 'districtId', decodeURIComponent(req.params.districtId)) }));
app.get(`${BASE}/results/breakdown/:electionType/ward/:constituencyId`, (req, res) => res.json({ breakdown: results.getBreakdown(req.params.electionType, 'wardId', 'constituencyId', decodeURIComponent(req.params.constituencyId)) }));

// Full per-polling-station rows for PDF/Excel exports — see
// results.getStationBreakdown for what each row contains. levelType is one
// of national/province/district/constituency/ward/station; levelId is
// omitted (or ignored) for national.
app.get(`${BASE}/results/export-breakdown/:electionType/:levelType/:levelId?`, (req, res) => {
  const rows = results.getStationBreakdown(
    req.params.electionType,
    req.params.levelType,
    req.params.levelId ? decodeURIComponent(req.params.levelId) : null,
    req.query.stage,
    req.query.round
  );
  res.json({ rows, count: rows.length });
});
app.get(`${BASE}/results/leaderboard/:electionType`, (req, res) => res.json({ leaderboard: results.getLeaderboard(req.params.electionType) }));
app.get(`${BASE}/results/declared-constituencies/:electionType`, (req, res) => res.json({ constituencies: results.getDeclaredConstituencies(req.params.electionType, req.query.stage) }));
app.get(`${BASE}/results/coverage`, (req, res) => res.json({ stats: results.getCoverage(req.query.electionType) }));
app.get(`${BASE}/results/heatmap/:electionType`, (req, res) => res.json({ heatmap: results.getHeatmap(req.params.electionType) }));
app.get(`${BASE}/results/trend/:electionType`, (req, res) => res.json({ trend: results.getTrend(req.params.electionType, req.query.levelType, req.query.levelId ? decodeURIComponent(req.query.levelId) : undefined) }));
app.get(`${BASE}/results/live-feed`, (req, res) => res.json({ feed: results.getLiveFeed(parseInt(req.query.limit || '20', 10), req.query.electionType) }));
app.get(`${BASE}/results/compare/:electionType/:levelType/:levelId`, auth.requireAuth, staffOnly, (req, res) => {
  const { electionType, levelType } = req.params;
  const levelId = decodeURIComponent(req.params.levelId);
  const boz = results.getLevel(electionType, levelType, levelId);
  const eczFig = eczStore.figures.find(f => f.electionType === electionType && f.levelType === levelType && f.levelId === levelId);
  if (!eczFig) {
    return res.json({ comparison: { electionType, levelType, levelId, boz, ecz: null, agreementPercent: null, flagged: false, message: 'No ECZ figures entered yet for this level.' } });
  }
  const { agreementPercent, hasDiscrepancy } = computeEczAgreement(electionType, levelType, levelId, eczFig.figures || []);
  res.json({ comparison: { electionType, levelType, levelId, boz, ecz: eczFig, agreementPercent, flagged: hasDiscrepancy && agreementPercent < 95 } });
});
app.post(`${BASE}/results/cache/invalidate`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => res.json({ success: true, message: 'Cache invalidated' }));
app.get(`${BASE}/results/debug`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const keys = kv.getKeysByPrefix('boz:results:'); const entries = keys.map(k => { const v = kv.get(k); return { key: k, electionType: v?.electionType, pollingStationId: v?.pollingStationId, status: v?.status, candidateCount: (v?.candidateVotes || v?.candidateResults || []).length, totalVotesCast: v?.totalVotesCast || 0, submittedAt: v?.submittedAt }; }); res.json({ total: keys.length, entries }); });

// ─── ECZ Comparisons ──────────────────────────────────────────────────────────
// Was previously an in-memory array only — every figure entered by an agent
// was silently lost on the next deploy/restart. Now persisted like everything
// else. hasDiscrepancy/isFlagged/agreementPercent are computed here, from the
// actual BOZ-collected results at save time, rather than trusting whatever
// the client sends — the server is the source of truth for the comparison.
const eczStore = { figures: kv.get('boz:ecz:figures') || [] };
function saveEczFigures() { kv.set('boz:ecz:figures', eczStore.figures); }

function computeEczAgreement(electionType, levelType, levelId, eczFigures) {
  const boz = results.getLevel(electionType, levelType, levelId);
  const bozVotes = {};
  for (const c of boz.candidates) bozVotes[c.candidateId] = c.votes;
  const eczVotes = {};
  for (const f of eczFigures) eczVotes[f.candidateId] = f.votes;

  const allIds = new Set([...Object.keys(bozVotes), ...Object.keys(eczVotes)]);
  let totalEcz = 0, totalDiff = 0;
  for (const id of allIds) {
    const b = bozVotes[id] || 0, e = eczVotes[id] || 0;
    totalEcz += e;
    totalDiff += Math.abs(b - e);
  }
  const agreementPercent = totalEcz > 0 ? Math.max(0, Math.round((1 - totalDiff / totalEcz) * 1000) / 10) : (allIds.size === 0 ? 100 : 0);
  const hasDiscrepancy = totalDiff > 0;
  return { agreementPercent, hasDiscrepancy, bozStationsReporting: boz.stationsReporting };
}

app.get(`${BASE}/ecz/summary`, auth.requireAuth, staffOnly, (req, res) => { const f = eczStore.figures; const byElectionType = {}; const byLevelType = {}; f.forEach(x => { byElectionType[x.electionType] = (byElectionType[x.electionType]||0)+1; byLevelType[x.levelType] = (byLevelType[x.levelType]||0)+1; }); res.json({ summary: { total: f.length, byElectionType, byLevelType }, count: f.length }); });
app.get(`${BASE}/ecz/comparisons`, auth.requireAuth, staffOnly, (req, res) => { let f = [...eczStore.figures]; if (req.query.electionType) f = f.filter(x => x.electionType === req.query.electionType); if (req.query.levelType) f = f.filter(x => x.levelType === req.query.levelType); if (req.query.flaggedOnly === 'true') f = f.filter(x => x.isFlagged); res.json({ comparisons: f, meta: { total: f.length, withDiscrepancy: f.filter(x => x.hasDiscrepancy).length, flagged: f.filter(x => x.isFlagged).length, fullyMatching: f.filter(x => !x.hasDiscrepancy).length } }); });
app.get(`${BASE}/ecz/comparison/:electionType/:levelType/:levelId`, auth.requireAuth, staffOnly, (req, res) => { const fig = eczStore.figures.find(f => f.electionType === req.params.electionType && f.levelType === req.params.levelType && f.levelId === decodeURIComponent(req.params.levelId)); if (!fig) return res.status(404).json({ error: 'No ECZ comparison found' }); res.json({ comparison: fig }); });
app.post(`${BASE}/ecz/bulk-save`, auth.requireAuth, auth.requireRole(...access.NATIONAL_ROLES), (req, res) => {
  let saved = 0, failed = 0; const errors = [];
  (req.body.figures || []).forEach(f => {
    try {
      const now = new Date().toISOString();
      const { agreementPercent, hasDiscrepancy } = computeEczAgreement(f.electionType, f.levelType, f.levelId, f.figures || []);
      const idx = eczStore.figures.findIndex(e => e.electionType === f.electionType && e.levelType === f.levelType && e.levelId === f.levelId);
      const entry = { ...f, id: f.id || `ecz-${Date.now()}`, updatedAt: now, enteredBy: req.user.username, agreementPercent, hasDiscrepancy, isFlagged: hasDiscrepancy && agreementPercent < 95 };
      if (idx >= 0) eczStore.figures[idx] = entry; else eczStore.figures.push(entry);
      saved++;
    } catch (e) { failed++; errors.push(e.message); }
  });
  saveEczFigures();
  res.json({ success: true, saved, failed, errors });
});
app.get(`${BASE}/ecz/discrepancy-analysis/:electionType/:levelType/:levelId`, auth.requireAuth, staffOnly, (req, res) => res.json({ electionType: req.params.electionType, candidates: [], summary: { totalDiff: 0, hasDiscrepancy: false } }));

// ─── Voter Roll ───────────────────────────────────────────────────────────────
app.get(`${BASE}/voter-roll`, auth.requireAuth, adminOnly, (req, res) => res.json({ meta: null }));
app.delete(`${BASE}/voter-roll`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => res.json({ success: true, message: 'Voter roll cleared' }));
// SECURITY: this used to match on `nrc === req.body.nrc` OR a loose
// substring match on name alone, and returned the full matched voter
// record (including NRC) to an unauthenticated caller. That let anyone
// enumerate NRCs and other voter PII just by trying partial names. Now
// requires the caller to already know their own full name, NRC, AND voter
// number (a normal citizen-eligibility check, not a lookup tool), and the
// response never echoes PII back — just a match result. Response shape is
// also corrected to {valid, message}, which is what the frontend
// (voterApi.verify) actually reads; the old {found, voter} shape meant
// `valid` was always undefined on the client.
app.post(`${BASE}/voter-roll/verify`, credentialsLookupLimiter, (req, res) => {
  const { nrcId, voterNumber } = req.body || {};
  const name = req.body?.name || req.body?.fullName;
  const roll = kv.get('voter-roll:data') || [];
  if (roll.length === 0) {
    // No roll uploaded yet — don't block registration flows on this.
    return res.json({ valid: true, message: 'Voter roll not yet available for verification.' });
  }
  if (!name || !nrcId || !voterNumber) {
    return res.status(400).json({ valid: false, message: 'Full name, NRC number, and voter number are all required.' });
  }
  const match = findExactVoterMatch(roll, { name, nrcId, voterNumber });
  res.json({ valid: !!match, message: match ? 'Verified' : 'Voter not found in register. Please check the details and try again.' });
});
app.post(`${BASE}/voter/verify`, (req, res) => res.json({ valid: false, message: 'Voter not found. Please check the details and try again.' }));
app.post(`${BASE}/voter/mark-voted`, auth.requireAuth, adminOnly, (req, res) => res.json({ success: true, voterNumber: req.body.voterNumber, markedAt: new Date().toISOString() }));
app.get(`${BASE}/voter/stats/:pollingStationId`, auth.requireAuth, staffOnly, (req, res) => res.json({ stats: { pollingStationId: req.params.pollingStationId, totalRegistered: 0, totalVoted: 0, turnout: 0 } }));

// ─── Data Entry ───────────────────────────────────────────────────────────────
const dataEntryStore = { submissions: kv.get('data-entry:submissions') || [], eczFigures: kv.get('data-entry:ecz-figures') || [], auditLog: kv.get('data-entry:audit-log') || [] };
function saveDataEntry() { kv.set('data-entry:submissions', dataEntryStore.submissions); kv.set('data-entry:ecz-figures', dataEntryStore.eczFigures); kv.set('data-entry:audit-log', dataEntryStore.auditLog); }

// ─── Presidential runoff config (Article 101) ────────────────────────────────
// round: 'round1' | 'runoff'. runoffCandidateIds: the two candidates carried
// into round 2 once round 1 fails to produce a 50%+1 majority. Declared
// explicitly by a national_manager/admin — never auto-switched — so a
// still-counting round 1 can't trip into runoff mode prematurely.
const electionConfigStore = { presidential: kv.get('boz:election-config:presidential') || { round: 'round1', runoffCandidateIds: [], year: 2026, updatedAt: null, updatedBy: null } };
function saveElectionConfig() { kv.set('boz:election-config:presidential', electionConfigStore.presidential); }

// ─── Concluded election archive ──────────────────────────────────────────────
// A permanent, point-in-time snapshot of a result (taken when a
// national_manager/admin formally archives a concluded round), so past years
// and past rounds stay viewable even after the live data is reset for the
// next contest.
const electionArchiveStore = { entries: kv.get('boz:election-archive') || [] };
function saveElectionArchive() { kv.set('boz:election-archive', electionArchiveStore.entries); }

app.post(`${BASE}/data-entry/result`, auth.requireAuth, async (req, res) => {
  try {
    const { pollingStationId, pollingStationName, wardId, wardName, constituencyId, constituencyName, districtId, districtName, provinceId, provinceName, electionType, candidates: rawCands, candidateResults, candidateVotes, totalVotesCast, totalVotes, totalRejectedBallots, totalRejected, rejectedBallots, registeredVoters, agentId, agentName, enteredBy, notes, documents } = req.body;
    if (!pollingStationId || !electionType) return res.status(400).json({ error: 'pollingStationId and electionType required' });
    const electionRound = req.body.electionRound === 'runoff' ? 'runoff' : 'round1';

    // The website's form has always required at least one photo of the
    // signed vote sheet before it lets an agent submit — but the backend
    // never actually checked for it (or stored it, see below), so that
    // requirement was purely cosmetic. Enforcing it here for real, so it
    // can't be bypassed by any client, mobile included.
    const docList = Array.isArray(documents) ? documents : [];
    if (docList.length === 0) {
      return res.status(400).json({ error: 'At least one photo of the official signed vote sheet is required before submitting.' });
    }

    // Agents submit for the station they are assigned to, and nobody else does.
    const account = accountOf(req);
    if (!access.canActForStation(account, pollingStationId)) {
      return notAllowed(res, !access.AGENT_ROLES.includes(account.role) ? 'Only the polling agent for this station can submit its results.'
        : access.stationOf(account) ? `Access denied. You are assigned to "${account.pollingStationName || account.scopeName || 'another station'}" and cannot submit results for a different polling station.`
        : 'No polling station is assigned to your account yet. Please ask an administrator to assign one.');
    }
    const rawList = candidateVotes || candidateResults || rawCands || [];
    if (![totalVotesCast, totalVotes, rejectedBallots, totalRejectedBallots, totalRejected].every(access.isCount) || !Array.isArray(rawList) || !rawList.every(c => access.isCount(c?.votes) && access.isCount(c?.voteCount))) {
      return res.status(400).json({ error: 'Votes must be whole numbers, zero or more. Please check the figures.' });
    }
    const normCandidates = rawList.map(c => ({ candidateId: c.candidateId || c.id || '', name: c.name || c.candidateName || '', party: c.party || c.partyName || '', votes: Number(c.votes || c.voteCount || 0) }));

    // Presidential runoff: only the two candidates declared for the runoff may
    // receive votes — reject anything else so a stale/round-1 form can't leak
    // extra candidates into round-2 figures.
    if (electionType === 'presidential' && electionRound === 'runoff') {
      const runoffIds = electionConfigStore.presidential.runoffCandidateIds || [];
      const invalid = normCandidates.filter(c => c.candidateId && !runoffIds.includes(c.candidateId));
      if (runoffIds.length === 2 && invalid.length > 0) {
        return res.status(400).json({ error: `Runoff round only accepts votes for the two declared runoff candidates.` });
      }
    }

    const totalVotesNum = normCandidates.reduce((s, c) => s + c.votes, 0) || Number(totalVotesCast || totalVotes || 0);
    const rejectedNum = Number(rejectedBallots || totalRejectedBallots || totalRejected || 0);
    // The ECZ register decides how many voters a station has, not the form.
    const registeredNum = voterRegister.getStation(pollingStationId)?.registeredVoters || Number(registeredVoters || 0);

    // Reject outright if the submitted vote count exceeds registered voters
    // at this station — an agent should never be able to record more votes
    // than there are registered voters, whatever the cause (typo, fraud,
    // wrong station selected).
    if (registeredNum > 0 && totalVotesNum > registeredNum) {
      return res.status(400).json({
        error: `Submitted votes (${totalVotesNum.toLocaleString()}) exceed the ${registeredNum.toLocaleString()} registered voters for this polling station. Please check the figures and try again.`,
      });
    }

    const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const now = new Date().toISOString();
    const emptyVerificationChain = () => ({
      ward: { status: 'pending', by: null, at: null, notes: null },
      constituency: { status: 'pending', by: null, at: null, notes: null },
      district: { status: 'pending', by: null, at: null, notes: null },
      province: { status: 'pending', by: null, at: null, notes: null },
      national: { status: 'pending', by: null, at: null, notes: null },
    });
    let submission = { id, pollingStationId, pollingStationName, wardId, wardName, constituencyId, constituencyName, districtId, districtName, provinceId, provinceName, electionType, electionRound, candidateResults: normCandidates, candidates: normCandidates, totalVotes: totalVotesNum, totalVotesCast: totalVotesNum, totalRejected: rejectedNum, totalRejectedBallots: rejectedNum, rejectedBallots: rejectedNum, registeredVoters: registeredNum, agentId, agentName: agentName || enteredBy, notes, status: 'pending', verificationChain: emptyVerificationChain(), isOfficial: false, submittedAt: now, locked: true, hasDocuments: true, documentCount: docList.length };
    // Check if station already submitted (for this round). Once a result is
    // submitted, it's locked — no further submission or edit is accepted
    // for that station/election/round until a super_admin/admin explicitly
    // unlocks it (POST /data-entry/submissions/:id/unlock). This applies
    // even to the same agent trying to correct their own figures.
    const existingIdx = dataEntryStore.submissions.findIndex(
      s => s.pollingStationId === pollingStationId && s.electionType === electionType && (s.electionRound || 'round1') === electionRound
    );
    if (existingIdx >= 0) {
      const existing = dataEntryStore.submissions[existingIdx];
      if (existing.locked !== false) {
        return res.status(423).json({
          error: 'A result has already been submitted for this polling station and cannot be changed. Ask a super admin to unlock it if this figure needs correcting.',
          locked: true,
          submittedAt: existing.submittedAt,
        });
      }
      // Unlocked by an admin for exactly one corrected resubmission — accept
      // it, then immediately re-lock so it goes back to needing another
      // explicit unlock for any further change.
      dataEntryStore.submissions[existingIdx] = { ...existing, ...submission, id: existing.id, updatedAt: now, locked: true, unlockedBy: null, unlockedAt: null };
      submission = dataEntryStore.submissions[existingIdx];
    } else {
      dataEntryStore.submissions.push(submission);
    }
    saveDataEntry();
    // Stored separately from dataEntryStore.submissions on purpose — that
    // array gets serialised as one JSON blob on every single save
    // (saveDataEntry()), and every results/list/dashboard read loads it.
    // Base64 photo evidence inline in every submission would make that
    // blob grow without bound over the course of an election and slow
    // down every read, not just document lookups. One kv key per
    // submission keeps the hot path fast; documents are only fetched
    // when someone actually asks to see them (see GET route below).
    // A corrected result keeps its first id, so its photos must be saved there.
    kv.set(`data-entry:documents:${submission.id}`, docList);
    // Write to results KV for immediate dashboard display. Round1 keeps the
    // original (unsuffixed) key for backward compatibility; runoff submissions
    // use a distinct key so they never overwrite the round-1 record.
    const category = electionType === 'parliament' ? 'parliamentary' : electionType;
    const stationKey = electionRound === 'runoff'
      ? `boz:results:${category}:station:${pollingStationId}:runoff`
      : `boz:results:${category}:station:${pollingStationId}`;
    kv.set(stationKey, { id: submission.id, pollingStationId, pollingStationName, wardId, wardName, constituencyId, constituencyName, districtId, districtName, provinceId, provinceName, category, electionType, electionRound, candidateVotes: normCandidates, candidateResults: normCandidates, candidates: normCandidates, totalVotes: totalVotesNum, totalVotesCast: totalVotesNum, totalRejected: rejectedNum, rejectedBallots: rejectedNum, registeredVoters: registeredNum, status: 'pending', verified: false, verificationChain: submission.verificationChain, isOfficial: false, submittedBy: agentName || enteredBy || agentId || 'agent', submittedAt: now, updatedAt: now });
    res.json({ success: true, message: 'Result submitted successfully', submission: { id: submission.id, submittedAt: now, status: 'pending' } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
app.get(`${BASE}/data-entry/turnout`, (req, res) => res.json({ stats: { totalStations: 0, reportingStations: dataEntryStore.submissions.length, totalVotesCast: 0 } }));
app.get(`${BASE}/data-entry/result/:pollingStationId/:electionType`, (req, res) => { const round = req.query.round === 'runoff' ? 'runoff' : 'round1'; const sub = dataEntryStore.submissions.find(s => s.pollingStationId === decodeURIComponent(req.params.pollingStationId) && s.electionType === req.params.electionType && (s.electionRound || 'round1') === round); res.json({ submitted: !!sub, submittedAt: sub?.submittedAt, status: sub?.status, id: sub?.id, locked: sub ? (sub.locked !== false) : false }); });
app.get(`${BASE}/data-entry/submissions/:id/documents`, auth.requireAuth, staffOnly, (req, res) => {
  const documents = kv.get(`data-entry:documents:${req.params.id}`) || [];
  res.json({ documents });
});

// Super admin / admin only: releases the lock on one submission so the
// agent can submit a corrected result exactly once. The lock re-applies
// automatically the moment that resubmission comes in (see POST
// /data-entry/result above) — this never leaves a station permanently
// open to arbitrary resubmission.
app.post(`${BASE}/data-entry/submissions/:id/unlock`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const idx = dataEntryStore.submissions.findIndex(s => s.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Submission not found' });
  const now = new Date().toISOString();
  dataEntryStore.submissions[idx] = { ...dataEntryStore.submissions[idx], locked: false, unlockedBy: req.user.username, unlockedAt: now };
  saveDataEntry();
  dataEntryStore.auditLog.push({ id: `audit-${Date.now()}`, action: 'unlock_submission', by: req.user.username, at: now, submissionId: req.params.id, pollingStationId: dataEntryStore.submissions[idx].pollingStationId });
  saveDataEntry();
  res.json({ success: true, submission: dataEntryStore.submissions[idx] });
});
app.get(`${BASE}/data-entry/submissions`, auth.requireAuth, staffOnly, (req, res) => {
  let subs = [...dataEntryStore.submissions];
  const { status, electionType, wardId, constituencyId, districtId, provinceId, pollingStationId, agentId } = req.query;
  if (status) subs = subs.filter(s => s.status === status);
  if (electionType) subs = subs.filter(s => s.electionType === electionType);
  if (wardId) subs = subs.filter(s => s.wardId === wardId);
  if (constituencyId) subs = subs.filter(s => s.constituencyId === constituencyId);
  if (districtId) subs = subs.filter(s => s.districtId === districtId);
  if (provinceId) subs = subs.filter(s => s.provinceId === provinceId);
  if (pollingStationId) subs = subs.filter(s => s.pollingStationId === pollingStationId);
  if (agentId) subs = subs.filter(s => s.agentId === agentId);
  res.json({ submissions: subs, count: subs.length });
});

// ─── Reset Votes (Super Admin only, danger zone) ───────────────────────────────
// Wipes every submitted result/vote after testing, so the system starts clean
// on election day. Requires: the confirm string, AND a fresh re-entry of the
// account password + a separate PIN (auth.verifyStepUp) — being logged in as
// super_admin is not enough on its own for something this irreversible; a
// stolen or left-open session token can't trigger it without also knowing
// both secrets.
app.post(`${BASE}/admin/reset-votes`, auth.requireAuth, auth.requireRole('super_admin'), async (req, res) => {
  try {
    if (req.body?.confirm !== 'RESET') {
      return res.status(400).json({ error: 'Confirmation required: send { "confirm": "RESET" } to proceed.' });
    }
    const stepUpOk = await auth.verifyStepUp(req.user.username, req.body?.password);
    if (!stepUpOk) {
      return res.status(401).json({ error: 'Incorrect password, or this account is not the Railway-configured admin login.' });
    }
    const stationsCleared = kv.delByPrefix('boz:results:');
    const submissionsCleared = dataEntryStore.submissions.length;
    dataEntryStore.submissions = [];
    dataEntryStore.auditLog.push({
      id: `audit-${Date.now()}`,
      action: 'reset_votes',
      by: req.user.username,
      at: new Date().toISOString(),
      stationsCleared,
      submissionsCleared,
    });
    saveDataEntry();
    res.json({ success: true, stationsCleared, submissionsCleared });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Reset Election Agents (Super Admin only, danger zone) ────────────────────
// Permanently deletes every login account across the full election-role
// hierarchy: polling agents up through ward, constituency, district,
// provincial, and national managers. admin/super_admin accounts are NOT
// included — those are administrative accounts, not election roles. Their
// original registration/application records are left intact; only the
// ability to log in is removed. Same confirm + password step-up gate
// as reset-votes above, since this is equally irreversible.
const ELECTION_AGENT_ROLES = [
  'polling_agent', 'agent', 'election_agent',
  'ward_manager', 'constituency_manager', 'district_manager', 'provincial_manager', 'national_manager',
];
app.post(`${BASE}/admin/reset-agents`, auth.requireAuth, auth.requireRole('super_admin'), async (req, res) => {
  try {
    if (req.body?.confirm !== 'RESET AGENTS') {
      return res.status(400).json({ error: 'Confirmation required: send { "confirm": "RESET AGENTS" } to proceed.' });
    }
    const stepUpOk = await auth.verifyStepUp(req.user.username, req.body?.password);
    if (!stepUpOk) {
      return res.status(401).json({ error: 'Incorrect password, or this account is not the Railway-configured admin login.' });
    }
    const targets = auth.listUsers().filter(u => ELECTION_AGENT_ROLES.includes(u.role));
    for (const u of targets) auth.deleteUser(u.username);
    dataEntryStore.auditLog.push({
      id: `audit-${Date.now()}`,
      action: 'reset_agents',
      by: req.user.username,
      at: new Date().toISOString(),
      accountsDeleted: targets.length,
      roles: ELECTION_AGENT_ROLES,
    });
    saveDataEntry();
    res.json({ success: true, accountsDeleted: targets.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get(`${BASE}/data-entry/submissions/:id`, auth.requireAuth, staffOnly, (req, res) => { const sub = dataEntryStore.submissions.find(s => s.id === req.params.id); if (!sub) return res.status(404).json({ error: 'Not found' }); res.json({ submission: sub }); });
app.patch(`${BASE}/data-entry/submissions/:id/status`, auth.requireAuth, staffOnly, (req, res) => { const idx = dataEntryStore.submissions.findIndex(s => s.id === req.params.id); if (idx < 0) return res.status(404).json({ error: 'Not found' }); if (!access.canReviewSubmission(accountOf(req), dataEntryStore.submissions[idx])) return notAllowed(res, 'This result is outside the area you manage.'); if (!['pending', 'approved', 'verified', 'rejected', 'queried'].includes(req.body?.status)) return res.status(400).json({ error: 'Unknown status' }); const now = new Date().toISOString(); const updated = { ...dataEntryStore.submissions[idx], status: req.body.status, notes: req.body.notes, reviewedAt: now, reviewedBy: req.user?.username }; dataEntryStore.submissions[idx] = updated; saveDataEntry(); const category = updated.electionType === 'parliament' ? 'parliamentary' : updated.electionType; const key = `boz:results:${category}:station:${updated.pollingStationId}`; const existing = kv.get(key); if (existing) kv.set(key, { ...existing, status: req.body.status, verified: req.body.status === 'approved' || req.body.status === 'verified', verifiedBy: req.user?.username, updatedAt: now }); res.json({ success: true, submission: updated }); });
app.get(`${BASE}/data-entry/stats`, auth.requireAuth, staffOnly, (req, res) => { const subs = dataEntryStore.submissions; res.json({ stats: { total: subs.length, pending: subs.filter(s => s.status === 'pending').length, approved: subs.filter(s => s.status === 'approved').length, rejected: subs.filter(s => s.status === 'rejected').length } }); });

// ─── Chain-of-custody verification (ward → constituency → district → province → national) ──
// A polling-station submission only counts toward "Official Results" once it
// has been approved sequentially at every level. Provisional results show
// every submission regardless of where it sits in this chain.
const VERIFICATION_LEVELS = ['ward', 'constituency', 'district', 'province', 'national'];
// Newer accounts say provincial_manager, some older ones province_manager.
const sameRole = (role) => (role === 'province_manager' ? 'provincial_manager' : role);
const VERIFICATION_LEVEL_ROLE = { ward: 'ward_manager', constituency: 'constituency_manager', district: 'district_manager', province: 'provincial_manager', national: 'national_manager' };
const VERIFICATION_LEVEL_SCOPE_FIELD = { ward: 'wardId', constituency: 'constituencyId', district: 'districtId', province: 'provinceId', national: null };

app.patch(`${BASE}/data-entry/submissions/:id/verify-level`, auth.requireAuth, staffOnly, (req, res) => {
  const { level, decision, notes } = req.body || {};
  if (!VERIFICATION_LEVELS.includes(level)) {
    return res.status(400).json({ error: `level must be one of: ${VERIFICATION_LEVELS.join(', ')}` });
  }
  if (!['approved', 'rejected', 'queried'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be approved, rejected, or queried' });
  }

  const idx = dataEntryStore.submissions.findIndex(s => s.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Not found' });
  const sub = dataEntryStore.submissions[idx];

  // Only the manager for this exact level (or an admin, as an override) may act here.
  const role = req.user.role;
  const isOverride = ['super_admin', 'admin'].includes(role);
  if (!isOverride && sameRole(role) !== VERIFICATION_LEVEL_ROLE[level]) {
    return res.status(403).json({ error: `Only a ${VERIFICATION_LEVEL_ROLE[level]} (or an admin) can verify at the ${level} level.` });
  }

  // The manager can only act on submissions within their own assigned scope.
  const scopeField = VERIFICATION_LEVEL_SCOPE_FIELD[level];
  if (!isOverride && scopeField) {
    const user = auth.getUser(req.user.username);
    if (!user?.scopeId || (sub[scopeField] && user.scopeId !== sub[scopeField])) {
      return res.status(403).json({ error: `This submission is outside your assigned ${level}.` });
    }
  }

  // Sequential gating: every level below this one must already be approved.
  const levelIndex = VERIFICATION_LEVELS.indexOf(level);
  if (decision === 'approved') {
    for (let i = 0; i < levelIndex; i++) {
      const priorLevel = VERIFICATION_LEVELS[i];
      if (sub.verificationChain?.[priorLevel]?.status !== 'approved') {
        return res.status(409).json({ error: `Cannot approve at ${level} level. This submission is still waiting for ${priorLevel} approval.` });
      }
    }
  }

  const now = new Date().toISOString();
  const chain = { ...(sub.verificationChain || {}) };
  chain[level] = { status: decision, by: req.user.username, at: now, notes: notes || null };
  const nowOfficial = VERIFICATION_LEVELS.every(l => chain[l]?.status === 'approved');

  // Overall status mirrors where the submission sits: rejected/queried short-
  // circuit the chain; 'verified' means at least the ward level has signed
  // off but it isn't fully official yet; 'approved' means it cleared every level.
  const overallStatus = decision === 'rejected' ? 'rejected'
    : decision === 'queried' ? 'queried'
    : nowOfficial ? 'approved'
    : 'verified';

  const updated = { ...sub, verificationChain: chain, isOfficial: nowOfficial, status: overallStatus, reviewedAt: now, reviewedBy: req.user.username };
  dataEntryStore.submissions[idx] = updated;
  saveDataEntry();

  const category = updated.electionType === 'parliament' ? 'parliamentary' : updated.electionType;
  const key = `boz:results:${category}:station:${updated.pollingStationId}`;
  const existing = kv.get(key);
  if (existing) {
    kv.set(key, { ...existing, verificationChain: chain, isOfficial: nowOfficial, status: overallStatus, verified: overallStatus === 'approved' || overallStatus === 'verified', verifiedBy: req.user.username, updatedAt: now });
  }

  res.json({ success: true, submission: updated });
});
// District-level `levelId` is ECZ's raw 3-digit code, which is NOT
// globally unique -- it repeats both across provinces (Lusaka and Kapiri
// Mposhi are both '006') and even within the same province (Eastern has
// two districts coded '001': Chadiza and Chama). Matching only on
// (levelType, levelId, electionType) meant one district's submission
// could silently overwrite a different, same-coded district's real
// submitted election figures. levelName (the actual district name, sent
// correctly-resolved by the entry page) is unique nationally, so it's
// included in every match below to close that off. Harmless no-op for
// ward/constituency/province, whose ids are already globally unique.
app.post(`${BASE}/data-entry/ecz-figures`, auth.requireAuth, staffOnly, (req, res) => {
  const { levelType, levelId, levelName, electionType, candidates: rawC, figures, totalVotes, totalVotesCast, rejectedBallots, registeredVoters, enteredBy, source, notes, constituencyId, districtId, provinceId, constituencyName, districtName, provinceName } = req.body;
  if (!levelType || !levelId || !electionType) return res.status(400).json({ error: 'levelType, levelId, electionType required' });
  // A constituency figure entered here can go straight onto the public results
  // page, so only the person responsible for the area may enter it.
  if (!access.canEnterFigures(accountOf(req), levelType, levelId)) return notAllowed(res, 'You can only enter figures for the area assigned to you.');
  if (![totalVotes, totalVotesCast, rejectedBallots, registeredVoters].every(access.isCount) || !(figures || rawC || []).every(c => access.isCount(c?.votes))) return res.status(400).json({ error: 'Votes must be whole numbers, zero or more. Please check the figures.' });
  const idx = dataEntryStore.eczFigures.findIndex(f => f.levelType === levelType && f.levelId === levelId && f.electionType === electionType && (f.levelName || f.levelId) === (levelName || levelId));
  const figuresList = figures || rawC || [];
  const figure = {
    levelType, levelId, levelName: levelName || levelId, electionType,
    figures: figuresList,
    totalVotes: Number(totalVotesCast ?? totalVotes ?? 0),
    totalVotesCast: Number(totalVotesCast ?? totalVotes ?? 0),
    rejectedBallots: Number(rejectedBallots || 0),
    registeredVoters: Number(registeredVoters || 0),
    enteredBy: enteredBy || req.user?.username || '',
    source, notes, constituencyId, districtId, provinceId,
    status: 'pending', reviewedBy: null, reviewedAt: null,
    savedAt: new Date().toISOString(), savedBy: req.user?.username,
  };
  if (idx >= 0) dataEntryStore.eczFigures[idx] = figure; else dataEntryStore.eczFigures.push(figure);
  saveDataEntry();

  // Direct constituency-level ECZ entry is the one case where the figure
  // entered here IS the authoritative record for that constituency — it's
  // only ever used when there's no bottom-up station/ward data at all to
  // rely on instead (see ConstituencyECZEntryForm's directEczMode). Every
  // other ECZ figure (ward-verified constituency entries, district,
  // province, national) exists purely as a comparison/audit check against
  // results that already flow through the normal agent-submission ->
  // verification-chain pipeline, and promoting those here too would let an
  // unverified figure silently override or duplicate an already-official
  // one. So only this specific source gets written into the public results
  // dataset (results.js / boz:results:), using a stable synthetic "station"
  // key derived from the constituency ID so re-saving updates the same
  // entry rather than accumulating duplicates on every save.
  if (levelType === 'constituency') {
    const category = electionType === 'parliament' ? 'parliamentary' : electionType;
    const syntheticStationId = `direct-constituency-${levelId}`;
    const officialKey = `boz:results:${category}:station:${syntheticStationId}`;
    // Always clear any previous synthetic entry first — if this save has
    // switched away from direct-entry mode (e.g. ward data has since come
    // in and the manager re-saved as a normal ward-verified figure), the
    // old synthetic official result must not linger and keep showing
    // stale data on the public site.
    kv.del(officialKey);
    if (source === 'ecz_direct_constituency') {
      const now = new Date().toISOString();
      const normCandidates = figuresList.map(c => ({ candidateId: c.candidateId, name: '', party: '', votes: Number(c.votes || 0) }));
      kv.set(officialKey, {
        id: syntheticStationId,
        pollingStationId: syntheticStationId,
        pollingStationName: `${levelName || levelId} (ECZ-announced, direct constituency entry, no BOZ station coverage)`,
        wardId: null, wardName: null,
        constituencyId: levelId, constituencyName: levelName || constituencyName,
        districtId, districtName, provinceId, provinceName,
        category, electionType, electionRound: 'round1',
        candidateVotes: normCandidates, candidateResults: normCandidates, candidates: normCandidates,
        totalVotes: figure.totalVotesCast, totalVotesCast: figure.totalVotesCast,
        totalRejected: figure.rejectedBallots, rejectedBallots: figure.rejectedBallots,
        registeredVoters: figure.registeredVoters,
        status: 'official', verified: true,
        // isOfficial: true bypasses the normal 5-level verificationChain
        // check in results.js — there's no ward/district/province chain to
        // approve here by definition, so requiring one would make this
        // figure permanently unofficial regardless of intent.
        isOfficial: true,
        isDirectEczEntry: true,
        submittedBy: figure.enteredBy,
        submittedAt: now, updatedAt: now,
      });
    }
  }

  res.json({ success: true, figure });
});
app.get(`${BASE}/data-entry/ecz-figures`, auth.requireAuth, staffOnly, (req, res) => { let figs = [...dataEntryStore.eczFigures]; const { electionType, levelType, constituencyId, districtId, provinceId, status } = req.query; if (electionType) figs = figs.filter(f => f.electionType === electionType); if (levelType) figs = figs.filter(f => f.levelType === levelType); if (constituencyId) figs = figs.filter(f => f.constituencyId === constituencyId); if (districtId) figs = figs.filter(f => f.districtId === districtId); if (provinceId) figs = figs.filter(f => f.provinceId === provinceId); if (status) figs = figs.filter(f => (f.status || 'pending') === status); res.json({ figures: figs, count: figs.length }); });
app.get(`${BASE}/data-entry/ecz-figures/:levelType/:levelId/:electionType`, auth.requireAuth, staffOnly, (req, res) => { const levelName = req.query.levelName; const figure = dataEntryStore.eczFigures.find(f => f.levelType === req.params.levelType && f.levelId === decodeURIComponent(req.params.levelId) && f.electionType === req.params.electionType && (!levelName || (f.levelName || f.levelId) === levelName)); res.json({ exists: !!figure, figure: figure || null }); });
app.patch(`${BASE}/data-entry/ecz-figures/:levelType/:levelId/:electionType/status`, auth.requireAuth, (req, res) => { const { status, notes, levelName } = req.body; const idx = dataEntryStore.eczFigures.findIndex(f => f.levelType === req.params.levelType && f.levelId === decodeURIComponent(req.params.levelId) && f.electionType === req.params.electionType && (!levelName || (f.levelName || f.levelId) === levelName)); if (idx < 0) return res.status(404).json({ error: 'Not found' }); if (!access.canReviewFigures(accountOf(req), dataEntryStore.eczFigures[idx])) return notAllowed(res, 'These figures are outside the area you manage.'); if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ error: 'status must be approved, rejected, or pending' }); dataEntryStore.eczFigures[idx] = { ...dataEntryStore.eczFigures[idx], status, reviewNotes: notes, reviewedBy: req.user?.username, reviewedAt: new Date().toISOString() }; saveDataEntry(); res.json({ success: true, figure: dataEntryStore.eczFigures[idx] }); });
app.delete(`${BASE}/data-entry/ecz-figures/:levelType/:levelId/:electionType`, auth.requireAuth, (req, res) => {
  const levelName = req.query.levelName;
  const { levelType, electionType } = req.params;
  const levelId = decodeURIComponent(req.params.levelId);
  if (!access.canEnterFigures(accountOf(req), levelType, levelId)) return notAllowed(res, 'You can only delete figures for the area assigned to you.');
  const before = dataEntryStore.eczFigures.length;
  dataEntryStore.eczFigures = dataEntryStore.eczFigures.filter(f => !(f.levelType === levelType && f.levelId === levelId && f.electionType === electionType && (!levelName || (f.levelName || f.levelId) === levelName)));
  saveDataEntry();
  // Deleting a direct-constituency ECZ entry should also remove whatever
  // synthetic official result it produced — otherwise the public results
  // page keeps showing a figure whose source record no longer exists.
  if (levelType === 'constituency') {
    const category = electionType === 'parliament' ? 'parliamentary' : electionType;
    kv.del(`boz:results:${category}:station:direct-constituency-${levelId}`);
  }
  res.json({ success: dataEntryStore.eczFigures.length < before });
});

// ── Voter Roll (polling-station voter validation) ────────────────────────────
app.post(`${BASE}/voter-roll/upload`, auth.requireAuth, (req, res) => {
  const { pollingStationId, pollingStationName, wardId, wardName, constituencyId, constituencyName, districtId, districtName, provinceId, provinceName, records } = req.body;
  if (!pollingStationId || !Array.isArray(records)) return res.status(400).json({ error: 'pollingStationId and records[] are required' });
  if (!access.canActForStation(accountOf(req), pollingStationId)) return notAllowed(res, 'You can only change the voter roll for your own polling station.');
  if (records.length > 50000) return res.status(400).json({ error: 'Roll too large. Please split it into smaller files (max 50,000 records per upload).' });
  const stationRecord = voterRoll.saveStationRoll({ pollingStationId, pollingStationName, wardId, wardName, constituencyId, constituencyName, districtId, districtName, provinceId, provinceName, records, uploadedBy: req.user?.username });
  res.json({ success: true, ...stationRecord });
});
app.get(`${BASE}/voter-roll/status/:pollingStationId`, auth.requireAuth, staffOnly, (req, res) => {
  res.json({ status: voterRoll.getStationRollStatus(decodeURIComponent(req.params.pollingStationId)) });
});
app.get(`${BASE}/voter-roll/search`, auth.requireAuth, staffOnly, (req, res) => {
  res.json(voterRoll.searchVoter({ voterId: req.query.voterId, nrc: req.query.nrc, name: req.query.name, pollingStationId: req.query.pollingStationId }));
});
app.delete(`${BASE}/voter-roll/:pollingStationId`, auth.requireAuth, (req, res) => {
  if (!access.canActForStation(accountOf(req), decodeURIComponent(req.params.pollingStationId))) return notAllowed(res, 'You can only change the voter roll for your own polling station.');
  voterRoll.deleteStationRoll(decodeURIComponent(req.params.pollingStationId));
  res.json({ success: true });
});
app.get(`${BASE}/data-entry/audit-log`, auth.requireAuth, adminOnly, (req, res) => { const limit = parseInt(req.query.limit || '50', 10); res.json({ entries: dataEntryStore.auditLog.slice(-limit), count: dataEntryStore.auditLog.length }); });

// ─── Events ───────────────────────────────────────────────────────────────────
const eventsStore = { events: kv.get('events') || [] };
function saveEvents() { kv.set('events', eventsStore.events); }

// ─── Party Music ───────────────────────────────────────────────────────────
// Genuinely new — there was no backend for this at all before; the public
// page was showing fabricated tracks that all linked to the same YouTube
// video regardless of title. Real tracks are just a YouTube video ID plus
// metadata; playback happens via YouTube's own embed, no audio hosting
// needed here.
const musicStore = { tracks: kv.get('music:tracks') || [] };
function saveMusic() { kv.set('music:tracks', musicStore.tracks); }

app.get(`${BASE}/music`, (req, res) => {
  let tracks = [...musicStore.tracks];
  if (req.query.featured === 'true') tracks = tracks.filter(t => t.featured);
  res.json({ tracks, count: tracks.length });
});
app.get(`${BASE}/music/:id`, (req, res) => {
  const t = musicStore.tracks.find(t => t.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Not found' });
  res.json({ track: t });
});
app.post(`${BASE}/music`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  const { title, artist, youtubeVideoId, duration, thumbnailUrl, featured } = req.body || {};
  if (!title || !youtubeVideoId) return res.status(400).json({ error: 'title and youtubeVideoId are required.' });
  const track = {
    id: `track-${Date.now()}`, title, artist: artist || 'Build One Zambia',
    youtubeVideoId, duration: duration || '', thumbnailUrl: thumbnailUrl || '',
    featured: !!featured, createdAt: new Date().toISOString(),
  };
  musicStore.tracks.unshift(track);
  saveMusic();
  res.json({ track });
});
app.patch(`${BASE}/music/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  const idx = musicStore.tracks.findIndex(t => t.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Not found' });
  musicStore.tracks[idx] = { ...musicStore.tracks[idx], ...req.body, id: req.params.id, updatedAt: new Date().toISOString() };
  saveMusic();
  res.json({ track: musicStore.tracks[idx] });
});
app.delete(`${BASE}/music/:id`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  musicStore.tracks = musicStore.tracks.filter(t => t.id !== req.params.id);
  saveMusic();
  res.json({ success: true });
});
app.get(`${BASE}/events`, (req, res) => { let evts = [...eventsStore.events]; if (req.query.status) evts = evts.filter(e => e.status === req.query.status); res.json({ events: evts, count: evts.length }); });
app.get(`${BASE}/events/:id`, (req, res) => { const evt = eventsStore.events.find(e => e.id === req.params.id); if (!evt) return res.status(404).json({ error: 'Not found' }); res.json({ event: evt }); });
app.get(`${BASE}/events/:id/photo`, (req, res) => { const photo = kv.get(`events:photo:${req.params.id}`); if (!photo) return res.status(404).json({ error: 'No photo' }); const [meta, b64] = photo.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/events`, auth.requireAuth, adminOnly, (req, res) => { const { imageDataUrl, ...rest } = req.body; const id = `evt-${Date.now()}`; const evt = { ...rest, id, createdAt: new Date().toISOString(), status: rest.status || 'upcoming', hasPhoto: !!imageDataUrl }; if (imageDataUrl) kv.set(`events:photo:${id}`, imageDataUrl); eventsStore.events.push(evt); saveEvents(); res.json({ event: evt }); });
app.patch(`${BASE}/events/:id`, auth.requireAuth, adminOnly, (req, res) => { const idx = eventsStore.events.findIndex(e => e.id === req.params.id); if (idx < 0) return res.status(404).json({ error: 'Not found' }); const { imageDataUrl, ...rest } = req.body; if (imageDataUrl) kv.set(`events:photo:${req.params.id}`, imageDataUrl); eventsStore.events[idx] = { ...eventsStore.events[idx], ...rest, ...(imageDataUrl ? { hasPhoto: true } : {}), updatedAt: new Date().toISOString() }; saveEvents(); res.json({ event: eventsStore.events[idx] }); });
app.delete(`${BASE}/events/:id`, auth.requireAuth, adminOnly, (req, res) => { eventsStore.events = eventsStore.events.filter(e => e.id !== req.params.id); kv.del && kv.del(`events:photo:${req.params.id}`); saveEvents(); res.json({ success: true }); });

// ─── Registrations (new /registrations/* routes) ─────────────────────────────
// All four types (agent, member, cooperative, internship) now read and
// write registrations.js's canonical boz:reg:*/* stores directly — see
// the dedicated route blocks below and further down in this file.

// Grant Login helper
function generatePassword() { const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$'; let p = ''; for (let i = 0; i < 12; i++) p += chars[crypto.randomInt(chars.length)]; return p; }
const TYPE_ROLES = { agent: 'polling_agent', member: 'member', internship: 'internship', cooperative: 'cooperative', chamber: 'chamber', intlparty: 'intl_party' };

// Sent by POST /auth/resend-login once new credentials have actually been
// generated and saved — separate from sendApplicantWelcomeEmail (that one
// only fires once, right at initial application submission).
async function sendCredentialsResetEmail(user, newPassword, { temporary = false } = {}) {
  if (!process.env.RESEND_API_KEY || !user.email) return;
  try {
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#007A30">Your Login Details</h2>
        <p>Hi ${access.escapeHtml(user.name || 'there')},</p>
        <p>Here are your new Build One Zambia login details, as requested:</p>
        <div style="background:#f3f4f6;border-radius:8px;padding:16px;margin:16px 0">
          <p style="margin:0 0 10px"><span style="color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:0.05em">Username</span><br><strong style="font-size:16px">${user.username}</strong></p>
          <p style="margin:0"><span style="color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:0.05em">New Password</span><br><strong style="font-size:16px">${newPassword}</strong></p>
        </div>
        ${temporary
          ? `<p style="color:#374151">This password works for one hour. Once you log in with it, it replaces your old one.</p>
        <p style="color:#6b7280;font-size:13px">If you didn't request this, you can ignore this email. Your current password still works.</p>`
          : `<p style="color:#374151">Your previous password no longer works. Please use this new one to log in.</p>
        <p style="color:#6b7280;font-size:13px">If you didn't request this, please contact BOZ immediately.</p>`}
      </div>`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org', to: user.email, subject: 'Your Build One Zambia Login Details', html }),
    });
    const data = await r.json();
    if (!r.ok) console.error(`[resend-login] Resend error for ${user.username}:`, data);
    else console.log(`[resend-login] Sent new credentials to ${user.username} (${user.email}): ${data.id}`);
  } catch (e) {
    console.error(`[resend-login] Failed to send credentials email for ${user.username}:`, e.message);
  }
}

// Sent to the APPLICANT themselves right after they submit — separate from
// notifyNewApplication, which only ever emails BOZ admins about the new
// application, never the applicant. Without this, an applicant who chose
// their own password/PIN at signup had no record at all of their own
// username once they closed the confirmation screen.
// Sent by PATCH /registrations/agent/:id/status when an admin approves an
// application. Unlike the other credential emails, this never includes a
// password — the applicant already knows it, since they chose it
// themselves at signup (registrations.createPendingAccount). This is
// purely a "you're approved, you can log in now" notification.
async function sendApprovalNotificationEmail(reg) {
  if (!process.env.RESEND_API_KEY || !reg.email || !reg.username) return;
  try {
    const name = reg.fullName || reg.name || ((reg.firstName || '') + ' ' + (reg.lastName || '')).trim() || 'there';
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#007A30">Application Approved!</h2>
        <p>Hi ${access.escapeHtml(name)},</p>
        <p>Your Build One Zambia application has been approved. You can now log in using the username and password you chose when you applied.</p>
        <div style="background:#f3f4f6;border-radius:8px;padding:16px;margin:16px 0">
          <p style="margin:0;color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:0.05em">Your Username</p>
          <p style="margin:0;font-size:18px;font-weight:700;color:#111827">${reg.username}</p>
        </div>
        <p style="color:#6b7280;font-size:13px">Forgotten your password? Use "Resend Login Details" on the login page to reset it.</p>
        <p>Together we build One Zambia.</p>
      </div>`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org', to: reg.email, subject: 'Your Build One Zambia Application Has Been Approved', html }),
    });
    const data = await r.json();
    if (!r.ok) console.error(`[approval] Resend error sending approval email for ${reg.id}:`, data);
    else console.log(`[approval] Sent approval notification for ${reg.id} to ${reg.email}: ${data.id}`);
  } catch (e) {
    console.error(`[approval] Failed to send approval email for ${reg.id}:`, e.message);
  }
}

async function sendApplicantWelcomeEmail(reg, roleLabel) {
  if (!process.env.RESEND_API_KEY || !reg.email || !reg.username) return;
  try {
    const name = reg.fullName || reg.name || ((reg.firstName || '') + ' ' + (reg.lastName || '')).trim() || 'there';
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#007A30">Application Received</h2>
        <p>Hi ${access.escapeHtml(name)},</p>
        <p>Thank you for applying${roleLabel ? ` for <strong>${access.escapeHtml(roleLabel)}</strong>` : ''} with Build One Zambia. Your application is now awaiting admin review.</p>
        <div style="background:#f3f4f6;border-radius:8px;padding:16px;margin:16px 0">
          <p style="margin:0 0 4px;color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:0.05em">Your Username</p>
          <p style="margin:0;font-size:18px;font-weight:700;color:#111827">${reg.username}</p>
        </div>
        <p style="color:#374151">Use this username with the password you chose when applying, once your application is approved, to log in.</p>
        <p style="color:#6b7280;font-size:13px">If you forget your password later, use the "Resend Login Details" option on the login page to reset it.</p>
        <p>Together we build One Zambia.</p>
      </div>`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org', to: reg.email, subject: 'Your Build One Zambia Application: Username Inside', html }),
    });
    const data = await r.json();
    if (!r.ok) console.error(`[welcome] Resend error sending applicant email for ${reg.id}:`, data);
    else console.log(`[welcome] Sent applicant username email for ${reg.id} to ${reg.email}: ${data.id}`);
  } catch (e) {
    console.error(`[welcome] Failed to send applicant email for ${reg.id}:`, e.message);
  }
}

// ─── Cooperative & Internship registrations — consolidated onto the ───────────
// canonical store, same treatment as member. There isn't a second live UI
// depending on registrations.js's registerCoop/registerIntern today the way
// MembershipAdmin.tsx depended on registerMember, so this wasn't an active
// user-facing bug for these two — but it was the same latent trap: a
// disconnected duplicate store that any future admin panel built against
// registrations.js (the natural place to build one, since it already has
// the list/status functions) would silently miss all real registrants.
// Consolidating now closes that off before it becomes a real bug.

function consolidatedRegRoutes(type, noun, api) {
  // api = { register, list, getOne, updateStatus, update }
  app.post(`${BASE}/registrations/${type}`, formLimiter, async (req, res) => {
    try {
      const reg = await api.register(access.applicantFields(req.body, { keep: ['membershipNumber'] }));
      setImmediate(() => notifyNewApplication(type, reg));
      res.json({ success: true, message: `${noun} registration submitted`, registration: reg, application: reg });
    } catch (err) { res.status(400).json({ error: err.message }); }
  });

  // Self-service: an approved applicant looking up their OWN registration,
  // via their own auth token — not an admin looking up anyone by id. Mirrors
  // the same pattern /membership/my-profile and /coop/certificate already
  // use, generalised here so every type wired through this factory gets it
  // for free instead of each needing its own copy.
  app.get(`${BASE}/registrations/${type}/my`, auth.requireAuth, (req, res) => {
    const fullUser = auth.getUser(req.user.username);
    if (!fullUser || fullUser.registrationType !== type || !fullUser.registrationId) {
      return res.status(404).json({ error: `No ${noun.toLowerCase()} application linked to this account.` });
    }
    const reg = api.getOne(fullUser.registrationId);
    if (!reg) return res.status(404).json({ error: `${noun} application not found.` });
    const { pendingPassword, ...safeReg } = reg;
    res.json({ registration: safeReg });
  });

  // Self-service edit — the applicant updating their own contact/profile
  // details, same "find via my own token" pattern as the GET above. Blocks
  // a denylist of system/administrative fields (status, credentials,
  // review trail, timestamps) rather than an allowlist, since each
  // registration type has a different set of legitimate profile fields
  // (chamber vs internship vs intlparty) and a denylist doesn't need
  // updating every time a new type is wired through this factory.
  const SELF_EDIT_BLOCKED_FIELDS = new Set([
    'id', 'status', 'username', 'password', 'pendingPassword', 'pin',
    'loginGranted', 'loginCreatedAt', 'loginActivatedAt', 'loginGrantedBy',
    'reviewedBy', 'reviewedAt', 'reviewNotes', 'statusNote',
    'createdAt', 'updatedAt', 'role',
  ]);
  app.patch(`${BASE}/registrations/${type}/my`, auth.requireAuth, (req, res) => {
    const fullUser = auth.getUser(req.user.username);
    if (!fullUser || fullUser.registrationType !== type || !fullUser.registrationId) {
      return res.status(404).json({ error: `No ${noun.toLowerCase()} application linked to this account.` });
    }
    const existing = api.getOne(fullUser.registrationId);
    if (!existing) return res.status(404).json({ error: `${noun} application not found.` });

    const patch = {};
    for (const [key, value] of Object.entries(access.applicantFields(req.body))) {
      if (!SELF_EDIT_BLOCKED_FIELDS.has(key)) patch[key] = value;
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'No editable fields were provided.' });
    }

    const updated = api.update(fullUser.registrationId, patch);
    const { pendingPassword, ...safeReg } = updated;
    res.json({ success: true, registration: safeReg });
  });

  app.get(`${BASE}/registrations/${type}`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
    const regs = api.list({ status: req.query.status });
    res.json({ registrations: regs, count: regs.length });
  });

  app.patch(`${BASE}/registrations/${type}/:id/status`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
    const { status, notes } = req.body;
    let reg = api.updateStatus(req.params.id, status, notes);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    reg = api.update(req.params.id, { reviewedAt: new Date().toISOString(), reviewedBy: req.user?.username });

    let credentials = null;
    let activated = false;
    if (status === 'approved') {
      try {
        if (reg.username && !reg.loginGranted) {
          // Applicant already chose their own password + PIN at
          // registration time — just switch their account on.
          activateApplicant(reg);
          reg = api.update(req.params.id, { loginGranted: true, loginActivatedAt: new Date().toISOString() });
          activated = true;
          console.log(`[activate] Enabled login for ${type}/${reg.id}: ${reg.username}`);
        } else if (!reg.username && !reg.loginGranted) {
          // Legacy fallback for registrations submitted before applicants
          // chose their own password.
          const name = reg.fullName || reg.name || ((reg.firstName||'') + ' ' + (reg.lastName||'')).trim() || 'user';
          const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'user';
          const suffix = reg.id.replace(/[^a-z0-9]/g, '').slice(-4);
          const username = `${type}_${safeName}_${suffix}`;
          const password = generatePassword();
          const role = TYPE_ROLES[type] || 'polling_agent';
          if (!auth.getUser(username)) {
            await auth.registerUser({ username, role, name, email: reg.email || '', phone: reg.phone || reg.cellNumber || '', scopeName: reg.pollingStation || reg.ward || reg.constituency || reg.district || reg.province || 'National', active: true, registrationId: reg.id, registrationType: type }, password);
          }
          credentials = { username, password, role, generatedAt: new Date().toISOString(), name };
          reg = api.update(req.params.id, { username, loginGranted: true, loginCreatedAt: new Date().toISOString(), pendingPassword: password });
          console.log(`[auto-grant] Created login for ${type}/${reg.id}: ${username}`);
        }
      } catch (e) { console.error(`[auto-grant] Failed for ${type}/${req.params.id}:`, e.message); }
    }
    res.json({ success: true, registration: reg, credentials, activated });
  });

  app.post(`${BASE}/registrations/${type}/:id/grant-login`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
    try {
      const id = req.params.id;
      const reg = api.getOne(id);
      if (!reg) return res.status(404).json({ error: `Registration ${id} not found` });
      const name = reg.fullName || reg.name || ((reg.firstName||'') + ' ' + (reg.lastName||'')).trim() || 'user';
      const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'user';
      const suffix = reg.id.replace(/[^a-z0-9]/g, '').slice(-4);
      const username = req.body.username || `${type}_${safeName}_${suffix}`;
      const password = req.body.password || generatePassword();
      const role = TYPE_ROLES[type] || 'polling_agent';
      const existingUser = auth.getUser(username);
      if (existingUser && existingUser.registrationId !== reg.id) return res.status(409).json({ error: 'That username belongs to another account. Please choose a different one.' });
      if (existingUser) { await auth.resetPassword(existingUser.id, password); }
      else { await auth.registerUser({ username, role, name, email: reg.email || '', phone: reg.phone || reg.cellNumber || '', scopeName: reg.pollingStation || reg.ward || reg.constituency || reg.district || reg.province || 'National', active: true, registrationId: reg.id, registrationType: type }, password); }
      api.update(id, { status: reg.status === 'pending' ? 'approved' : reg.status, username, loginGranted: true, loginCreatedAt: new Date().toISOString(), loginGrantedBy: req.user?.username, pendingPassword: password });
      res.json({ success: true, credentials: { username, password, role, generatedAt: new Date().toISOString(), name, alreadyExists: !!existingUser }, message: `Login granted for ${name}` });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.get(`${BASE}/registrations/${type}/:id/selfie`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
    const reg = api.getOne(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Not found' });
    res.json({ dataUrl: reg.selfieDataUrl || reg.selfie || null, hasSelfie: !!(reg.selfieDataUrl || reg.selfie) });
  });

  app.get(`${BASE}/registrations/${type}/:id/documents`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
    const reg = api.getOne(req.params.id);
    if (!reg) return res.status(404).json({ error: `Registration ${req.params.id} not found` });
    const documents = { ...(reg.documents || reg.uploads || reg.docs || {}) };
    if (reg.selfieDataUrl && !documents.selfie) documents.selfie = reg.selfieDataUrl;
    res.json({ documents, documentsMeta: reg.documentsMeta || {}, hasDocuments: Object.keys(documents).length > 0 });
  });

  app.get(`${BASE}/registrations/${type}/:id/credentials`, credentialsLookupLimiter, (req, res) => {
    const reg = api.getOne(req.params.id);
    if (!reg) return res.status(404).json({ success: false, credentials: null, error: 'Registration not found' });
    if (!reg.loginGranted || !reg.username) {
      return res.json({ success: false, credentials: null, message: 'Not approved yet. Check back after an admin reviews your application.' });
    }
    if (!reg.pendingPassword) {
      return res.json({ success: true, credentials: null, activated: true, username: reg.username, message: 'Your application has been approved and your account is now active. Log in with the username above and the password you created when you applied.' });
    }
    const name = reg.fullName || reg.name || ((reg.firstName||'') + ' ' + (reg.lastName||'')).trim() || 'user';
    const credentials = { username: reg.username, password: reg.pendingPassword };
    api.update(req.params.id, { pendingPassword: null });
    res.json({ success: true, credentials, fullName: name });
  });
}

consolidatedRegRoutes('cooperative', 'Cooperative', {
  register: registrations.registerCoop,
  list: registrations.listCoops,
  getOne: registrations.getCoop,
  updateStatus: registrations.updateCoopStatus,
  update: registrations.updateCoop,
});

consolidatedRegRoutes('internship', 'Internship', {
  register: registrations.registerIntern,
  list: registrations.listInterns,
  getOne: registrations.getIntern,
  updateStatus: (id, status) => registrations.updateInternStatus(id, status),
  update: registrations.updateIntern,
});

consolidatedRegRoutes('chamber', 'Chamber of Commerce', {
  register: registrations.registerChamber,
  list: registrations.listChambers,
  getOne: registrations.getChamber,
  updateStatus: registrations.updateChamberStatus,
  update: registrations.updateChamber,
});

consolidatedRegRoutes('intlparty', 'International Political Party', {
  register: registrations.registerIntlParty,
  list: registrations.listIntlParties,
  getOne: registrations.getIntlParty,
  updateStatus: registrations.updateIntlPartyStatus,
  update: registrations.updateIntlParty,
});

// ─── Member registrations — consolidated onto the canonical store ─────────────
// Previously /registrations/member (used by the live public registration
// form and the admin approval flow) wrote into an in-memory array (regStore,
// kv key reg:member) that was completely separate from the store
// /membership/* (registrations.js, boz:reg:member:* keys) already used for
// tiers, adoption granting, and certificates. A real registrant would never
// appear in the Membership Admin panel, and an approved member had no tier/
// adoption/certificate record, because the two never shared data. Both paths
// now read and write registrations.js's boz:reg:member:* records directly,
// so a registration submitted publicly, reviewed by an admin, granted login
// access, and managed for tier/adoption/certificates is the same record
// throughout.

app.post(`${BASE}/registrations/member`, formLimiter, async (req, res) => {
  try {
    const reg = await registrations.registerMember(access.applicantFields(req.body));
    setImmediate(() => notifyNewApplication('member', reg));
    res.json({ success: true, message: 'Member registration submitted', registration: reg });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

app.get(`${BASE}/registrations/member`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const regs = registrations.listMembers({ status: req.query.status });
  res.json({ registrations: regs, count: regs.length });
});

app.patch(`${BASE}/registrations/member/:id/status`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
  const { status, notes } = req.body;
  let reg = registrations.updateMemberStatus(req.params.id, status, notes);
  if (!reg) return res.status(404).json({ error: 'Registration not found' });
  reg = registrations.updateMember(req.params.id, { reviewedAt: new Date().toISOString(), reviewedBy: req.user?.username });

  // Auto-grant login + assign a real membership number on approval — done
  // synchronously so credentials are included in this response, not lost
  // the way they were before (see prior commit).
  let credentials = null;
  let activated = false;
  if (status === 'approved') {
    try {
      if (reg.username && !reg.loginGranted) {
        // Applicant already chose their own password + PIN at registration
        // time — just switch their account on.
        activateApplicant(reg);
        reg = registrations.updateMember(req.params.id, { loginGranted: true, loginActivatedAt: new Date().toISOString() });
        activated = true;
        console.log(`[activate] Enabled login for member/${reg.id}: ${reg.username}`);
      } else if (!reg.username && !reg.loginGranted) {
        // Legacy fallback for registrations submitted before applicants
        // chose their own password.
        const name = reg.fullName || reg.name || ((reg.firstName||'') + ' ' + (reg.lastName||'')).trim() || 'user';
        const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'user';
        const suffix = reg.id.replace(/[^a-z0-9]/g, '').slice(-4);
        const username = `member_${safeName}_${suffix}`;
        const password = generatePassword();
        const role = TYPE_ROLES.member;
        if (!auth.getUser(username)) {
          await auth.registerUser({ username, role, name, email: reg.email || '', phone: reg.phone || reg.cellNumber || '', scopeName: reg.pollingStation || reg.ward || reg.constituency || reg.district || reg.province || 'National', active: true, registrationId: reg.id, registrationType: 'member' }, password);
        }
        credentials = { username, password, role, generatedAt: new Date().toISOString(), name };
        reg = registrations.updateMember(req.params.id, { username, loginGranted: true, loginCreatedAt: new Date().toISOString(), pendingPassword: password });
        console.log(`[auto-grant] Created login for member/${reg.id}: ${username}`);
      }
      reg = registrations.assignMembershipNumberIfNeeded(req.params.id) || reg;
    } catch (e) { console.error(`[auto-grant] Failed for member/${req.params.id}:`, e.message); }
  }
  res.json({ success: true, registration: reg, credentials, activated });
});

app.post(`${BASE}/registrations/member/:id/grant-login`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
  try {
    const id = req.params.id;
    const reg = registrations.getMember(id);
    if (!reg) return res.status(404).json({ error: `Registration ${id} not found` });
    const name = reg.fullName || reg.name || ((reg.firstName||'') + ' ' + (reg.lastName||'')).trim() || 'user';
    const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'user';
    const suffix = reg.id.replace(/[^a-z0-9]/g, '').slice(-4);
    const username = req.body.username || `member_${safeName}_${suffix}`;
    const password = req.body.password || generatePassword();
    const role = TYPE_ROLES.member;
    const existingUser = auth.getUser(username);
    if (existingUser && existingUser.registrationId !== reg.id) return res.status(409).json({ error: 'That username belongs to another account. Please choose a different one.' });
    if (existingUser) { await auth.resetPassword(existingUser.id, password); }
    else { await auth.registerUser({ username, role, name, email: reg.email || '', phone: reg.phone || reg.cellNumber || '', scopeName: reg.pollingStation || reg.ward || reg.constituency || reg.district || reg.province || 'National', active: true, registrationId: reg.id, registrationType: 'member' }, password); }
    registrations.updateMember(id, { status: reg.status === 'pending' ? 'approved' : reg.status, username, loginGranted: true, loginCreatedAt: new Date().toISOString(), loginGrantedBy: req.user?.username, pendingPassword: password });
    registrations.assignMembershipNumberIfNeeded(id);
    res.json({ success: true, credentials: { username, password, role, generatedAt: new Date().toISOString(), name, alreadyExists: !!existingUser }, message: `Login granted for ${name}` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get(`${BASE}/registrations/agent/:id/selfie`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const reg = registrations.getAgent(req.params.id);
  if (!reg) return res.status(404).json({ error: 'Not found' });
  res.json({ dataUrl: reg.selfieDataUrl || reg.selfie || null, hasSelfie: !!(reg.selfieDataUrl || reg.selfie) });
});

app.get(`${BASE}/registrations/agent/:id/documents`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const reg = registrations.getAgent(req.params.id);
  if (!reg) return res.status(404).json({ error: `Registration ${req.params.id} not found` });
  const documents = { ...(reg.documents || reg.uploads || reg.docs || {}) };
  if (reg.selfieDataUrl && !documents.selfie) documents.selfie = reg.selfieDataUrl;
  res.json({ documents, documentsMeta: reg.documentsMeta || {}, hasDocuments: Object.keys(documents).length > 0 });
});

app.get(`${BASE}/registrations/member/:id/selfie`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const reg = registrations.getMember(req.params.id);
  if (!reg) return res.status(404).json({ error: 'Not found' });
  res.json({ dataUrl: reg.selfieDataUrl || reg.selfie || null, hasSelfie: !!(reg.selfieDataUrl || reg.selfie) });
});

app.get(`${BASE}/registrations/member/:id/documents`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const reg = registrations.getMember(req.params.id);
  if (!reg) return res.status(404).json({ error: `Registration ${req.params.id} not found` });
  const documents = { ...(reg.documents || reg.uploads || reg.docs || {}) };
  if (reg.selfieDataUrl && !documents.selfie) documents.selfie = reg.selfieDataUrl;
  res.json({ documents, documentsMeta: reg.documentsMeta || {}, hasDocuments: Object.keys(documents).length > 0 });
});

// Public by design: the registrant has no login yet at this point, and the
// UI already tells them to "return with your reference number" to retrieve
// credentials. The registration id doubles as that reference number/lookup
// key. The password is returned once, then cleared from storage, so it
// can't be re-fetched after the real registrant has already collected it.
app.get(`${BASE}/registrations/member/:id/credentials`, credentialsLookupLimiter, (req, res) => {
  const reg = registrations.getMember(req.params.id);
  if (!reg) return res.status(404).json({ success: false, credentials: null, error: 'Registration not found' });
  if (!reg.loginGranted || !reg.username) {
    return res.json({ success: false, credentials: null, message: 'Not approved yet. Check back after an admin reviews your application.' });
  }
  if (!reg.pendingPassword) {
    return res.json({ success: true, credentials: null, activated: true, username: reg.username, message: 'Your application has been approved and your account is now active. Log in with the username above and the password you created when you applied.' });
  }
  const name = reg.fullName || reg.name || ((reg.firstName||'') + ' ' + (reg.lastName||'')).trim() || 'user';
  const credentials = { username: reg.username, password: reg.pendingPassword };
  registrations.updateMember(req.params.id, { pendingPassword: null });
  res.json({ success: true, credentials, fullName: name });
});

// Registration extras
app.get(`${BASE}/registrations/stats`, auth.requireAuth, adminOnly, (req, res) => { const agents = registrations.listAgents({}); const members = registrations.listMembers({}); const interns = registrations.listInterns({}); const coops = registrations.listCoops ? registrations.listCoops({}) : []; const all = [...agents, ...members, ...interns, ...coops]; res.json({ stats: { total: all.length, agent: agents.length, member: members.length, internship: interns.length, cooperative: coops.length, pending: all.filter(r => r.status === 'pending').length, approved: all.filter(r => r.status === 'approved').length, rejected: all.filter(r => r.status === 'rejected').length } }); });
// Used by the internship and cooperative application forms, where the applicant
// has no login yet. Says no more than the public certificate check does.
function checkMembership(number) {
  const m = number ? registrations.getMemberByMembershipNumber(String(number).trim()) : null;
  return m ? { valid: true, fullName: `${m.firstName || ''} ${m.lastName || ''}`.trim() || m.fullName || '' } : { valid: false, error: 'Not found' };
}
app.get(`${BASE}/registrations/validate-membership`, lookupLimiter, (req, res) => res.json(checkMembership(req.query.number)));
app.post(`${BASE}/registrations/validate-memberships`, lookupLimiter, (req, res) => {
  const numbers = Array.isArray(req.body?.numbers) ? req.body.numbers.slice(0, 50).map(String) : [];
  const entries = numbers.map(n => [n, checkMembership(n)]);
  const invalidNumbers = entries.filter(([, v]) => !v.valid).map(([n]) => n);
  res.json({ results: Object.fromEntries(entries), invalidCount: invalidNumbers.length, invalidNumbers });
});

// ─── Donations ────────────────────────────────────────────────────────────────
const donationStore = { donations: kv.get('donations') || [] };
function saveDonations() { kv.set('donations', donationStore.donations); }
app.post(`${BASE}/donations`, formLimiter, (req, res) => { const amount = Number(req.body?.amount); if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) return res.status(400).json({ error: 'Please enter a valid donation amount.' }); const details = Object.fromEntries(['name', 'email', 'phone', 'method', 'bank', 'bankHolder', 'bankRef', 'network', 'txRef', 'message'].filter(k => req.body[k] != null).map(k => [k, String(req.body[k]).slice(0, 500)])); const d = { ...details, amount, id: `don-${Date.now()}${crypto.randomInt(100, 1000)}`, status: 'pending', createdAt: new Date().toISOString() }; donationStore.donations.push(d); saveDonations(); res.json({ success: true, donation: d }); });

// Card donations get verified against Flutterwave the same way shop card
// payments do — the "Confirm Donation" button used to just flip a UI flag
// with no payment, backend record, or Flutterwave interaction whatsoever,
// even though raw card number/CVV/expiry fields existed right there in
// the form (never actually sent anywhere, but a real risk if that had
// ever been wired up naively — collecting raw card data on your own
// server is a PCI-DSS violation regardless of whether it's currently
// used). Card entry now goes through Flutterwave's own secure inline
// widget instead, same as the shop.
app.post(`${BASE}/gateway/donation/verify-card`, lookupLimiter, async (req, res) => {
  if (!process.env.FLUTTERWAVE_SECRET_KEY) {
    return res.status(503).json({ success: false, verified: false, error: 'Payment gateway is not configured yet.' });
  }
  try {
    const { transactionId, donationId } = req.body;
    if (!isTransactionId(transactionId) || !donationId) return res.status(400).json({ success: false, verified: false, error: 'transactionId and donationId are required.' });
    const donation = donationStore.donations.find(d => d.id === donationId);
    if (!donation) return res.status(404).json({ success: false, verified: false, error: 'Donation not found.' });

    const r = await fetch(`${FLW_BASE}/transactions/${transactionId}/verify`, { headers: flwHeaders() });
    const data = await r.json();
    if (data.status !== 'success' || !data.data) {
      return res.json({ success: true, verified: false, result: { verified: false, status: 'failed' } });
    }
    const d = data.data;
    // Cross-checks the amount Flutterwave confirms against the real donation.
    const verified = confirmDonationPaid(donation, d);
    res.json({
      success: true,
      verified,
      result: { verified, status: d.status === 'successful' ? 'successful' : 'failed', amount: d.amount, currency: d.currency, txRef: d.tx_ref, transactionId: d.id },
    });
  } catch (err) {
    res.status(500).json({ success: false, verified: false, error: err.message });
  }
});
app.get(`${BASE}/donations`, auth.requireAuth, adminOnly, (req, res) => { const donations = donationStore.donations; res.json({ donations, count: donations.length, stats: { total: donations.filter(d => d.status === 'completed').reduce((s, d) => s + (d.amount || 0), 0), count: donations.length } }); });
app.patch(`${BASE}/donations/:id/status`, auth.requireAuth, adminOnly, (req, res) => { const idx = donationStore.donations.findIndex(d => d.id === req.params.id); if (idx < 0) return res.status(404).json({ error: 'Not found' }); donationStore.donations[idx] = { ...donationStore.donations[idx], status: req.body.status, updatedAt: new Date().toISOString() }; saveDonations(); res.json({ success: true, donation: donationStore.donations[idx] }); });

// ─── Contact ──────────────────────────────────────────────────────────────────
const contactStore = { messages: kv.get('contact') || [] };
function saveContact() { kv.set('contact', contactStore.messages); }

async function notifyContactMessage(msg) {
  if (!process.env.RESEND_API_KEY) { console.warn(`[notify] RESEND_API_KEY not set, skipping contact-form email for ${msg.id}`); return; }
  try {
    const escape = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const isValidEmail = typeof msg.ministerEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.ministerEmail);
    // If this message was sent from a shadow minister's profile and that
    // minister has a contact email on file, it goes to them directly
    // (cc'd to the general inbox so the office still sees everything).
    // Otherwise it just goes to the general inbox, same as before.
    const to = isValidEmail ? msg.ministerEmail : 'info@bozplans.org';
    const cc = isValidEmail ? ['info@bozplans.org'] : undefined;

    const html = `
      ${msg.ministerName ? `<p style="color:#666;font-size:13px;">Sent from the profile of <strong>${escape(msg.ministerName)}</strong>${msg.ministerRole ? ` (${escape(msg.ministerRole)})` : ''}.</p>` : ''}
      <h2>New contact form submission | Build One Zambia</h2>
      <table style="border-collapse:collapse;">
        <tr><td style="padding:4px 8px;font-weight:600;border:1px solid #ddd;">Name</td><td style="padding:4px 8px;border:1px solid #ddd;">${escape(msg.name)}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:600;border:1px solid #ddd;">Email</td><td style="padding:4px 8px;border:1px solid #ddd;">${escape(msg.email)}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:600;border:1px solid #ddd;">Phone</td><td style="padding:4px 8px;border:1px solid #ddd;">${escape(msg.phone) || 'N/A'}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:600;border:1px solid #ddd;">Subject</td><td style="padding:4px 8px;border:1px solid #ddd;">${escape(msg.subject) || 'N/A'}</td></tr>
      </table>
      <p style="white-space:pre-wrap;">${escape(msg.message)}</p>
    `;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org',
        to,
        cc,
        reply_to: msg.email || undefined,
        subject: `Contact form: ${msg.subject || 'New message from ' + (msg.name || 'website visitor')}`,
        html,
      })
    });
    const data = await r.json();
    if (!r.ok) console.error('[notify] Resend error sending contact-form email:', data);
    else console.log(`[notify] Contact-form email sent to ${to} for ${msg.id}: ${data.id}`);
  } catch (e) { console.error('[notify] Failed to send contact-form email:', e.message); }
}

// Sends the submitter their own copy — confirms the message actually went
// through, gives them a record of what they wrote, and tells them who to
// expect a reply from. Runs independently of notifyContactMessage() above
// so a failure on one side never blocks the other.
async function confirmContactMessage(msg) {
  if (!process.env.RESEND_API_KEY) { console.warn(`[notify] RESEND_API_KEY not set, skipping contact-form confirmation for ${msg.id}`); return; }
  const isValidEmail = typeof msg.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.email);
  if (!isValidEmail) { console.warn(`[notify] No valid submitter email on contact message ${msg.id}, skipping confirmation`); return; }
  try {
    const escape = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const firstName = (msg.name || '').trim().split(/\s+/)[0] || 'there';
    const html = `
      <p>Hi ${escape(firstName)},</p>
      <p>Thank you for writing to Build One Zambia. We have received your message, and someone from our team will get back to you within 2 business days.</p>
      <p style="margin:20px 0;padding:14px 16px;background:#f7f7f7;border-left:3px solid #dc2626;white-space:pre-wrap;">
        ${msg.subject ? `<strong>${escape(msg.subject)}</strong><br/>` : ''}${escape(msg.message)}
      </p>
      <p>If this wasn't you, or you need to add anything, just reply to this email or write to <a href="mailto:info@bozplans.org">info@bozplans.org</a>.</p>
      <p>Build One Zambia</p>
    `;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org',
        to: msg.email,
        reply_to: 'info@bozplans.org',
        subject: `We've received your message | Build One Zambia`,
        html,
      })
    });
    const data = await r.json();
    if (!r.ok) console.error('[notify] Resend error sending contact-form confirmation:', data);
    else console.log(`[notify] Contact-form confirmation sent to ${msg.email} for ${msg.id}: ${data.id}`);
  } catch (e) { console.error('[notify] Failed to send contact-form confirmation:', e.message); }
}

// Only BOZ's own published addresses: this used to email whatever address the
// browser sent, so anyone could send mail from BOZ to any stranger.
function isBozContact(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return false;
  if (/^[^\s@]+@bozplans\.org$/.test(e)) return true;
  return [...shadowStore.male, ...shadowStore.female, ...leadership.listLeaders()].some(p => String(p?.email || '').trim().toLowerCase() === e);
}
app.post(`${BASE}/contact`, contactLimiter, (req, res) => {
  const fields = Object.fromEntries(Object.entries(req.body || {}).slice(0, 20).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)).map(([k, v]) => [k, String(v).slice(0, k === 'message' ? 5000 : 300)]));
  if (!fields.message?.trim()) return res.status(400).json({ error: 'Please write a message.' });
  if (!isBozContact(fields.ministerEmail)) delete fields.ministerEmail;
  const msg = { ...fields, id: `msg-${Date.now()}`, read: false, createdAt: new Date().toISOString() };
  contactStore.messages.push(msg);
  saveContact();
  setImmediate(() => notifyContactMessage(msg));
  if (!overLimit(`contact:${String(msg.email || '').toLowerCase()}`, 3, 60)) setImmediate(() => confirmContactMessage(msg));
  res.json({ success: true, message: 'Message received' });
});
app.get(`${BASE}/contact`, auth.requireAuth, adminOnly, (req, res) => { const messages = contactStore.messages; res.json({ messages, count: messages.length, unread: messages.filter(m => !m.read).length }); });
app.patch(`${BASE}/contact/:id/read`, auth.requireAuth, adminOnly, (req, res) => { const idx = contactStore.messages.findIndex(m => m.id === req.params.id); if (idx < 0) return res.status(404).json({ error: 'Not found' }); contactStore.messages[idx] = { ...contactStore.messages[idx], read: true }; saveContact(); res.json({ success: true }); });

// ─── Chambers ─────────────────────────────────────────────────────────────────
const chamberStore = { chambers: kv.get('chambers') || [] };
function saveChambers() { kv.set('chambers', chamberStore.chambers); }
app.get(`${BASE}/chambers`, auth.requireAuth, (req, res) => res.json({ chambers: chamberStore.chambers, count: chamberStore.chambers.length }));
app.get(`${BASE}/chambers/stats`, auth.requireAuth, adminOnly, (req, res) => res.json({ success: true, stats: { total: chamberStore.chambers.length + registrations.listChambers({ status: 'approved' }).length, byType: {}, pendingAmendments: listAmendments().filter(a => a.status === 'pending').length } }));
// Requests used to be answered "submitted" without being saved anywhere.
const listAmendments = () => kv.get('chambers:amendments') || [];
function ownChamber(req) {
  const user = auth.getUser(req.user.username);
  return user?.registrationType === 'chamber' && user.registrationId ? registrations.getChamber(user.registrationId) : null;
}
// What each request changes on the chamber's record once approved.
const AMENDMENT_FIELD = { name: 'chamberName', location: 'address', description: 'description', contactEmail: 'email', contactPhone: 'contactPhone', website: 'website', memberBusinesses: 'memberBusinesses' };
app.get(`${BASE}/chambers/amendments`, auth.requireAuth, (req, res) => {
  const mine = isAdmin(req) ? null : ownChamber(req)?.id;
  if (!isAdmin(req) && !mine) return res.json({ amendments: [], total: 0 });
  const amendments = listAmendments().filter(a => (!mine || a.chamberId === mine) && (!req.query.chamberId || a.chamberId === req.query.chamberId) && (!req.query.status || a.status === req.query.status));
  res.json({ amendments, total: amendments.length });
});
app.get(`${BASE}/chambers/ward/:wardId`, (req, res) => res.json({ chambers: [], wardId: req.params.wardId }));
app.get(`${BASE}/chambers/:id`, auth.requireAuth, (req, res) => { const c = chamberStore.chambers.find(x => x.id === req.params.id); if (!c) return res.status(404).json({ error: 'Not found' }); res.json({ chamber: c }); });
app.post(`${BASE}/chambers`, auth.requireAuth, adminOnly, (req, res) => { const c = { ...req.body, id: `ch-${Date.now()}`, createdAt: new Date().toISOString(), active: true }; chamberStore.chambers.push(c); saveChambers(); res.json({ chamber: c }); });
app.patch(`${BASE}/chambers/:id`, auth.requireAuth, adminOnly, (req, res) => { const idx = chamberStore.chambers.findIndex(c => c.id === req.params.id); if (idx < 0) return res.status(404).json({ error: 'Not found' }); chamberStore.chambers[idx] = { ...chamberStore.chambers[idx], ...req.body, updatedAt: new Date().toISOString() }; saveChambers(); res.json({ chamber: chamberStore.chambers[idx] }); });
app.delete(`${BASE}/chambers/:id`, auth.requireAuth, adminOnly, (req, res) => { chamberStore.chambers = chamberStore.chambers.filter(c => c.id !== req.params.id); saveChambers(); res.json({ success: true }); });
app.post(`${BASE}/chambers/amendments`, auth.requireAuth, (req, res) => {
  const chamber = ownChamber(req);
  if (!chamber) return notAllowed(res, 'No chamber application is linked to this account.');
  const { field, fieldLabel, currentValue, proposedValue, reason } = req.body || {};
  if (!AMENDMENT_FIELD[field] || !String(proposedValue || '').trim() || !String(reason || '').trim()) return res.status(400).json({ error: 'Please choose a field, and give the new value and a reason.' });
  const text = v => String(v ?? '').slice(0, 2000);
  const now = new Date().toISOString();
  const amendment = { id: `amend-${Date.now()}`, chamberId: chamber.id, chamberName: chamber.chamberName || '', field, fieldLabel: text(fieldLabel || field), currentValue: text(currentValue), proposedValue: text(proposedValue).trim(), reason: text(reason), status: 'pending', submittedAt: now, createdAt: now, submittedBy: req.user.username };
  kv.set('chambers:amendments', [amendment, ...listAmendments()]);
  res.json({ success: true, amendment });
});
app.patch(`${BASE}/chambers/amendments/:id/review`, auth.requireAuth, adminOnly, (req, res) => {
  const { decision, adminNote } = req.body || {};
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: 'decision must be approved or rejected' });
  const found = listAmendments().find(a => a.id === req.params.id);
  if (!found) return res.status(404).json({ error: 'Not found' });
  if (found.status !== 'pending') return res.status(409).json({ error: 'This request has already been reviewed.' });
  const amendment = { ...found, status: decision, adminNote: String(adminNote || ''), reviewedBy: req.user.username, reviewedAt: new Date().toISOString() };
  if (decision === 'approved') registrations.updateChamber(amendment.chamberId, { [AMENDMENT_FIELD[amendment.field]]: amendment.proposedValue });
  kv.set('chambers:amendments', listAmendments().map(a => (a.id === amendment.id ? amendment : a)));
  res.json({ success: true, amendment });
});

// ─── Security ─────────────────────────────────────────────────────────────────
app.get(`${BASE}/security/stats`, auth.requireAuth, adminOnly, (req, res) => res.json({ success: true, stats: security.stats() }));
app.get(`${BASE}/security/audit-log`, auth.requireAuth, adminOnly, (req, res) => res.json({ success: true, ...security.listEvents(req.query) }));
app.get(`${BASE}/security/sessions`, auth.requireAuth, adminOnly, (req, res) => { const sessions = security.listSessions(); res.json({ success: true, sessions, count: sessions.length }); });
app.delete(`${BASE}/security/sessions/all`, auth.requireAuth, auth.requireRole('super_admin'), (req, res) => {
  security.revokeAllSessions();
  security.recordEvent(req, 'all_sessions_ended', { severity: 'critical' });
  res.json({ success: true, message: 'Everyone has been signed out, including you. Please sign in again.' });
});
app.get(`${BASE}/security/blocked-ips`, auth.requireAuth, adminOnly, (req, res) => { const blockedIPs = security.listBlocked(); res.json({ success: true, blockedIPs, count: blockedIPs.length }); });
app.post(`${BASE}/security/block-ip`, auth.requireAuth, adminOnly, (req, res) => {
  const ip = String(req.body?.ip || '').trim();
  if (!isIP(ip)) return res.status(400).json({ error: 'Please enter a valid IP address.' });
  if (ip === String(req.ip).replace(/^::ffff:/, '')) return res.status(400).json({ error: 'That is your own address. Blocking it would lock you out.' });
  security.blockIp(ip, { reason: req.body.reason, hours: req.body.durationHours, by: req.user.username });
  security.recordEvent(req, 'ip_blocked', { target: ip, detail: req.body.reason, severity: 'warn' });
  res.json({ success: true, message: `${ip} has been blocked.` });
});
const unblock = (req, res) => { const ip = decodeURIComponent(req.params.ip); security.unblockIp(ip); security.recordEvent(req, 'ip_unblocked', { target: ip }); res.json({ success: true, message: `${ip} is no longer blocked.` }); };
app.delete(`${BASE}/security/blocked-ips/:ip`, auth.requireAuth, adminOnly, unblock);
app.delete(`${BASE}/security/block-ip/:ip`, auth.requireAuth, adminOnly, unblock);
app.post(`${BASE}/security/change-password`, auth.requireAuth, loginLimiter, async (req, res) => { try { const { currentPassword, newPassword } = req.body; if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Both passwords required' }); if (String(newPassword).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' }); const storedHash = kv.get(`password:${req.user.username}`); const verified = await auth.verifyPassword(currentPassword, storedHash); if (!verified) return res.status(401).json({ error: 'Current password incorrect' }); await auth.changePassword(req.user.username, newPassword); res.json({ success: true }); } catch (e) { res.status(500).json({ error: e.message }); } });
app.post(`${BASE}/security/deactivate-user`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { const target = auth.getUser(req.body.username); if (!target) return res.status(404).json({ error: 'No account with that username.' }); if (!mayManage(req, target)) return notAllowed(res, ONLY_SUPER); await auth.updateUser(target.id, { active: false }); security.recordEvent(req, 'deactivate_user', { target: target.username, severity: 'warn' }); res.json({ success: true, message: 'Done' }); } catch (e) { res.status(400).json({ error: e.message }); } });
app.post(`${BASE}/security/unlock-account`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { const target = auth.getUser(req.body.username); if (!target) return res.status(404).json({ error: 'No account with that username.' }); if (!mayManage(req, target)) return notAllowed(res, ONLY_SUPER); await auth.updateUser(target.id, { active: true, lockedUntil: null }); security.recordEvent(req, 'unlock_account', { target: target.username, severity: 'warn' }); res.json({ success: true, message: 'Done' }); } catch (e) { res.status(400).json({ error: e.message }); } });

// ─── Shadow Cabinet ───────────────────────────────────────────────────────────
const shadowStore = { male: kv.get('shadow:male') || [], female: kv.get('shadow:female') || [] };
function saveShadow(g) { kv.set(`shadow:${g}`, shadowStore[g]); }
app.get(`${BASE}/shadow-cabinet/:gender`, (req, res) => { const g = req.params.gender; if (!['male','female'].includes(g)) return res.status(400).json({ error: 'gender must be male or female' }); res.json({ members: shadowStore[g], count: shadowStore[g].length }); });
app.get(`${BASE}/shadow-cabinet/:gender/:id`, (req, res) => { const g = req.params.gender; if (!['male','female'].includes(g)) return res.status(400).json({ error: 'invalid gender' }); const m = shadowStore[g].find(x => x.id === req.params.id); if (!m) return res.status(404).json({ error: 'Not found' }); res.json({ member: m }); });
app.get(`${BASE}/shadow-cabinet/:gender/:id/photo`, (req, res) => { const photo = kv.get(`shadow:photo:${req.params.id}`); if (!photo) return res.status(404).json({ error: 'No photo' }); const [meta, b64] = photo.split(','); res.setHeader('Content-Type', access.safeFileType(meta)); res.send(Buffer.from(b64, 'base64')); });
app.post(`${BASE}/shadow-cabinet/:gender`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const g = req.params.gender; if (!['male','female'].includes(g)) return res.status(400).json({ error: 'invalid gender' }); const { photoDataUrl, ...rest } = req.body; const id = `sc-${Date.now()}-${Math.random().toString(36).slice(2,6)}`; const m = { ...rest, id, gender: g, hasPhoto: !!photoDataUrl, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; if (photoDataUrl) kv.set(`shadow:photo:${id}`, photoDataUrl); shadowStore[g].push(m); saveShadow(g); res.json({ member: m }); });
app.patch(`${BASE}/shadow-cabinet/:gender/reorder`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const g = req.params.gender; if (!['male','female'].includes(g)) return res.status(400).json({ error: 'invalid gender' }); if (!Array.isArray(req.body.ids)) return res.status(400).json({ error: 'ids must be array' }); const map = Object.fromEntries(shadowStore[g].map(m => [m.id, m])); shadowStore[g] = req.body.ids.map(id => map[id]).filter(Boolean); saveShadow(g); res.json({ success: true }); });
app.patch(`${BASE}/shadow-cabinet/:gender/:id`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const g = req.params.gender; if (!['male','female'].includes(g)) return res.status(400).json({ error: 'invalid gender' }); const idx = shadowStore[g].findIndex(m => m.id === req.params.id); if (idx < 0) return res.status(404).json({ error: 'Not found' }); const { photoDataUrl, ...rest } = req.body; if (photoDataUrl) { kv.set(`shadow:photo:${req.params.id}`, photoDataUrl); rest.hasPhoto = true; } shadowStore[g][idx] = { ...shadowStore[g][idx], ...rest, updatedAt: new Date().toISOString() }; saveShadow(g); res.json({ member: shadowStore[g][idx] }); });
app.delete(`${BASE}/shadow-cabinet/:gender/:id`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const g = req.params.gender; if (!['male','female'].includes(g)) return res.status(400).json({ error: 'invalid gender' }); shadowStore[g] = shadowStore[g].filter(m => m.id !== req.params.id); kv.del && kv.del(`shadow:photo:${req.params.id}`); saveShadow(g); res.json({ success: true }); });

// ─── OTP ──────────────────────────────────────────────────────────────────────
// Was a plain in-memory object — any backend restart or redeploy between
// a code being sent and the user entering it would silently wipe it,
// leaving them with "No OTP found. Request a new one." for no visible
// reason. Moved to kv (same persistent store everything else uses) so a
// code survives exactly as long as its actual 10-minute validity window,
// not just until the next deploy.
function getOtpEntry(key) { return kv.get(`boz:otp:${key}`); }
function setOtpEntry(key, entry) { kv.set(`boz:otp:${key}`, entry); }
function deleteOtpEntry(key) { kv.del(`boz:otp:${key}`); }

// Phone verification uses Twilio Verify instead of sending raw SMS
// ourselves. Two real advantages: Verify is priced per verification
// (~$0.05) rather than per SMS ($0.30-0.43 to Zambia on Twilio's raw
// Messages API) - roughly a sixth of the cost - and Twilio owns the
// entire code lifecycle (generation, storage, expiry, retry limits,
// fraud protection) on their side, so none of that needs to live in our
// own database at all for the phone path. Requires a Verify Service
// created in the Twilio console (Verify > Services), its SID set as
// TWILIO_VERIFY_SERVICE_SID, alongside the existing TWILIO_ACCOUNT_SID/
// TWILIO_AUTH_TOKEN.
const TWILIO_VERIFY_BASE = 'https://verify.twilio.com/v2';
function twilioAuthHeader() {
  return { Authorization: `Basic ${Buffer.from(process.env.TWILIO_ACCOUNT_SID + ':' + process.env.TWILIO_AUTH_TOKEN).toString('base64')}` };
}
const twilioVerifyConfigured = () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID);

app.post(`${BASE}/otp/send`, codeLimiter, async (req, res) => {
  try {
    const { phone, email } = req.body;
    if (!phone && !email) return res.status(400).json({ error: 'Phone or email required' });
    // Each code sent by SMS costs money, so one number cannot be sent dozens.
    if (overLimit(`code:${String(phone || email).trim().toLowerCase()}`, 5, 15)) return res.status(429).json({ error: 'Too many codes requested. Please wait 15 minutes and try again.' });

    if (phone) {
      if (!/^\+?\d{9,15}$/.test(String(phone).replace(/[\s()-]/g, ''))) return res.status(400).json({ error: 'Please enter a valid phone number.' });
      // A ceiling for the whole website, so that nobody can run up the SMS bill.
      if (overLimit('code:all-phones', 300, 60)) return res.status(429).json({ error: 'We are sending too many codes right now. Please try again in an hour.' });
      if (!twilioVerifyConfigured()) {
        console.warn('[OTP] Phone requested but Twilio Verify is not fully configured (need TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID)');
        return res.json({ success: true, sent: false, channel: null, message: 'OTP generated' });
      }
      // channel: 'sms' (default), 'whatsapp', or 'call' (voice - Twilio
      // Verify's own name for this channel is "call", not "voice").
      // SMS and Voice work as soon as that channel is enabled on the
      // Verify Service in the console - no extra approval needed.
      // WhatsApp additionally requires a WhatsApp-approved sender
      // connected to this Verify Service before it will actually
      // deliver anything; enabling the channel checkbox alone is not
      // enough for WhatsApp specifically.
      const requestedChannel = ['sms', 'whatsapp', 'call'].includes(req.body.channel) ? req.body.channel : 'sms';
      try {
        const r = await fetch(`${TWILIO_VERIFY_BASE}/Services/${process.env.TWILIO_VERIFY_SERVICE_SID}/Verifications`, {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, twilioAuthHeader()),
          body: new URLSearchParams({ To: phone, Channel: requestedChannel }),
        });
        const data = await r.json();
        if (r.ok && data.status === 'pending') {
          return res.json({ success: true, sent: true, channel: requestedChannel, message: `OTP sent via ${requestedChannel}` });
        }
        console.error('[OTP] Twilio Verify send error:', data);
        return res.json({ success: true, sent: false, channel: null, message: 'OTP generated', error: data.message });
      } catch (e) {
        console.error('[OTP] Twilio Verify error:', e.message);
        return res.json({ success: true, sent: false, channel: null, message: 'OTP generated' });
      }
    }

    // Email path - unchanged: generate + store our own code, send via Resend.
    // (Twilio Verify also offers an Email channel, but it requires its own
    // separate SendGrid sender setup, and Resend is already confirmed
    // working - no reason to duplicate a solved problem.)
    const otp = String(crypto.randomInt(100000, 1000000));
    setOtpEntry(String(email).trim().toLowerCase(), { attempts: 0, otp, expiresAt: Date.now() + 10 * 60 * 1000 });
    let sent = false;
    if (process.env.RESEND_API_KEY) {
      try {
        const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org', to: email, subject: 'Your BOZ Verification Code', html: `<p>Your verification code is: <strong style="font-size:24px;letter-spacing:4px">${otp}</strong></p><p>Valid for 10 minutes.</p>` }) });
        const data = await r.json();
        if (r.ok && data.id) sent = true;
      } catch (e) { console.error('[OTP] Resend error:', e.message); }
    }
    // Only on a developer's own computer, never on Railway.
    const isDev = process.env.NODE_ENV !== 'production' && !IS_RAILWAY;
    if (!sent) console.log(isDev ? `[OTP] Code for ${email}: ${otp}` : '[OTP] A code could not be emailed. Check RESEND_API_KEY.');
    res.json({ success: true, sent, channel: sent ? 'email' : null, message: sent ? 'OTP sent via email' : 'OTP generated', ...(isDev ? { otp } : {}) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post(`${BASE}/otp/verify`, codeLimiter, async (req, res) => {
  const { phone, email, otp } = req.body;

  if (phone) {
    if (!twilioVerifyConfigured()) return res.status(400).json({ error: 'Phone verification is not configured.' });
    try {
      const r = await fetch(`${TWILIO_VERIFY_BASE}/Services/${process.env.TWILIO_VERIFY_SERVICE_SID}/VerificationCheck`, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, twilioAuthHeader()),
        body: new URLSearchParams({ To: phone, Code: otp }),
      });
      const data = await r.json();
      if (r.ok && data.status === 'approved') return res.json({ success: true, verified: true });
      return res.status(400).json({ error: data.status === 'pending' ? 'Invalid code' : (data.message || 'Invalid or expired code') });
    } catch (e) {
      console.error('[OTP] Twilio Verify check error:', e.message);
      return res.status(500).json({ error: 'Could not verify code right now. Please try again.' });
    }
  }

  // Email path - unchanged, checks our own kv-stored code.
  const key = String(email || '').trim().toLowerCase();
  const stored = getOtpEntry(key);
  if (!stored) return res.status(400).json({ error: 'No OTP found. Request a new one.' });
  if (Date.now() > stored.expiresAt) { deleteOtpEntry(key); return res.status(400).json({ error: 'OTP expired' }); }
  if (stored.otp !== String(otp || '').trim()) {
    const attempts = (stored.attempts || 0) + 1;
    if (attempts >= 5) { deleteOtpEntry(key); return res.status(400).json({ error: 'Too many wrong codes. Please request a new one.' }); }
    setOtpEntry(key, { ...stored, attempts });
    return res.status(400).json({ error: 'Invalid OTP' });
  }
  deleteOtpEntry(key);
  res.json({ success: true, verified: true });
});

// ─── Gateway ──────────────────────────────────────────────────────────────────
app.get(`${BASE}/gateway/config`, (req, res) => {
  // This response can change (keys getting configured/rotated) and is a
  // GET with no explicit cache directive, which browsers and any
  // intermediate proxy/CDN layer are allowed to cache by default. If a
  // stale response was ever cached from before FLUTTERWAVE_PUBLIC_KEY was
  // set (returning publicKey: null), it could keep being served
  // indefinitely through a caching layer even though hitting this route
  // directly always returns the current, correct value — explicitly
  // forbidding caching closes that off entirely.
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.json({
    config: {
      flutterwaveEnabled: !!process.env.FLUTTERWAVE_SECRET_KEY,
      resendEnabled: !!process.env.RESEND_API_KEY,
      twilioEnabled: !!process.env.TWILIO_ACCOUNT_SID,
      twilioVerifyConfigured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID),
      publicKey: process.env.FLUTTERWAVE_PUBLIC_KEY || null,
      currency: 'ZMW',
      country: 'ZM',
      redirectUrl: process.env.SITE_URL || '',
      siteUrl: process.env.SITE_URL || '',
    },
  });
});

// ─── Flutterwave payment processing ──────────────────────────────────────────
// These were referenced by the frontend (ShopCheckout.tsx) all along but
// never actually existed on the backend — only the /gateway/config check
// above did. Card payments would hang forever verifying, and mobile money
// had no way to even initiate a charge.
const FLW_BASE = 'https://api.flutterwave.com/v3';
function flwHeaders() {
  return { Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`, 'Content-Type': 'application/json' };
}

// Every verification cross-checks the amount/currency Flutterwave actually
// confirms against the real order record — never trusts a client-supplied
// amount — so a tampered client request can't mark an order paid for less
// than its real total.
//
// Safe to call more than once for the same payment: the customer's browser and
// Flutterwave's own notification both report it, in any order, and the
// notification can be repeated. Only the first call changes the order and
// sends the receipt, so an order already shipped never goes back to "paid".
/** The payment must have been made for this very order or donation, not for one of the same price. */
const paysFor = (type, id, tx) => { const t = paymentTarget(tx); return t?.type === type && t.id === id; };
const isTransactionId = (v) => /^\d{1,20}$/.test(String(v ?? ''));
function confirmOrderPaid(order, flwData) {
  if (!order) return false;
  const amountOk = Math.abs(Number(flwData.amount) - Number(order.total)) < 0.01;
  const currencyOk = flwData.currency === 'ZMW';
  const statusOk = flwData.status === 'successful';
  if (!amountOk || !currencyOk || !statusOk || !flwData.tx_ref || !paysFor('order', order.id, flwData)) return false;
  // One payment pays for one order: refuse a payment already used on another.
  const usedElsewhere = shop.listOrders().some(o => o.id !== order.id && (o.paymentRef === flwData.tx_ref || o.paidTxRef === flwData.tx_ref));
  if (usedElsewhere) return false;
  if (order.paidTxRef || ['paid', 'shipped', 'delivered'].includes(order.status)) {
    const paidWith = order.paidTxRef || order.paymentRef;
    if (paidWith && paidWith !== flwData.tx_ref) console.warn(`[payment] Order ${order.id} was paid twice: ${paidWith} and ${flwData.tx_ref}. A refund may be due.`);
    return true;
  }
  const paid = shop.updateOrder(order.id, { status: 'paid', paymentRef: flwData.tx_ref, paidTxRef: flwData.tx_ref, paidAt: new Date().toISOString() });
  if (paid.customerEmail) setImmediate(() => sendReceiptEmail('order', paid));
  return true;
}

// The same for donations.
function confirmDonationPaid(donation, flwData) {
  if (!donation) return false;
  const ok = Math.abs(Number(flwData.amount) - Number(donation.amount)) < 0.01
    && flwData.currency === 'ZMW' && flwData.status === 'successful' && !!flwData.tx_ref && paysFor('donation', donation.id, flwData);
  if (!ok) return false;
  if (donationStore.donations.some(d => d.id !== donation.id && d.paymentRef === flwData.tx_ref)) return false;
  if (donation.status === 'completed') return true;
  const idx = donationStore.donations.findIndex(d => d.id === donation.id);
  const done = { ...donation, status: 'completed', paymentRef: flwData.tx_ref, flwTransactionId: flwData.id, completedAt: new Date().toISOString() };
  donationStore.donations[idx] = done;
  saveDonations();
  if (done.email) setImmediate(() => sendReceiptEmail('donation', done));
  return true;
}

// ─── Payment notification from Flutterwave ───────────────────────────────────
// Flutterwave calls this when a payment finishes, so an order or donation is
// confirmed even if the customer closed the page straight after paying.
// Setup: the same secret goes in FLUTTERWAVE_SECRET_HASH here and in
// Flutterwave > Settings > Webhooks. See README.
//
// The message itself is never trusted: the payment is looked up again at
// Flutterwave and the amount compared with our own record. Any answer other
// than 200 makes Flutterwave try again later.

// Open this address in a browser to see whether the setup is complete.
app.get(`${BASE}/gateway/webhook`, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ ready: !!(process.env.FLUTTERWAVE_SECRET_HASH && process.env.FLUTTERWAVE_SECRET_KEY) });
});

app.post(`${BASE}/gateway/webhook`, async (req, res) => {
  if (!process.env.FLUTTERWAVE_SECRET_HASH || !process.env.FLUTTERWAVE_SECRET_KEY) {
    console.error('[webhook] Notification received but FLUTTERWAVE_SECRET_HASH or FLUTTERWAVE_SECRET_KEY is not set.');
    return res.status(503).json({ error: 'Not configured' });
  }
  if (!isGenuineNotification(req.headers['verif-hash'], process.env.FLUTTERWAVE_SECRET_HASH)) {
    console.warn('[webhook] Refused a notification with a missing or wrong secret.');
    return res.status(401).json({ error: 'Unauthorised' });
  }
  const { event, data } = req.body || {};
  const transactionId = Number(data?.id);
  if (event !== 'charge.completed' || !Number.isInteger(transactionId) || transactionId <= 0) return res.json({ received: true });

  try {
    const r = await fetch(`${FLW_BASE}/transactions/${transactionId}/verify`, { headers: flwHeaders() });
    const body = await r.json();
    if (body.status !== 'success' || !body.data) {
      console.error(`[webhook] Could not look up payment ${transactionId}: ${body.message || r.status}`);
      return res.status(502).json({ error: 'Could not verify payment' });
    }
    const tx = body.data;
    if (tx.status !== 'successful') return res.json({ received: true });

    const target = paymentTarget(tx);
    const record = !target ? null
      : target.type === 'donation' ? donationStore.donations.find(d => d.id === target.id)
      : shop.getOrder(target.id);
    const confirmed = !record ? false
      : target.type === 'donation' ? confirmDonationPaid(record, tx) : confirmOrderPaid(record, tx);
    if (confirmed) console.log(`[webhook] Confirmed ${target.type} ${target.id} (${tx.tx_ref})`);
    else console.warn(`[webhook] Payment ${tx.tx_ref} (${tx.amount} ${tx.currency}) does not match an order or donation. Please check it in Flutterwave.`);
    res.json({ received: true });
  } catch (err) {
    console.error('[webhook]', err.message);
    res.status(500).json({ error: 'Please try again' });
  }
});

// Every "a receipt will be sent to your email" message on a successful
// order/donation was never backed by any actual email — confirmOrderPaid
// and the donation verify-card endpoint only ever updated the database
// record, nothing ever called Resend. Reuses the exact same
// fetch-to-resend.com pattern already proven working elsewhere (OTP
// codes, new-application notifications) rather than anything new/untested.
async function sendReceiptEmail(kind, record) {
  if (!process.env.RESEND_API_KEY) { console.warn(`[receipt] RESEND_API_KEY not set, skipping ${kind} receipt for ${record.id}`); return; }
  try {
    const isDonation = kind === 'donation';
    const amount = isDonation ? record.amount : record.total;
    // Donations store email/name; orders store customerEmail/customerName.
    const email = record.email || record.customerEmail;
    const name = record.name || record.customerName;
    if (!email) return;
    const subject = isDonation ? 'Thank you for your donation | Build One Zambia' : 'Your Build One Zambia order receipt';
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#007A30">${isDonation ? 'Thank you for your donation!' : 'Order Confirmed'}</h2>
        <p>Hi ${access.escapeHtml(name || 'there')},</p>
        <p>${isDonation
          ? `Your donation of <strong>K${Number(amount).toLocaleString()}</strong> has been received and confirmed.`
          : `Your order <strong>${record.id}</strong> for <strong>K${Number(amount).toLocaleString()}</strong> has been paid and confirmed.`}</p>
        <p style="color:#6b7280;font-size:13px">Reference: ${record.paymentRef || record.id}</p>
        <p>Together we build One Zambia. Thank you for your support.</p>
      </div>`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org', to: email, subject, html }),
    });
    const data = await r.json();
    if (!r.ok) console.error(`[receipt] Resend error sending ${kind} receipt for ${record.id}:`, data);
    else console.log(`[receipt] Sent ${kind} receipt for ${record.id} to ${email}`);
  } catch (e) {
    console.error(`[receipt] Failed to send ${kind} receipt for ${record.id}:`, e.message);
  }
}

app.post(`${BASE}/gateway/mobile-money`, formLimiter, async (req, res) => {
  if (!process.env.FLUTTERWAVE_SECRET_KEY) {
    return res.status(503).json({ success: false, error: 'Payment gateway is not configured yet.' });
  }
  try {
    const { orderId, phone, network, customerName, customerEmail, customerPhone } = req.body;
    if (!orderId || !phone || !network) return res.status(400).json({ success: false, error: 'orderId, phone, and network are required.' });
    const order = shop.getOrder(orderId);
    if (!order) return res.status(404).json({ success: false, error: 'Order not found.' });

    // Each request makes a payment message appear on that phone.
    if (overLimit(`momo:${String(phone).replace(/\D/g, '').slice(-9)}`, 5, 15)) return res.status(429).json({ success: false, error: 'Too many payment requests for this number. Please wait 15 minutes and try again.' });

    const txRef = `boz-${orderId}-${Date.now()}`;
    const r = await fetch(`${FLW_BASE}/charges?type=mobile_money_zambia`, {
      method: 'POST',
      headers: flwHeaders(),
      body: JSON.stringify({
        tx_ref: txRef,
        amount: String(order.total), // real order total, not whatever the client sent
        currency: 'ZMW',
        email: customerEmail || order.customerEmail || 'no-reply@bozplans.org',
        phone_number: phone,
        fullname: customerName || order.customerName || 'Customer',
        network: String(network).toUpperCase(),
      }),
    });
    const data = await r.json();
    if (data.status === 'success') {
      shop.updateOrder(orderId, { paymentRef: txRef });
      // Per Flutterwave's Zambia mobile money docs, the charge response
      // carries a meta.authorization object with a redirect URL the
      // customer must visit to actually approve the payment — this was
      // previously being silently dropped, so a network requiring that
      // step (confirmed here: Airtel) would sit "awaiting approval"
      // forever since nothing ever prompted the customer to complete it.
      const authorization = data.meta?.authorization || null;
      return res.json({
        success: true,
        txRef,
        status: data.data?.status || 'pending',
        message: authorization?.redirect
          ? 'Please approve the payment on the confirmation page that just opened.'
          : (data.message || 'Check your phone and approve the payment prompt.'),
        authorization,
      });
    }
    return res.json({ success: false, error: data.message || 'Mobile money initiation failed.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get(`${BASE}/gateway/verify/:txRef`, lookupLimiter, async (req, res) => {
  if (!process.env.FLUTTERWAVE_SECRET_KEY) {
    return res.json({ result: { verified: false, status: 'error', error: 'Payment gateway is not configured.' } });
  }
  try {
    const txRef = req.params.txRef;
    const r = await fetch(`${FLW_BASE}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`, { headers: flwHeaders() });
    const data = await r.json();
    if (data.status !== 'success' || !data.data) {
      return res.json({ result: { verified: false, status: 'pending', txRef } });
    }
    const d = data.data;
    // The reference holds the order id, to cross-check against.
    const target = paymentTarget(d);
    const order = target?.type === 'order' ? shop.getOrder(target.id) : null;
    const verified = confirmOrderPaid(order, d);
    res.json({
      result: {
        verified,
        status: d.status === 'successful' ? 'successful' : d.status === 'failed' ? 'failed' : 'pending',
        amount: d.amount, currency: d.currency, txRef: d.tx_ref, transactionId: d.id, flwRef: d.flw_ref, paymentType: d.payment_type,
      },
    });
  } catch (err) {
    res.status(500).json({ result: { verified: false, status: 'error', error: err.message } });
  }
});

// ─── Hosted checkout link (Flutterwave "Standard" flow) ─────────────────────
// The inline widget above loads checkout.flutterwave.com/v3.js as a
// same-page <script> tag, which some ad blockers / privacy extensions /
// VPNs block outright — the customer's browser fetches the page fine but
// the embedded script never initializes. This is a fallback that sidesteps
// that entirely: instead of loading anything in-page, it asks Flutterwave
// for a hosted payment page URL and does a full-page redirect there, then
// Flutterwave redirects back once payment completes. No third-party
// script runs on this site at any point in this flow.
app.post(`${BASE}/gateway/checkout-link`, formLimiter, async (req, res) => {
  if (!process.env.FLUTTERWAVE_SECRET_KEY) {
    return res.status(503).json({ success: false, error: 'Payment gateway is not configured yet.' });
  }
  try {
    const { type, id, name, email, phone } = req.body;
    if (!type || !id) return res.status(400).json({ success: false, error: 'type and id are required.' });

    let amount;
    if (type === 'order') {
      const order = shop.getOrder(id);
      if (!order) return res.status(404).json({ success: false, error: 'Order not found.' });
      amount = order.total;
    } else if (type === 'donation') {
      const donation = donationStore.donations.find(d => d.id === id);
      if (!donation) return res.status(404).json({ success: false, error: 'Donation not found.' });
      amount = donation.amount;
    } else {
      return res.status(400).json({ success: false, error: "type must be 'order' or 'donation'." });
    }

    const txRef = `boz-${type}-${id}-${Date.now()}`;
    // Prefer the configured SITE_URL, but fall back to wherever this
    // request actually came from — SITE_URL being unset shouldn't be a
    // hard blocker for an otherwise-working payment flow.
    const origin = process.env.SITE_URL || req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : '');
    if (!origin) return res.status(500).json({ success: false, error: 'Could not determine a return address for this payment. Please set SITE_URL on the backend.' });
    const redirectUrl = `${origin.replace(/\/$/, '')}/payment/complete?type=${type}&id=${encodeURIComponent(id)}`;

    const r = await fetch(`${FLW_BASE}/payments`, {
      method: 'POST',
      headers: flwHeaders(),
      body: JSON.stringify({
        tx_ref: txRef,
        amount: String(amount),
        currency: 'ZMW',
        redirect_url: redirectUrl,
        customer: { email: email || 'no-reply@bozplans.org', name: name || 'Customer', phonenumber: phone || '' },
        customizations: { title: 'Build One Zambia', description: type === 'order' ? 'BOZ Shop Order' : 'BOZ Donation' },
      }),
    });
    const data = await r.json();
    if (data.status === 'success' && data.data?.link) {
      return res.json({ success: true, link: data.data.link, txRef });
    }
    return res.json({ success: false, error: data.message || 'Could not create a payment link.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post(`${BASE}/gateway/verify-card`, lookupLimiter, async (req, res) => {
  if (!process.env.FLUTTERWAVE_SECRET_KEY) {
    return res.status(503).json({ success: false, verified: false, error: 'Payment gateway is not configured yet.' });
  }
  try {
    const { transactionId, orderId } = req.body;
    const order = shop.getOrder(orderId);
    if (!isTransactionId(transactionId) || !order) return res.status(400).json({ success: false, verified: false, error: 'transactionId and orderId are required.' });
    const r = await fetch(`${FLW_BASE}/transactions/${transactionId}/verify`, { headers: flwHeaders() });
    const data = await r.json();
    if (data.status !== 'success' || !data.data) {
      return res.json({ success: true, verified: false, result: { verified: false, status: 'failed' } });
    }
    const d = data.data;
    const verified = confirmOrderPaid(order, d);
    res.json({
      success: true,
      verified,
      result: {
        verified,
        status: d.status === 'successful' ? 'successful' : d.status === 'failed' ? 'failed' : 'pending',
        amount: d.amount, currency: d.currency, txRef: d.tx_ref, transactionId: d.id, flwRef: d.flw_ref, paymentType: d.payment_type,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, verified: false, error: err.message });
  }
});

// ─── Email ────────────────────────────────────────────────────────────────────
app.get(`${BASE}/email/config`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const key = process.env.RESEND_API_KEY || ''; res.json({ connected: !!key, keyPreview: key ? `re_...${key.slice(-6)}` : null, fromName: process.env.EMAIL_FROM_NAME || 'Build One Zambia', fromEmail: process.env.EMAIL_FROM_ADDRESS || 'noreply@bozplans.org', adminEmail: process.env.ADMIN_EMAIL || '', siteUrl: process.env.SITE_URL || 'https://www.bozplans.org', provider: 'Resend' }); });
app.post(`${BASE}/email/test`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => { try { if (!process.env.RESEND_API_KEY) return res.status(400).json({ error: 'RESEND_API_KEY not configured', configured: false }); const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org', to: req.body.to || process.env.ADMIN_EMAIL, subject: 'BOZ Email Test', html: '<p>Email service is working correctly.</p>' }) }); const data = await r.json(); if (r.ok) res.json({ success: true, id: data.id }); else res.status(400).json({ error: data.message || 'Email send failed', configured: true }); } catch (e) { res.status(500).json({ error: e.message }); } });

// ─── Email campaigns (written and sent from the dashboard) ───────────────────
const mailAdmin = [auth.requireAuth, adminOnly];
/** Runs a route and turns a thrown message into a readable error. */
const mailRoute = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (err) { res.status(400).json({ error: err.message }); } };
app.get(`${BASE}/mail/overview`, ...mailAdmin, mailRoute(() => campaigns.overview()));
app.put(`${BASE}/mail/settings`, ...mailAdmin, mailRoute(req => ({ dailyLimit: campaigns.setDailyLimit(req.body?.dailyLimit) })));
app.get(`${BASE}/mail/campaigns`, ...mailAdmin, mailRoute(() => ({ campaigns: campaigns.listCampaigns() })));
app.post(`${BASE}/mail/campaigns`, ...mailAdmin, mailRoute(req => ({ campaign: campaigns.saveCampaign(null, req.body || {}, req.user.username) })));
app.put(`${BASE}/mail/campaigns/:id`, ...mailAdmin, mailRoute(req => ({ campaign: campaigns.saveCampaign(req.params.id, req.body || {}, req.user.username) })));
app.delete(`${BASE}/mail/campaigns/:id`, ...mailAdmin, mailRoute(req => ({ success: campaigns.deleteCampaign(req.params.id) })));
app.post(`${BASE}/mail/preview`, ...mailAdmin, mailRoute(req => ({ ...campaigns.render(req.body || {}, { name: 'Mary Banda' }, 'preview'), recipients: campaigns.recipientsFor(req.body || {}).length })));
app.post(`${BASE}/mail/campaigns/:id/test`, ...mailAdmin, mailRoute(async req => { await campaigns.sendTest(req.params.id, req.body?.to); return { success: true }; }));
app.post(`${BASE}/mail/campaigns/:id/send`, ...mailAdmin, mailRoute(req => {
  const campaign = campaigns.startCampaign(req.params.id, req.body || {}, req.user.username);
  security.recordEvent(req, 'email_campaign_started', { target: campaign.subject, detail: `${campaign.total} people, ${campaign.kind}` });
  return { campaign };
}));
app.post(`${BASE}/mail/campaigns/:id/stop`, ...mailAdmin, mailRoute(req => ({ campaign: campaigns.stopCampaign(req.params.id) })));
app.post(`${BASE}/mail/campaigns/:id/resume`, ...mailAdmin, mailRoute(req => ({ campaign: campaigns.resumeCampaign(req.params.id) })));
app.get(`${BASE}/mail/subscribers`, ...mailAdmin, mailRoute(req => campaigns.listSubscribers({ search: String(req.query.search || ''), status: String(req.query.status || '') })));
app.post(`${BASE}/mail/subscribers`, ...mailAdmin, mailRoute(req => {
  if (req.body?.agreed !== true || !String(req.body?.how || '').trim()) throw new Error('Please confirm that these people agreed, and say how.');
  const result = campaigns.addSubscribers(req.body.text, { how: req.body.how, by: req.user.username });
  security.recordEvent(req, 'email_subscribers_added', { detail: `${result.added} added: ${String(req.body.how).slice(0, 80)}` });
  return result;
}));
app.post(`${BASE}/mail/subscribers/remove`, ...mailAdmin, mailRoute(req => ({ success: campaigns.removeSubscriber(req.body?.email) })));
// Public: sign up, confirm, unsubscribe.
app.post(`${BASE}/mail/subscribe`, contactLimiter, mailRoute(async req => {
  const email = String(req.body?.email || '').toLowerCase();
  if (!overLimit(`news:${email}`, 2, 60)) await campaigns.requestSubscription(req.body || {});
  return { success: true };
}));
app.post(`${BASE}/mail/confirm/:token`, lookupLimiter, (req, res) => res.status(campaigns.confirmSubscription(req.params.token) ? 200 : 404).json({}));
app.post(`${BASE}/mail/unsubscribe/:token`, lookupLimiter, (req, res) => res.status(campaigns.unsubscribe(req.params.token) ? 200 : 404).json({}));

// ─── Two-step login ──────────────────────────────────────────────────────────
app.get(`${BASE}/auth/two-step`, auth.requireAuth, (req, res) => res.json({ on: mfa.enabled(req.user.username), spareLeft: mfa.left(req.user.username), passwordExposed: auth.passwordExposed(req.user.username) }));
app.post(`${BASE}/auth/two-step/begin`, auth.requireAuth, mailRoute(req => mfa.begin(req.user.username)));
app.post(`${BASE}/auth/two-step/finish`, auth.requireAuth, loginLimiter, mailRoute(req => { const spare = mfa.finish(req.user.username, req.body?.code); security.recordEvent(req, 'two_step_on'); return { spare }; }));
app.post(`${BASE}/auth/two-step/off`, auth.requireAuth, loginLimiter, mailRoute(req => {
  if (!mfa.enabled(req.user.username) || !mfa.verify(req.user.username, req.body?.code)) throw new Error('This code is not right. Please use the newest code.');
  mfa.turnOff(req.user.username);
  security.recordEvent(req, 'two_step_off', { severity: 'warn' });
  return { success: true };
}));

// ─── Social media: accounts, media, information, posts ───────────────────────
const social = (method, path, fn) => app[method](`${BASE}/social${path}`, ...mailAdmin, mailRoute(fn));
const who = (req) => req.user.username;
const note = (req, type, target, detail) => security.recordEvent(req, type, { target, detail });
app.get(`${BASE}/videos`, (req, res) => res.set('Cache-Control', 'public, max-age=300').json({ videos: videos.published() }));
app.get(`${BASE}/media/:file`, (req, res) => media.serve(req, res).catch(() => res.status(500).end()));
social('get', '/overview', () => ({
  counts: posts.counts(), settings: posts.settings(), accounts: platforms.listAccounts(), platforms: platforms.PLATFORMS, later: platforms.LATER, auto: !!kv.get('boz:autopilot')?.on, categories: facts.CATEGORIES, languages: ai.LANGUAGES,
  setup: { meta: platforms.configured('meta'), threads: platforms.configured('threads'), ai: ai.ready(), vault: vault.ready(), metaCallback: platforms.callbackUrl('meta'), threadsCallback: platforms.callbackUrl('threads') },
  ai: { used: ai.usedToday(), limit: ai.dailyLimit() }, facts: { approved: facts.list({ status: 'approved' }).length, waiting: facts.list({ status: 'waiting' }).length },
}));
social('put', '/settings', req => { posts.saveSettings(req.body || {}); note(req, 'social_settings_changed'); return { settings: posts.settings() }; });
social('get', '/autopilot', () => autopilot.status());
social('put', '/autopilot', async req => { const s = await autopilot.save(req.body || {}); note(req, s.settings.on ? 'autopilot_on' : 'autopilot_off', '', s.settings.times.join(', ')); return s; });
social('get', '/videos', () => videos.status());
social('put', '/videos', req => { const s = videos.save(req.body || {}); note(req, 'daily_videos_changed', '', `${s.on ? 'on' : 'off'}, ${s.times.join(', ')}`); return s; });
social('post', '/pause', req => { const p = posts.pause(who(req), req.body?.reason); note(req, 'publishing_paused', '', p.reason); return autopilot.status(); });
social('post', '/resume', async req => { const late = posts.resume(who(req)); note(req, 'publishing_resumed', '', `${late} late posts taken off the calendar`); return { ...(await autopilot.status()), late }; });
social('put', '/ai-budget', req => { const s = ai.setBudget(req.body?.budget); note(req, 'ai_budget_changed', '', `$${s.budget}`); return s; });

// Content library
social('get', '/library', async req => ({ ...(await library.list(req.query)), stats: await library.stats(), kinds: library.KINDS, topics: library.TOPICS, repeatDays: library.REPEAT_DAYS }));
social('post', '/library', async req => { const r = await library.add([{ ...req.body, kind: 'message', status: 'ready' }], who(req)); if (!r.added) throw new Error(r.short ? 'Please write a longer message.' : 'The same or nearly the same message is already in the library.'); return r; });
app.post(`${BASE}/social/library/import`, ...mailAdmin, express.text({ type: '*/*', limit: '60mb' }), mailRoute(async req => { const items = library.fromCsv(req.body); if (items.length > 100_000) throw new Error('At most 100,000 messages in one file.'); const r = await library.add(items, who(req)); note(req, 'library_import', '', `${r.added} of ${items.length}`); return { ...r, total: items.length }; }));
social('post', '/library/status', async req => { const n = await library.setStatus([].concat(req.body?.ids || []), req.body?.status, who(req)); note(req, 'library_status', '', `${n} ${req.body?.status}`); return { changed: n }; });
social('put', '/library/:id', async req => { const item = await library.save(req.params.id, req.body || {}, who(req)); note(req, 'library_changed', item.title); return { item }; });
social('delete', '/library/:id', async req => { await library.remove([req.params.id]); note(req, 'library_removed', req.params.id); return { success: true }; });
social('get', '/site-images', () => ({ images: images.all() }));
social('put', '/site-images/:id', req => { images.setTopics(req.params.id, req.body || {}, library.TOPICS); return { images: images.all() }; });

// Promise tracker
social('get', '/promises', req => ({ promises: manifesto.list(req.query), counts: manifesto.counts(), documents: manifesto.documents(), statuses: manifesto.STATUS, topics: library.TOPICS }));
social('post', '/promises', async req => ({ promise: await manifesto.save(null, req.body || {}) }));
social('post', '/promises/confirm', async req => { const n = await manifesto.confirm([].concat(req.body?.ids || []), who(req)); note(req, 'promise_checks_confirmed', '', `${n}`); return { confirmed: n }; });
app.post(`${BASE}/social/promises/read`, ...mailAdmin, express.raw({ type: 'application/pdf', limit: '30mb' }), mailRoute(req => manifesto.readPdf(req.body)));
social('post', '/promises/import', async req => { const r = await manifesto.importFound(req.body || {}, who(req)); note(req, 'manifesto_added', req.body?.name, `${r.added} promises`); return r; });
social('put', '/promises/:id', async req => ({ promise: await manifesto.save(req.params.id, req.body || {}) }));
social('post', '/promises/:id/assess', async req => { const promise = await manifesto.assess(req.params.id, req.body || {}, who(req)); note(req, 'promise_checked', promise.quote.slice(0, 80), promise.assessment?.status || 'unchecked'); return { promise }; });
social('delete', '/promises/:id', async req => { await manifesto.remove(req.params.id); note(req, 'promise_removed', req.params.id); return { success: true }; });
app.get(`${BASE}/promises`, lookupLimiter, (req, res) => res.set('Cache-Control', 'public, max-age=300').json(manifesto.forPublic()));

// News watch
social('get', '/news', req => ({ ...monitor.list(req.query), status: monitor.status(), topics: library.TOPICS }));
social('post', '/news/refresh', () => monitor.refresh());
social('post', '/news/figures', async () => ({ changed: await monitor.refreshFigures(), status: monitor.status() }));
social('post', '/news/sources', async req => { const s = await monitor.saveSource(req.body || {}); note(req, 'news_source_saved', req.body?.name, req.body?.official ? 'official' : ''); return s; });
social('delete', '/news/sources/:id', req => { note(req, 'news_source_removed', req.params.id); return monitor.removeSource(req.params.id); });
social('post', '/news/:id/release', async req => { await monitor.release(req.params.id, who(req)); note(req, 'news_released', req.params.id); return { success: true }; });
social('post', '/connect/:provider', req => ({ url: platforms.connectUrl(['meta', 'threads'].includes(req.params.provider) ? req.params.provider : '', who(req)) }));
social('post', '/accounts/select', req => { platforms.selectAccount(req.body?.id); return { accounts: platforms.listAccounts() }; });
social('post', '/accounts/disconnect', req => { const a = platforms.getAccount(req.body?.id); platforms.disconnect(req.body?.id); note(req, 'social_account_disconnected', a?.name); return { accounts: platforms.listAccounts() }; });
// The platform sends the administrator's browser back here. A page, not a redirect, because the website's proxy would follow a redirect itself.
app.get(`${BASE}/social/callback/:provider`, lookupLimiter, async (req, res) => {
  let text, ok = false;
  try {
    const names = await platforms.finishConnect(req.params.provider, { code: req.query.code, state: req.query.state });
    ok = true; text = `Connected: ${names.join(', ')}`;
    security.recordEvent(req, 'social_account_connected', { detail: names.join(', ') });
  } catch (e) { text = e.message; }
  const safe = String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  res.status(ok ? 200 : 400).set('Cache-Control', 'no-store').type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Build One Zambia</title><body style="font-family:Arial,sans-serif;background:#eef7f1;display:grid;place-items:center;min-height:90vh;margin:0"><div style="background:#fff;padding:32px;border-radius:16px;max-width:420px"><h1 style="color:${ok ? '#007F3D' : '#b91c1c'};font-size:22px">${ok ? 'Account connected' : 'Not connected'}</h1><p>${safe}</p><p><a style="color:#007F3D" href="/dashboard/manager">Back to the dashboard</a></p></div></body>`);
});

social('get', '/media', req => ({ media: media.list({ search: String(req.query.search || ''), type: String(req.query.type || '') }) }));
app.post(`${BASE}/social/media`, ...mailAdmin, express.raw({ type: ['image/*', 'video/*'], limit: '52mb' }), mailRoute(async req => {
  const m = await media.add(req.body, String(req.headers['content-type']).split(';')[0], req.query, who(req));
  return { media: m };
}));
social('delete', '/media/:id', async req => {
  if (posts.list({ status: 'review,approved,scheduled,publishing', all: true }).posts.some(p => p.mediaIds.includes(req.params.id))) throw new Error('This file is used in a post that is waiting or planned.');
  return { success: await media.remove(req.params.id) };
});
social('get', '/designs', () => ({ designs: media.listDesigns() }));
social('get', '/designs/:id', req => { const d = media.getDesign(req.params.id); if (!d) throw new Error('This design no longer exists.'); return { design: d }; });
social('post', '/designs', req => ({ design: media.saveDesign(null, req.body || {}, who(req)) }));
social('put', '/designs/:id', req => ({ design: media.saveDesign(req.params.id, req.body || {}, who(req)) }));
social('delete', '/designs/:id', req => { media.deleteDesign(req.params.id); return { success: true }; });

social('get', '/facts', req => ({ facts: facts.list({ status: String(req.query.status || ''), search: String(req.query.search || '') }), live: facts.live() }));
social('post', '/facts/import', req => { const added = facts.importFromWebsite(); note(req, 'information_imported', '', `${added} entries`); return { added }; });
social('post', '/facts/approve', req => { const n = facts.approve([].concat(req.body?.ids || []), who(req)); note(req, 'information_approved', '', `${n} entries`); return { approved: n }; });
social('post', '/facts', req => ({ fact: facts.save(null, req.body || {}, who(req)) }));
social('put', '/facts/:id', req => ({ fact: facts.save(req.params.id, req.body || {}, who(req)) }));
social('delete', '/facts/:id', req => { facts.remove(req.params.id); return { success: true }; });

social('get', '/posts', req => posts.list({ ...req.query, all: false, page: Number(req.query.page) || 1 }));
social('post', '/posts', req => ({ post: posts.create(req.body || {}, who(req)) }));
social('post', '/posts/generate', async req => ({ posts: await posts.generate(req.body || {}, who(req)) }));
social('post', '/posts/product', req => ({ post: posts.productPost(req.body?.slug, who(req)) }));
social('get', '/posts/:id', req => ({ post: posts.open(req.params.id) }));
social('put', '/posts/:id', req => ({ post: posts.update(req.params.id, req.body || {}, who(req)) }));
social('delete', '/posts/:id', req => { posts.remove(req.params.id); return { success: true }; });
social('post', '/posts/:id/translate', async req => ({ post: await posts.translated(req.params.id, req.body?.language, who(req)) }));
social('post', '/posts/:id/submit', req => ({ post: posts.submit(req.params.id, who(req)) }));
social('post', '/posts/:id/decide', req => { const post = posts.decide(req.params.id, req.body || {}, who(req)); note(req, req.body.approve ? 'post_approved' : 'post_sent_back', post.title); return { post }; });
social('post', '/posts/:id/release', req => { const post = posts.release(req.params.id, req.body?.at, who(req)); note(req, 'post_released', post.title, req.body?.at || 'now'); return { post }; });
social('post', '/posts/:id/schedule', req => { const post = posts.schedule(req.params.id, req.body?.at, who(req)); note(req, 'post_scheduled', post.title, req.body?.at || 'now'); return { post }; });
social('post', '/posts/:id/unschedule', req => ({ post: posts.unschedule(req.params.id, who(req)) }));
social('post', '/posts/:id/mark', req => ({ post: posts.markTarget(req.params.id, req.body?.platform, req.body || {}, who(req)) }));
social('post', '/posts/:id/archive', req => ({ post: posts.archive(req.params.id, who(req)) }));

// ─── Stock and reports ───────────────────────────────────────────────────────
app.get(`${BASE}/shop/stock`, (req, res) => res.json({ products: stock.catalogue().map(({ name, stock: n }) => ({ name, soldOut: n === 0 })) }));
app.get(`${BASE}/shop/stock/admin`, ...mailAdmin, mailRoute(() => ({ products: stock.catalogue() })));
app.put(`${BASE}/shop/stock/admin`, ...mailAdmin, mailRoute(req => { stock.setStock(req.body?.name, req.body?.stock); note(req, 'stock_changed', req.body.name, String(req.body.stock)); return { products: stock.catalogue() }; }));
app.post(`${BASE}/visit`, (req, res) => { reports.countVisit(req.body?.path); res.json({}); });
app.get(`${BASE}/reports`, ...mailAdmin, mailRoute(req => reports.build(String(req.query.from), String(req.query.to))));

// ─── Website assistant ───────────────────────────────────────────────────────
const chatLimiter = limiter(15, 3000, 'Too many messages. Please wait a few minutes.');
// Mobile networks put many phones behind one internet address, so these limits are wide. One conversation has its own, narrower limit below.
app.post(`${BASE}/assistant/start`, limiter(15, 300, 'Too many messages. Please wait a few minutes.'), (req, res) => res.json(assistant.start({ join: req.body?.join === true, from: req.body?.from })));
app.get(`${BASE}/assistant/whatsapp`, (req, res) => res.json({ number: assistant.whatsappNumber() }));
app.get(`${BASE}/assistant/whatsapp/kit`, ...mailAdmin, mailRoute(() => assistant.whatsappKit()));
app.put(`${BASE}/assistant/whatsapp`, ...mailAdmin, mailRoute(req => { const number = assistant.setWhatsappNumber(req.body?.number); note(req, 'whatsapp_number_changed', number || 'removed'); return { number }; }));
app.post(`${BASE}/assistant/read`, lookupLimiter, (req, res) => { const c = assistant.read(req.body?.token); return c ? res.json(c) : res.status(404).json({ error: 'This conversation has ended.' }); });
app.post(`${BASE}/assistant/say`, chatLimiter, async (req, res) => {
  try {
    if (overLimit(`chat:${String(req.body?.token).slice(0, 50)}`, 60, 15)) return res.status(429).json({ error: 'Please wait a few minutes before you write again.' });
    const c = await assistant.visitorSays(req.body?.token, req.body?.text, reg => setImmediate(() => notifyNewApplication('member', reg)));
    return c ? res.json(c) : res.status(404).json({ error: 'This conversation has ended.' });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.get(`${BASE}/assistant/card/:token`, lookupLimiter, async (req, res) => {
  const member = assistant.memberForCard(req.params.token);
  if (!member?.membershipNumber || member.status !== 'approved') return res.status(404).type('text').send('This link has expired. Please ask the assistant again.');
  try { const [, b64] = (await memberCard.getOrCreateCardPdf(member)).split(','); res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="${member.membershipNumber}-card.pdf"` }).send(Buffer.from(b64, 'base64')); }
  catch (e) { console.error('[assistant] card:', e.message); res.status(500).type('text').send('The card could not be made right now. Please try again.'); }
});
const inbox = (method, path, fn) => app[method](`${BASE}/assistant/inbox${path}`, ...mailAdmin, mailRoute(fn));
inbox('get', '', req => ({ conversations: assistant.list({ status: String(req.query.status || ''), search: String(req.query.search || '') }) }));
inbox('get', '/:id', req => { const c = assistant.open(req.params.id); if (!c) throw new Error('This conversation no longer exists.'); return { conversation: c }; });
inbox('post', '/:id/reply', req => { assistant.reply(req.params.id, req.body?.text, who(req)); return { conversation: assistant.open(req.params.id) }; });
inbox('post', '/:id/close', req => { assistant.close(req.params.id); return { conversation: assistant.open(req.params.id) }; });
inbox('delete', '/:id', req => { assistant.remove(req.params.id); note(req, 'conversation_deleted', req.params.id); return { success: true }; });

// ─── The AI assistant visitors can speak with ────────────────────────────────
const talkLimiter = limiter(15, 1500, 'Too many messages. Please wait a few minutes.');
const talkError = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(400).json({ error: e.message }); } };
app.get(`${BASE}/talk`, (req, res) => res.set('Cache-Control', 'no-store').json(talk.info()));
app.get(`${BASE}/talk/photo`, (req, res) => { const p = talk.photo(); return p ? res.set({ 'Content-Type': p.type, 'Cache-Control': 'public, max-age=86400' }).send(p.body) : res.status(404).end(); });
app.post(`${BASE}/talk/start`, limiter(15, 200, 'Too many conversations. Please wait a few minutes.'), talkError(req => talk.start({ language: req.body?.language, agreed: req.body?.agreed })));
app.post(`${BASE}/talk/end`, lookupLimiter, (req, res) => { talk.finish(req.body?.token); res.json({}); });
app.post(`${BASE}/talk/rate`, lookupLimiter, (req, res) => { talk.feedback(req.body?.token, req.body?.good === true); res.json({}); });
app.post(`${BASE}/talk/video`, limiter(15, 60, 'Please wait a few minutes.'), talkError(req => talk.startVideo(req.body?.token)));
app.post(`${BASE}/talk/video/end`, lookupLimiter, (req, res) => { talk.endVideo(req.body?.token); res.json({}); });
/** An answer is sent piece by piece, so that the voice can start early. Closing the connection stops the work. */
function stream(req, res) {
  const gone = new AbortController();
  res.on('close', () => gone.abort());
  res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }).flushHeaders();
  return { signal: gone.signal, send: (x) => { if (!gone.signal.aborted) res.write(`data: ${typeof x === 'string' ? x : JSON.stringify(x)}\n\n`); } };
}
app.post(`${BASE}/talk/ask`, talkLimiter, async (req, res) => {
  const s = stream(req, res);
  try { await talk.ask(req.body?.token, req.body?.text, s.send, s.signal); } catch (e) { console.error('[talk]', e.message); s.send({ error: 'I cannot answer right now. Please try again.' }); }
  res.end();
});
app.post(`${BASE}/talk/speak`, talkLimiter, async (req, res) => { const a = await talk.speak(req.body?.token, req.body?.text); return a ? res.set({ 'Content-Type': a.type, 'Cache-Control': 'no-store' }).send(a.body) : res.status(204).end(); });
// The video service asks here what the assistant should say.
app.post(`${BASE}/talk/brain/chat/completions`, talkLimiter, async (req, res) => {
  if (!talk.videoKey(req.headers.authorization)) return res.status(401).json({ error: { message: 'Not allowed' } });
  const s = stream(req, res), id = `chatcmpl-${Date.now()}`, piece = (delta, finish_reason = null) => s.send({ id, object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: 'boz-assistant', choices: [{ index: 0, delta, finish_reason }] });
  piece({ role: 'assistant', content: '' });
  try { await talk.videoAnswer(req.body?.messages, text => piece({ content: text }), s.signal); } catch (e) { console.error('[talk]', e.message); piece({ content: 'I cannot answer right now. Please try again.' }); }
  piece({}, 'stop'); s.send('[DONE]'); res.end();
});
const talkAdmin = (method, path, fn) => app[method](`${BASE}/talk/admin${path}`, ...mailAdmin, mailRoute(async req => { const r = await fn(req); return r || talk.admin(); }));
talkAdmin('get', '', () => talk.admin());
talkAdmin('put', '', req => { const r = talk.save(req.body || {}, who(req)); note(req, 'ai_assistant_changed', '', Object.keys(req.body || {}).join(', ')); return r; });
talkAdmin('put', '/photo', req => { talk.setPhoto(req.body?.photo); note(req, 'ai_assistant_photo'); });
app.post(`${BASE}/talk/admin/documents`, ...mailAdmin, express.raw({ type: () => true, limit: '15mb' }), mailRoute(async req => { if (!Buffer.isBuffer(req.body) || !req.body.length) throw new Error('Please choose a file.'); const d = await talkKnowledge.addDocument(req.body, String(req.query.name || ''), who(req)); note(req, 'ai_document_added', d.name); return talk.admin(); }));
talkAdmin('post', '/face', async req => { await talk.makeFace(); note(req, 'ai_assistant_face_made'); });
app.get(`${BASE}/talk/clip/:file`, (req, res) => talkClips.serve(req, res).catch(e => { console.error('[talk]', e.message); if (!res.headersSent) res.status(500).end(); }));
app.post(`${BASE}/talk/admin/clips/:id`, ...mailAdmin, express.raw({ type: 'video/*', limit: '31mb' }), mailRoute(async req => { await talkClips.add(req.params.id, req.body, String(req.headers['content-type']).split(';')[0], req.query.text, who(req)); note(req, 'ai_video_added', req.params.id); return talk.admin(); }));
talkAdmin('delete', '/clips/:id', async req => { await talkClips.remove(req.params.id); note(req, 'ai_video_removed', req.params.id); });
talkAdmin('post', '/test', () => talk.test());
talkAdmin('put', '/training/:id', req => { const r = talk.decide(req.params.id, req.body, who(req)); note(req, 'ai_lesson_decided', req.params.id, String(req.body?.status)); return r; });
talkAdmin('post', '/training', req => { const r = talk.approveReady(who(req)); note(req, 'ai_lessons_approved'); return r; });
talkAdmin('delete', '/missed/:id', req => talk.forgetMissed(req.params.id));
talkAdmin('put', '/documents/:id', req => { talkKnowledge.approveDocument(req.params.id, req.body?.approved === true, who(req)); note(req, 'ai_document_approved', req.params.id, String(req.body?.approved === true)); });
talkAdmin('delete', '/documents/:id', req => { talkKnowledge.removeDocument(req.params.id); note(req, 'ai_document_removed', req.params.id); });
talkAdmin('post', '/answers', req => { talkKnowledge.saveAnswer(req.body || {}, who(req)); note(req, 'ai_answer_saved'); });
talkAdmin('delete', '/answers/:id', req => { talkKnowledge.removeAnswer(req.params.id); note(req, 'ai_answer_removed', req.params.id); });
talkAdmin('delete', '/kept/:id', req => { talk.removeKept(req.params.id); note(req, 'ai_conversation_deleted', req.params.id); });

app.post(`${BASE}/email/resend/order/:orderId`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
  const order = shop.getOrder(req.params.orderId);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
  if (!order.customerEmail) return res.status(400).json({ success: false, error: 'This order has no email address on file.' });
  await sendReceiptEmail('order', order);
  res.json({ success: true, orderId: req.params.orderId, message: `Receipt sent to ${order.customerEmail}` });
});
app.post(`${BASE}/email/resend/payment/:paymentRef`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), async (req, res) => {
  const donation = donationStore.donations.find(d => d.paymentRef === req.params.paymentRef || d.id === req.params.paymentRef);
  if (!donation) return res.status(404).json({ success: false, error: 'Donation not found for that reference.' });
  if (!donation.email) return res.status(400).json({ success: false, error: 'This donation has no email address on file.' });
  await sendReceiptEmail('donation', donation);
  res.json({ success: true, paymentRef: req.params.paymentRef, message: `Receipt sent to ${donation.email}` });
});

// ─── Application Notifications (send all submitted applications + documents to BOZ) ──
const APPLICATION_NOTIFY_EMAIL = 'info@bozplans.org';
function formatRegLabel(k) { return k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()).trim(); }
async function notifyNewApplication(type, reg) {
  if (!process.env.RESEND_API_KEY) { console.warn(`[notify] RESEND_API_KEY not set, skipping application email for ${type}/${reg?.id}`); return; }
  try {
    const skipKeys = new Set(['id', 'password', 'pin', 'confirmPassword', 'confirmPin', 'selfieDataUrl', 'selfie', 'documents', 'uploads', 'docs', 'documentsMeta']);
    const rows = Object.entries(reg)
      .filter(([k, v]) => !skipKeys.has(k) && v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `<tr><td style="padding:4px 8px;font-weight:600;border:1px solid #ddd;">${access.escapeHtml(formatRegLabel(k))}</td><td style="padding:4px 8px;border:1px solid #ddd;">${access.escapeHtml(typeof v === 'object' ? JSON.stringify(v) : v)}</td></tr>`)
      .join('');

    // Collect any uploaded documents/selfie as email attachments
    const attachments = [];
    const docSources = { ...(reg.documents || {}), ...(reg.uploads || {}), ...(reg.docs || {}) };
    if (reg.selfieDataUrl) docSources.selfie = reg.selfieDataUrl;
    else if (reg.selfie) docSources.selfie = reg.selfie;
    for (const [name, val] of Object.entries(docSources)) {
      if (typeof val === 'string' && val.startsWith('data:')) {
        const [meta, b64] = val.split(',');
        const ext = (meta.match(/data:[^/]+\/([^;]+)/) || [, 'bin'])[1];
        if (b64) attachments.push({ filename: `${name}.${ext}`, content: b64 });
      }
    }

    const html = `<h2>New ${formatRegLabel(type)} application submitted</h2><p>A new ${type} registration/application was submitted through the BOZ website.</p><table style="border-collapse:collapse;">${rows}</table><p>${attachments.length ? `${attachments.length} document(s) attached.` : 'No documents were attached to this application.'}</p>`;

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org',
        to: APPLICATION_NOTIFY_EMAIL,
        subject: `New ${formatRegLabel(type)} application: ${reg.fullName || reg.name || ((reg.firstName || '') + ' ' + (reg.lastName || '')).trim() || reg.id}`,
        html,
        ...(attachments.length ? { attachments } : {})
      })
    });
    const data = await r.json();
    if (!r.ok) console.error(`[notify] Resend error sending ${type} application email:`, data);
    else console.log(`[notify] Application email sent to ${APPLICATION_NOTIFY_EMAIL} for ${type}/${reg.id}: ${data.id}`);
  } catch (e) { console.error(`[notify] Failed to send ${type} application email:`, e.message); }
}

// ─── Adoption certs ───────────────────────────────────────────────────────────
const _adoptionStore = [];
app.get(`${BASE}/adoption-certs`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => res.json({ certs: _adoptionStore, total: _adoptionStore.length }));
app.post(`${BASE}/adoption-certs`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => { const cert = { id: `cert-${Date.now()}`, ...req.body, issuedAt: new Date().toISOString(), issuedBy: req.user.username }; _adoptionStore.push(cert); res.json({ cert }); });

// ─── Ballot scan ──────────────────────────────────────────────────────────────
const _ballotSessions = [];
app.get(`${BASE}/ballot-scan/agent/session`, auth.requireAuth, staffOnly, (req, res) => res.json({ session: _ballotSessions.find(s => s.agentUsername === req.user.username && s.status === 'active') || null }));
app.post(`${BASE}/ballot-scan/agent/session`, auth.requireAuth, staffOnly, (req, res) => { const existing = _ballotSessions.find(s => s.agentUsername === req.user.username && s.status === 'active'); if (existing) return res.json({ session: existing }); const session = { id: `bsess-${Date.now()}`, agentUsername: req.user.username, ...req.body, status: 'active', scanned: 0, startedAt: new Date().toISOString() }; _ballotSessions.push(session); res.json({ session }); });
app.get(`${BASE}/ballot-scan/sessions`, auth.requireAuth, staffOnly, (req, res) => res.json({ sessions: _ballotSessions }));
app.get(`${BASE}/ballots/:id`, auth.requireAuth, staffOnly, (req, res) => res.json({ ballot: null, id: req.params.id }));

// ─── Notices ──────────────────────────────────────────────────────────────────
const noticesStore = kv.get('notices') || [];
app.get(`${BASE}/notices`, auth.requireAuth, (req, res) => { const role = req.user?.role; const visible = noticesStore.filter(n => !n.targetRoles?.length || n.targetRoles.includes(role) || role === 'super_admin'); res.json({ notices: visible.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }); });
app.get(`${BASE}/notices/sent`, auth.requireAuth, (req, res) => res.json({ notices: noticesStore.filter(n => n.createdBy === req.user.username) }));
app.post(`${BASE}/notices`, auth.requireAuth, auth.requireRole('super_admin', 'national_manager', 'provincial_manager'), (req, res) => { const notice = { id: `notice-${Date.now()}`, ...req.body, createdBy: req.user.username, createdAt: new Date().toISOString(), readBy: [] }; noticesStore.unshift(notice); kv.set('notices', noticesStore); res.json({ notice }); });
app.patch(`${BASE}/notices/:id/read`, auth.requireAuth, (req, res) => { const n = noticesStore.find(x => x.id === req.params.id); if (!n) return res.status(404).json({ error: 'Not found' }); if (!n.readBy.includes(req.user.username)) n.readBy.push(req.user.username); kv.set('notices', noticesStore); res.json({ notice: n }); });


// ─── Rejected ballots debug (temporary) ──────────────────────────────────────
// SECURITY: this was unauthenticated, exposing internal per-station result
// submission data to anyone. Gated to admin roles rather than removed
// outright, since it's still in active use for debugging — flag for
// removal once it's no longer needed.
app.get(`${BASE}/results/rejected-debug`, auth.requireAuth, auth.requireRole('admin', 'super_admin'), (req, res) => {
  const keys = kv.getKeysByPrefix('boz:results:');
  const entries = keys.map(k => {
    const v = kv.get(k);
    return {
      key: k,
      electionType: v?.electionType,
      pollingStationId: v?.pollingStationId,
      rejectedBallots: v?.rejectedBallots,
      totalRejected: v?.totalRejected,
      totalRejectedBallots: v?.totalRejectedBallots,
      candidateVotesCount: (v?.candidateVotes || v?.candidateResults || []).length,
      totalVotesCast: v?.totalVotesCast,
      submittedAt: v?.submittedAt,
    };
  });
  // Also compute what buildResult would return
  const presResults = entries.filter(e => e.electionType === 'presidential');
  const totalRejected = presResults.reduce((s, e) => s + (Number(e.rejectedBallots) || Number(e.totalRejected) || 0), 0);
  res.json({ total: keys.length, entries, presTotal: presResults.length, totalRejected });
});


// ─── Migrate old results: pull rejectedBallots from dataEntryStore ────────────
app.post(`${BASE}/results/migrate-rejected`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  const keys = kv.getKeysByPrefix('boz:results:');
  let patched = 0;
  const log = [];

  for (const k of keys) {
    const v = kv.get(k);
    if (!v) continue;

    // Already has rejected ballots — skip
    const existing = Number(v.rejectedBallots || v.totalRejected || v.totalRejectedBallots || 0);
    if (existing > 0) {
      log.push({ key: k, action: 'skip', rejectedBallots: existing });
      continue;
    }

    // Try to find matching submission in dataEntryStore by pollingStationId + electionType
    const match = dataEntryStore.submissions.find(s =>
      s.pollingStationId === v.pollingStationId &&
      (s.electionType === v.electionType || s.electionType === v.category)
    );

    const rejected = match
      ? Number(match.rejectedBallots || match.totalRejected || match.totalRejectedBallots || 0)
      : 0;

    // Patch the KV entry
    kv.set(k, {
      ...v,
      rejectedBallots: rejected,
      totalRejected: rejected,
      totalRejectedBallots: rejected,
      _migratedAt: new Date().toISOString(),
    });
    patched++;
    log.push({ key: k, action: 'patched', rejectedBallots: rejected, pollingStationId: v.pollingStationId });
  }

  res.json({ total: keys.length, patched, log });
});


// ─── Patch rejected ballots for existing submission ───────────────────────────
app.patch(`${BASE}/data-entry/submissions/:id/rejected-ballots`, auth.requireAuth, auth.requireRole('super_admin', 'admin', 'national_manager'), (req, res) => {
  const { rejectedBallots } = req.body;
  if (rejectedBallots === undefined) return res.status(400).json({ error: 'rejectedBallots required' });
  const rejected = Number(rejectedBallots);

  // Update dataEntryStore
  const idx = dataEntryStore.submissions.findIndex(s => s.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Submission not found' });

  const sub = dataEntryStore.submissions[idx];
  dataEntryStore.submissions[idx] = { ...sub, rejectedBallots: rejected, totalRejected: rejected, totalRejectedBallots: rejected, updatedAt: new Date().toISOString() };
  saveDataEntry();

  // Update KV entry
  const category = sub.electionType === 'parliament' ? 'parliamentary' : sub.electionType;
  const key = `boz:results:${category}:station:${sub.pollingStationId}`;
  const existing = kv.get(key);
  if (existing) {
    kv.set(key, { ...existing, rejectedBallots: rejected, totalRejected: rejected, totalRejectedBallots: rejected, updatedAt: new Date().toISOString() });
  }

  res.json({ success: true, submission: dataEntryStore.submissions[idx] });
});

// ─── Bulk patch all existing submissions to pull rejectedBallots from request body ─
app.post(`${BASE}/data-entry/bulk-patch-rejected`, auth.requireAuth, auth.requireRole('super_admin', 'admin'), (req, res) => {
  // Expects: { patches: [{ pollingStationId, electionType, rejectedBallots }] }
  const { patches = [] } = req.body;
  let updated = 0;
  for (const patch of patches) {
    const rejected = Number(patch.rejectedBallots || 0);
    // Update dataEntryStore
    const idx = dataEntryStore.submissions.findIndex(
      s => s.pollingStationId === patch.pollingStationId && s.electionType === patch.electionType
    );
    if (idx >= 0) {
      dataEntryStore.submissions[idx] = { ...dataEntryStore.submissions[idx], rejectedBallots: rejected, totalRejected: rejected, totalRejectedBallots: rejected };
    }
    // Update KV
    const category = patch.electionType === 'parliament' ? 'parliamentary' : patch.electionType;
    const key = `boz:results:${category}:station:${patch.pollingStationId}`;
    const existing = kv.get(key);
    if (existing) {
      kv.set(key, { ...existing, rejectedBallots: rejected, totalRejected: rejected, totalRejectedBallots: rejected });
      updated++;
    }
  }
  if (patches.length > 0) saveDataEntry();
  res.json({ success: true, updated });
});

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` }));
app.use((err, req, res, _next) => { console.error(err); res.status(500).json({ error: 'Internal server error' }); });

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  const railwayService = process.env.RAILWAY_SERVICE_NAME || '(unknown)';
  const internalHost = `${railwayService}.railway.internal`;
  console.log(`\n🇿🇲  Build One Zambia Backend`);
  console.log(`   ✅  Running on http://0.0.0.0:${PORT}`);
  console.log(`   🚂  Service: ${railwayService}`);
  console.log(`   🔗  Private: http://${internalHost}:${PORT}`);
  console.log(`   📁  DB: ${IS_RAILWAY ? '/tmp/boz-data' : './data'}/kv.json`);
  console.log(`   🔑  Admin: ${process.env.ADMIN_USERNAME || 'superadmin'}\n`);
  cj.startCjSync();
  campaigns.startMailer();
  posts.start();
  autopilot.start();
  videos.start();
  try { news.seedArticles(); } catch (e) { console.error('[news]', e.message); }
  monitor.start();
  setInterval(reports.saveVisits, 60_000).unref();
  assistant.cleanUp();
  setInterval(talk.cleanUp, 3_600_000).unref();
  setInterval(assistant.cleanUp, 12 * 3_600_000).unref();
});

export default app;
// cache-bust: 20260707-204500
// force-deploy-1783458008
// deploy-1783663771
// redeploy-1784379566
