const CTSV_DETAIL_URL = 'https://ctsv.hust.edu.vn/CTSV/Activity/GetActivityById';
const MAX_TITLE_WORDS = 10;
const REQUEST_DELAY_MS = 350;
const DEFAULT_STOP_AFTER_MISSING = 10;
const MAX_SCAN_IDS = 35;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function truncateTitleWords(title, maxWords = MAX_TITLE_WORDS) {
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

async function supabaseFetch(endpoint, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error('Thiếu biến môi trường SUPABASE_URL hoặc SUPABASE_SECRET_KEY trên Netlify.');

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
    throw new Error(`Supabase HTTP ${resp.status}: ${text.slice(0, 200)}`);
  }

  const contentType = resp.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return resp.json();
  return null;
}

async function getAllEvents() {
  const rows = await supabaseFetch('events?select=id,title,criteria&order=id.desc&limit=2000');
  return (Array.isArray(rows) ? rows : []).map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    criteria: Array.isArray(r.criteria) ? r.criteria : [],
  }));
}

async function getMeta(key) {
  const rows = await supabaseFetch(
    `sync_meta?select=value&key=eq.${encodeURIComponent(key)}&limit=1`,
  );
  return Array.isArray(rows) && rows[0] ? String(rows[0].value) : null;
}

async function setMeta(key, value) {
  await supabaseFetch('sync_meta?on_conflict=key', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ key, value: String(value) }]),
  });
}

async function getDbStats(eventsCache) {
  const list = eventsCache ?? (await getAllEvents());
  const lastSyncedAt = await getMeta('last_synced_at');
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

async function upsertEvents(items) {
  const now = new Date().toISOString();
  const sanitized = items
    .map((item) => ({
      id: Number(item.id),
      title: truncateTitleWords(item.title, MAX_TITLE_WORDS),
      criteria: Array.isArray(item.criteria) ? item.criteria : [],
      updated_at: now,
    }))
    .filter((row) => Number.isFinite(row.id) && row.id > 0);

  if (sanitized.length === 0) return;

  await supabaseFetch('events?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(sanitized),
  });
}

function parseCtsvActivityResponse(id, payload) {
  if (!payload || typeof payload !== 'object') return null;
  const activity = payload.Activity || payload.Data || payload.activity || payload;
  const title =
    activity?.AName || activity?.Title || activity?.Name || activity?.title || activity?.aName;
  if (!title || typeof title !== 'string' || !title.trim()) return null;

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
      if (typeof item === 'string' && item.trim()) criteria.push(item.trim());
      else if (item && typeof item === 'object') {
        const name = item.CName || item.Name || item.Title || item.CriteriaName || item.cName;
        if (typeof name === 'string' && name.trim()) criteria.push(name.trim());
      }
    }
  }

  return { id, title: truncateTitleWords(title), criteria };
}

async function fetchCtsvEventById(id, tokenCode) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'HUST-DRL-Optimizer/1.0 (netlify-incremental-sync)',
  };
  if (tokenCode) {
    headers.Authorization = tokenCode.startsWith('Bearer ') ? tokenCode : `Bearer ${tokenCode}`;
  }
  const body = tokenCode ? { AId: id, TokenCode: tokenCode } : { AId: id };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(CTSV_DETAIL_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (resp.status === 429 || resp.status === 403) return { error: 'RATE_LIMITED', status: resp.status };
    if (resp.status === 401) return { error: 'AUTH_REQUIRED', status: 401 };
    if (!resp.ok) return { error: 'HTTP_ERROR', status: resp.status };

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

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
    body: JSON.stringify(payload),
  };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return jsonResponse(204, {});
  }

  try {
    if (event.httpMethod === 'GET') {
      const events = await getAllEvents();
      const stats = await getDbStats(events);
      return jsonResponse(200, { events, stats });
    }

    if (event.httpMethod === 'POST') {
      const body = event.body ? JSON.parse(event.body) : {};
      const existingEvents = await getAllEvents();
      const currentMaxId = existingEvents.length > 0 ? existingEvents[0].id : 16078;
      const startId =
        Number.isFinite(Number(body?.startFromId)) && Number(body.startFromId) > 0
          ? Number(body.startFromId)
          : currentMaxId + 1;
      const stopAfterMissing = Math.min(
        15,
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
            warning = `CTSV tạm giới hạn truy cập (HTTP ${res.status}). Đã dừng ngay để tránh bị chặn.`;
          } else if (res.error === 'AUTH_REQUIRED') {
            warning = 'API CTSV yêu cầu TokenCode đăng nhập để tải sự kiện mới.';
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
          if (res.event.criteria.length > 0) addedEvents.push(res.event);
        }

        await sleep(REQUEST_DELAY_MS);
      }

      if (addedEvents.length > 0) {
        await upsertEvents(addedEvents);
      }
      await setMeta('last_synced_at', new Date().toISOString());

      const updatedEvents = await getAllEvents();
      const stats = await getDbStats(updatedEvents);

      return jsonResponse(200, {
        startId,
        checkedCount,
        addedCount: addedEvents.length,
        addedEvents,
        stoppedReason,
        warning,
        stats,
        events: updatedEvents,
      });
    }

    return jsonResponse(405, { error: 'Method not allowed' });
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Internal error',
    });
  }
}
