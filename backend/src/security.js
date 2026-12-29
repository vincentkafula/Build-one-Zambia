/**
 * Security Centre data: activity log, sign-ins, and blocked addresses.
 */

import { randomUUID } from 'crypto';
import { kv } from './db.js';

const AUDIT = 'security:audit', SESSIONS = 'security:sessions', BLOCKED = 'security:blocked-ips', REVOKED = 'security:revoked-before';
const MAX_AUDIT = 1000, MAX_SESSIONS = 300;
const HOUR = 60 * 60 * 1000;

export function recordEvent(req, type, { actor, target, detail, severity = 'info' } = {}) {
  const event = {
    id: randomUUID(), type, timestamp: new Date().toISOString(), severity,
    actor: String(actor ?? req.user?.username ?? '').slice(0, 100), target, detail,
    ip: req.ip, userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
  };
  kv.set(AUDIT, [event, ...(kv.get(AUDIT) || [])].slice(0, MAX_AUDIT));
}

export function listEvents({ type, actor, ip, severity, limit = 100, offset = 0 } = {}) {
  const has = (value, part) => !part || String(value || '').toLowerCase().includes(String(part).toLowerCase());
  const all = (kv.get(AUDIT) || []).filter(e => has(e.type, type) && has(e.actor, actor) && has(e.ip, ip) && (!severity || e.severity === severity));
  const from = Math.max(0, parseInt(offset, 10) || 0);
  return { events: all.slice(from, from + Math.min(500, parseInt(limit, 10) || 100)), total: all.length };
}

const revokedBefore = () => kv.get(REVOKED) || 0;

export function recordSession(req, user, ttlMs) {
  const now = Date.now();
  const session = { username: user.username, role: user.role, token: randomUUID().slice(0, 8), createdAt: new Date(now).toISOString(), expiresAt: now + ttlMs, ip: req.ip, userAgent: String(req.headers['user-agent'] || '').slice(0, 200), valid: true };
  kv.set(SESSIONS, [session, ...listSessions()].slice(0, MAX_SESSIONS));
}

export function listSessions() {
  return (kv.get(SESSIONS) || []).filter(s => s.expiresAt > Date.now() && Date.parse(s.createdAt) > revokedBefore() * 1000);
}

/** Signs everybody out: older login tokens stop working at once. */
export function revokeAllSessions() {
  kv.set(REVOKED, Math.floor(Date.now() / 1000));
  kv.set(SESSIONS, []);
}

export const listBlocked = () => (kv.get(BLOCKED) || []).filter(b => !b.expiresAt || Date.parse(b.expiresAt) > Date.now());
export function blockIp(ip, { reason, hours, by }) {
  const entry = { ip, reason, blockedAt: new Date().toISOString(), blockedBy: by, ...(Number(hours) > 0 ? { expiresAt: new Date(Date.now() + Number(hours) * HOUR).toISOString() } : {}) };
  kv.set(BLOCKED, [...listBlocked().filter(b => b.ip !== ip), entry]);
}
export const unblockIp = (ip) => kv.set(BLOCKED, listBlocked().filter(b => b.ip !== ip));

const plainIp = (ip) => String(ip || '').replace(/^::ffff:/, '');
export function refuseBlocked(req, res, next) {
  if (listBlocked().some(b => plainIp(b.ip) === plainIp(req.ip))) return res.status(403).json({ error: 'Access from this address has been blocked.' });
  next();
}

export function stats() {
  const events = kv.get(AUDIT) || [];
  return {
    lockedAccounts: 0,
    blockedIPs: listBlocked().length,
    auditEntries: events.length,
    activeSessions: listSessions().length,
    recentFailedLogins: events.filter(e => e.type === 'login_failed' && Date.parse(e.timestamp) > Date.now() - HOUR).length,
  };
}
