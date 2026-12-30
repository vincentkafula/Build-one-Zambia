/**
 * Reports. Totals only: nothing here says who a person is, what they think or
 * how they might vote.
 */
import { kv } from './db.js';
import * as registrations from './registrations.js';
import * as shop from './shop.js';
import * as assistant from './assistant.js';
import * as posts from './social/posts.js';
import { catalogue } from './stock.js';

// ─── Page visits: a number per page and day. No address, no cookie, no person. ───
const waiting = {};
const PAGE = /^\/[a-z0-9\-/]{0,60}$/;
export function countVisit(path) {
  const p = String(path || '').toLowerCase().replace(/\/$/, '') || '/';
  if (!PAGE.test(p) || /^\/(dashboard|admin|verify|payment|login|email)/.test(p)) return;
  waiting[p] = (waiting[p] || 0) + 1;
}
export function saveVisits() {
  const entries = Object.entries(waiting);
  if (!entries.length) return;
  const key = `boz:visits:${new Date().toISOString().slice(0, 10)}`, day = { ...(kv.get(key) || {}) };
  for (const [p, n] of entries) { if (p in day || Object.keys(day).length < 300) day[p] = (day[p] || 0) + n; delete waiting[p]; }
  kv.set(key, day);
}

const PAID = ['paid', 'processing', 'shipped', 'delivered'];
const sum = (list, f) => list.reduce((n, x) => n + (Number(f(x)) || 0), 0);

export function build(from, to) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new Error('Please choose a start and an end date.');
  const end = new Date(Date.parse(`${to}T00:00:00Z`) + 86_400_000).toISOString();
  const start = `${from}T00:00:00.000Z`;
  const within = (d) => d && d >= start && d < end;
  if ((Date.parse(end) - Date.parse(start)) / 86_400_000 > 732) throw new Error('Please choose at most two years.');
  saveVisits();
  const days = [], pages = {};
  for (let t = Date.parse(start); t < Date.parse(end); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10), d = kv.get(`boz:visits:${date}`) || {};
    for (const [p, n] of Object.entries(d)) pages[p] = (pages[p] || 0) + n;
    days.push({ date, visits: sum(Object.values(d), x => x), sales: 0, applications: 0 });
  }
  const dayOf = Object.fromEntries(days.map(d => [d.date, d]));

  const orders = shop.listOrders().filter(o => within(o.submittedAt)), paid = orders.filter(o => PAID.includes(o.status));
  const products = {};
  for (const o of paid) {
    dayOf[o.submittedAt.slice(0, 10)].sales += Number(o.total) || 0;
    for (const it of o.items || []) { const n = String(it.name).split(/ — | · /)[0]; const p = products[n] ||= { name: n, sold: 0, revenue: 0 }; p.sold += Number(it.qty) || 1; p.revenue += (Number(it.priceNum) || 0) * (Number(it.qty) || 1); }
  }
  const members = registrations.listMembers().filter(m => within(m.createdAt));
  const provinces = {};
  for (const m of members) { dayOf[m.createdAt.slice(0, 10)].applications++; const p = m.province || 'Not given'; provinces[p] = (provinces[p] || 0) + 1; }

  const platforms = {};
  let problems = 0, published = 0;
  for (const p of posts.list({ status: 'published,publishing,problem,archived', from: start, to: end, all: true }).posts) {
    if (p.status === 'problem') problems++;
    if (p.publishedAt) published++;
    for (const [pl, t] of Object.entries(p.targets || {})) {
      if (t.status !== 'published') continue;
      const x = platforms[pl] ||= { platform: pl, posts: 0, views: null, reach: null, likes: null, comments: null, shares: null };
      x.posts++;
      for (const k of ['views', 'reach', 'likes', 'comments', 'shares']) if (t.numbers?.[k] != null) x[k] = (x[k] || 0) + t.numbers[k];
    }
  }
  const stock = catalogue();
  return {
    from, to, days,
    website: { visits: sum(days, d => d.visits), pages: Object.entries(pages).map(([page, visits]) => ({ page, visits })).sort((a, b) => b.visits - a.visits).slice(0, 20) },
    sales: { orders: orders.length, paid: paid.length, revenue: sum(paid, o => o.total), products: Object.values(products).sort((a, b) => b.revenue - a.revenue).slice(0, 20) },
    stock: { counted: stock.filter(p => p.stock !== null).length, soldOut: stock.filter(p => p.stock === 0).map(p => p.name), low: stock.filter(p => p.stock > 0 && p.stock <= 5).map(p => ({ name: p.name, stock: p.stock })) },
    membership: { applications: members.length, approved: members.filter(m => m.status === 'approved').length, pending: members.filter(m => m.status === 'pending').length, rejected: members.filter(m => m.status === 'rejected').length, provinces: Object.entries(provinces).map(([province, applications]) => ({ province, applications })).sort((a, b) => b.applications - a.applications) },
    social: { published, problems, platforms: Object.values(platforms) },
    assistant: assistant.stats(start, end),
  };
}
