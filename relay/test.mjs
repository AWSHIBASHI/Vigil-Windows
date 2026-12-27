import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import worker from "./src/index.js";

/**
 * In-memory Cloudflare KV mock supporting get(key, "json"), put(key, val, { expirationTtl }),
 * and deterministic clock advancement for TTL assertions.
 */
function createMockKV() {
  let nowMs = 1_798_250_000_000;
  const store = new Map();

  return {
    _store: store,
    advanceSeconds(sec) {
      nowMs += sec * 1000;
    },
    getMeta(key) {
      return store.get(key) ?? null;
    },
    async get(key, type) {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt !== null && nowMs >= entry.expiresAt) {
        store.delete(key);
        return null;
      }
      if (type === "json") {
        return JSON.parse(entry.value);
      }
      return entry.value;
    },
    async put(key, value, options = {}) {
      const ttl = typeof options.expirationTtl === "number" ? options.expirationTtl : null;
      store.set(key, {
        value: String(value),
        expirationTtl: ttl,
        expiresAt: ttl !== null ? nowMs + ttl * 1000 : null,
      });
    },
  };
}

function sha256Hex(input) {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

function makeRequest(path, { method = "GET", headers = {}, body } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
    if (!init.headers["Content-Type"]) {
      init.headers["Content-Type"] = "application/json";
    }
  }
  return new Request(`https://relay.example.workers.dev${path}`, init);
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// 1. Health & routing errors
test("GET /health returns service metadata; non-GET returns 405; unknown returns 404", async () => {
  const env = { VIGIL_RELAY: createMockKV() };

  const okRes = await worker.fetch(makeRequest("/health"), env);
  assert.equal(okRes.status, 200);
  assert.deepEqual(await okRes.json(), {
    ok: true,
    service: "vigil-partner-relay",
    version: 1,
  });

  const badMethod = await worker.fetch(makeRequest("/health", { method: "POST" }), env);
  assert.equal(badMethod.status, 405);
  assert.equal(badMethod.headers.get("Allow"), "GET");

  const notFound = await worker.fetch(makeRequest("/v1/unknown"), env);
  assert.equal(notFound.status, 404);
  assert.equal((await notFound.json()).error, "not_found");
});

// 2. Path validation (roomId, memberId, date, HTTP method)
test("Rejects invalid roomId, non-1v1 memberId, invalid date, and wrong HTTP methods", async () => {
  const kv = createMockKV();
  const env = { VIGIL_RELAY: kv };
  const auth = sha256Hex("room_valid_01:secret");
  const headers = { "X-Room-Auth": auth };

  // roomId too short / invalid chars / too long
  for (const badRoom of ["short7", "room$bad12", "a".repeat(49)]) {
    const res = await worker.fetch(
      makeRequest(`/v1/room/${badRoom}/presence/host`, { method: "PUT", headers, body: {} }),
      env
    );
    assert.equal(res.status, 400, `expected 400 for roomId=${badRoom}`);
    assert.equal((await res.json()).error, "invalid_room_id");
  }

  // memberId strictly host or guest (1v1 only)
  for (const badMember of ["guest2", "admin", "HOST", "third"]) {
    const res = await worker.fetch(
      makeRequest(`/v1/room/room_valid_01/presence/${badMember}`, { method: "PUT", headers, body: {} }),
      env
    );
    assert.equal(res.status, 400, `expected 400 for memberId=${badMember}`);
    assert.equal((await res.json()).error, "invalid_member_id");
  }

  // invalid calendar dates
  for (const badDate of ["2026-13-01", "2026-02-30", "26-12-26", "not-a-date"]) {
    const res = await worker.fetch(
      makeRequest(`/v1/room/room_valid_01/day/${badDate}/host`, { method: "PUT", headers, body: {} }),
      env
    );
    assert.equal(res.status, 400, `expected 400 for date=${badDate}`);
    assert.equal((await res.json()).error, "invalid_date");
  }

  // wrong methods
  assert.equal(
    (await worker.fetch(makeRequest("/v1/room/room_valid_01/presence/host", { method: "GET", headers }), env)).status,
    405
  );
  assert.equal(
    (await worker.fetch(makeRequest("/v1/room/room_valid_01/day/2026-12-26/host", { method: "POST", headers }), env)).status,
    405
  );
  assert.equal(
    (await worker.fetch(makeRequest("/v1/room/room_valid_01/snapshot?date=2026-12-26", { method: "POST", headers }), env)).status,
    405
  );
  assert.equal(
    (await worker.fetch(makeRequest("/v1/room/room_valid_01/react", { method: "PUT", headers }), env)).status,
    405
  );
});

// 3. Room auth initialization & strict rejection
test("Registers room authHash on first PUT (90d TTL) and blocks unauthorized requests with 403", async () => {
  const kv = createMockKV();
  const env = { VIGIL_RELAY: kv };
  const roomId = "r_couple_2026_01";
  const goodAuth = sha256Hex(`${roomId}:super-secret-hex`);
  const wrongAuth = sha256Hex(`${roomId}:wrong-secret-hex`);

  // Missing or malformed X-Room-Auth
  for (const badHeader of [undefined, "", "abc123", goodAuth.toUpperCase()]) {
    const headers = badHeader === undefined ? {} : { "X-Room-Auth": badHeader };
    const res = await worker.fetch(
      makeRequest(`/v1/room/${roomId}/presence/host`, { method: "PUT", headers, body: { active: true } }),
      env
    );
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { ok: false, error: "unauthorized" });
  }

  // Uninitialized room: POST /react must fail 403; GET /snapshot returns empty without registering meta
  const earlyReact = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/react`, {
      method: "POST",
      headers: { "X-Room-Auth": goodAuth },
      body: { fromMember: "host", date: "2026-12-26", sticker: "很棒", note: "加油" },
    }),
    env
  );
  assert.equal(earlyReact.status, 403);
  assert.equal(kv.getMeta(`room:${roomId}:meta`), null);

  const earlySnap = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/snapshot?date=2026-12-26`, {
      headers: { "X-Room-Auth": goodAuth },
    }),
    env
  );
  assert.equal(earlySnap.status, 200);
  assert.equal(kv.getMeta(`room:${roomId}:meta`), null);

  // First valid PUT initializes room meta with 90-day TTL
  const firstPut = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/presence/host`, {
      method: "PUT",
      headers: { "X-Room-Auth": goodAuth },
      body: { nickname: "我", active: true, stateText: "专注中", todayCount: 2, todayMinutes: 75 },
    }),
    env
  );
  assert.equal(firstPut.status, 200);
  const metaEntry = kv.getMeta(`room:${roomId}:meta`);
  assert.ok(metaEntry);
  assert.equal(metaEntry.expirationTtl, 90 * 86400);
  assert.equal(JSON.parse(metaEntry.value).authHash, goodAuth);

  // Wrong auth must be rejected across all 4 authenticated endpoints
  const wrongHeaders = { "X-Room-Auth": wrongAuth };
  const checks = [
    worker.fetch(makeRequest(`/v1/room/${roomId}/presence/guest`, { method: "PUT", headers: wrongHeaders, body: {} }), env),
    worker.fetch(makeRequest(`/v1/room/${roomId}/day/2026-12-26/guest`, { method: "PUT", headers: wrongHeaders, body: {} }), env),
    worker.fetch(makeRequest(`/v1/room/${roomId}/snapshot?date=2026-12-26`, { headers: wrongHeaders }), env),
    worker.fetch(
      makeRequest(`/v1/room/${roomId}/react`, {
        method: "POST",
        headers: wrongHeaders,
        body: { fromMember: "guest", date: "2026-12-26", sticker: "辛苦啦" },
      }),
      env
    ),
  ];
  const responses = await Promise.all(checks);
  for (const res of responses) {
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { ok: false, error: "unauthorized" });
  }
});

// 4. Presence sanitization, TTL, and 2KB limit
test("PUT /presence sanitizes allowlist, enforces path memberId, sets 180s TTL, and rejects >2048B", async () => {
  const kv = createMockKV();
  const env = { VIGIL_RELAY: kv };
  const roomId = "r_presence_test01";
  const auth = sha256Hex(`${roomId}:secret`);
  const headers = { "X-Room-Auth": auth };

  const res = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/presence/host`, {
      method: "PUT",
      headers,
      body: {
        memberId: "guest", // spoof attempt must be overwritten by path param
        nickname: "  小绿  ",
        active: 1,
        paused: 0,
        stateText: "正在写论文",
        todayCount: 3,
        todayMinutes: 120.5,
        updatedAt: 1798250000123,
        apps: { WeChat: 99 },
        screenshot: "data:image/png;base64,...",
      },
    }),
    env
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.presence, {
    memberId: "host",
    nickname: "小绿",
    active: true,
    paused: false,
    stateText: "正在写论文",
    todayCount: 3,
    todayMinutes: 120.5,
    updatedAt: 1798250000123,
  });

  const stored = kv.getMeta(`room:${roomId}:presence:host`);
  assert.equal(stored.expirationTtl, 180);
  const storedObj = JSON.parse(stored.value);
  assert.equal("apps" in storedObj, false);
  assert.equal("screenshot" in storedObj, false);

  // Oversized body (> 2048 UTF-8 bytes) => 413
  const oversized = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/presence/host`, {
      method: "PUT",
      headers,
      body: { stateText: "中".repeat(700) }, // 2100+ UTF-8 bytes
    }),
    env
  );
  assert.equal(oversized.status, 413);
  assert.equal((await oversized.json()).error, "payload_too_large");

  // Invalid JSON => 400
  const badJson = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/presence/host`, {
      method: "PUT",
      headers,
      body: "{bad json",
    }),
    env
  );
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error, "invalid_json");
});

// 5. Day L1+L2 strict sanitization, 40 session cap, privateOnly defense, 30d TTL, 24KB limit
test("PUT /day strictly strips sensitive fields, filters privateOnly, caps at 40 sessions, sets 30d TTL, rejects >24KB", async () => {
  const kv = createMockKV();
  const env = { VIGIL_RELAY: kv };
  const roomId = "r_day_sanitize_01";
  const auth = sha256Hex(`${roomId}:secret`);
  const headers = { "X-Room-Auth": auth };

  const dirtySessions = [
    {
      id: "s_private",
      task: "私密日记",
      privateOnly: true,
      minutes: 25,
    },
    ...Array.from({ length: 45 }, (_, idx) => ({
      id: `s_${idx + 1}`,
      task: `任务 ${idx + 1}`,
      start: "09:00",
      end: "09:45",
      minutes: 45,
      planMinutes: 50,
      criteria: "完成章节草稿",
      result: "已完成",
      activitySummary: "阅读文献并整理要点",
      note: "节奏稳定",
      offline: idx === 0,
      // Sensitive fields that MUST be stripped:
      apps: [{ name: "Bilibili", seconds: 600 }],
      events: [{ type: "distracted", at: 123 }],
      screenshot: "base64-secret-image",
      windowTitle: "微信 - 私聊",
      filePath: "C:\\Users\\secret\\doc.md",
      apiKey: "sk-123456",
    })),
  ];

  const res = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/day/2026-12-26/host`, {
      method: "PUT",
      headers,
      body: {
        memberId: "guest", // must be forced to host
        nickname: "小森",
        date: "2020-01-01", // must be forced to 2026-12-26
        segmentsCount: 4,
        totalMinutes: 180,
        offlineMinutes: 45,
        restDay: false,
        aiDigest: "今天完成了核心实验推导与初稿整理。整体专注连贯。",
        sessions: dirtySessions,
        updatedAt: 1798251000000,
        // Top-level sensitive fields that MUST be stripped:
        apps: { WeChat: 1200 },
        events: ["away", "distract"],
        screenshot: "top-level-img",
        idleMinutes: 35,
        cloudApiKey: "sk-secret",
      },
    }),
    env
  );

  assert.equal(res.status, 200);
  const storedEntry = kv.getMeta(`room:${roomId}:day:2026-12-26:host`);
  assert.ok(storedEntry);
  assert.equal(storedEntry.expirationTtl, 2_592_000);

  const saved = JSON.parse(storedEntry.value);
  assert.deepEqual(Object.keys(saved).sort(), [
    "aiDigest",
    "date",
    "memberId",
    "nickname",
    "offlineMinutes",
    "restDay",
    "segmentsCount",
    "sessions",
    "totalMinutes",
    "updatedAt",
  ]);
  assert.equal(saved.memberId, "host");
  assert.equal(saved.date, "2026-12-26");
  assert.equal(saved.sessions.length, 40);
  assert.equal(saved.sessions.some((s) => s.id === "s_private"), false);
  assert.equal(saved.sessions[0].id, "s_1");
  assert.equal(saved.sessions[0].offline, true);
  assert.deepEqual(Object.keys(saved.sessions[0]).sort(), [
    "activitySummary",
    "criteria",
    "end",
    "id",
    "minutes",
    "note",
    "offline",
    "planMinutes",
    "result",
    "start",
    "task",
  ]);

  const rawSavedText = storedEntry.value;
  for (const forbidden of ["apps", "events", "screenshot", "windowTitle", "filePath", "apiKey", "idleMinutes", "privateOnly"]) {
    assert.equal(rawSavedText.includes(forbidden), false, `forbidden token leaked: ${forbidden}`);
  }

  // Oversized day payload (> 24576 bytes) => 413
  const bigDay = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/day/2026-12-26/host`, {
      method: "PUT",
      headers,
      body: { aiDigest: "x".repeat(25000) },
    }),
    env
  );
  assert.equal(bigDay.status, 413);
  assert.equal((await bigDay.json()).error, "payload_too_large");
});

// 6. React endpoint validation, TTL, and 2KB limit
test("POST /react validates fields, stores with 30d TTL, and enforces limits", async () => {
  const kv = createMockKV();
  const env = { VIGIL_RELAY: kv };
  const roomId = "r_react_test_01";
  const auth = sha256Hex(`${roomId}:secret`);
  const headers = { "X-Room-Auth": auth };

  // Initialize room first via PUT presence
  await worker.fetch(
    makeRequest(`/v1/room/${roomId}/presence/host`, { method: "PUT", headers, body: { active: true } }),
    env
  );

  // Valid react
  const ok = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/react`, {
      method: "POST",
      headers,
      body: {
        fromMember: "guest",
        date: "2026-12-26",
        sticker: "很棒",
        note: "今天节奏稳稳的，早点休息！",
        updatedAt: 1798252000000,
        extraSecret: "should-be-dropped",
      },
    }),
    env
  );
  assert.equal(ok.status, 200);
  const stored = kv.getMeta(`room:${roomId}:react:2026-12-26:guest`);
  assert.equal(stored.expirationTtl, 2_592_000);
  assert.deepEqual(JSON.parse(stored.value), {
    fromMember: "guest",
    date: "2026-12-26",
    sticker: "很棒",
    note: "今天节奏稳稳的，早点休息！",
    updatedAt: 1798252000000,
  });

  // Invalid member / date / sticker / note
  const badCases = [
    { fromMember: "third", date: "2026-12-26", sticker: "很棒" },
    { fromMember: "host", date: "2026-02-29", sticker: "很棒" },
    { fromMember: "host", date: "2026-12-26", sticker: "   " },
    { fromMember: "host", date: "2026-12-26", sticker: "贴".repeat(25) },
    { fromMember: "host", date: "2026-12-26", sticker: "很棒", note: "字".repeat(121) },
  ];
  for (const payload of badCases) {
    const res = await worker.fetch(
      makeRequest(`/v1/room/${roomId}/react`, { method: "POST", headers, body: payload }),
      env
    );
    assert.equal(res.status, 400);
  }

  // Oversized react > 2048B => 413
  const tooBig = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/react`, {
      method: "POST",
      headers,
      body: { fromMember: "host", date: "2026-12-26", sticker: "很棒", note: "a".repeat(2100) },
    }),
    env
  );
  assert.equal(tooBig.status, 413);
});

// 7. Snapshot aggregation, multi-day queries, 14-day cap, and presence TTL expiry
test("GET /snapshot aggregates presence, multi-day reports, reactions, enforces 14-day max, and reflects TTL", async () => {
  const kv = createMockKV();
  const env = { VIGIL_RELAY: kv };
  const roomId = "r_snapshot_agg01";
  const auth = sha256Hex(`${roomId}:secret`);
  const headers = { "X-Room-Auth": auth };

  await Promise.all([
    worker.fetch(
      makeRequest(`/v1/room/${roomId}/presence/host`, {
        method: "PUT",
        headers,
        body: { nickname: "我", active: true, stateText: "专注中", todayCount: 2, todayMinutes: 60 },
      }),
      env
    ),
    worker.fetch(
      makeRequest(`/v1/room/${roomId}/day/2026-12-25/host`, {
        method: "PUT",
        headers,
        body: { nickname: "我", segmentsCount: 3, totalMinutes: 120, restDay: false, sessions: [] },
      }),
      env
    ),
    worker.fetch(
      makeRequest(`/v1/room/${roomId}/day/2026-12-26/guest`, {
        method: "PUT",
        headers,
        body: { nickname: "TA", segmentsCount: 2, totalMinutes: 90, offlineMinutes: 30, restDay: false, sessions: [] },
      }),
      env
    ),
  ]);

  await worker.fetch(
    makeRequest(`/v1/room/${roomId}/react`, {
      method: "POST",
      headers,
      body: { fromMember: "host", date: "2026-12-26", sticker: "明天继续", note: "晚安" },
    }),
    env
  );

  const snapRes = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/snapshot?date=2026-12-26&days=2026-12-25,2026-12-26`, { headers }),
    env
  );
  assert.equal(snapRes.status, 200);
  const snap = await snapRes.json();
  assert.equal(snap.ok, true);
  assert.equal(snap.roomId, roomId);
  assert.equal(snap.date, "2026-12-26");
  assert.equal(typeof snap.serverTime, "number");
  assert.equal(snap.presence.host.nickname, "我");
  assert.equal(snap.presence.guest, null);
  assert.equal(snap.days["2026-12-25"].host.totalMinutes, 120);
  assert.equal(snap.days["2026-12-25"].guest, null);
  assert.equal(snap.days["2026-12-26"].host, null);
  assert.equal(snap.days["2026-12-26"].guest.offlineMinutes, 30);
  assert.equal(snap.reactions.host.sticker, "明天继续");
  assert.equal(snap.reactions.guest, null);

  // Advance clock by 181s => presence expires, days/reactions remain intact
  kv.advanceSeconds(181);
  const afterExpiry = await (
    await worker.fetch(makeRequest(`/v1/room/${roomId}/snapshot?date=2026-12-26`, { headers }), env)
  ).json();
  assert.equal(afterExpiry.presence.host, null);
  assert.equal(afterExpiry.days["2026-12-26"].guest.totalMinutes, 90);
  assert.equal(afterExpiry.reactions.host.sticker, "明天继续");

  // 15 days => 400 too_many_days
  const fifteenDays = Array.from({ length: 15 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`).join(",");
  const tooMany = await worker.fetch(
    makeRequest(`/v1/room/${roomId}/snapshot?date=2026-12-26&days=${fifteenDays}`, { headers }),
    env
  );
  assert.equal(tooMany.status, 400);
  assert.equal((await tooMany.json()).error, "too_many_days");
});

// 8. Missing KV binding graceful error
test("Returns 500 kv_not_configured when VIGIL_RELAY binding is missing", async () => {
  const res = await worker.fetch(
    makeRequest("/v1/room/room_valid_01/snapshot?date=2026-12-26", {
      headers: { "X-Room-Auth": sha256Hex("x") },
    }),
    {}
  );
  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, "kv_not_configured");
});

let passed = 0;
let failed = 0;

for (const t of tests) {
  try {
    await t.fn();
    passed += 1;
    console.log(`PASS  ${t.name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${t.name}`);
    console.error(err);
  }
}

console.log(`\nSummary: ${passed}/${tests.length} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
