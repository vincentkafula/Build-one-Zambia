import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { ARTICLES } from './news-articles.js';
import { withSeo, seoFor, sitemap, SITE, PAGES, INDEXNOW_KEY } from './seo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
// Browser protections for every page: no other website may show ours inside a
// frame, files are never guessed to be scripts, and only https is used.
app.use((req, res, next) => {
  res.set({
    'X-Frame-Options': 'SAMEORIGIN',
    'Content-Security-Policy': "frame-ancestors 'self'; object-src 'self' blob:; base-uri 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000',
    'Permissions-Policy': 'camera=(self), microphone=(self "https://tavus.daily.co"), geolocation=(), usb=()',
  });
  next();
});
const MAX_BODY = 65 * 1024 * 1024; // a little over the biggest upload the backend accepts
const PORT = process.env.PORT || 3000;
const DIST = path.join(__dirname, 'dist');

// ─── Backend URL resolution ───────────────────────────────────────────────────
// BACKEND_URL must be set as an environment variable in Railway (frontend service).
// It should be the full URL of the backend Railway service, e.g.:
//   https://build-one-zambia-backend.up.railway.app
// Railway internal networking can use:
//   http://<backend-service-name>.railway.internal:<PORT>
// Fallback to known public backend URL if BACKEND_URL env var is not set.
// For best performance, set BACKEND_URL to the private networking URL:
//   http://<backend-service-name>.railway.internal:<PORT>
const BACKEND =
  process.env.BACKEND_URL ||
  'https://build-one-zambia-production.up.railway.app';

if (!process.env.BACKEND_URL) {
  console.warn('\n\x1b[33m⚠  BACKEND_URL not set — using public URL fallback:');
  console.warn(`   ${BACKEND}`);
  console.warn('   Set BACKEND_URL to the private networking URL for better performance.\x1b[0m\n');
}

console.log(`\n🇿🇲  Build One Zambia — Frontend Server`);
console.log(`   🔗  Backend URL:    ${BACKEND || '(NOT SET — API calls will fail)'}`);
console.log(`   🌐  Public domain:  ${process.env.RAILWAY_PUBLIC_DOMAIN || '(local)'}`);
console.log(`   🚂  Service name:   ${process.env.RAILWAY_SERVICE_NAME || '(local)'}`);
console.log(`   📁  Serving dist from: ${DIST}`);

// ─── Helper: proxy a request to the backend ──────────────────────────────────
async function proxyToBackend(req, res, targetPath) {
  const url = `${BACKEND}${targetPath}`;
  try {
    // Strip hop-by-hop headers, forward the rest
    const forwardHeaders = { ...req.headers };
    delete forwardHeaders['host'];
    delete forwardHeaders['connection'];
    delete forwardHeaders['transfer-encoding'];

    // Real IP forwarding (important for rate limiting)
    forwardHeaders['x-forwarded-for'] =
      req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    forwardHeaders['x-real-ip'] =
      req.headers['x-real-ip'] || req.socket.remoteAddress || '';
    forwardHeaders['x-forwarded-proto'] = req.protocol;
    forwardHeaders['x-forwarded-host'] = req.hostname;

    let body;
    if (!['GET', 'HEAD'].includes(req.method)) {
      body = await new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        req.on('data', c => {
          size += c.length;
          if (size > MAX_BODY) return reject(Object.assign(new Error('too big'), { name: 'TooBig' }));
          chunks.push(c);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
      });
    }

    // An answer of the AI assistant comes in pieces and stops when the visitor closes the page.
    const live = /\/talk\/(ask|brain)/.test(targetPath), gone = new AbortController();
    if (live) res.on('close', () => gone.abort());
    const response = await fetch(url, {
      method: req.method,
      headers: forwardHeaders,
      body: body?.length ? body : undefined,
      // The writing assistant and video uploads need longer than other requests.
      signal: AbortSignal.any([gone.signal, AbortSignal.timeout(/\/(social|assistant|talk)\//.test(targetPath) ? 120_000 : 30_000)]),
    });

    // Forward response status + headers
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!['transfer-encoding', 'connection', 'keep-alive'].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    if (live && response.body) {
      res.flushHeaders();
      for await (const piece of response.body) res.write(piece);
      return res.end();
    }
    // Stream body back
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } catch (err) {
    if (res.headersSent || res.destroyed) return res.end();
    console.error(`[proxy] ${req.method} ${url} → ERROR: ${err.name}: ${err.message}`);
    if (err.name === 'TooBig') {
      res.status(413).set('Connection', 'close').json({ error: 'This file is too big.' });
      res.on('finish', () => req.destroy());
    } else if (err.name === 'TimeoutError') {
      res.status(504).json({ error: 'The server took too long to answer. Please try again.' });
    } else {
      res.status(502).json({ error: 'The server cannot be reached right now. Please try again in a moment.' });
    }
  }
}

// ─── 1. Proxy: API calls ─────────────────────────────────────────────────────
app.use('/make-server-8fca9621', (req, res) => {
  const targetPath = `/make-server-8fca9621${req.originalUrl.replace('/make-server-8fca9621', '')}`;
  proxyToBackend(req, res, targetPath);
});

// ─── 2. Proxy: Uploaded files (leader images, etc.) ──────────────────────────
app.use('/uploads', (req, res) => {
  proxyToBackend(req, res, `/uploads${req.originalUrl.replace('/uploads', '')}`);
});

// ─── 3. Health check (for Railway) ───────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'boz-frontend',
    backendConfigured: !!BACKEND,
    timestamp: new Date().toISOString(),
  });
});

// ─── 4. SPA: inject config + serve index.html ────────────────────────────────
function serveIndex(req, res) {
  try {
    const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    // Inject runtime config so the frontend can confirm the proxy is active
    const injected = withSeo(html, req.path).replace(
      '</head>',
      `<script>window.__API_URL__='';window.__BACKEND_CONFIGURED__=${!!BACKEND};</script>\n</head>`
    );
    // A page that does not exist must say so, or search engines keep it.
    res.status(seoFor(req.path).found ? 200 : 404).send(injected);
  } catch (err) {
    console.error('[index]', err.message);
    res.status(500).send('<h1>The site is being updated</h1><p>Please try again in a minute.</p>');
  }
}

app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(sitemap()));

app.get(`/${INDEXNOW_KEY}.txt`, (req, res) => res.type('text/plain').send(INDEXNOW_KEY));

// Photos of the news articles. They are fetched once from Wikimedia Commons and then served from here, so visitors
// do not contact another website. If a photo cannot be fetched, the cover picture of the article is shown.
const photos = new Map();
async function loadPhoto(a) {
  const r = await fetch(a.photo.src, { headers: { 'User-Agent': `BuildOneZambia/1.0 (${SITE}; info@bozplans.org)` }, signal: AbortSignal.timeout(20_000) });
  const type = r.headers.get('content-type') || '';
  if (!r.ok || !type.startsWith('image/')) throw new Error(`${r.status} ${type}`);
  return { type, body: Buffer.from(await r.arrayBuffer()) };
}
app.get('/images/news/photo/:id.jpg', async (req, res) => {
  const a = ARTICLES.find(x => x.id === req.params.id && x.photo?.src);
  if (!a) return res.status(404).end();
  let p = photos.get(a.id);
  if (!p) {
    p = loadPhoto(a);
    photos.set(a.id, p); // visitors who come at the same time share one download
    p.catch(e => { console.error(`[photo] ${a.id}: ${e.message}`); setTimeout(() => photos.delete(a.id), 60_000).unref(); });
  }
  try { const { type, body } = await p; res.set({ 'Content-Type': type, 'Cache-Control': 'public, max-age=2592000' }).send(body); }
  catch { res.set('Cache-Control', 'no-store').redirect(302, `/images/news/${a.id}.jpg`); }
});

// ─── 5. Static assets (JS/CSS/images - long cache) ───────────────────────────
app.use(express.static(DIST, {
  maxAge: '1y',
  immutable: true,
  // Don't serve index.html from static — we handle it above
  index: false,
}));

// ─── 6. SPA fallback ─────────────────────────────────────────────────────────
app.get('*', serveIndex);

// ─── Start ────────────────────────────────────────────────────────────────────
/** Tells Bing and the search engines that share its list which public pages there are. Google does not take part. */
async function tellSearchEngines() {
  try {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: Object.keys(PAGES).map(p => SITE + p) }),
    });
    console.log(`[indexnow] answer ${r.status}`);
  } catch (err) { console.warn('[indexnow]', err.message); }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`   ✅  Listening on http://0.0.0.0:${PORT}\n`);
  // Only on the live website, and late enough for the new version to be the one that answers.
  if (process.env.RAILWAY_ENVIRONMENT_NAME === 'production') setTimeout(tellSearchEngines, 180_000).unref();
});
