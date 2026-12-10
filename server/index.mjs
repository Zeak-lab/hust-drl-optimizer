import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getAllEvents,
  getDbStats,
  getHighestEventId,
  initDatabase,
  isSupabaseEnabled,
  setMeta,
  truncateTitleWords,
  upsertEvents,
} from './db.mjs';

// Load local .env if present (Node 24 built-in)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const PORT = Number(process.env.API_PORT || 3001);
const CTSV_DETAIL_URL = 'https://ctsv.hust.edu.vn/CTSV/Activity/GetActivityById';
const REQUEST_DELAY_MS = 350;
const DEFAULT_STOP_AFTER_MISSING = 10;
const MAX_SCAN_IDS = 60;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function parseCtsvActivityResponse(id, payload) {
  if (!payload || typeof payload !== 'object') return null;

  const activity = payload.Activity || payload.Data || payload.activity || payload;
  const title =
    activity?.AName ||
    activity?.Title ||
    activity?.Name ||
    activity?.title ||
    activity?.aName;

  if (!title || typeof title !== 'string' || !title.trim()) {
    return null;
  }

  const rawCriteria =
    activity?.CriteriaLst ||
    activity?.CriteriaList ||
    activity?.ListCriteria ||
    payload?.CriteriaLst ||
    payload?.CriteriaList ||
    [];

  const criteria = [];
  if (Array.isArray(rawCriteria)) {
    for (const item of rawCriteria) {
      if (typeof item === 'string' && item.trim()) {
        criteria.push(item.trim());
      } else if (item && typeof item === 'object') {
        const name = item.CName || item.Name || item.Title || item.CriteriaName || item.cName;
        if (typeof name === 'string' && name.trim()) {
          criteria.push(name.trim());
        }
      }
    }
  }

  return {
    id,
    title: truncateTitleWords(title),
    criteria,
  };
}

async function fetchCtsvEventById(id, tokenCode) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'HUST-DRL-Optimizer/1.0 (polite-incremental-sync)',
  };
  if (tokenCode) {
    headers.Authorization = tokenCode.startsWith('Bearer ') ? tokenCode : `Bearer ${tokenCode}`;
  }

  const body = tokenCode ? { AId: id, TokenCode: tokenCode } : { AId: id };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(CTSV_DETAIL_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (resp.status === 429 || resp.status === 403) {
      return { error: 'RATE_LIMITED', status: resp.status };
    }
    if (resp.status === 401) {
      return { error: 'AUTH_REQUIRED', status: 401 };
    }
    if (!resp.ok) {
      return { error: 'HTTP_ERROR', status: resp.status };
    }

    const json = await resp.json();
    const respCode = json?.RespCode ?? json?.respCode;
    if (respCode !== undefined && Number(respCode) !== 0 && !json?.Activity && !json?.AName) {
      const msg = String(json?.RespText || json?.Message || '');
      if (/token|đăng nhập|unauthorized|hết hạn/i.test(msg)) {
        return { error: 'AUTH_REQUIRED', message: msg };
      }
      return { missing: true };
    }

    const parsed = parseCtsvActivityResponse(id, json);
    if (!parsed) return { missing: true };
    return { event: parsed };
  } catch (err) {
    return { error: 'NETWORK_ERROR', message: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function handleIncrementalSync(body) {
  const currentMaxId = await getHighestEventId();
  const startId =
    Number.isFinite(Number(body?.startFromId)) && Number(body.startFromId) > 0
      ? Number(body.startFromId)
      : currentMaxId + 1;
  const stopAfterMissing = Math.min(
    20,
    Math.max(3, Number(body?.stopAfterMissing) || DEFAULT_STOP_AFTER_MISSING),
  );
  const tokenCode = typeof body?.token === 'string' ? body.token.trim() : '';

  const addedEvents = [];
  let checkedCount = 0;
  let consecutiveMissing = 0;
  let warning = null;
  let stoppedReason = 'reached_end';

  for (let offset = 0; offset < MAX_SCAN_IDS; offset++) {
    const id = startId + offset;
    checkedCount++;

    const res = await fetchCtsvEventById(id, tokenCode);

    if (res.error) {
      stoppedReason = res.error;
      if (res.error === 'RATE_LIMITED') {
        warning = `CTSV tạm giới hạn truy cập (HTTP ${res.status}). Đã dừng ngay để tránh bị chặn IP.`;
      } else if (res.error === 'AUTH_REQUIRED') {
        warning =
          'API CTSV yêu cầu TokenCode đăng nhập để tải sự kiện mới. Bạn có thể dán TokenCode CTSV hoặc thử lại sau.';
      } else {
        warning = `Không thể kết nối CTSV tại ID #${id} (${res.message || res.status}).`;
      }
      break;
    }

    if (res.missing || !res.event) {
      consecutiveMissing++;
      if (consecutiveMissing >= stopAfterMissing) {
        stoppedReason = 'consecutive_missing';
        break;
      }
    } else {
      consecutiveMissing = 0;
      if (res.event.criteria.length > 0) {
        addedEvents.push(res.event);
      }
    }

    await sleep(REQUEST_DELAY_MS);
  }

  if (addedEvents.length > 0) {
    await upsertEvents(addedEvents);
  }
  await setMeta('last_synced_at', new Date().toISOString());

  const [stats, events] = await Promise.all([getDbStats(), getAllEvents()]);

  return {
    startId,
    checkedCount,
    addedCount: addedEvents.length,
    addedEvents,
    stoppedReason,
    warning,
    stats,
    events,
  };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/events') {
      const [events, stats] = await Promise.all([getAllEvents(), getDbStats()]);
      sendJson(res, 200, { events, stats });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/events/sync') {
      const body = await readJsonBody(req);
      const result = await handleIncrementalSync(body);
      sendJson(res, 200, result);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
});

initDatabase()
  .then((initStats) => {
    server.listen(PORT, () => {
      const providerLabel = isSupabaseEnabled() ? 'Supabase Cloud' : 'Local SQLite';
      console.log(
        `[HUST DRL DB API] Listening on http://localhost:${PORT} | ${providerLabel}: ${initStats.totalEvents} events (max #${initStats.highestId})`,
      );
    });
  })
  .catch((err) => {
    console.error('[HUST DRL DB API] Startup error:', err.message);
    process.exit(1);
  });
