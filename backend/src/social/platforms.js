/**
 * Facebook Pages, Instagram and Threads through their official APIs.
 *
 * TikTok has no connection on purpose. TikTok does not accept posting tools
 * that serve the accounts of the team that runs them, and forbids logos on
 * posts sent through its API. TikTok posts are prepared here, posted by hand in
 * the TikTok app and then marked as posted.
 */
import { createHmac, randomBytes } from 'crypto';
import { kv } from '../db.js';
import { encrypt, decrypt, ready as vaultReady } from './vault.js';
import { siteUrl, mediaUrl, isVideo } from './media.js';

const GRAPH = () => `${process.env.META_GRAPH_URL || 'https://graph.facebook.com'}/${process.env.META_API_VERSION || 'v25.0'}`;
const THREADS_ROOT = () => process.env.THREADS_GRAPH_URL || 'https://graph.threads.net';
const THREADS = () => `${THREADS_ROOT()}/v1.0`;
export const callbackUrl = (provider) => `${siteUrl()}/make-server-8fca9621/social/callback/${provider}`;

/** What each platform allows. `daily` is our own ceiling, at or below the platform's. */
export const PLATFORMS = {
  facebook: { label: 'Facebook', max: 5000, daily: 25, auto: true },
  instagram: { label: 'Instagram', max: 2200, daily: 25, auto: true, needsMedia: true, maxTags: 30 },
  threads: { label: 'Threads', max: 500, daily: 50, auto: true, maxLinks: 5 },
  tiktok: { label: 'TikTok', max: 2200, daily: 0, auto: false, needsMedia: true },
};

/** Platforms that are not connected, with their limits and the reason. To add one: put it in PLATFORMS and write its step in advance(). */
export const LATER = {
  x: { label: 'X', max: 280, why: 'X charges money for posting through its service. It needs a paid developer account in the party\'s name.' },
  youtube: { label: 'YouTube', max: 5000, why: 'YouTube takes videos only, and Google must first review the website. Until then, upload your short videos in YouTube Studio.' },
  whatsapp: { label: 'WhatsApp Business', max: 4096, why: 'Its rules do not let political parties use the WhatsApp Business Platform.' },
};

const app = (provider) => (provider === 'meta'
  ? { id: process.env.META_APP_ID, secret: process.env.META_APP_SECRET }
  : { id: process.env.THREADS_APP_ID, secret: process.env.THREADS_APP_SECRET });
export const configured = (provider) => !!(app(provider).id && app(provider).secret);

export class PlatformError extends Error {
  constructor(message, { retry = false, unsure = false, login = false } = {}) { super(message); Object.assign(this, { retry, unsure, login }); }
}

/** One API call. `final` marks the call that makes a post public: if its answer is lost, we must not simply repeat it. */
async function call(method, url, params, { final = false } = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  let r, data;
  try {
    r = await fetch(method === 'GET' ? `${url}?${query}` : url, { method, ...(method === 'GET' ? {} : { body: query }), signal: AbortSignal.timeout(60_000) });
    data = await r.json().catch(() => ({}));
  } catch { throw new PlatformError('The platform did not answer.', { retry: !final, unsure: final }); }
  if (r.ok && !data.error) return data;
  const e = data.error || {};
  const message = String(e.error_user_msg || e.message || data.error_message || `Error ${r.status}`).slice(0, 300);
  if (e.code === 190 || r.status === 401) throw new PlatformError('The connection to this account has ended. Please connect it again.', { login: true });
  if ([4, 17, 32, 613].includes(e.code) || r.status === 429) throw new PlatformError(`The platform asks us to slow down. ${message}`, { retry: true });
  if (r.status >= 500 || e.is_transient) throw new PlatformError(message, { retry: !final, unsure: final });
  throw new PlatformError(message);
}

// ─── Connected accounts ──────────────────────────────────────────────────────

const accounts = () => kv.get('boz:social:accounts') || [];
const save = (list) => kv.set('boz:social:accounts', list);
const token = (a) => { const t = decrypt(a.token); if (!t) throw new PlatformError('The connection to this account has ended. Please connect it again.', { login: true }); return t; };
export const getAccount = (id) => accounts().find(a => a.id === id);
export const accountFor = (platform) => accounts().find(a => a.platform === platform && a.selected);
export const listAccounts = () => accounts().map(({ token: _t, ...a }) => a);
export function markBroken(id, message) { save(accounts().map(a => (a.id === id ? { ...a, problem: message } : a))); }
export function selectAccount(id) {
  const chosen = getAccount(id);
  if (!chosen) throw new Error('This account is not connected.');
  save(accounts().map(a => (a.platform === chosen.platform ? { ...a, selected: a.id === id } : a)));
}
export const disconnect = (id) => save(accounts().filter(a => a.id !== id));
function put(found, by) {
  let list = accounts();
  for (const a of found) {
    const old = list.find(x => x.id === a.id);
    const taken = list.some(x => x.platform === a.platform && x.selected && x.id !== a.id);
    // With several accounts at once a person has to choose, or posts could go to the wrong Page.
    const only = found.filter(x => x.platform === a.platform).length === 1;
    list = [...list.filter(x => x.id !== a.id), { ...a, token: encrypt(a.token), selected: old?.selected ?? (only && !taken), connectedAt: new Date().toISOString(), connectedBy: by, problem: null }];
  }
  save(list);
}

// The state ties the answer from the platform to the administrator who asked. One use, ten minutes.
const states = new Map();
export function connectUrl(provider, by) {
  if (!configured(provider)) throw new Error('This platform is not set up on the server yet. See the setup guide.');
  if (!vaultReady()) throw new Error('Set SECRETS_KEY on the server first, so that access tokens can be stored safely.');
  for (const [k, v] of states) if (v.until < Date.now()) states.delete(k);
  const state = randomBytes(24).toString('base64url');
  states.set(state, { provider, by, until: Date.now() + 600_000 });
  const common = { client_id: app(provider).id, redirect_uri: callbackUrl(provider), state, response_type: 'code' };
  return provider === 'meta'
    ? `https://www.facebook.com/${process.env.META_API_VERSION || 'v25.0'}/dialog/oauth?${new URLSearchParams({ ...common, scope: 'pages_show_list,pages_manage_posts,pages_read_engagement,read_insights,instagram_basic,instagram_content_publish,instagram_manage_insights' })}`
    : `https://threads.net/oauth/authorize?${new URLSearchParams({ ...common, scope: 'threads_basic,threads_content_publish,threads_manage_insights' })}`;
}

export async function finishConnect(provider, { code, state }) {
  const s = states.get(state);
  states.delete(state);
  if (!s || s.provider !== provider || s.until < Date.now()) throw new Error('This sign-in link has expired. Please start again from the dashboard.');
  if (!code) throw new Error('Access was not given.');
  const { id, secret } = app(provider);
  const redirect_uri = callbackUrl(provider);
  const found = [];
  if (provider === 'meta') {
    const short = await call('GET', `${GRAPH()}/oauth/access_token`, { client_id: id, client_secret: secret, redirect_uri, code });
    const long = await call('GET', `${GRAPH()}/oauth/access_token`, { grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: short.access_token });
    const pages = await call('GET', `${GRAPH()}/me/accounts`, { fields: 'id,name,access_token,instagram_business_account{id,username}', limit: 100, ...proof(long.access_token) });
    for (const p of pages.data || []) {
      found.push({ id: `facebook:${p.id}`, platform: 'facebook', platformId: p.id, name: p.name, token: p.access_token });
      const ig = p.instagram_business_account;
      if (ig) found.push({ id: `instagram:${ig.id}`, platform: 'instagram', platformId: ig.id, name: `@${ig.username}`, token: p.access_token });
    }
    if (!found.length) throw new Error('No Facebook Page was shared. Please choose your Page when Facebook asks.');
  } else {
    const short = await call('POST', `${THREADS_ROOT()}/oauth/access_token`, { client_id: id, client_secret: secret, grant_type: 'authorization_code', redirect_uri, code });
    const long = await call('GET', `${THREADS_ROOT()}/access_token`, { grant_type: 'th_exchange_token', client_secret: secret, access_token: short.access_token });
    const me = await call('GET', `${THREADS()}/me`, { fields: 'id,username', access_token: long.access_token });
    found.push({ id: `threads:${me.id}`, platform: 'threads', platformId: me.id, name: `@${me.username}`, token: long.access_token, expiresAt: new Date(Date.now() + (long.expires_in || 5_184_000) * 1000).toISOString() });
  }
  put(found, s.by);
  return found.map(a => `${PLATFORMS[a.platform].label}: ${a.name}`);
}

/** Threads tokens last 60 days. Renewed when less than 20 days are left. */
export async function refreshTokens() {
  for (const a of accounts().filter(x => x.expiresAt && Date.parse(x.expiresAt) < Date.now() + 20 * 86_400_000 && !x.problem)) {
    try {
      const r = await call('GET', `${THREADS_ROOT()}/refresh_access_token`, { grant_type: 'th_refresh_token', access_token: token(a) });
      save(accounts().map(x => (x.id === a.id ? { ...x, token: encrypt(r.access_token), expiresAt: new Date(Date.now() + r.expires_in * 1000).toISOString() } : x)));
    } catch (e) { if (e.login) markBroken(a.id, e.message); }
  }
}

function proof(access_token) {
  const { secret } = app('meta');
  return { access_token, ...(secret ? { appsecret_proof: createHmac('sha256', secret).update(access_token).digest('hex') } : {}) };
}

// ─── Publishing ──────────────────────────────────────────────────────────────

/**
 * Takes the next step for one post on one platform and says what to remember.
 * `target` holds what earlier steps saved, so a restart continues where it stopped.
 * Returns { done, postId, url } or { step..., waitSeconds }.
 */
export async function advance(platform, account, target, { text, link, media, format }) {
  const auth = platform === 'threads' ? { access_token: token(account) } : proof(token(account));
  const id = account.platformId;
  const first = media[0];

  if (platform === 'facebook') {
    if (format === 'story' && first && !isVideo(first)) {
      const photo = target.photoId ? { id: target.photoId } : await call('POST', `${GRAPH()}/${id}/photos`, { url: mediaUrl(first), published: 'false', ...auth });
      if (!target.photoId) return { photoId: photo.id, waitSeconds: 0 };
      const s = await call('POST', `${GRAPH()}/${id}/photo_stories`, { photo_id: photo.id, ...auth }, { final: true });
      return { done: true, postId: s.post_id };
    }
    let r;
    if (!first) r = await call('POST', `${GRAPH()}/${id}/feed`, { message: text, link, ...auth }, { final: true });
    else if (isVideo(first)) r = await call('POST', `${GRAPH()}/${id}/videos`, { file_url: mediaUrl(first), description: withLink(text, link), ...auth }, { final: true });
    else if (media.length === 1) r = await call('POST', `${GRAPH()}/${id}/photos`, { url: mediaUrl(first), message: withLink(text, link), ...auth }, { final: true });
    else {
      const ids = target.photoIds || [];
      if (ids.length < media.length) {
        const p = await call('POST', `${GRAPH()}/${id}/photos`, { url: mediaUrl(media[ids.length]), published: 'false', ...auth });
        return { photoIds: [...ids, p.id], waitSeconds: 0 };
      }
      r = await call('POST', `${GRAPH()}/${id}/feed`, { message: withLink(text, link), attached_media: JSON.stringify(ids.map(media_fbid => ({ media_fbid }))), ...auth }, { final: true });
    }
    const postId = r.post_id || r.id;
    return { done: true, postId, url: `https://www.facebook.com/${postId}` };
  }

  // Instagram and Threads work the same way: make a container, wait until it is ready, publish it.
  const ig = platform === 'instagram';
  const base = `${ig ? GRAPH() : THREADS()}/${id}`;
  const make = (body) => call('POST', `${base}/${ig ? 'media' : 'threads'}`, { ...body, ...auth });
  const caption = withLink(text, link);
  if (!target.containerId) {
    const isCarousel = media.length > 1 && format !== 'story';
    const kids = target.children || [];
    const url = (m) => (isVideo(m) ? { video_url: mediaUrl(m) } : { image_url: mediaUrl(m) });
    if (isCarousel && kids.length < media.length) {
      const m = media[kids.length];
      const c = await make({ ...url(m), is_carousel_item: 'true', ...(ig ? (isVideo(m) ? { media_type: 'VIDEO' } : {}) : { media_type: isVideo(m) ? 'VIDEO' : 'IMAGE' }) });
      return { children: [...kids, c.id], waitSeconds: 0 };
    }
    let body;
    if (isCarousel) body = { media_type: 'CAROUSEL', children: kids.join(','), [ig ? 'caption' : 'text']: caption };
    else if (!first) body = { media_type: 'TEXT', text: caption };
    else if (!ig) body = { ...url(first), media_type: isVideo(first) ? 'VIDEO' : 'IMAGE', text: caption };
    else if (format === 'story') body = { ...url(first), media_type: 'STORIES' };
    else body = { ...url(first), ...(isVideo(first) ? { media_type: 'REELS' } : {}), caption };
    const c = await make(body);
    return { containerId: c.id, waitSeconds: first && isVideo(first) ? 60 : ig ? 5 : 30 };
  }
  const state = await call('GET', `${ig ? GRAPH() : THREADS()}/${target.containerId}`, { fields: ig ? 'status_code,status' : 'status,error_message', ...auth });
  const s = ig ? state.status_code : state.status;
  if (s === 'PUBLISHED') return { done: true, postId: target.containerId };
  if (s === 'ERROR' || s === 'EXPIRED') throw new PlatformError(`${PLATFORMS[platform].label} could not use this picture or video. ${state.error_message || state.status || ''}`.trim());
  if (s === 'IN_PROGRESS') {
    if ((target.polls || 0) >= 20) throw new PlatformError('The platform is taking too long to prepare this video.');
    return { polls: (target.polls || 0) + 1, waitSeconds: 60 };
  }
  const r = await call('POST', `${base}/${ig ? 'media_publish' : 'threads_publish'}`, { creation_id: target.containerId, ...auth }, { final: true });
  let url = '';
  try { url = (await call('GET', `${ig ? GRAPH() : THREADS()}/${r.id}`, { fields: 'permalink', ...auth })).permalink || ''; } catch { /* the post is out, only its address is missing */ }
  return { done: true, postId: r.id, url };
}
const withLink = (text, link) => (link && !text.includes(link) ? `${text}\n\n${link}` : text);

// ─── Numbers ─────────────────────────────────────────────────────────────────

/** Totals of one post, never who reacted. A number the platform does not give is null. */
export async function insights(platform, account, postId) {
  const auth = platform === 'threads' ? { access_token: token(account) } : proof(token(account));
  const out = { views: null, reach: null, likes: null, comments: null, shares: null };
  const read = async (url, params, pick) => { try { pick(await call('GET', url, { ...params, ...auth })); } catch (e) { if (e.login) throw e; } };
  const metrics = (d) => Object.fromEntries((d.data || []).map(m => [m.name, m.total_value?.value ?? m.values?.at(-1)?.value ?? null]));
  if (platform === 'facebook') {
    await read(`${GRAPH()}/${postId}`, { fields: 'reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares' }, d => Object.assign(out, { likes: d.reactions?.summary?.total_count ?? null, comments: d.comments?.summary?.total_count ?? null, shares: d.shares?.count ?? 0 }));
    await read(`${GRAPH()}/${postId}/insights`, { metric: 'post_media_view' }, d => { out.views = metrics(d).post_media_view ?? null; });
    await read(`${GRAPH()}/${postId}/insights`, { metric: 'post_total_media_view_unique' }, d => { out.reach = metrics(d).post_total_media_view_unique ?? null; });
  } else if (platform === 'instagram') {
    await read(`${GRAPH()}/${postId}/insights`, { metric: 'views,reach,likes,comments,shares' }, d => Object.assign(out, metrics(d)));
  } else {
    await read(`${THREADS()}/${postId}/insights`, { metric: 'views,likes,replies,reposts' }, d => { const m = metrics(d); Object.assign(out, { views: m.views ?? null, likes: m.likes ?? null, comments: m.replies ?? null, shares: m.reposts ?? null }); });
  }
  return out;
}
