/**
 * Email campaigns: write an email in the dashboard and send it to many people.
 *
 * Two kinds of email, because the law treats them differently:
 *   'news'   campaign news. Only to people who agreed (a subscriber), and every
 *            email carries a working unsubscribe link.
 *   'notice' information people need because they belong to BOZ (a meeting, a
 *            membership matter). Goes to approved members, agents and partners.
 *
 * Sending happens in the background, in small batches with a daily limit. The
 * same Resend account also sends login codes and receipts, and those must keep
 * working on the day of a big mailing.
 *
 * Storage (kv):
 *   boz:mail:contact:<email>   consent record of one person
 *   boz:mail:contacts          index of those emails
 *   boz:mail:campaign:<id>     one campaign, with its queue while it is being sent
 *   boz:mail:campaigns         index of campaigns, newest first
 *   boz:mail:settings, boz:mail:day
 */

import { randomBytes } from 'crypto';
import { kv } from './db.js';
import * as registrations from './registrations.js';

const API = () => process.env.RESEND_API_URL || 'https://api.resend.com';
const SITE = () => (process.env.SITE_URL || 'https://www.bozplans.org').replace(/\/$/, '');
const FROM = () => {
  const address = process.env.EMAIL_FROM_ADDRESS || 'no-reply@bozplans.org';
  return address.includes('<') ? address : `${process.env.EMAIL_FROM_NAME || 'Build One Zambia'} <${address}>`;
};
const BATCH = 50;
const DEFAULT_DAILY_LIMIT = 80; // Resend's free plan allows 100 a day; the rest is for codes and receipts
const MAX_TRIES = 5;

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const token = () => randomBytes(24).toString('base64url');
const str = (v, max) => String(v ?? '').trim().slice(0, max);
export const cleanEmail = (v) => { const e = str(v, 254).toLowerCase(); return /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(e) ? e : ''; };
const connected = () => !!process.env.RESEND_API_KEY;

// ─── Consent records ─────────────────────────────────────────────────────────

const contactKey = (email) => `boz:mail:contact:${email}`;
const getContact = (email) => kv.get(contactKey(email));
const contactIndex = () => kv.get('boz:mail:contacts') || [];
function saveContact(c) {
  kv.set(contactKey(c.email), { ...c, updatedAt: now() });
  const index = contactIndex();
  if (!index.includes(c.email)) kv.set('boz:mail:contacts', [...index, c.email]);
}
const listContacts = () => contactIndex().map(getContact).filter(Boolean);
const byToken = (t) => (typeof t === 'string' && t.length >= 20 ? listContacts().find(c => c.token === t) : null);

/** Someone agreed to campaign news (a ticked box, or a link they clicked). */
export function subscribe({ email, name, province, source }) {
  const e = cleanEmail(email);
  if (!e) return null;
  const old = getContact(e);
  const c = { ...old, email: e, name: str(name, 120) || old?.name || '', province: str(province, 60) || old?.province || '', token: old?.token || token(), status: 'subscribed', source: str(source, 60), consentAt: now(), unsubscribedAt: null };
  saveContact(c);
  return c;
}

/** The box on a registration form. Someone who unsubscribed before must confirm by email first. */
export async function subscribeFromForm({ email, name, province }) {
  if (getContact(cleanEmail(email))?.status === 'unsubscribed') return requestSubscription({ email, name });
  subscribe({ email, name, province, source: 'registration form' });
}

/** Sign-up form: nothing is sent to the address until its owner clicks the link. */
export async function requestSubscription({ email, name }) {
  const e = cleanEmail(email);
  if (!e) throw new Error('Please enter a valid email address.');
  if (!connected()) throw new Error('Email sign-up is not available right now. Please try again later.');
  const old = getContact(e);
  if (old?.status === 'subscribed') return; // same answer either way, so nobody can test who is on the list
  const c = { ...old, email: e, name: str(name, 120) || old?.name || '', token: old?.token || token(), status: old?.status === 'unsubscribed' ? 'unsubscribed' : 'pending', source: 'website sign-up', requestedAt: now() };
  saveContact(c);
  const link = `${SITE()}/email?confirm=${c.token}`;
  await post('/emails', {
    from: FROM(), to: [e], reply_to: 'info@bozplans.org', subject: 'Please confirm: news from Build One Zambia',
    html: layout({ body: `<p>Hello ${esc(firstName(c.name))},</p><p>Someone, we hope you, asked for news from Build One Zambia at this address. Please press the button to confirm.</p>${button('Yes, send me news', link)}<p>If this was not you, ignore this email. We will not write to you again.</p>`, footer: '' }),
  });
}
export function confirmSubscription(t) {
  const c = byToken(t);
  return c ? !!subscribe({ ...c, source: c.source || 'website sign-up' }) : false;
}
export function unsubscribe(t) {
  const c = byToken(t);
  if (!c) return false;
  if (c.status !== 'unsubscribed') saveContact({ ...c, status: 'unsubscribed', unsubscribedAt: now() });
  return true;
}

/** Office adds people who agreed on paper or in person. Never brings back someone who unsubscribed. */
export function addSubscribers(text, { how, by }) {
  const out = { added: 0, already: 0, unsubscribed: 0, invalid: [] };
  const lines = String(text || '').split(/[\n;]+/).map(l => l.trim()).filter(Boolean).slice(0, 2000);
  for (const line of lines) {
    const found = line.match(/[^\s@<>,"]+@[^\s@<>,"]+\.[a-z]{2,}/i);
    const email = cleanEmail(found?.[0]);
    if (!email) { out.invalid.push(line.slice(0, 80)); continue; }
    const old = getContact(email);
    if (old?.status === 'unsubscribed') { out.unsubscribed++; continue; }
    if (old?.status === 'subscribed') { out.already++; continue; }
    subscribe({ email, name: line.replace(found[0], '').replace(/[<>,"]/g, ' ').trim(), source: `added by ${by}: ${str(how, 40)}` });
    out.added++;
  }
  return out;
}
export function listSubscribers({ search = '', status = '' } = {}) {
  const q = search.toLowerCase();
  const all = listContacts();
  const rows = all.filter(c => (!status || c.status === status) && (!q || `${c.email} ${c.name}`.toLowerCase().includes(q)))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return { total: rows.length, subscribers: rows.slice(0, 200).map(({ token: _t, ...c }) => c) };
}
export function removeSubscriber(email) {
  const c = getContact(cleanEmail(email));
  if (!c) return false;
  saveContact({ ...c, status: 'unsubscribed', unsubscribedAt: now() });
  return true;
}

// ─── Who receives it ─────────────────────────────────────────────────────────

const GROUPS = {
  members: { label: 'Members', list: () => registrations.listMembers() },
  agents: { label: 'Polling agents and managers', list: () => registrations.listAgents() },
  cooperatives: { label: 'Cooperatives', list: () => registrations.listCoops() },
  chambers: { label: 'Chambers of commerce', list: () => registrations.listChambers() },
  interns: { label: 'Interns', list: () => registrations.listInterns() },
  intlParties: { label: 'International parties', list: () => registrations.listIntlParties() },
};
const personName = (r) => str(r.fullName || r.name || `${r.firstName || ''} ${r.lastName || ''}`.trim() || r.contactPerson, 120);
const sameText = (a, b) => str(a, 60).toLowerCase().replace(/[^a-z]/g, '') === str(b, 60).toLowerCase().replace(/[^a-z]/g, '');

export function recipientsFor({ kind, groups = [], province = '' }) {
  const people = new Map();
  const add = (email, name, where) => {
    const e = cleanEmail(email);
    if (e && !people.has(e) && (!province || sameText(where, province))) people.set(e, { email: e, name });
  };
  if (kind === 'news') {
    for (const c of listContacts()) if (c.status === 'subscribed') add(c.email, c.name, c.province);
  } else {
    for (const g of groups) for (const r of GROUPS[g]?.list() || []) if (r.status === 'approved') add(r.email || r.contactEmail, personName(r), r.province);
  }
  return [...people.values()];
}

// ─── What it looks like ──────────────────────────────────────────────────────

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const firstName = (name) => str(name, 120).replace(/^(mr|mrs|ms|dr|hon)\.?\s+/i, '').split(/\s+/)[0] || 'friend';
const personal = (text, name) => String(text || '').replace(/\{name\}/gi, firstName(name));
const safeUrl = (u) => (/^https:\/\/[^\s"<>]+$/i.test(str(u, 500)) ? str(u, 500) : '');
const button = (label, url) => `<p style="margin:26px 0"><a href="${esc(url)}" style="display:inline-block;background:#DC2626;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:8px">${esc(label)}</a></p>`;

/** Plain writing to HTML: blank line = paragraph, "- " = list, **bold**, web addresses become links. */
function formatBody(text) {
  const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/https?:\/\/[^\s<]+[^\s<.,)]/g, u => `<a href="${u}" style="color:#007F3D">${u}</a>`);
  return String(text || '').replace(/\r/g, '').split(/\n{2,}/).map(block => {
    const lines = block.split('\n').filter(l => l.trim());
    if (!lines.length) return '';
    if (lines.every(l => /^\s*[-*•]\s+/.test(l))) return `<ul style="margin:0 0 16px;padding-left:22px">${lines.map(l => `<li style="margin-bottom:6px">${inline(l.replace(/^\s*[-*•]\s+/, ''))}</li>`).join('')}</ul>`;
    return `<p style="margin:0 0 16px">${lines.map(inline).join('<br>')}</p>`;
  }).join('');
}

function layout({ heading = '', image = '', body, footer }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#eef5f0;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#007F3D;padding:16px 24px;color:#ffffff;font-size:18px;font-weight:bold"><img src="${SITE()}/logo-boz.png" width="44" height="44" alt="" style="vertical-align:middle;border-radius:22px;margin-right:12px;background:#ffffff">Build One Zambia</td></tr>
${image ? `<tr><td><img src="${esc(image)}" width="600" alt="" style="display:block;width:100%;height:auto"></td></tr>` : ''}
<tr><td style="padding:28px 24px 14px;font-size:16px;line-height:1.6">${heading ? `<h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#111827">${esc(heading)}</h1>` : ''}${body}</td></tr>
<tr><td style="padding:18px 24px 24px;border-top:1px solid #e5e7eb;font-size:13px;line-height:1.6;color:#4b5563">${footer}<p style="margin:8px 0 0">Build One Zambia, Plot 3456, Independence Avenue, Lusaka, Zambia. <a href="mailto:info@bozplans.org" style="color:#007F3D">info@bozplans.org</a></p></td></tr>
</table></td></tr></table></body></html>`;
}

/** The finished email for one person. */
export function render(c, person, unsubToken = '') {
  const name = person?.name || '';
  const link = safeUrl(c.buttonUrl);
  const unsub = `${SITE()}/email?unsubscribe=${unsubToken}`;
  const footer = c.kind === 'news'
    ? `<p style="margin:0">You receive this because you agreed to get news from Build One Zambia. <a href="${unsub}" style="color:#007F3D">Unsubscribe</a> · <a href="${SITE()}/privacy" style="color:#007F3D">Privacy Policy</a></p>`
    : `<p style="margin:0">You receive this notice because of your membership or role in Build One Zambia. <a href="${SITE()}/privacy" style="color:#007F3D">Privacy Policy</a></p>`;
  const text = `${c.heading ? personal(c.heading, name) + '\n\n' : ''}${personal(c.body, name).replace(/\*\*/g, '')}${c.buttonLabel && link ? `\n\n${c.buttonLabel}: ${link}` : ''}\n\nBuild One Zambia, Lusaka, Zambia. info@bozplans.org${c.kind === 'news' ? `\nUnsubscribe: ${unsub}` : ''}`;
  return {
    subject: personal(c.subject, name),
    html: layout({ heading: personal(c.heading, name), image: safeUrl(c.imageUrl), body: formatBody(personal(c.body, name)) + (c.buttonLabel && link ? button(c.buttonLabel, link) : ''), footer }),
    text,
  };
}

// ─── Campaigns ───────────────────────────────────────────────────────────────

const campaignKey = (id) => `boz:mail:campaign:${id}`;
const campaignIndex = () => kv.get('boz:mail:campaigns') || [];
const save = (c) => { const u = { ...c, updatedAt: now() }; kv.set(campaignKey(c.id), u); return u; };
const get = (id) => kv.get(campaignKey(id));
/** What the dashboard sees: everything but the list of addresses still to go. */
const view = (c) => { const { queue, ...rest } = c; return { ...rest, failed: (c.failed || []).slice(0, 50), failedCount: (c.failed || []).length }; };

export const listCampaigns = () => campaignIndex().map(get).filter(Boolean).map(view);

export function saveCampaign(id, input, by) {
  const old = id ? get(id) : null;
  if (id && !old) throw new Error('This email no longer exists.');
  if (old && old.status !== 'draft') throw new Error('This email has already been sent or is being sent, so it cannot be changed. Make a copy instead.');
  const badLink = [['buttonUrl', 'The button link'], ['imageUrl', 'The picture link']].find(([k]) => str(input[k], 500) && !safeUrl(input[k]));
  if (badLink) throw new Error(`${badLink[1]} must be a full address that starts with https://`);
  const c = {
    ...(old || { id: `mail-${Date.now().toString(36)}${randomBytes(3).toString('hex')}`, status: 'draft', createdAt: now(), createdBy: by }),
    kind: input.kind === 'notice' ? 'notice' : 'news',
    groups: (Array.isArray(input.groups) ? input.groups : []).filter(g => GROUPS[g]),
    province: str(input.province, 60),
    subject: str(input.subject, 150).replace(/[\r\n]+/g, ' '), heading: str(input.heading, 200), body: String(input.body ?? '').slice(0, 20000),
    buttonLabel: str(input.buttonLabel, 60), buttonUrl: safeUrl(input.buttonUrl), imageUrl: safeUrl(input.imageUrl),
  };
  if (!old) kv.set('boz:mail:campaigns', [c.id, ...campaignIndex()]);
  return view(save(c));
}
export function deleteCampaign(id) {
  const c = get(id);
  if (!c) return false;
  if (c.status !== 'draft') throw new Error('Only drafts can be deleted. Sent emails stay as a record.');
  kv.del(campaignKey(id));
  kv.set('boz:mail:campaigns', campaignIndex().filter(x => x !== id));
  return true;
}

export async function sendTest(id, to) {
  const c = get(id); const e = cleanEmail(to);
  if (!c) throw new Error('This email no longer exists.');
  if (!e) throw new Error('Please enter a valid email address for the test.');
  if (!connected()) throw new Error('Email is not connected yet. See Email Settings.');
  if (!c.subject || !c.body.trim()) throw new Error('Please write a subject and a message first.');
  const m = render(c, { name: 'Friend' }, 'test');
  const r = await post('/emails', { from: FROM(), to: [e], reply_to: 'info@bozplans.org', ...m, subject: `[TEST] ${m.subject}` });
  if (!r.ok) throw new Error(r.message);
  countSent(1);
}

/** Start sending, now or later. `expected` is the number the person saw and agreed to. */
export function startCampaign(id, { expected, scheduledAt, confirmNotice }, by) {
  const c = get(id);
  if (!c) throw new Error('This email no longer exists.');
  if (c.status !== 'draft') throw new Error('This email has already been sent or is being sent.');
  if (!connected()) throw new Error('Email is not connected yet. See Email Settings.');
  if (!c.subject || !c.body.trim()) throw new Error('Please write a subject and a message first.');
  if (c.kind === 'notice' && !confirmNotice) throw new Error('Please confirm that this notice is not campaign news.');
  const queue = recipientsFor(c);
  if (!queue.length) throw new Error('There is nobody to send this to yet.');
  if (queue.length !== Number(expected)) throw new Error(`The number of people has changed to ${queue.length}. Please check and send again.`);
  let at = null;
  if (scheduledAt) {
    at = new Date(scheduledAt);
    if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() - 60_000) throw new Error('Please choose a time in the future.');
    at = at.toISOString();
  }
  return view(save({ ...c, status: 'sending', queue, total: queue.length, cursor: 0, batchNo: 0, sent: 0, skipped: 0, failed: [], tries: 0, note: '', scheduledAt: at, startedAt: now(), startedBy: by, notBefore: at }));
}
export function stopCampaign(id) {
  const c = get(id);
  if (!c || !['sending', 'paused'].includes(c.status)) throw new Error('This email is not being sent.');
  return view(save({ ...c, status: 'stopped', queue: [], finishedAt: now(), note: 'Stopped by the office. Nobody else will receive it.' }));
}
export function resumeCampaign(id) {
  const c = get(id);
  if (!c || c.status !== 'paused') throw new Error('This email is not paused.');
  return view(save({ ...c, status: 'sending', tries: 0, note: '', notBefore: null }));
}

// ─── Sending ─────────────────────────────────────────────────────────────────

const settings = () => ({ dailyLimit: DEFAULT_DAILY_LIMIT, ...(kv.get('boz:mail:settings') || {}) });
export function setDailyLimit(n) {
  const v = Number(n);
  if (!Number.isInteger(v) || v < 1 || v > 100_000) throw new Error('Please enter a whole number from 1 to 100,000.');
  kv.set('boz:mail:settings', { ...settings(), dailyLimit: v });
  return v;
}
const sentToday = () => { const d = kv.get('boz:mail:day'); return d?.date === today() ? d.count : 0; };
const countSent = (n) => kv.set('boz:mail:day', { date: today(), count: sentToday() + n });

async function post(path, body, headers = {}) {
  try {
    const r = await fetch(`${API()}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data, name: data?.name || '', message: data?.message || `The email service answered with error ${r.status}.` };
  } catch (e) {
    return { ok: false, status: 0, data: {}, name: 'network', message: `The email service could not be reached (${e.message}).` };
  }
}

/** A short message to the office, for example when a post could not be published. Never throws. */
export async function alertOffice(subject, text) {
  if (!connected()) return;
  const to = process.env.ADMIN_EMAIL || 'info@bozplans.org';
  const r = await post('/emails', { from: FROM(), to: [to], subject, html: layout({ heading: subject, body: formatBody(text), footer: '' }), text });
  if (!r.ok) console.warn('[mail] alert not sent:', r.message);
}

const tomorrow = () => new Date(Date.parse(`${today()}T00:10:00Z`) + 86_400_000).toISOString();
const inMinutes = (m) => new Date(Date.now() + m * 60_000).toISOString();

/** Send the next batch of one campaign. Returns the campaign as it now stands. */
async function sendBatch(c) {
  const room = settings().dailyLimit - sentToday();
  if (room <= 0) return save({ ...c, notBefore: tomorrow(), note: 'The daily limit is reached. The rest will go out tomorrow.' });

  // The size is saved before sending. If the server restarts half way, the same
  // batch is sent again with the same key, and Resend ignores the repeat.
  const size = c.batchSize || Math.min(BATCH, room, c.queue.length - c.cursor);
  if (!c.batchSize) c = save({ ...c, batchSize: size });
  const slice = c.queue.slice(c.cursor, c.cursor + size);
  const people = c.kind === 'news' ? slice.filter(p => getContact(p.email)?.status === 'subscribed') : slice;

  const next = (extra) => {
    const latest = get(c.id); // it may have been stopped while we were sending
    const cursor = c.cursor + size;
    const done = latest.status === 'stopped' ? {} : cursor >= c.queue.length ? { status: 'sent', finishedAt: now(), queue: [], note: '' } : { note: '', notBefore: null };
    return save({ ...latest, cursor, batchNo: c.batchNo + 1, batchSize: 0, tries: 0, skipped: c.skipped + (slice.length - people.length), ...done, ...extra });
  };
  if (!people.length) return next({});

  const emails = people.map(p => {
    const t = c.kind === 'news' ? getContact(p.email).token : '';
    return {
      from: FROM(), to: [p.email], reply_to: 'info@bozplans.org', ...render(c, p, t),
      ...(t ? { headers: { 'List-Unsubscribe': `<${SITE()}/make-server-8fca9621/mail/unsubscribe/${t}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}),
    };
  });
  const r = await post('/emails/batch', emails, { 'Idempotency-Key': `${c.id}-${c.batchNo}`, 'x-batch-validation': 'permissive' });

  if (r.ok || r.status === 409) { // 409: this batch already went out before a restart
    const bad = (r.ok && Array.isArray(r.data.errors) ? r.data.errors : []).map(e => ({ email: people[e.index]?.email || '', error: str(e.message, 200) }));
    countSent(people.length - bad.length);
    return next({ sent: c.sent + people.length - bad.length, failed: [...c.failed, ...bad] });
  }
  const latest = get(c.id);
  if (latest.status !== 'sending') return latest;
  if (r.name === 'daily_quota_exceeded') return save({ ...latest, notBefore: tomorrow(), note: 'Resend says today\'s email allowance is used up. The rest will go out tomorrow.' });
  if (r.status === 429 && r.name !== 'monthly_quota_exceeded') return save({ ...latest, notBefore: inMinutes(1) });
  const tries = (c.tries || 0) + 1;
  if ((r.status === 0 || r.status >= 500) && tries < MAX_TRIES) return save({ ...latest, tries, notBefore: inMinutes(tries * 2), note: `${r.message} Trying again soon.` });
  return save({ ...latest, status: 'paused', note: `Paused: ${r.message}` });
}

let busy = false;
/** One round: give every campaign that is due its next batch. */
export async function tick() {
  if (busy || !connected()) return;
  busy = true;
  try {
    for (const id of campaignIndex()) {
      const c = get(id);
      if (c?.status === 'sending' && (!c.notBefore || c.notBefore <= now())) await sendBatch(c);
    }
  } catch (e) { console.error('[mail] sending failed:', e.message); }
  finally { busy = false; }
}
export function startMailer() { setInterval(tick, 5000).unref(); }

export function overview() {
  const contacts = listContacts();
  const count = (s) => contacts.filter(c => c.status === s).length;
  return {
    connected: connected(), from: FROM(), dailyLimit: settings().dailyLimit, sentToday: sentToday(),
    subscribers: count('subscribed'), waitingToConfirm: count('pending'), unsubscribed: count('unsubscribed'),
    groups: Object.entries(GROUPS).map(([id, g]) => ({ id, label: g.label, count: recipientsFor({ kind: 'notice', groups: [id] }).length })),
  };
}
