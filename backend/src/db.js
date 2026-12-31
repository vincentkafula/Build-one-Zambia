/**
 * Database layer — JSON file store with optional PostgreSQL persistence.
 *
 * If DATABASE_URL is set (Railway PostgreSQL), data is persisted permanently
 * in a single key-value table. Otherwise falls back to /tmp JSON file.
 *
 * Usage is identical either way — import { kv } and use kv.get/set/del.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_RAILWAY = !!process.env.RAILWAY_ENVIRONMENT || !!process.env.RAILWAY_PROJECT_ID;
const DATA_DIR   = process.env.DATA_DIR || (IS_RAILWAY ? '/tmp/boz-data' : path.join(__dirname, '..', 'data'));
const DB_PATH    = path.join(DATA_DIR, 'kv.json');

try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}

// ── In-memory store (always used) ────────────────────────────────────────────
let store = {};
try {
  if (fs.existsSync(DB_PATH)) {
    store = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    console.log('[db] Loaded', Object.keys(store).length, 'keys from disk');
  }
} catch { store = {}; }

// ── PostgreSQL (optional) ─────────────────────────────────────────────────────
let pgClient = null;
let pgReady  = false;
let pgLibrary = null; // a separate connection, so a long search never holds up a save
// Writes the database did not accept (for example while it was restarting).
// They are kept here and sent again until they are saved.
const pendingPgWrites = new Map(); // key -> value | '__DELETE__'

async function initPostgres() {
  if (!process.env.DATABASE_URL) {
    console.warn('┌──────────────────────────────────────────────────────────────────┐');
    console.warn('│ [db] WARNING: DATABASE_URL is not set.                             │');
    console.warn('│ All admin-panel content (news, shop, documents, shadow cabinet,    │');
    console.warn('│ leadership, live streams, etc.) is being stored ONLY in an          │');
    console.warn('│ ephemeral file (' + DB_PATH.padEnd(51) + ')│');
    console.warn('│ This will be WIPED on the next deploy/restart. Add a PostgreSQL     │');
    console.warn('│ database in Railway and set DATABASE_URL on this service to fix.    │');
    console.warn('└──────────────────────────────────────────────────────────────────┘');
    return;
  }
  try {
    const { default: pg } = await import('pg');
    // Railway's internal database host (*.railway.internal) doesn't offer
    // SSL on that private connection at all — it's already isolated inside
    // Railway's network. Forcing ssl:{rejectUnauthorized:false} against a
    // server that doesn't support SSL makes the connection fail outright
    // (not just a warning), which silently sends everything back to the
    // ephemeral file store even though DATABASE_URL is correctly set. Only
    // use SSL for external hosts (public DATABASE_PUBLIC_URL, other
    // providers), never for *.railway.internal.
    const isInternalHost = /\.railway\.internal(:\d+)?/.test(process.env.DATABASE_URL);
    // One connection, so writes reach the database in the order they were
    // made. Unlike a plain Client, the pool reconnects by itself if the
    // database restarts.
    const client = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isInternalHost ? false : { rejectUnauthorized: false },
      max: 1,
      connectionTimeoutMillis: 10_000,
    });
    client.on('error', err => console.warn('[db] connection lost, will reconnect:', err.message));

    // Create table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS boz_kv (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Pictures and videos live in their own table and are never held in memory.
    await client.query(`
      CREATE TABLE IF NOT EXISTS boz_media (
        id         TEXT PRIMARY KEY,
        mime       TEXT NOT NULL,
        data       BYTEA NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // The content library can hold 100,000 messages and more, so it is searched
    // in the database and never held in memory.
    await client.query(`
      CREATE TABLE IF NOT EXISTS boz_library (
        id          TEXT PRIMARY KEY,
        kind        TEXT NOT NULL,
        topic       TEXT NOT NULL,
        status      TEXT NOT NULL,
        title       TEXT NOT NULL,
        body        TEXT NOT NULL,
        link        TEXT NOT NULL DEFAULT '',
        sources     JSONB NOT NULL DEFAULT '[]',
        ref         TEXT NOT NULL DEFAULT '',
        reason      TEXT NOT NULL DEFAULT '',
        fingerprint TEXT NOT NULL UNIQUE,
        b0 INT NOT NULL, b1 INT NOT NULL, b2 INT NOT NULL, b3 INT NOT NULL,
        priority    INT NOT NULL DEFAULT 0,
        valid_until TIMESTAMPTZ,
        used        INT NOT NULL DEFAULT 0,
        last_used   TIMESTAMPTZ,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        created_by  TEXT NOT NULL DEFAULT ''
      )
    `);
    await client.query('ALTER TABLE boz_library ADD COLUMN IF NOT EXISTS valid_from TIMESTAMPTZ'); // messages for one day only
    await client.query('CREATE INDEX IF NOT EXISTS boz_library_next ON boz_library (status, kind, last_used)');
    await client.query('CREATE INDEX IF NOT EXISTS boz_library_new ON boz_library (created_at DESC)');
    await client.query('CREATE INDEX IF NOT EXISTS boz_library_ref ON boz_library (ref)');
    for (const b of ['b0', 'b1', 'b2', 'b3']) await client.query(`CREATE INDEX IF NOT EXISTS boz_library_${b} ON boz_library (${b})`);

    // Load all keys from DB into memory (Postgres is the source of truth —
    // overwrites anything with the same key loaded from the local file)
    const { rows } = await client.query('SELECT key, value FROM boz_kv');
    for (const row of rows) {
      try { store[row.key] = JSON.parse(row.value); } catch { store[row.key] = row.value; }
    }

    pgLibrary = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: isInternalHost ? false : { rejectUnauthorized: false }, max: 2, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 60_000, statement_timeout: 30_000 });
    pgLibrary.on('error', err => console.warn('[db] library connection lost, will reconnect:', err.message));
    pgClient = client;
    pgReady  = true;
    console.log(`[db] PostgreSQL connected: ${rows.length} keys loaded. All writes are now persisted durably.`);
  } catch (err) {
    console.error('[db] PostgreSQL connection failed:', err.message);
    throw err;
  }
}

// Everything that imports this file waits here until the saved data is in
// memory. The server keeps several lists (donations, events, submitted
// results, notices...) that are read once at startup. They used to be read
// before the database had loaded, so they started out empty after every
// deploy and the next save replaced the real list with the short one.
//
// If the database cannot be reached the server does not start. Running with
// no data would lose whatever people submit; stopping lets Railway keep the
// previous version online and try again.
const CONNECT_ATTEMPTS = 6;
for (let attempt = 1; ; attempt++) {
  try { await initPostgres(); break; }
  catch (err) {
    if (attempt >= CONNECT_ATTEMPTS) {
      console.error(`[db] Could not load the saved data after ${attempt} attempts. Stopping so nothing is lost or overwritten.`);
      process.exit(1);
    }
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
}

export function getPersistenceStatus() {
  return {
    databaseUrlConfigured: !!process.env.DATABASE_URL,
    connected: pgReady,
    connectFailed: false,
    unsavedWrites: pendingPgWrites.size,
    mode: pgReady ? 'postgresql' : 'ephemeral-file',
    dataDir: DATA_DIR,
    keyCount: Object.keys(store).length,
  };
}

// ── Flush helpers ─────────────────────────────────────────────────────────────
let flushTimer = null;
function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try { fs.writeFileSync(DB_PATH, JSON.stringify(store), 'utf8'); } catch {}
  }, 200);
}

let retryTimer = null;
function retryLater() {
  if (retryTimer) return;
  retryTimer = setTimeout(async () => {
    retryTimer = null;
    const batch = [...pendingPgWrites];
    pendingPgWrites.clear();
    for (const [key, value] of batch) {
      // A newer write to the same key wins.
      if (pendingPgWrites.has(key)) continue;
      if (value === '__DELETE__') { if (!(key in store)) await pgDel(key); } else await pgSet(key, store[key] ?? value);
    }
  }, 5000);
  retryTimer.unref?.();
}

async function pgSet(key, value) {
  if (!pgReady) return;
  const json = JSON.stringify(value);
  try {
    await pgClient.query(
      `INSERT INTO boz_kv (key, value, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
      [key, json]
    );
    pendingPgWrites.delete(key); // an older failed write no longer matters
  } catch (e) {
    console.warn('[db] save failed, will retry:', key, e.message);
    pendingPgWrites.set(key, value);
    retryLater();
  }
}

async function pgDel(key) {
  if (!pgReady) return;
  try { await pgClient.query('DELETE FROM boz_kv WHERE key = $1', [key]); }
  catch (e) {
    console.warn('[db] delete failed, will retry:', key, e.message);
    if (!(key in store)) pendingPgWrites.set(key, '__DELETE__');
    retryLater();
  }
}

// ── Public KV interface ───────────────────────────────────────────────────────
export const kv = {
  get(key) {
    const v = store[key];
    return v === undefined ? null : v;
  },
  set(key, value) {
    store[key] = value;
    scheduleFlush();
    pgSet(key, value).catch(() => {});
  },
  del(key) {
    delete store[key];
    scheduleFlush();
    pgDel(key).catch(() => {});
  },
  getByPrefix(prefix) {
    return Object.keys(store).filter(k => k.startsWith(prefix)).map(k => store[k]);
  },
  getKeysByPrefix(prefix) {
    return Object.keys(store).filter(k => k.startsWith(prefix));
  },
  delByPrefix(prefix) {
    const keys = Object.keys(store).filter(k => k.startsWith(prefix));
    for (const k of keys) {
      delete store[k];
      pgDel(k).catch(() => {});
    }
    if (keys.length) scheduleFlush();
    return keys.length;
  },
  mset(pairs) {
    for (const [k, v] of pairs) {
      store[k] = v;
      pgSet(k, v).catch(() => {});
    }
    scheduleFlush();
  },
};

/** Runs SQL on the content library, or null when there is no database (tests, local use). */
export const librarySql = () => (pgReady ? (text, values) => pgLibrary.query(text, values) : null);

// ── Files (pictures and videos for posts) ─────────────────────────────────────
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const mediaPath = (id) => path.join(MEDIA_DIR, String(id).replace(/[^\w-]/g, ''));
export const blobs = {
  async put(id, mime, data) {
    if (pgReady) return void await pgClient.query('INSERT INTO boz_media (id, mime, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET mime = $2, data = $3', [id, mime, data]);
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    fs.writeFileSync(mediaPath(id), data);
  },
  async get(id) {
    if (pgReady) return (await pgClient.query('SELECT data FROM boz_media WHERE id = $1', [id])).rows[0]?.data || null;
    try { return fs.readFileSync(mediaPath(id)); } catch { return null; }
  },
  async del(id) {
    if (pgReady) return void await pgClient.query('DELETE FROM boz_media WHERE id = $1', [id]);
    try { fs.unlinkSync(mediaPath(id)); } catch {}
  },
};

// Railway sends SIGTERM before replacing the server: finish saving first.
process.once('SIGTERM', async () => {
  try { if (pgClient) await Promise.race([Promise.all([pgClient.end(), pgLibrary.end()]), new Promise(r => setTimeout(r, 8000))]); } catch {}
  process.exit(0);
});

process.on('exit', () => {
  if (flushTimer) {
    clearTimeout(flushTimer);
    try { fs.writeFileSync(DB_PATH, JSON.stringify(store), 'utf8'); } catch {}
  }
});

export default { store };
