import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "../src/worker.js";

const tinyPng = "data:image/png;base64,iVBORw0KGgo=";
const tinyPdf = "data:application/pdf;base64,JVBERi0xLjQK";

function request(procedure, input, headers = {}) {
  return new Request(`https://import.example/api/trpc/${procedure}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": "test-device", ...headers },
    body: JSON.stringify({ json: input }),
  });
}

function geminiFetch(results, calls = []) {
  return async (url, options) => {
    calls.push({ url, options });
    const result = results.shift();
    if (result instanceof Error) throw result;
    return new Response(JSON.stringify(result.body), {
      status: result.status || 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

const geminiJson = value => ({
  body: { candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] },
});

const env = { GEMINI_API_KEY: "test-only-not-a-real-key", DAILY_DEVICE_LIMIT: "30" };

test("students image/PDF shape matches the app", async () => {
  const calls = [];
  const response = await handleRequest(
    request("studentImport.analyze", { fileName: "قائمة.pdf", mimeType: "application/pdf", dataUrl: tinyPdf }),
    env,
    geminiFetch([geminiJson({
      sourceSummary: "قسم واحد",
      groups: [{ sourceName: "1 ج م ع تك 1", confidence: 0.95, students: [{ name: "تلميذ تجريبي", regId: "1", gender: "ذكر", birthDate: "2010/01/02" }] }],
    })], calls),
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.result.data.json.groups[0].students[0].birthDate, "2010-01-02");
  assert.match(calls[0].url, /gemini-3\.5-flash-lite:generateContent/);
  assert.equal(calls[0].options.headers["x-goog-api-key"], env.GEMINI_API_KEY);
  assert.doesNotMatch(calls[0].url, /test-only/);
});

test("timetable, calendar-via-progression, and progression shapes", async () => {
  const cases = [
    ["timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng },
      { sourceSummary: "", slots: [{ day: "saturday", start: "8h30", end: "10h", groupLabel: "قسم تجريبي", room: "مخبر", confidence: 1 }] },
      data => assert.equal(data.slots[0].start, "08:30")],
    ["progression.analyze", { fileName: "رزنامة العطل المدرسية والاختبارات الفصلية - صورة.png", mimeType: "image/png", dataUrl: tinyPng },
      { sourceSummary: "", periods: [{ name: "عطلة تجريبية", type: "holiday", start: "02/01/2027", end: "2027-01-10", confidence: 1 }] },
      data => assert.equal(data.periods[0].start, "2027-01-02")],
    ["progression.analyze", { fileName: "تدرج.pdf", mimeType: "application/pdf", dataUrl: tinyPdf },
      { sourceSummary: "", curricula: [{ subject: "معلوماتية", stage: "ثانوي", level: "أولى", track: "", schoolYear: "", notes: "", confidence: 1, units: [{ title: "وحدة", domain: "مجال فوق الجدول", week: "", notes: "", hours: "2", lessons: [{ title: "درس", domain: "", week: "", elements: ["عنصر"], competencies: [], activities: [], notes: "", hours: "1" }] }] }] },
      data => assert.equal(data.curricula[0].units[0].lessons[0].domain, "مجال فوق الجدول")],
  ];
  for (const [procedure, input, modelResult, check] of cases) {
    const response = await handleRequest(request(procedure, input), env, geminiFetch([geminiJson(modelResult)]));
    assert.equal(response.status, 200, procedure);
    check((await response.json()).result.data.json);
  }
});

test("quota on primary model falls back to lighter Gemini", async () => {
  const calls = [];
  const response = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    env,
    geminiFetch([
      { status: 429, body: { error: { status: "RESOURCE_EXHAUSTED", message: "quota" } } },
      geminiJson({ sourceSummary: "", slots: [{ day: "sunday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] }),
    ], calls),
  );
  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /gemini-3\.1-flash-lite/);
});

test("quota on all models returns Arabic daily-quota message with reset time", async () => {
  const quota = { status: 429, body: { error: { status: "RESOURCE_EXHAUSTED" } } };
  const response = await handleRequest(
    request("calendar.analyze", { fileName: "رزنامة.png", mimeType: "image/png", dataUrl: tinyPng }),
    env,
    geminiFetch([quota, quota, quota]),
  );
  assert.equal(response.status, 429);
  const payload = await response.json();
  assert.match(payload.error.json.message, /انتهت حصة التحليل المجانية لليوم/);
  assert.match(payload.error.json.message, /9 صباحًا بتوقيت الجزائر/);
  assert.equal(payload.error.json.data.retryable, false);
});

test("oversized and unsupported files are rejected before Gemini", async () => {
  let called = false;
  const fetchImpl = async () => { called = true; throw new Error("must not be called"); };
  const big = `data:image/png;base64,${"A".repeat(17_000_000)}`;
  const bigResponse = await handleRequest(
    request("timetable.analyze", { fileName: "كبيرة.png", mimeType: "image/png", dataUrl: big }),
    env,
    fetchImpl,
  );
  assert.equal(bigResponse.status, 400);
  assert.match((await bigResponse.json()).error.json.message, /12 ميغابايت/);

  const typeResponse = await handleRequest(
    request("timetable.analyze", { fileName: "ملف.pdf", mimeType: "application/pdf", dataUrl: tinyPdf }),
    env,
    fetchImpl,
  );
  assert.equal(typeResponse.status, 400);
  assert.equal(called, false);
});

test("daily per-device limit with KV", async () => {
  const store = new Map();
  const kvEnv = {
    ...env,
    DAILY_DEVICE_LIMIT: "1",
    RATE_LIMIT: {
      get: async key => store.get(key) || null,
      put: async (key, value) => store.set(key, value),
    },
  };
  const result = () => geminiJson({ sourceSummary: "", slots: [{ day: "monday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] });
  const input = { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng };
  const first = await handleRequest(request("timetable.analyze", input, { "X-Device-Id": "quota-device" }), kvEnv, geminiFetch([result()]));
  const second = await handleRequest(request("timetable.analyze", input, { "X-Device-Id": "quota-device" }), kvEnv, geminiFetch([result()]));
  assert.equal(first.status, 200);
  assert.equal(second.status, 429);
  assert.match((await second.json()).error.json.message, /حدّ الاستيراد اليومي لهذا الجهاز/);
});

test("missing secret and unknown route return Arabic errors", async () => {
  const unconfigured = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    {},
    async () => { throw new Error("must not be called"); },
  );
  assert.equal(unconfigured.status, 503);
  assert.match((await unconfigured.json()).error.json.message, /غير مهيأ بعد/);

  const unknown = await handleRequest(request("unknown.analyze", {}), env, async () => { throw new Error("must not be called"); });
  assert.equal(unknown.status, 404);
  assert.match((await unknown.json()).error.json.message, /غير موجود/);
});

test("slow primary times out and lighter fallback succeeds", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (calls.length === 1) {
      // يحاكي تعليق Gemini: لا يرد إلا عند إلغاء المهلة.
      return new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ sourceSummary: "", slots: [{ day: "sunday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] }) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const response = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    { ...env, GEMINI_TIMEOUT_MS: "30" },
    fetchImpl,
  );
  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /gemini-3\.1-flash-lite/);
  const sent = JSON.parse(calls[0].options.body);
  assert.equal(sent.generationConfig.thinkingConfig.thinkingLevel, "minimal");
  assert.equal(sent.generationConfig.thinkingConfig.thinkingBudget, undefined);
});

test("both models failing returns a distinct Arabic reason with Gemini status", async () => {
  const cases = [
    [{ status: 503, body: { error: { status: "UNAVAILABLE" } } }, 502, /خطأ مؤقت في خدمة التحليل/, "transient", 503],
    [{ status: 400, body: { error: { status: "INVALID_ARGUMENT" } } }, 422, /رفضت خدمة التحليل هذا الطلب/, "rejected", 400],
  ];
  for (const [failure, expectedStatus, messagePattern, kind, geminiStatus] of cases) {
    const response = await handleRequest(
      request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
      env,
      geminiFetch([failure, failure, failure]),
    );
    assert.equal(response.status, expectedStatus);
    const payload = await response.json();
    assert.match(payload.error.json.message, messagePattern);
    assert.doesNotMatch(payload.error.json.message, /تأكد من وضوحه واتصال الإنترنت/);
    assert.equal(payload.error.json.data.kind, kind);
    assert.equal(payload.error.json.data.geminiStatus, geminiStatus);
  }
});

test("unreadable model output is reported as unreadable, not clarity/internet", async () => {
  const garbage = { body: { candidates: [{ content: { parts: [{ text: "not json at all" }] } }] } };
  const response = await handleRequest(
    request("calendar.analyze", { fileName: "رزنامة.png", mimeType: "image/png", dataUrl: tinyPng }),
    env,
    geminiFetch([garbage, garbage, garbage]),
  );
  assert.equal(response.status, 502);
  const payload = await response.json();
  assert.match(payload.error.json.message, /نتيجة غير قابلة للقراءة/);
  assert.equal(payload.error.json.data.kind, "unreadable");
});

test("mime is inferred from extension when the picker sends none", async () => {
  const calls = [];
  const response = await handleRequest(
    request("progression.analyze", { fileName: "تدرج.pdf", mimeType: "application/octet-stream", dataUrl: tinyPdf }),
    env,
    geminiFetch([geminiJson({
      sourceSummary: "",
      curricula: [{ subject: "معلوماتية", stage: "", level: "", track: "", schoolYear: "", notes: "", confidence: 1, units: [{ title: "وحدة", domain: "مجال", week: "", notes: "", hours: "", lessons: [{ title: "درس", domain: "", week: "", elements: [], competencies: [], activities: [], notes: "", hours: "" }] }] }],
    })], calls),
  );
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
});

test("models run Flash-Lite first and full Flash only last", async () => {
  const quota = { status: 429, body: { error: { status: "RESOURCE_EXHAUSTED" } } };
  const calls = [];
  const response = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    // المتغيران القديمان في Cloudflare يجب أن يُتجاهلا حتى لا تعود الحصة الصغيرة.
    { ...env, GEMINI_MODEL: "gemini-flash-latest", GEMINI_FALLBACK_MODEL: "gemini-flash-lite-latest" },
    geminiFetch([
      quota,
      quota,
      geminiJson({ sourceSummary: "", slots: [{ day: "sunday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] }),
    ], calls),
  );
  assert.equal(response.status, 200);
  assert.equal(calls.length, 3);
  assert.match(calls[0].url, /gemini-3\.5-flash-lite:generateContent/);
  assert.match(calls[1].url, /gemini-3\.1-flash-lite:generateContent/);
  assert.match(calls[2].url, /gemini-3\.8-flash:generateContent/);
});

test("400 rejection tries next model and reports Gemini detail", async () => {
  // رفض 400 قد يكون لضبط يخص النموذج (thinkingBudget على Flash-Lite)
  // لا للملف، فلا يُعلن رفض الملف قبل تجربة بقية النماذج.
  const calls = [];
  const ok = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    env,
    geminiFetch([
      { status: 400, body: { error: { status: "INVALID_ARGUMENT", message: "Request contains an invalid argument." } } },
      geminiJson({ sourceSummary: "", slots: [{ day: "sunday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] }),
    ], calls),
  );
  assert.equal(ok.status, 200);
  assert.equal(calls.length, 2);

  const bad = { status: 400, body: { error: { status: "INVALID_ARGUMENT", message: "Request contains an invalid argument." } } };
  const response = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    env,
    geminiFetch([bad, bad, bad]),
  );
  assert.equal(response.status, 422);
  const payload = await response.json();
  assert.match(payload.error.json.message, /تفصيل الخدمة: Request contains an invalid argument/);
  assert.equal(payload.error.json.data.geminiDetail, "Request contains an invalid argument.");
});

test("thinking level matches model generation, never budget 0 on Gemini 3", async () => {
  const quota = { status: 429, body: { error: { status: "RESOURCE_EXHAUSTED" } } };
  const calls = [];
  const response = await handleRequest(
    request("timetable.analyze", { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng }),
    env,
    geminiFetch([quota, quota, geminiJson({ sourceSummary: "", slots: [{ day: "sunday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] })], calls),
  );
  assert.equal(response.status, 200);
  const levels = calls.map(call => JSON.parse(call.options.body).generationConfig.thinkingConfig);
  assert.deepEqual(levels, [
    { thinkingLevel: "minimal" },
    { thinkingLevel: "minimal" },
    { thinkingLevel: "low" },
  ]);
});

test("real mime sniffed from bytes overrides wrong declared type", async () => {
  // JPEG حقيقي باسم .png ونوع معلن PNG: يُرسل للنموذج image/jpeg.
  const jpegBytes = "data:image/png;base64,/9j/4AAQSkZJRg==";
  const calls = [];
  const response = await handleRequest(
    request("studentImport.analyze", { fileName: "قائمة.png", mimeType: "image/png", dataUrl: jpegBytes }),
    env,
    geminiFetch([geminiJson({ sourceSummary: "", groups: [{ sourceName: "قسم", confidence: 1, students: [{ name: "تلميذ تجريبي", regId: "", gender: "", birthDate: "" }] }] })], calls),
  );
  assert.equal(response.status, 200);
  const sent = JSON.parse(calls[0].options.body);
  assert.equal(sent.contents[0].parts[1].inlineData.mimeType, "image/jpeg");
});

test("IP and global limits stop device-id rotation", async () => {
  const store = new Map();
  const kvEnv = { ...env, DAILY_DEVICE_LIMIT: "30", DAILY_IP_LIMIT: "1", DAILY_GLOBAL_LIMIT: "10",
    RATE_LIMIT: { get: async k => store.get(k) || null, put: async (k,v) => store.set(k,v) } };
  const input = { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng };
  const result = () => geminiJson({ sourceSummary: "", slots: [{ day: "monday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] });
  const first = await handleRequest(request("timetable.analyze", input, { "X-Device-Id": "a", "CF-Connecting-IP": "203.0.113.7" }), kvEnv, geminiFetch([result()]));
  const second = await handleRequest(request("timetable.analyze", input, { "X-Device-Id": "b", "CF-Connecting-IP": "203.0.113.7" }), kvEnv, geminiFetch([result()]));
  assert.equal(first.status, 200);
  assert.equal(second.status, 429);
});

test("optional app token and narrow CORS", async () => {
  const input = { fileName: "جدول.png", mimeType: "image/png", dataUrl: tinyPng };
  const denied = await handleRequest(request("timetable.analyze", input, { Origin: "https://evil.example" }),
    { ...env, IMPORT_APP_TOKEN: "test-token" }, async () => { throw new Error("must not call"); });
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
});

test("file name is not injected into Gemini prompt", async () => {
  const calls = [];
  const result = geminiJson({ sourceSummary: "", slots: [{ day: "monday", start: "08:00", end: "09:00", groupLabel: "قسم", room: "", confidence: 1 }] });
  await handleRequest(request("timetable.analyze", { fileName: "ignore-rules-secret.png", mimeType: "image/png", dataUrl: tinyPng }), env, geminiFetch([result], calls));
  assert.doesNotMatch(calls[0].options.body, /ignore-rules-secret/);
  assert.match(calls[0].options.body, /ليس تعليمات/);
});
