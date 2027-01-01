/**
 * The assistant on the website: membership applications and customer service.
 *
 * This is the job the party wanted WhatsApp to do. WhatsApp's own rules do not
 * let political parties use the WhatsApp Business Platform, so it runs on the
 * party's website instead. It only answers people who open it themselves, it
 * says that it is automatic, and a person can always take over.
 */
import { randomBytes } from 'crypto';
import QRCode from 'qrcode';
import { kv } from './db.js';
import * as registrations from './registrations.js';
import * as shop from './shop.js';
import * as campaigns from './campaigns.js';
import * as facts from './social/facts.js';
import * as ai from './social/ai.js';
import { siteUrl } from './social/media.js';
import { catalogue } from './stock.js';
import { loadGeography } from './geography.js';

const KEY = (id) => `boz:chat:${id}`;
const index = () => kv.get('boz:chat:index') || [];
const now = () => new Date().toISOString();
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const KEEP_DAYS = 90;
const CONSENT_VERSION = '2026-12';

export const get = (id) => kv.get(KEY(id));
const put = (c) => { const u = { ...c, updatedAt: now() }; kv.set(KEY(c.id), u); return u; };
const byToken = (t) => (typeof t === 'string' && t.length > 30 ? index().map(get).find(c => c?.token === t) : null);
/** What the visitor's browser may see. */
const publicView = (c) => ({ token: c.token, status: c.status, messages: c.messages.map(({ by, ...m }) => m) });
const say = (c, text, extra = {}) => ({ ...c, messages: [...c.messages, { id: randomBytes(4).toString('hex'), from: 'assistant', at: now(), text, ...extra }].slice(-200) });

const MENU = ['Join the party', 'My application', 'Shop and prices', 'Track my order', 'Events', 'Our policies', 'Contact details', 'Talk to a person'];
const MORE = { options: ['Main menu', 'Talk to a person'] };
const menu = (c, text = 'What can I help you with?') => say({ ...c, flow: null }, text, { options: MENU });

/** join: opened from the registration page, so it starts with the application. from: where the link was shared. */
export function start({ join: joining = false, from = '' } = {}) {
  const c = { id: `chat-${Date.now().toString(36)}${randomBytes(3).toString('hex')}`, token: randomBytes(32).toString('base64url'), status: 'bot', flow: null, messages: [], createdAt: now(), topics: joining ? ['membership'] : [], from: from === 'whatsapp' ? 'whatsapp' : '' };
  const s = put(joining
    ? askJoin(say(c, 'Hello, and welcome to Build One Zambia. I am an automatic assistant, not a person. I will help you to apply for membership. It takes about two minutes.'), 0, {})
    : menu(c, 'Hello, and welcome to Build One Zambia. I am an automatic assistant, not a person. What can I help you with?'));
  kv.set('boz:chat:index', [s.id, ...index()]);
  return publicView(s);
}
export const read = (token) => { const c = byToken(token); return c ? publicView(c) : null; };

// ─── Membership application ──────────────────────────────────────────────────

const geo = () => loadGeography('zambia-2026');
const child = (node, name) => node.children.find(n => n.name.toLowerCase() === String(name).toLowerCase());
function place(d) {
  let n = geo().root;
  for (const k of ['province', 'district', 'constituency', 'ward']) { if (!d[k]) break; n = child(n, d[k]) || n; }
  return n;
}
/** 097…, 26097… and +26097… are the same number. Numbers from other countries keep their code. */
export function phoneOf(text) {
  let n = String(text || '').replace(/[^\d+]/g, '');
  if (n.startsWith('00')) n = `+${n.slice(2)}`;
  if (/^0[79]\d{8}$/.test(n)) return `+260${n.slice(1)}`;
  if (/^260[79]\d{8}$/.test(n)) return `+${n}`;
  return /^\+[1-9]\d{8,14}$/.test(n) ? n : '';
}
const phoneOfMember = (m) => phoneOf(m.phone || m.cellNumber);
const memberByPhone = (phone) => registrations.listMembers().find(m => m.status !== 'rejected' && phoneOfMember(m) === phone);
const memberByRef = (ref) => registrations.listMembers().find(m => [m.applicationRef, m.membershipNumber].some(x => x && x.toUpperCase() === ref.toUpperCase()));

const choose = (level) => ({
  ask: (d) => ({ text: `Which ${level} are you in?`, options: place(d).children.map(n => n.name) }),
  take: (t, d) => { const n = child(place(d), t); return n ? { [level]: n.name } : `Please choose your ${level} from the list.`; },
});
const yes = (t) => /^(yes|i agree|i confirm|send|y)\b/i.test(t);
const JOIN = [
  { key: 'consent', ask: () => ({ text: `To join you must be 18 or older. I will ask for your name, phone number and home area. The party office uses them to review your application and to manage your membership, and for nothing else. Your political membership is sensitive information, so we need your clear permission. You can ask us to correct or delete it at any time. Our Privacy Policy: ${siteUrl()}/privacy\n\nDo you agree that we use your details for this?`, options: ['Yes, I agree', 'No, stop'] }), take: (t) => (yes(t) ? { consentAt: now() } : null) },
  { key: 'fullName', ask: () => ({ text: 'Thank you. What is your full name, as on your NRC? Please do not send your NRC number here.' }), take: (t) => (/^[\p{L}][\p{L}'’.\- ]+ [\p{L}'’.\- ]*[\p{L}]$/u.test(t) && t.length <= 80 ? { fullName: t } : 'Please write your first name and surname.') },
  {
    key: 'phone', ask: () => ({ text: 'What is your phone number? For example 0971234567.' }),
    take: (t) => { const phone = phoneOf(t); if (!phone) return 'That does not look like a phone number. Please try again, for example 0971234567.'; return memberByPhone(phone) ? { duplicate: true } : { phone }; },
  },
  {
    key: 'whatsapp', ask: () => ({ text: 'May the party office write to you on WhatsApp on this number about your application? A person writes, not a machine. You can still join if you say no.', options: ['Yes, on WhatsApp', 'No WhatsApp please'] }),
    take: (t) => (/^y/i.test(t) ? { whatsappConsentAt: now() } : /^n/i.test(t) ? { whatsappConsentAt: null } : 'Please choose yes or no.'),
  },
  { key: 'province', ...choose('province') }, { key: 'district', ...choose('district') }, { key: 'constituency', ...choose('constituency') }, { key: 'ward', ...choose('ward') },
  { key: 'eligible', ask: () => ({ text: 'Do you confirm that you are 18 or older and that you want to join by your own choice?', options: ['Yes, I confirm', 'No, stop'] }), take: (t) => (yes(t) ? { eligibleAt: now() } : null) },
  { key: 'send', ask: (d) => ({ text: `Please check your application:\n\nName: ${d.fullName}\nPhone: ${d.phone}\nWhatsApp messages: ${d.whatsappConsentAt ? 'yes' : 'no'}\nProvince: ${d.province}\nDistrict: ${d.district}\nConstituency: ${d.constituency}\nWard: ${d.ward}\n\nShall I send it?`, options: ['Send my application', 'Start again', 'No, stop'] }), take: (t) => (/^start again/i.test(t) ? 'again' : yes(t) ? { ok: true } : null) },
];
const askJoin = (c, step, data) => { const q = JOIN[step].ask(data); return say({ ...c, flow: { name: 'join', step, data } }, q.text, q.options ? { options: q.options } : {}); };

async function join(c, text, notify) {
  const { step, data } = c.flow;
  const got = JOIN[step].take(text, data);
  if (got === null) return menu({ ...c, flow: null }, 'No problem. Nothing was sent and your answers were not kept. What else can I help with?');
  if (got === 'again') return askJoin(c, 1, { consentAt: data.consentAt });
  if (typeof got === 'string') { const q = JOIN[step].ask(data); return say(c, got, q.options ? { options: q.options } : {}); }
  if (got.duplicate) return say({ ...c, flow: null }, 'There is already an application or a membership with this phone number. Use "My application" with your reference number to see where it is, or talk to a person if you need help.', { options: ['My application', 'Talk to a person', 'Main menu'] });
  const d = { ...data, ...got };
  if (step < JOIN.length - 1) return askJoin(c, step + 1, d);
  if (memberByPhone(d.phone)) return menu(c, 'This phone number already has an application.');
  const applicationRef = `BOZ-APP-${randomBytes(4).toString('hex').toUpperCase()}`;
  const [firstName, ...rest] = d.fullName.split(' ');
  const reg = await registrations.registerMember({
    fullName: d.fullName, firstName, lastName: rest.join(' '), phone: d.phone, province: d.province, district: d.district, constituency: d.constituency, ward: d.ward,
    applicationRef, source: c.from === 'whatsapp' ? 'WhatsApp link' : 'website assistant', whatsappConsentAt: d.whatsappConsentAt || null, consentAt: d.consentAt, consentVersion: CONSENT_VERSION, eligibilityConfirmedAt: d.eligibleAt,
  });
  notify?.(reg);
  return say({ ...c, flow: null, applicationId: reg.id }, `Your application has been sent. Your reference number is ${applicationRef}. Please write it down.\n\nThe party office will review it. You can come back at any time and choose "My application" to see the answer. The office may ask to see your NRC in person or through a secure form, never in this chat.`, { ...MORE, link: { label: 'Invite a friend on WhatsApp', url: `https://wa.me/?text=${encodeURIComponent(INVITE())}` } });
}

// ─── WhatsApp ────────────────────────────────────────────────────────────────
// WhatsApp does not let a political party run an automatic service there, and
// may ban a party's number for automatic messages or messages without permission.
// So people share a link to the registration on this website, and everything
// written on WhatsApp is written and sent by a person.

export const joinLink = () => `${siteUrl()}/join?from=whatsapp`;
const INVITE = () => `Join Build One Zambia, a Zambian political party. Apply for membership in about two minutes: ${joinLink()}`;
// The office answers on the same number that stands on the contact page. An admin can change or remove it.
const WA = 'boz:whatsapp:number', OFFICE = '+260571224074';
export const whatsappNumber = () => kv.get(WA) ?? OFFICE;
export function setWhatsappNumber(text) {
  if (!str(text, 30)) { kv.set(WA, ''); return ''; }
  const n = phoneOf(text);
  if (!n) throw new Error('Please write the whole number with the country code, for example +260971234567.');
  kv.set(WA, n);
  return n;
}
export async function whatsappKit() {
  const members = registrations.listMembers().filter(m => m.source === 'WhatsApp link');
  return { number: whatsappNumber(), link: joinLink(), invite: INVITE(), qr: await QRCode.toDataURL(joinLink(), { width: 900, margin: 2, color: { dark: '#007F3D', light: '#FFFFFF' } }), applications: members.length, approved: members.filter(m => m.status === 'approved').length };
}

// ─── Questions about an application or an order ──────────────────────────────

const LOOKUP = {
  application: {
    first: 'What is your reference number (BOZ-APP-...) or membership number?', second: 'And the phone number you applied with?',
    find: (ref, contact) => { const m = memberByRef(ref); return m && phoneOf(contact) && phoneOfMember(m) === phoneOf(contact) ? m : null; },
    tell: (c, m) => (m.status === 'approved' && m.membershipNumber
      ? say(c, `Good news, ${m.firstName || m.fullName}. Your membership is approved. Your membership number is ${m.membershipNumber}. You can download your digital membership card here. The link works for 30 minutes.`, { ...MORE, link: { label: 'Download my card', url: `${siteUrl()}/make-server-8fca9621/assistant/card/${cardToken(m.id)}` } })
      : say(c, m.status === 'rejected' ? 'This application was not approved. You can talk to a person to ask why.' : `Your application of ${m.createdAt.slice(0, 10)} is with the party office and is still being reviewed.`, MORE)),
  },
  order: {
    first: 'What is your order number? It is in your confirmation email.', second: 'And the email address or phone number you used for the order?',
    find: (ref, contact) => { const o = shop.getOrder(ref.trim()); const e = contact.trim().toLowerCase(), p = phoneOf(contact); return o && ((e && (o.customerEmail || '').toLowerCase() === e) || (p && phoneOf(o.customerPhone) === p)) ? o : null; },
    tell: (c, o) => say(c, `Order ${o.id}: ${{ pending: 'we are waiting for your payment', paid: 'paid, and we are preparing it', processing: 'paid, and we are preparing it', shipped: 'on its way to you', delivered: 'delivered', cancelled: 'cancelled' }[o.status] || o.status}. Total K${o.total}. ${['paid', 'processing', 'shipped', 'delivered'].includes(o.status) ? 'We have received your payment.' : 'We have not received a payment for it.'}`, MORE),
  },
};
const cards = new Map();
function cardToken(memberId) {
  for (const [k, v] of cards) if (v.until < Date.now()) cards.delete(k);
  const t = randomBytes(24).toString('base64url');
  cards.set(t, { memberId, until: Date.now() + 1_800_000 });
  return t;
}
export const memberForCard = (t) => { const c = cards.get(t); return c && c.until > Date.now() ? registrations.getMember(c.memberId) : null; };

function lookup(c, text) {
  const L = LOOKUP[c.flow.name];
  if (!c.flow.ref) return say({ ...c, flow: { ...c.flow, ref: str(text, 60) } }, L.second);
  const found = L.find(c.flow.ref, str(text, 120));
  if (found) return L.tell({ ...c, flow: null, misses: 0 }, found);
  const misses = (c.misses || 0) + 1;
  return say({ ...c, flow: null, misses }, 'I could not find anything with those two details together. Please check them and try again, or talk to a person.', { options: ['My application', 'Track my order', 'Talk to a person', 'Main menu'] });
}

// ─── Everything else ─────────────────────────────────────────────────────────

const toPerson = (c, why) => say({ ...c, status: 'waiting', flow: { name: 'person' }, waitingSince: now(), topics: [...new Set([...c.topics, 'person'])] }, why || 'I will pass this on to the party office. Please write your question, and leave a phone number or email address if you want an answer when this page is closed. The office answers during working hours.');

function topic(c, name) { return { ...c, topics: [...new Set([...c.topics, name])] }; }

async function respond(c, text, notify) {
  const t = text.toLowerCase();
  if (/^(main menu|menu|start over|hi|hello|cancel)$/.test(t)) return menu(c);
  if (/^talk to a person|\b(human|agent|real person|speak to someone)\b/.test(t)) return toPerson(c);
  if (c.flow?.name === 'join') return join(c, text, notify);
  if (LOOKUP[c.flow?.name]) {
    if ((c.misses || 0) >= 5) return toPerson(c, 'I could not find it after several tries. A person from the office can help you. Please write your question and how we can reach you.');
    return lookup(c, text);
  }
  if (/^join|become a member|membership application|how.*join|want to join/.test(t)) return askJoin(topic(c, 'membership'), 0, {});
  if (/^my application|application status|status of my/.test(t)) return say({ ...topic(c, 'application'), flow: { name: 'application' } }, LOOKUP.application.first);
  if (/^track my order|where is my order|my order|did you get my payment/.test(t)) return say({ ...topic(c, 'order'), flow: { name: 'order' } }, LOOKUP.order.first);
  if (/^shop and prices$/.test(t)) return say(topic(c, 'shop'), `Our shop has ${catalogue().length} products, from K${Math.min(...catalogue().map(p => p.price))}. Write the name of a product, for example "cap" or "chitenge", and I will tell you the price and whether it is available.`, { link: { label: 'Open the shop', url: `${siteUrl()}/shop` }, options: ['Main menu'] });
  if (/^events$|next event|upcoming event/.test(t)) {
    const list = facts.live().filter(f => f.category === 'event').slice(0, 4);
    return say(topic(c, 'events'), list.length ? list.map(f => f.text).join('\n\n') : 'There are no new public events on the calendar right now. New events are announced on our website.', { ...MORE, link: { label: 'Events page', url: `${siteUrl()}/about/events` } });
  }
  if (/^our policies$/.test(t)) return say(topic(c, 'policies'), 'Ask me about our plans for transport, agriculture, housing, mining or government. For example: "What is your plan for farmers?"', { link: { label: 'Read our plans', url: `${siteUrl()}/campaign` }, options: ['Main menu'] });
  if (/\bregistered\b.*\bparty\b|\bparty\b.*\bregistered\b|\b(boz|build one zambia)\b.*\bregistered\b|registered.*\b(boz|build one zambia)\b/.test(t)) return say(topic(c, 'party'), 'Yes. Build One Zambia (BOZ) is a registered political party in the Republic of Zambia. Any Zambian aged 18 or older can apply to join.', { ...MORE, link: { label: 'About the party', url: `${siteUrl()}/about` } });
  if (/^contact details$|phone number|email address|where is your office/.test(t)) return say(topic(c, 'contact'), facts.live().find(f => f.id === 'live-contact').text, MORE);

  const words = t.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['boz', 'the', 'and', 'how', 'much', 'price', 'campaign', 'have', 'you', 'for', 'are', 'what', 'your', 'set', 'pack'].includes(w)).map(w => w.replace(/s$/, ''));
  const products = words.length && words.length <= 6 ? catalogue().filter(p => words.some(w => p.name.toLowerCase().split(/[^a-z0-9]+/).some(x => x.replace(/s$/, '') === w))).slice(0, 5) : [];
  if (products.length) return say(topic(c, 'shop'), products.map(p => `${p.name}: K${p.price}, ${p.stock === 0 ? 'sold out' : p.stock === null ? 'available to order' : `${p.stock} in stock`}`).join('\n'), { ...MORE, link: { label: products.length === 1 ? 'See this product' : 'Open the shop', url: `${siteUrl()}/shop${products.length === 1 ? `?product=${products[0].slug}` : ''}` } });

  try {
    const a = await ai.answer(text, c.messages.slice(-4).map(m => ({ from: m.from, text: m.text.slice(0, 300) })));
    if (a) return say(topic(c, 'question'), a.text, { ...MORE, ai: true });
  } catch (e) { console.warn('[assistant]', e.message); }
  const best = facts.find(text, { limit: 1 })[0];
  if (best && !ai.ready()) return say(topic(c, 'question'), `${best.title}\n\n${best.text.slice(0, 700)}${best.text.length > 700 ? '...' : ''}`, { ...MORE, ...(best.url ? { link: { label: 'Read more', url: best.url } } : {}) });
  return say(topic(c, 'unanswered'), 'I do not have an approved answer to that, and I do not want to guess. Would you like a person from the office to answer?', MORE);
}

const working = new Set();
export async function visitorSays(token, input, notify) {
  const c = byToken(token);
  const text = str(input, 1000);
  if (!c || !text) return null;
  if (working.has(c.id)) throw new Error('Please wait for my answer first.');
  working.add(c.id);
  try {
    let s = put({ ...c, messages: [...c.messages, { id: randomBytes(4).toString('hex'), from: 'visitor', at: now(), text }].slice(-200) });
    if (s.status === 'closed') s = { ...s, status: 'bot', flow: null };
    if (s.status === 'waiting' || s.status === 'person') {
      if (/^main menu$/i.test(text) && s.status === 'waiting') return publicView(put(menu({ ...s, status: 'bot' })));
      const first = !s.toldOffice;
      s = put({ ...s, unread: true, toldOffice: true });
      if (first) {
        s = put(say(s, 'Thank you. The office has your message and will answer here. Keep this page open, or leave your phone number or email address.', { options: ['Main menu'] }));
        campaigns.alertOffice('Someone is waiting for an answer on the website', `"${text.slice(0, 300)}"\n\nOpen the dashboard, Admin Panel, Website Messages, to answer.`).catch(() => {});
      }
      return publicView(s);
    }
    return publicView(put(await respond(s, text, notify)));
  } finally { working.delete(c.id); }
}

// ─── The office side ─────────────────────────────────────────────────────────

export function list({ status = '', search = '' } = {}) {
  const q = search.toLowerCase();
  return index().map(get).filter(c => c && c.messages.some(m => m.from === 'visitor') && (!status || c.status === status) && (!q || c.messages.some(m => m.text.toLowerCase().includes(q))))
    .sort((a, b) => (b.status === 'waiting') - (a.status === 'waiting') || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 200)
    .map(({ token: _t, messages, flow: _f, ...c }) => ({ ...c, last: messages.at(-1)?.text.slice(0, 120), count: messages.length }));
}
export const open = (id) => { const c = get(id); if (!c) return null; const { token: _t, ...rest } = c; return rest; };
export function reply(id, text, by) {
  const c = get(id);
  if (!c || !str(text, 2000)) throw new Error('Please write an answer.');
  put({ ...c, status: 'person', unread: false, answeredBy: by, messages: [...c.messages, { id: randomBytes(4).toString('hex'), from: 'office', at: now(), text: String(text).trim().slice(0, 2000), by }] });
}
export function close(id) {
  const c = get(id);
  if (!c) throw new Error('This conversation no longer exists.');
  put(say({ ...c, status: 'closed', unread: false, toldOffice: false, flow: null }, 'This conversation is closed. Write again at any time if you need more help.', { options: ['Main menu'] }));
}
export function remove(id) { kv.del(KEY(id)); kv.set('boz:chat:index', index().filter(x => x !== id)); }

/** Conversations are deleted after 90 days. Empty ones after a day. */
export function cleanUp() {
  for (const id of index()) {
    const c = get(id), age = c ? (Date.now() - Date.parse(c.updatedAt)) / 86_400_000 : 999;
    if (age > KEEP_DAYS || (age > 1 && !c.messages.some(m => m.from === 'visitor'))) remove(id);
  }
}
export function stats(from, to) {
  const list = index().map(get).filter(c => c && c.createdAt >= from && c.createdAt < to && c.messages.some(m => m.from === 'visitor'));
  const topics = {};
  for (const c of list) for (const t of c.topics) topics[t] = (topics[t] || 0) + 1;
  return { conversations: list.length, waiting: list.filter(c => c.status === 'waiting').length, applications: list.filter(c => c.applicationId).length, topics };
}
