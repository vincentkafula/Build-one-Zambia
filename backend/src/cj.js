/**
 * CJ Dropshipping — automatic product sync for the BOZ shop.
 *
 * The CJ API key ONLY lives here, on the backend (env CJ_API_KEY). The
 * frontend never sees it: it just calls GET /shop/cj/products and gets a
 * clean, already-priced (Kwacha) list that it merges with the branded
 * BOZ products.
 *
 * Env vars
 *   CJ_API_KEY            (required) CJ API key — "CJUserNum@api@xxxx"
 *   CJ_SOURCE             "my" (default) = products in your CJ "My Products" list
 *                         "search"       = CJ catalogue search using CJ_KEYWORDS
 *                         "both"         = My Products first, then keyword search fills the rest
 *   CJ_KEYWORDS           comma list, used when CJ_SOURCE=search or both (e.g. "cap,tote bag,umbrella")
 *   CJ_PRODUCT_IDS        optional comma list of extra CJ product ids (pid) to always include
 *   CJ_MAX_PRODUCTS       max products to show (default 60)
 *   CJ_SYNC_INTERVAL_MIN  how often to re-sync (default 360 = every 6 hours)
 *   CJ_USD_TO_ZMW         exchange rate used for pricing (default 27 — SET THIS)
 *   CJ_PRICE_MARKUP       multiplier on CJ cost (default 1.6 → 60% on top of cost)
 *   CJ_PRICE_ROUND        round selling price UP to the nearest N kwacha (default 5)
 */

import { kv } from './db.js';

const CJ_BASE = 'https://developers.cjdropshipping.com/api2.0/v1';

// Numeric ids for CJ products start here so they can never collide with the
// hard-coded branded catalogue (ids 1..99) or its variant ids (id*1000+…).
const CJ_ID_START = 100001;

const K = {
  token: 'boz:cj:token',
  lastAuthAttempt: 'boz:cj:lastAuthAttempt',
  products: 'boz:shop:cj:products',
  idmap: 'boz:shop:cj:idmap',
  hidden: 'boz:shop:cj:hidden',
  status: 'boz:shop:cj:status',
};

function cfg() {
  const list = s => (s || '').split(',').map(x => x.trim()).filter(Boolean);
  return {
    apiKey: (process.env.CJ_API_KEY || '').trim(),
    source: (process.env.CJ_SOURCE || 'my').trim().toLowerCase(),
    keywords: list(process.env.CJ_KEYWORDS),
    extraIds: list(process.env.CJ_PRODUCT_IDS),
    max: Math.max(1, parseInt(process.env.CJ_MAX_PRODUCTS || '60', 10)),
    intervalMin: Math.max(15, parseInt(process.env.CJ_SYNC_INTERVAL_MIN || '360', 10)),
    usdToZmw: Number(process.env.CJ_USD_TO_ZMW) || 27,
    markup: Number(process.env.CJ_PRICE_MARKUP) || 1.6,
    round: Math.max(1, Number(process.env.CJ_PRICE_ROUND) || 5),
  };
}

export const cjConfigured = () => !!cfg().apiKey;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function setStatus(patch) {
  kv.set(K.status, { ...(kv.get(K.status) || {}), ...patch });
}

// ─── Auth ────────────────────────────────────────────────────────────────────
// Access token lives 15 days, refresh token 180 days. getAccessToken may only
// be called once every 5 minutes, so the token is cached in the kv store and
// refreshed via refreshToken whenever possible.

async function cjPost(path, body, token) {
  const r = await fetch(`${CJ_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'CJ-Access-Token': token } : {}) },
    body: JSON.stringify(body),
  });
  return r.json();
}

function saveToken(data) {
  kv.set(K.token, {
    accessToken: data.accessToken,
    accessTokenExpiryDate: data.accessTokenExpiryDate,
    refreshToken: data.refreshToken,
    refreshTokenExpiryDate: data.refreshTokenExpiryDate,
  });
  return data.accessToken;
}

async function getAccessToken(force = false) {
  const { apiKey } = cfg();
  if (!apiKey) throw new Error('CJ_API_KEY is not set on the backend');

  const t = kv.get(K.token);
  const now = Date.now();

  if (!force && t?.accessToken && new Date(t.accessTokenExpiryDate).getTime() - now > 60 * 60 * 1000) {
    return t.accessToken;
  }

  if (t?.refreshToken && new Date(t.refreshTokenExpiryDate).getTime() > now) {
    try {
      const j = await cjPost('/authentication/refreshAccessToken', { refreshToken: t.refreshToken });
      if (j.result && j.data?.accessToken) return saveToken(j.data);
    } catch { /* fall through to a fresh token */ }
  }

  const last = kv.get(K.lastAuthAttempt) || 0;
  if (now - last < 5 * 60 * 1000) {
    throw new Error('CJ token request rate-limited (1 per 5 min) — will retry on next sync');
  }
  kv.set(K.lastAuthAttempt, now);

  const j = await cjPost('/authentication/getAccessToken', { apiKey });
  if (!j.result || !j.data?.accessToken) throw new Error(`CJ auth failed: ${j.message || 'unknown error'}`);
  return saveToken(j.data);
}

async function cjGet(path, query = {}, retried = false) {
  const token = await getAccessToken();
  const qs = new URLSearchParams(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)])
  ).toString();
  const r = await fetch(`${CJ_BASE}${path}${qs ? `?${qs}` : ''}`, { headers: { 'CJ-Access-Token': token } });

  if (r.status === 429) { await sleep(2000); if (!retried) return cjGet(path, query, true); }
  const j = await r.json().catch(() => ({}));

  // Expired / invalid token → get a fresh one once and retry.
  if (!j.result && !retried && /token/i.test(j.message || '')) {
    await getAccessToken(true);
    return cjGet(path, query, true);
  }
  if (!j.result) throw new Error(`CJ ${path}: ${j.message || `HTTP ${r.status}`}`);
  return j.data;
}

// ─── Collect which products to show ─────────────────────────────────────────

async function collectProductIds() {
  const c = cfg();
  const ids = [];
  const add = id => { if (id && !ids.includes(id) && ids.length < c.max) ids.push(id); };

  c.extraIds.forEach(add);

  const useMy = c.source === 'my' || c.source === 'both';
  const useSearch = c.source === 'search' || c.source === 'both';

  // 1) Hand-picked "My Products" first — these always win a slot.
  if (useMy) {
    for (let page = 1; page <= 20 && ids.length < c.max; page++) {
      const data = await cjGet('/product/myProduct/query', { pageNumber: page, pageSize: 100 });
      const list = data?.content || data?.list || [];
      list.forEach(p => add(p.productId || p.pid || p.id));
      await sleep(1100);
      const totalPages = data?.totalPages || 1;
      if (page >= totalPages || list.length === 0) break;
    }
  }

  // 2) Keyword search fills whatever space is left up to CJ_MAX_PRODUCTS.
  if (useSearch && ids.length < c.max) {
    const kws = c.keywords.length ? c.keywords : [''];
    const perKw = Math.max(1, Math.ceil((c.max - ids.length) / kws.length));
    for (const kw of kws) {
      if (ids.length >= c.max) break;
      const data = await cjGet('/product/listV2', { keyWord: kw, page: 1, size: Math.min(100, perKw) });
      const list = (data?.content || []).flatMap(x => x.productList || []);
      list.slice(0, perKw).forEach(p => add(p.id));
      await sleep(1100);
    }
  }
  return ids;
}

// ─── Normalise one CJ product into the shop's product shape ─────────────────

const COLOR_HEX = {
  black: '#111111', white: '#FFFFFF', grey: '#9CA3AF', gray: '#9CA3AF', silver: '#C0C0C0',
  red: '#C81E3A', wine: '#722F37', burgundy: '#800020', pink: '#EC4899', rose: '#F43F5E',
  orange: '#EA580C', yellow: '#F0B429', gold: '#D4AF37', beige: '#E8D9B5', khaki: '#C3B091',
  brown: '#7B4B2A', coffee: '#6F4E37', camel: '#C19A6B', green: '#00712B', army: '#4B5320',
  olive: '#708238', mint: '#98FF98', blue: '#1D4ED8', navy: '#1e3a5f', sky: '#38BDF8',
  purple: '#7C3AED', violet: '#8B5CF6', apricot: '#FBCEB1', cream: '#FFFDD0',
};
function guessSwatch(name) {
  const n = (name || '').toLowerCase();
  for (const [k, v] of Object.entries(COLOR_HEX)) if (n.includes(k)) return v;
  return '#9CA3AF';
}

function cleanText(html, max = 700) {
  const txt = String(html || '')
    .replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s*\.\s*(\.\s*)+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
  return txt.length > max ? `${txt.slice(0, max).replace(/\s+\S*$/, '')}…` : txt;
}

function toKwacha(usd) {
  const c = cfg();
  const raw = usd * c.usdToZmw * c.markup;
  return Math.ceil(raw / c.round) * c.round;
}

function numericIdFor(pid) {
  const map = kv.get(K.idmap) || { next: CJ_ID_START, ids: {} };
  if (!map.ids[pid]) {
    map.ids[pid] = map.next;
    map.next += 1;
    kv.set(K.idmap, map);
  }
  return map.ids[pid];
}

function normalise(d) {
  const pid = d.pid;
  const keys = String(d.productKeyEn || '').split('-').map(s => s.trim()).filter(Boolean);
  const colorKey = keys.findIndex(k => /colou?r|style|pattern|type/i.test(k));
  const sizeKey = keys.findIndex(k => /size/i.test(k));

  const variants = (d.variants || []).map(v => {
    const parts = String(v.variantKey || '').split('-').map(s => s.trim());
    let color = null, size = null;
    if (keys.length > 1 && parts.length === keys.length) {
      if (colorKey >= 0) color = parts[colorKey];
      if (sizeKey >= 0) size = parts[sizeKey];
      // Two attributes but neither is called colour/size → treat first as option.
      if (colorKey < 0 && sizeKey < 0) color = parts.join(' / ');
    } else if (v.variantKey) {
      if (sizeKey === 0 && keys.length === 1) size = v.variantKey.trim();
      else color = v.variantKey.trim();
    }
    return {
      vid: v.vid,
      color,
      size,
      img: v.variantImage || v.image || '',
      usd: Number(v.variantSellPrice ?? v.sellPrice) || 0,
    };
  });

  // Colour/size lists (capped to fit the frontend's variant-id encoding:
  // product.id*1000 + colourIdx*10 + sizeIdx + 1).
  const colorNames = [...new Set(variants.map(v => v.color).filter(Boolean))].slice(0, 40);
  const sizes = [...new Set(variants.map(v => v.size).filter(Boolean))].slice(0, 9);
  const mainImg = d.bigImage || (d.productImageSet || [])[0] || '';

  const colors = colorNames.map(name => ({
    name,
    swatch: guessSwatch(name),
    img: variants.find(v => v.color === name && v.img)?.img || mainImg,
  }));

  const cjVariants = variants
    .map(v => ({
      vid: v.vid,
      c: v.color ? colorNames.indexOf(v.color) : (colors.length ? -1 : 0),
      s: v.size ? sizes.indexOf(v.size) : (sizes.length ? -1 : 0),
      usd: v.usd,
    }))
    .filter(v => v.c >= 0 && v.s >= 0);

  // Sell at the highest variant cost so no variant is ever sold at a loss.
  const prices = cjVariants.map(v => v.usd).filter(n => n > 0);
  const baseUsd = prices.length ? Math.max(...prices) : Number(String(d.sellPrice).split(/[-–]/).pop()) || 0;
  if (!baseUsd || !mainImg) return null;

  const priceNum = toKwacha(baseUsd);
  const id = numericIdFor(pid);
  const product = {
    id,
    source: 'cj',
    cjPid: pid,
    name: String(d.productNameEn || '').trim(),
    price: `K${priceNum.toLocaleString('en-US')}`,
    priceNum,
    tag: 'MARKETPLACE',
    cjCategory: String(d.categoryName || '').split(/[/>]/)[0].trim(),
    desc: cleanText(d.description) || String(d.productNameEn || ''),
    img: mainImg,
    images: (d.productImageSet || []).slice(0, 8),
    cjVariants,
    costUsd: baseUsd,
    updatedAt: new Date().toISOString(),
  };
  if (colors.length) product.colors = colors;
  if (sizes.length) product.sizes = sizes;
  return product;
}

// ─── Sync ────────────────────────────────────────────────────────────────────

let syncing = false;

export async function syncCjProducts() {
  if (!cjConfigured()) {
    setStatus({ state: 'disabled', message: 'CJ_API_KEY not set', at: new Date().toISOString() });
    return { ok: false, error: 'CJ_API_KEY not set' };
  }
  if (syncing) return { ok: false, error: 'Sync already running' };
  syncing = true;
  const startedAt = new Date().toISOString();
  setStatus({ state: 'running', startedAt });

  try {
    const pids = await collectProductIds();
    const products = [];
    const errors = [];

    for (const pid of pids) {
      try {
        const detail = await cjGet('/product/query', { pid });
        const p = normalise(detail);
        if (p) products.push(p);
      } catch (e) {
        errors.push(`${pid}: ${e.message}`);
      }
      await sleep(1100); // stay under CJ's 1 request/second limit
    }

    // Only replace the stored list if we actually got something back, so a
    // CJ outage never empties the shop.
    if (products.length > 0) kv.set(K.products, products);

    setStatus({
      state: 'ok', startedAt, finishedAt: new Date().toISOString(),
      found: pids.length, synced: products.length, errors: errors.slice(0, 20),
    });
    console.log(`[cj] synced ${products.length}/${pids.length} products${errors.length ? ` (${errors.length} errors)` : ''}`);
    return { ok: true, synced: products.length, found: pids.length, errors };
  } catch (e) {
    setStatus({ state: 'error', startedAt, finishedAt: new Date().toISOString(), message: e.message });
    console.error('[cj] sync failed:', e.message);
    return { ok: false, error: e.message };
  } finally {
    syncing = false;
  }
}

export function startCjSync() {
  if (!cjConfigured()) {
    console.warn('[cj] CJ_API_KEY not set — CJ products disabled (branded products still show)');
    setStatus({ state: 'disabled', message: 'CJ_API_KEY not set' });
    return;
  }
  const { intervalMin } = cfg();
  // Small delay so the kv store has finished loading from Postgres.
  setTimeout(() => { syncCjProducts(); }, 15_000);
  setInterval(() => { syncCjProducts(); }, intervalMin * 60 * 1000);
  console.log(`[cj] auto-sync every ${intervalMin} min`);
}

// ─── Read side ───────────────────────────────────────────────────────────────

function allStored() { return kv.get(K.products) || []; }
function hiddenSet() { return new Set(kv.get(K.hidden) || []); }

/** Public list — no cost prices, no CJ variant ids. */
export function listPublicCjProducts() {
  const hidden = hiddenSet();
  return allStored()
    .filter(p => !hidden.has(p.cjPid))
    .map(({ cjVariants, costUsd, ...pub }) => pub);
}

/** Admin list — everything, including cost and hidden flag. */
export function listAdminCjProducts() {
  const hidden = hiddenSet();
  return allStored().map(p => ({ ...p, hidden: hidden.has(p.cjPid) }));
}

export function setCjHidden(pid, hide) {
  const set = hiddenSet();
  if (hide) set.add(pid); else set.delete(pid);
  kv.set(K.hidden, [...set]);
  return { pid, hidden: hide };
}

export function getCjStatus() {
  const c = cfg();
  return {
    configured: cjConfigured(),
    source: c.source,
    keywords: c.keywords,
    max: c.max,
    intervalMin: c.intervalMin,
    usdToZmw: c.usdToZmw,
    markup: c.markup,
    count: allStored().length,
    hidden: (kv.get(K.hidden) || []).length,
    ...(kv.get(K.status) || {}),
  };
}

// ─── Orders: tag CJ lines + enforce server-side price ───────────────────────
// Cart line ids from the frontend are either the product id (no variants) or
// product.id*1000 + colourIdx*10 + sizeIdx + 1 (with variants).

function resolveCjLine(rawId) {
  const n = Number(rawId);
  if (!Number.isFinite(n)) return null;
  const byId = new Map(allStored().map(p => [p.id, p]));

  if (byId.has(n)) {
    const p = byId.get(n);
    return { p, v: p.cjVariants?.[0] || null };
  }
  const base = Math.floor(n / 1000);
  if (base >= CJ_ID_START && byId.has(base)) {
    const p = byId.get(base);
    const rest = n - base * 1000 - 1;
    const c = Math.floor(rest / 10), s = rest % 10;
    const v = (p.cjVariants || []).find(x => x.c === c && x.s === s) || null;
    return { p, v };
  }
  return null;
}

/**
 * Mutates an incoming order body: CJ items get cjPid/cjVid and their price
 * is reset to the server's price (so the browser can't change it). Totals
 * are recomputed when any CJ item is present.
 */
export function enrichOrderBody(body) {
  if (!body || !Array.isArray(body.items)) return body;
  let touched = false;
  body.items = body.items.map(it => {
    const hit = resolveCjLine(it.id);
    if (!hit) return it;
    touched = true;
    const priceNum = hit.p.priceNum; // same price the shop displays
    return {
      ...it,
      // The name must match the item being priced, whatever the browser sent.
      name: String(it.name || '').startsWith(hit.p.name) ? it.name : hit.p.name,
      source: 'cj',
      cjPid: hit.p.cjPid,
      cjVid: hit.v?.vid || null,
      priceNum,
      price: `K${priceNum.toLocaleString('en-US')}`,
    };
  });
  if (touched) {
    const subtotal = body.items.reduce((s, it) => s + (Number(it.priceNum) || 0) * (Number(it.qty) || 1), 0);
    const shipping = Number(body.shippingCost) || 0;
    body.subtotal = subtotal;
    body.total = subtotal + shipping;
  }
  return body;
}
