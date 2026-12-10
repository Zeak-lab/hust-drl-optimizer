import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
export const DB_PATH = path.join(DATA_DIR, 'events.db');
const SEED_JSON_PATH = path.join(DATA_DIR, 'events-2026-1.json');

export const MAX_TITLE_WORDS = 10;

export function truncateTitleWords(title, maxWords = MAX_TITLE_WORDS) {
  const cleaned = String(title ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const words = cleaned.split(' ');
  if (words.length <= maxWords) return cleaned;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SECRET_KEY || '').trim();
  if (url && key) return { url, key };
  return null;
}

export function isSupabaseEnabled() {
  return Boolean(getSupabaseConfig());
}

async function supabaseFetch(endpoint, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error('Supabase is not configured');

  const resp = await fetch(`${cfg.url}/rest/v1/${endpoint}`, {
    ...options,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Supabase HTTP ${resp.status}: ${text.slice(0, 240)}`);
  }

  const contentType = resp.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return resp.json();
  }
  return null;
}

// ---------- Local SQLite Fallback ----------
let sqliteInstance = null;

function getSqliteDb() {
  if (sqliteInstance) return sqliteInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      criteria_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  sqliteInstance = db;
  return db;
}

function loadSeedEvents() {
  if (!fs.existsSync(SEED_JSON_PATH)) return [];
  const raw = JSON.parse(fs.readFileSync(SEED_JSON_PATH, 'utf8'));
  return Array.isArray(raw) ? raw : [];
}

// ---------- Unified Async DB API (Supabase primary, SQLite fallback) ----------

export async function initDatabase() {
  if (isSupabaseEnabled()) {
    const existing = await supabaseFetch('events?select=id&limit=1');
    if (Array.isArray(existing) && existing.length === 0) {
      const seed = loadSeedEvents();
      if (seed.length > 0) {
        await upsertEvents(seed);
        await setMeta('last_synced_at', new Date().toISOString());
      }
    }
    return getDbStats();
  }

  const db = getSqliteDb();
  const row = db.prepare('SELECT COUNT(*) AS count FROM events').get();
  if (!row || Number(row.count) === 0) {
    const seed = loadSeedEvents();
    if (seed.length > 0) {
      await upsertEvents(seed);
      await setMeta('last_synced_at', new Date().toISOString());
    }
  }
  return getDbStats();
}

export async function setMeta(key, value) {
  if (isSupabaseEnabled()) {
    await supabaseFetch('sync_meta?on_conflict=key', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ key, value: String(value) }]),
    });
    return;
  }

  const db = getSqliteDb();
  db.prepare(
    `INSERT INTO sync_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(key, String(value));
}

export async function getMeta(key) {
  if (isSupabaseEnabled()) {
    const rows = await supabaseFetch(
      `sync_meta?select=value&key=eq.${encodeURIComponent(key)}&limit=1`,
    );
    return Array.isArray(rows) && rows[0] ? String(rows[0].value) : null;
  }

  const db = getSqliteDb();
  const row = db.prepare('SELECT value FROM sync_meta WHERE key = ?').get(key);
  return row ? String(row.value) : null;
}

export async function upsertEvents(items) {
  const now = new Date().toISOString();
  const sanitized = [];
  for (const item of items) {
    const id = Number(item.id);
    if (!Number.isFinite(id) || id <= 0) continue;
    sanitized.push({
      id,
      title: truncateTitleWords(item.title, MAX_TITLE_WORDS),
      criteria: Array.isArray(item.criteria) ? item.criteria : [],
      updated_at: now,
    });
  }
  if (sanitized.length === 0) return;

  if (isSupabaseEnabled()) {
    // Batch upsert in chunks of 100
    for (let i = 0; i < sanitized.length; i += 100) {
      const chunk = sanitized.slice(i, i + 100);
      await supabaseFetch('events?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(chunk),
      });
    }
    return;
  }

  const db = getSqliteDb();
  const stmt = db.prepare(
    `INSERT INTO events (id, title, criteria_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       criteria_json = excluded.criteria_json,
       updated_at = excluded.updated_at`,
  );
  db.exec('BEGIN');
  try {
    for (const row of sanitized) {
      stmt.run(row.id, row.title, JSON.stringify(row.criteria), row.updated_at);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export async function getAllEvents() {
  if (isSupabaseEnabled()) {
    const rows = await supabaseFetch('events?select=id,title,criteria&order=id.desc&limit=2000');
    return (Array.isArray(rows) ? rows : []).map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      criteria: Array.isArray(r.criteria) ? r.criteria : [],
    }));
  }

  const db = getSqliteDb();
  const rows = db.prepare('SELECT id, title, criteria_json FROM events ORDER BY id DESC').all();
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    criteria: JSON.parse(String(r.criteria_json)),
  }));
}

export async function getHighestEventId() {
  if (isSupabaseEnabled()) {
    const rows = await supabaseFetch('events?select=id&order=id.desc&limit=1');
    return Array.isArray(rows) && rows[0] ? Number(rows[0].id) : 0;
  }

  const db = getSqliteDb();
  const row = db.prepare('SELECT MAX(id) AS maxId FROM events').get();
  return row && row.maxId ? Number(row.maxId) : 0;
}

export async function getDbStats() {
  if (isSupabaseEnabled()) {
    const [allRows, lastSyncedAt] = await Promise.all([
      supabaseFetch('events?select=id&order=id.desc&limit=2000'),
      getMeta('last_synced_at'),
    ]);
    const list = Array.isArray(allRows) ? allRows : [];
    return {
      provider: 'supabase',
      totalEvents: list.length,
      highestId: list.length > 0 ? Number(list[0].id) : 0,
      lowestId: list.length > 0 ? Number(list[list.length - 1].id) : 0,
      lastSyncedAt,
      dbSizeKb: 0,
      maxTitleWords: MAX_TITLE_WORDS,
    };
  }

  const db = getSqliteDb();
  const countRow = db
    .prepare('SELECT COUNT(*) AS count, MAX(id) AS maxId, MIN(id) AS minId FROM events')
    .get();
  let dbSizeKb = 0;
  try {
    if (fs.existsSync(DB_PATH)) {
      dbSizeKb = Math.round((fs.statSync(DB_PATH).size / 1024) * 10) / 10;
    }
  } catch {
    dbSizeKb = 0;
  }

  return {
    provider: 'sqlite',
    totalEvents: Number(countRow?.count ?? 0),
    highestId: Number(countRow?.maxId ?? 0),
    lowestId: Number(countRow?.minId ?? 0),
    lastSyncedAt: await getMeta('last_synced_at'),
    dbSizeKb,
    maxTitleWords: MAX_TITLE_WORDS,
  };
}
