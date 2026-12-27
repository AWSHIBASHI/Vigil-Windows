/**
 * Vigil v0.5 Partner Relay (1v1 Companion Mode)
 * Cloudflare Workers + KV zero-ops relay with strict L1+L2 server-side allowlist sanitization.
 * Zero external dependencies — Web Standard APIs only.
 */

const SERVICE_NAME = "vigil-partner-relay";
const SERVICE_VERSION = 1;

const ROOM_ID_RE = /^[a-zA-Z0-9_-]{8,48}$/;
const AUTH_HASH_RE = /^[a-f0-9]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_MEMBERS = new Set(["host", "guest"]);

const MAX_PRESENCE_BYTES = 2048;
const MAX_DAY_BYTES = 24576;
const MAX_REACT_BYTES = 2048;

const MAX_SESSIONS_PER_DAY = 40;
const MAX_SNAPSHOT_DAYS = 14;

const TTL_META_SECONDS = 90 * 24 * 60 * 60; // 90 days (7,776,000s)
const META_REFRESH_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000; // Refresh meta TTL at most once every 7 days
const TTL_PRESENCE_SECONDS = 180; // 3 minutes
const TTL_DAY_SECONDS = 30 * 24 * 60 * 60; // 30 days (2,592,000s)
const TTL_REACT_SECONDS = 30 * 24 * 60 * 60; // 30 days (2,592,000s)

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function jsonResponse(data, status = 200, extraHeaders = null) {
  const headers = extraHeaders ? { ...JSON_HEADERS, ...extraHeaders } : JSON_HEADERS;
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(status, error, extra = null, extraHeaders = null) {
  const payload = extra ? { ok: false, error, ...extra } : { ok: false, error };
  return jsonResponse(payload, status, extraHeaders);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidDateStr(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function sanitizeString(value, maxLen, { trim = true } = {}) {
  if (typeof value !== "string") return "";
  const normalized = trim ? value.trim() : value;
  return normalized.length > maxLen ? normalized.slice(0, maxLen) : normalized;
}

function sanitizeTimeValue(value) {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.trunc(value);
  }
  if (typeof value === "string") {
    return sanitizeString(value, 64);
  }
  return "";
}

function sanitizeInt(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  const rounded = Math.trunc(num);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

function sanitizeMinutes(value, min = 0, max = 2880) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  if (num < min) return min;
  if (num > max) return max;
  return Math.round(num * 100) / 100;
}

function sanitizeTimestamp(value) {
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) {
    return Math.trunc(num);
  }
  return Date.now();
}

/**
 * Constant-time string comparison using Web Crypto SHA-256 digests.
 * Uses crypto.subtle.timingSafeEqual in Workers and falls back to constant-time
 * byte XOR in standard Node.js runtime tests.
 */
async function timingSafeEqualStrings(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") {
    return false;
  }
  const encoder = new TextEncoder();
  const [providedDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);

  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(providedDigest, expectedDigest);
  }

  const a = new Uint8Array(providedDigest);
  const b = new Uint8Array(expectedDigest);
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Streams request body with strict byte-size enforcement to prevent unbounded buffering.
 */
async function readJsonBodyWithLimit(request, maxBytes) {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, status: 413, error: "payload_too_large" };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: "empty_body" };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          return { ok: false, status: 413, error: "payload_too_large" };
        }
        chunks.push(value);
      }
    }
  } catch {
    return { ok: false, status: 400, error: "invalid_body" };
  }

  if (totalBytes === 0) {
    return { ok: false, status: 400, error: "empty_body" };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(merged);
  } catch {
    return { ok: false, status: 400, error: "invalid_utf8" };
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, status: 400, error: "invalid_json" };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, status: 400, error: "invalid_json" };
  }

  return { ok: true, data: parsed };
}

function kvMetaKey(roomId) {
  return `room:${roomId}:meta`;
}

function kvPresenceKey(roomId, memberId) {
  return `room:${roomId}:presence:${memberId}`;
}

function kvDayKey(roomId, date, memberId) {
  return `room:${roomId}:day:${date}:${memberId}`;
}

function kvReactKey(roomId, date, memberId) {
  return `room:${roomId}:react:${date}:${memberId}`;
}

function getAuthHeader(request) {
  const raw = request.headers.get("X-Room-Auth");
  if (typeof raw !== "string") return null;
  const auth = raw.trim();
  if (!AUTH_HASH_RE.test(auth)) return null;
  return auth;
}

/**
 * Verifies X-Room-Auth against stored room metadata.
 * - Existing room: constant-time verification; mismatch => 403.
 * - Uninitialized room:
 *   - PUT: allowed to initialize after payload validation (returns needsInit: true).
 *   - GET snapshot: returns uninitialized empty state without creating metadata.
 *   - POST react: rejected with 403 (cannot write into an uninitialized room).
 */
async function authenticateRoom(kv, roomId, providedAuth, { allowAutoInit = false, allowUninitializedRead = false } = {}) {
  if (!providedAuth) {
    return { ok: false, response: errorResponse(403, "unauthorized") };
  }

  const meta = await kv.get(kvMetaKey(roomId), "json");
  if (!meta) {
    if (allowAutoInit) {
      return { ok: true, meta: null, needsInit: true, needsRefresh: false };
    }
    if (allowUninitializedRead) {
      return { ok: true, meta: null, needsInit: false, needsRefresh: false };
    }
    return { ok: false, response: errorResponse(403, "unauthorized") };
  }

  if (typeof meta.authHash !== "string" || !AUTH_HASH_RE.test(meta.authHash)) {
    return { ok: false, response: errorResponse(403, "unauthorized") };
  }

  const matched = await timingSafeEqualStrings(providedAuth, meta.authHash);
  if (!matched) {
    return { ok: false, response: errorResponse(403, "unauthorized") };
  }

  const lastTouched = Number(meta.updatedAt || meta.createdAt || 0);
  const needsRefresh = allowAutoInit && Date.now() - lastTouched > META_REFRESH_THRESHOLD_MS;

  return { ok: true, meta, needsInit: false, needsRefresh };
}

async function persistRoomMetaIfNeeded(kv, roomId, authResult, providedAuth) {
  if (authResult.needsInit) {
    const now = Date.now();
    await kv.put(
      kvMetaKey(roomId),
      JSON.stringify({ authHash: providedAuth, createdAt: now }),
      { expirationTtl: TTL_META_SECONDS }
    );
    return;
  }

  if (authResult.needsRefresh && authResult.meta) {
    await kv.put(
      kvMetaKey(roomId),
      JSON.stringify({
        authHash: authResult.meta.authHash,
        createdAt: authResult.meta.createdAt || Date.now(),
        updatedAt: Date.now(),
      }),
      { expirationTtl: TTL_META_SECONDS }
    );
  }
}

/**
 * Presence allowlist sanitizer.
 */
function sanitizePresencePayload(body, memberId) {
  return {
    memberId,
    nickname: sanitizeString(body.nickname, 32),
    active: Boolean(body.active),
    paused: Boolean(body.paused),
    stateText: sanitizeString(body.stateText, 80),
    todayCount: sanitizeInt(body.todayCount, 0, 1000),
    todayMinutes: sanitizeMinutes(body.todayMinutes, 0, 2880),
    updatedAt: sanitizeTimestamp(body.updatedAt),
  };
}

/**
 * Strict server-side L1+L2 allowlist sanitizer for daily partner reports.
 * Drops all unknown or sensitive fields (e.g. apps, events, screenshot, idle, file paths, keys)
 * and excludes any session explicitly marked privateOnly === true.
 */
function sanitizeDaySession(item) {
  return {
    id: sanitizeString(item.id, 64),
    task: sanitizeString(item.task, 160),
    start: sanitizeTimeValue(item.start),
    end: sanitizeTimeValue(item.end),
    minutes: sanitizeMinutes(item.minutes, 0, 1440),
    planMinutes: sanitizeMinutes(item.planMinutes, 0, 1440),
    criteria: sanitizeString(item.criteria, 240),
    result: sanitizeString(item.result, 40),
    activitySummary: sanitizeString(item.activitySummary, 300),
    note: sanitizeString(item.note, 400),
    offline: Boolean(item.offline),
  };
}

function sanitizeDayPayload(body, date, memberId) {
  const rawSessions = Array.isArray(body.sessions) ? body.sessions : [];
  const sessions = [];

  for (const item of rawSessions) {
    if (sessions.length >= MAX_SESSIONS_PER_DAY) break;
    if (!isPlainObject(item)) continue;
    if (item.privateOnly === true) continue;
    sessions.push(sanitizeDaySession(item));
  }

  return {
    memberId,
    nickname: sanitizeString(body.nickname, 32),
    date,
    segmentsCount: sanitizeInt(body.segmentsCount, 0, 1000),
    totalMinutes: sanitizeMinutes(body.totalMinutes, 0, 2880),
    offlineMinutes: sanitizeMinutes(body.offlineMinutes, 0, 2880),
    restDay: Boolean(body.restDay),
    aiDigest: sanitizeString(body.aiDigest, 600),
    sessions,
    updatedAt: sanitizeTimestamp(body.updatedAt),
  };
}

function validateAndSanitizeReactPayload(body) {
  if (typeof body.fromMember !== "string" || !VALID_MEMBERS.has(body.fromMember)) {
    return { ok: false, error: "invalid_member_id" };
  }
  if (!isValidDateStr(body.date)) {
    return { ok: false, error: "invalid_date" };
  }
  if (typeof body.sticker !== "string") {
    return { ok: false, error: "invalid_sticker" };
  }
  const sticker = body.sticker.trim();
  if (sticker.length === 0 || sticker.length > 24) {
    return { ok: false, error: "invalid_sticker" };
  }

  let note = "";
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== "string") {
      return { ok: false, error: "invalid_note" };
    }
    note = body.note.trim();
    if (note.length > 120) {
      return { ok: false, error: "invalid_note" };
    }
  }

  return {
    ok: true,
    data: {
      fromMember: body.fromMember,
      date: body.date,
      sticker,
      note,
      updatedAt: sanitizeTimestamp(body.updatedAt),
    },
  };
}

function parseSnapshotDays(date, daysParam) {
  if (daysParam === null || daysParam.trim() === "") {
    return { ok: true, days: [date] };
  }

  const rawParts = daysParam.split(",");
  const uniqueDays = [];
  const seen = new Set();

  for (const raw of rawParts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (!isValidDateStr(trimmed)) {
      return { ok: false, error: "invalid_days" };
    }
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      uniqueDays.push(trimmed);
      if (uniqueDays.length > MAX_SNAPSHOT_DAYS) {
        return { ok: false, error: "too_many_days" };
      }
    }
  }

  if (uniqueDays.length === 0) {
    return { ok: true, days: [date] };
  }

  return { ok: true, days: uniqueDays };
}

async function handlePutPresence(request, kv, roomId, memberId) {
  if (!VALID_MEMBERS.has(memberId)) {
    return errorResponse(400, "invalid_member_id");
  }

  const providedAuth = getAuthHeader(request);
  const auth = await authenticateRoom(kv, roomId, providedAuth, { allowAutoInit: true });
  if (!auth.ok) return auth.response;

  const parsed = await readJsonBodyWithLimit(request, MAX_PRESENCE_BYTES);
  if (!parsed.ok) {
    return errorResponse(parsed.status, parsed.error);
  }

  const presence = sanitizePresencePayload(parsed.data, memberId);

  await Promise.all([
    persistRoomMetaIfNeeded(kv, roomId, auth, providedAuth),
    kv.put(kvPresenceKey(roomId, memberId), JSON.stringify(presence), {
      expirationTtl: TTL_PRESENCE_SECONDS,
    }),
  ]);

  return jsonResponse({ ok: true, roomId, memberId, presence });
}

async function handlePutDay(request, kv, roomId, date, memberId) {
  if (!isValidDateStr(date)) {
    return errorResponse(400, "invalid_date");
  }
  if (!VALID_MEMBERS.has(memberId)) {
    return errorResponse(400, "invalid_member_id");
  }

  const providedAuth = getAuthHeader(request);
  const auth = await authenticateRoom(kv, roomId, providedAuth, { allowAutoInit: true });
  if (!auth.ok) return auth.response;

  const parsed = await readJsonBodyWithLimit(request, MAX_DAY_BYTES);
  if (!parsed.ok) {
    return errorResponse(parsed.status, parsed.error);
  }

  const day = sanitizeDayPayload(parsed.data, date, memberId);

  await Promise.all([
    persistRoomMetaIfNeeded(kv, roomId, auth, providedAuth),
    kv.put(kvDayKey(roomId, date, memberId), JSON.stringify(day), {
      expirationTtl: TTL_DAY_SECONDS,
    }),
  ]);

  return jsonResponse({ ok: true, roomId, date, memberId, day });
}

async function handleGetSnapshot(request, kv, url, roomId) {
  const date = url.searchParams.get("date");
  if (!isValidDateStr(date)) {
    return errorResponse(400, "invalid_date");
  }

  const daysParsed = parseSnapshotDays(date, url.searchParams.get("days"));
  if (!daysParsed.ok) {
    return errorResponse(400, daysParsed.error);
  }

  const providedAuth = getAuthHeader(request);
  const auth = await authenticateRoom(kv, roomId, providedAuth, { allowUninitializedRead: true });
  if (!auth.ok) return auth.response;

  const dayList = daysParsed.days;
  const serverTime = Date.now();

  if (!auth.meta) {
    const emptyDays = {};
    for (const d of dayList) {
      emptyDays[d] = { host: null, guest: null };
    }
    return jsonResponse({
      ok: true,
      roomId,
      date,
      serverTime,
      presence: { host: null, guest: null },
      days: emptyDays,
      reactions: { host: null, guest: null },
    });
  }

  const presencePromises = [
    kv.get(kvPresenceKey(roomId, "host"), "json"),
    kv.get(kvPresenceKey(roomId, "guest"), "json"),
  ];

  const reactPromises = [
    kv.get(kvReactKey(roomId, date, "host"), "json"),
    kv.get(kvReactKey(roomId, date, "guest"), "json"),
  ];

  const dayPromises = dayList.flatMap((d) => [
    kv.get(kvDayKey(roomId, d, "host"), "json"),
    kv.get(kvDayKey(roomId, d, "guest"), "json"),
  ]);

  const [presenceHost, presenceGuest, reactHost, reactGuest, ...dayValues] = await Promise.all([
    ...presencePromises,
    ...reactPromises,
    ...dayPromises,
  ]);

  const days = {};
  for (let i = 0; i < dayList.length; i += 1) {
    days[dayList[i]] = {
      host: dayValues[i * 2] ?? null,
      guest: dayValues[i * 2 + 1] ?? null,
    };
  }

  return jsonResponse({
    ok: true,
    roomId,
    date,
    serverTime,
    presence: {
      host: presenceHost ?? null,
      guest: presenceGuest ?? null,
    },
    days,
    reactions: {
      host: reactHost ?? null,
      guest: reactGuest ?? null,
    },
  });
}

async function handlePostReact(request, kv, roomId) {
  const providedAuth = getAuthHeader(request);
  const auth = await authenticateRoom(kv, roomId, providedAuth, { allowAutoInit: false });
  if (!auth.ok) return auth.response;

  const parsed = await readJsonBodyWithLimit(request, MAX_REACT_BYTES);
  if (!parsed.ok) {
    return errorResponse(parsed.status, parsed.error);
  }

  const validated = validateAndSanitizeReactPayload(parsed.data);
  if (!validated.ok) {
    return errorResponse(400, validated.error);
  }

  const reaction = validated.data;
  await kv.put(
    kvReactKey(roomId, reaction.date, reaction.fromMember),
    JSON.stringify(reaction),
    { expirationTtl: TTL_REACT_SECONDS }
  );

  return jsonResponse({ ok: true, roomId, reaction });
}

async function routeRequest(request, env) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();

  if (pathname === "/health") {
    if (method !== "GET") {
      return errorResponse(405, "method_not_allowed", null, { Allow: "GET" });
    }
    return jsonResponse({ ok: true, service: SERVICE_NAME, version: SERVICE_VERSION });
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length < 4 || segments[0] !== "v1" || segments[1] !== "room") {
    return errorResponse(404, "not_found");
  }

  const kv = env?.VIGIL_RELAY;
  if (!kv || typeof kv.get !== "function" || typeof kv.put !== "function") {
    console.error(JSON.stringify({ message: "VIGIL_RELAY KV binding is missing", pathname }));
    return errorResponse(500, "kv_not_configured");
  }

  const roomId = segments[2];
  const resource = segments[3];

  if (resource === "presence" && segments.length === 5) {
    if (method !== "PUT") {
      return errorResponse(405, "method_not_allowed", null, { Allow: "PUT" });
    }
    if (!ROOM_ID_RE.test(roomId)) {
      return errorResponse(400, "invalid_room_id");
    }
    return handlePutPresence(request, kv, roomId, segments[4]);
  }

  if (resource === "day" && segments.length === 6) {
    if (method !== "PUT") {
      return errorResponse(405, "method_not_allowed", null, { Allow: "PUT" });
    }
    if (!ROOM_ID_RE.test(roomId)) {
      return errorResponse(400, "invalid_room_id");
    }
    return handlePutDay(request, kv, roomId, segments[4], segments[5]);
  }

  if (resource === "snapshot" && segments.length === 4) {
    if (method !== "GET") {
      return errorResponse(405, "method_not_allowed", null, { Allow: "GET" });
    }
    if (!ROOM_ID_RE.test(roomId)) {
      return errorResponse(400, "invalid_room_id");
    }
    return handleGetSnapshot(request, kv, url, roomId);
  }

  if (resource === "react" && segments.length === 4) {
    if (method !== "POST") {
      return errorResponse(405, "method_not_allowed", null, { Allow: "POST" });
    }
    if (!ROOM_ID_RE.test(roomId)) {
      return errorResponse(400, "invalid_room_id");
    }
    return handlePostReact(request, kv, roomId);
  }

  return errorResponse(404, "not_found");
}

export default {
  async fetch(request, env) {
    try {
      return await routeRequest(request, env);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        JSON.stringify({
          message: "unhandled relay error",
          error: message,
          method: request?.method,
        })
      );
      return errorResponse(500, "internal_error");
    }
  },
};
