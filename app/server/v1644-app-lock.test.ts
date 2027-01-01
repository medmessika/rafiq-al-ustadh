import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { pbkdf2Sync } from "node:crypto";
// @ts-expect-error plain browser script, registers a global
import "../client/app-lock-core.js";

const lock = (globalThis as any).TeacherAssistantAppLock;

// تكرار منخفض في الاختبارات للسرعة؛ القيمة الافتراضية تُفحص وحدها.
const FAST = { iterations: 2000 };
const FIXED_SALT = "00112233445566778899aabbccddeeff";

describe("app lock PIN format", () => {
  it("accepts 4 to 8 digits and rejects everything else", () => {
    expect(lock.isValidPinFormat("1234")).toBe(true);
    expect(lock.isValidPinFormat("12345678")).toBe(true);
    expect(lock.isValidPinFormat("0123")).toBe(true); // صفر بادئ جزء من الـPIN

    expect(lock.validatePin("")).toEqual({ ok: false, reason: "too-short" });
    expect(lock.validatePin("123")).toEqual({ ok: false, reason: "too-short" });
    expect(lock.validatePin("123456789")).toEqual({ ok: false, reason: "too-long" });
    expect(lock.validatePin("12a4")).toEqual({ ok: false, reason: "non-digit" });
    expect(lock.validatePin("12 34")).toEqual({ ok: false, reason: "non-digit" });
    expect(lock.validatePin(" 1234")).toEqual({ ok: false, reason: "non-digit" });
    expect(lock.validatePin(1234)).toEqual({ ok: false, reason: "not-a-string" });
    expect(lock.validatePin(null)).toEqual({ ok: false, reason: "not-a-string" });
    expect(lock.validatePin(undefined)).toEqual({ ok: false, reason: "not-a-string" });
  });

  it("normalizes Arabic-Indic digits so they match the Latin form", async () => {
    expect(lock.normalizePin("١٢٣٤")).toBe("1234");
    expect(lock.isValidPinFormat("١٢٣٤")).toBe(true);
    const record = await lock.createLockRecord("1234", FAST);
    expect(await lock.verifyPin("١٢٣٤", record)).toBe(true);
  });

  it("pinsMatch requires valid format on both sides", () => {
    expect(lock.pinsMatch("97531", "97531")).toBe(true);
    expect(lock.pinsMatch("97531", "97532")).toBe(false);
    expect(lock.pinsMatch("97531", "9753")).toBe(false);
    expect(lock.pinsMatch("12", "12")).toBe(false);
    expect(lock.pinsMatch("abcd", "abcd")).toBe(false);
  });
});

describe("app lock record", () => {
  it("verifies the correct PIN and rejects a wrong one", async () => {
    const record = await lock.createLockRecord("97531", FAST);
    expect(lock.isLockRecord(record)).toBe(true);
    expect(record).toMatchObject({
      version: 1,
      algorithm: "PBKDF2-HMAC-SHA-256",
      iterations: 2000,
    });
    expect(record.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(record.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await lock.verifyPin("97531", record)).toBe(true);
    expect(await lock.verifyPin("97532", record)).toBe(false);
    expect(await lock.verifyPin("9753", record)).toBe(false);
  });

  it("uses a different random salt (and hash) for the same PIN", async () => {
    const first = await lock.createLockRecord("97531", FAST);
    const second = await lock.createLockRecord("97531", FAST);
    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
    expect(await lock.verifyPin("97531", first)).toBe(true);
    expect(await lock.verifyPin("97531", second)).toBe(true);
  });

  it("never stores the PIN in plain text", async () => {
    // ملح ووقت ثابتان حتى يكون السجل حتميًا ولا يظهر الـPIN مصادفة في hex.
    const record = await lock.createLockRecord("97531", {
      ...FAST,
      salt: FIXED_SALT,
      now: 0,
    });
    expect(record).not.toHaveProperty("pin");
    expect(JSON.stringify(record)).not.toContain("97531");
  });

  it("rejects creating a record from an invalid PIN", async () => {
    await expect(lock.createLockRecord("123", FAST)).rejects.toThrow("invalid-pin-format");
    await expect(lock.createLockRecord("12a4", FAST)).rejects.toThrow("non-digit");
    expect(() => lock.createLockRecordSync("123456789", FAST)).toThrow("too-long");
  });

  it("verifyPin returns false instead of throwing on bad input or tampered records", async () => {
    const record = await lock.createLockRecord("97531", FAST);
    expect(await lock.verifyPin("abc", record)).toBe(false);
    expect(await lock.verifyPin("97531", null)).toBe(false);
    expect(await lock.verifyPin("97531", {})).toBe(false);
    expect(await lock.verifyPin("97531", { ...record, hash: "00".repeat(32) })).toBe(false);
    expect(await lock.verifyPin("97531", { ...record, iterations: 999999999 })).toBe(false);
    expect(lock.isLockRecord({ ...record, algorithm: "md5" })).toBe(false);
  });

  it("sync fallback produces the identical PBKDF2-HMAC-SHA-256 result", async () => {
    const syncRecord = lock.createLockRecordSync("97531", { ...FAST, salt: FIXED_SALT, now: 0 });
    const expected = pbkdf2Sync("97531", Buffer.from(FIXED_SALT, "hex"), 2000, 32, "sha256")
      .toString("hex");
    expect(syncRecord.hash).toBe(expected);

    // سجل أُنشئ بمسار يتحقق بالمسار الآخر في الاتجاهين.
    const asyncRecord = await lock.createLockRecord("97531", { ...FAST, salt: FIXED_SALT, now: 0 });
    expect(asyncRecord.hash).toBe(syncRecord.hash);
    expect(lock.verifyPinSync("97531", asyncRecord)).toBe(true);
    expect(lock.verifyPinSync("97532", asyncRecord)).toBe(false);
    expect(await lock.verifyPin("97531", syncRecord)).toBe(true);
  });

  it("defaults to a reasonable iteration count", async () => {
    expect(lock.DEFAULT_ITERATIONS).toBeGreaterThanOrEqual(100000);
    const record = await lock.createLockRecord("97531");
    expect(record.iterations).toBe(lock.DEFAULT_ITERATIONS);
    expect(await lock.verifyPin("97531", record)).toBe(true);
  });
});

describe("app lock attempts and lockout", () => {
  const T0 = 1_700_000_000_000;

  function failTimes(state: any, times: number, now: number) {
    let current = state;
    for (let i = 0; i < times; i++) current = lock.registerFailedAttempt(current, now);
    return current;
  }

  it("locks for 30s after 5 failed attempts, without mutating the input state", () => {
    let state = lock.createAttemptState();
    state = failTimes(state, 4, T0);
    expect(lock.getLockoutStatus(state, T0)).toMatchObject({
      locked: false,
      failedAttempts: 4,
      attemptsRemaining: 1,
    });

    const before = { ...state };
    const lockedState = lock.registerFailedAttempt(state, T0);
    expect(state).toEqual(before); // المدخلة لم تتغير
    expect(lock.getLockoutStatus(lockedState, T0)).toMatchObject({
      locked: true,
      remainingMs: 30000,
      remainingSeconds: 30,
      attemptsRemaining: 0,
      lockoutCount: 1,
      lockedUntil: T0 + 30000,
    });
    expect(lock.isLocked(lockedState, T0 + 29999)).toBe(true);
    expect(lock.isLocked(lockedState, T0 + 30000)).toBe(false);
    expect(lock.getLockoutStatus(lockedState, T0 + 10500).remainingSeconds).toBe(20);
  });

  it("attempts during the lockout do not extend it", () => {
    const lockedState = failTimes(lock.createAttemptState(), 5, T0);
    const during = lock.registerFailedAttempt(lockedState, T0 + 10000);
    expect(during.lockedUntil).toBe(T0 + 30000);
    expect(during.lockoutCount).toBe(1);
  });

  it("escalates the lockout (60s, 120s, ...) with a cap, until a success resets it", () => {
    let state = failTimes(lock.createAttemptState(), 5, T0);
    expect(lock.getLockoutStatus(state, T0).remainingMs).toBe(30000);

    // بعد انتهاء المهلة: 5 محاولات جديدة تعطي مهلة مضاعفة.
    state = failTimes(state, 5, T0 + 30000);
    expect(lock.getLockoutStatus(state, T0 + 30000)).toMatchObject({
      locked: true,
      remainingMs: 60000,
      lockoutCount: 2,
    });

    expect(lock.lockoutDurationMs(0)).toBe(0);
    expect(lock.lockoutDurationMs(1)).toBe(30000);
    expect(lock.lockoutDurationMs(2)).toBe(60000);
    expect(lock.lockoutDurationMs(3)).toBe(120000);
    expect(lock.lockoutDurationMs(50)).toBe(lock.MAX_LOCKOUT_MS);

    // النجاح يصفّر المحاولات والتصعيد: الإغلاق التالي 30ث من جديد.
    state = lock.registerSuccessfulAttempt(state);
    expect(state).toEqual(lock.createAttemptState());
    state = failTimes(state, 5, T0);
    expect(lock.getLockoutStatus(state, T0).remainingMs).toBe(30000);
  });

  it("sanitizes attempt state coming back from storage", () => {
    expect(lock.normalizeAttemptState(null)).toEqual(lock.createAttemptState());
    expect(lock.normalizeAttemptState("junk")).toEqual(lock.createAttemptState());
    expect(
      lock.normalizeAttemptState({ failedAttempts: 3.9, lockoutCount: -2, lockedUntil: "x" }),
    ).toEqual({ failedAttempts: 3, lockoutCount: 0, lockedUntil: 0, lastFailedAt: 0 });
    // حالة محفوظة أثناء مهلة ما تزال مقفلة بعد إعادة التحميل.
    const persisted = JSON.parse(JSON.stringify(failTimes(lock.createAttemptState(), 5, T0)));
    expect(lock.isLocked(persisted, T0 + 5000)).toBe(true);
  });
});

describe("app lock module wiring", () => {
  it("exports CommonJS when loaded in a CommonJS context", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "client", "app-lock-core.js"),
      "utf8",
    );
    const sandbox: any = { module: { exports: {} }, console };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(source, sandbox);
    expect(typeof sandbox.module.exports.createLockRecord).toBe("function");
    expect(sandbox.TeacherAssistantAppLock).toBe(sandbox.module.exports);
  });

  it("is copied by the Android web build with its path rewritten like other cores", () => {
    const buildScript = fs.readFileSync(
      path.join(process.cwd(), "scripts", "build-android-web.mjs"),
      "utf8",
    );
    expect(buildScript).toContain(
      'cp(path.join(projectRoot, "client", "app-lock-core.js"), path.join(outputDir, "app-lock-core.js"))',
    );
    expect(buildScript).toContain('src="/app-lock-core.js"');
    expect(buildScript).toContain('src="./app-lock-core.js"');
  });
});
