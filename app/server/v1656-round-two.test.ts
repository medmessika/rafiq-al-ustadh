import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/round-two-core.js";

const core = (globalThis as any).TeacherAssistantRoundTwo;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");
const mainActivity = readFileSync(resolve(process.cwd(),
  "android/app/src/main/java/dz/messika/teacherassistant/latest/MainActivity.java"), "utf8");
const biometric = readFileSync(resolve(process.cwd(),
  "android/app/src/main/java/dz/messika/teacherassistant/latest/BiometricPlugin.java"), "utf8");
const driveAuthExists = existsSync(resolve(process.cwd(),
  "android/app/src/main/java/dz/messika/teacherassistant/latest/GoogleDriveAuthPlugin.java"));
const manifest = readFileSync(resolve(process.cwd(),
  "android/app/src/main/AndroidManifest.xml"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

describe("1.6.56 round two: backup reminder, Drive, fingerprint, missing marks, term comparison", () => {
  it("reminds quietly after a week, respects disabling and snoozing", () => {
    const now = Date.parse("2026-12-28T00:00:00Z");
    expect(core.backupReminderStatus({ now, hasData: true }).due).toBe(true);
    expect(core.backupReminderStatus({
      now, hasData: true, lastExportAt: "2026-12-25T00:00:00Z",
    }).due).toBe(false);
    const overdue = core.backupReminderStatus({
      now, hasData: true, lastExportAt: "2026-12-18T00:00:00Z",
    });
    expect(overdue).toMatchObject({ due: true, daysSinceExport: 10 });
    expect(core.backupReminderStatus({
      now, hasData: true, lastExportAt: "2026-12-18T00:00:00Z",
      lastRemindedAt: "2026-12-27T12:00:00Z",
    }).due).toBe(false);
    expect(core.backupReminderStatus({ now, hasData: true, enabled: false }).due).toBe(false);
    expect(core.backupReminderStatus({ now, hasData: false }).due).toBe(false);
  });


  it("lists missing marks grouped by class, respecting enabled components and weights", () => {
    const groups = [{ id: 1, name: "1 ج م ع ت 3" }, { id: 2, name: "2 ع ت 1" }];
    const students = [
      { id: 11, name: "أحمد", groupId: 1, _continuousValue: 14, practicalScore: 0, testScore: null, examScore: 12 },
      { id: 12, name: "سارة", groupId: 1, _continuousValue: 15, practicalScore: 13, testScore: 11, examScore: null },
      { id: 13, name: "يوسف", groupId: 2, _continuousValue: 12, practicalScore: null, testScore: 10, examScore: 10 },
      { id: 14, name: "مريم", groupId: 2, _continuousValue: 16, practicalScore: 14, testScore: 15, examScore: 16 },
    ];
    const rule = { continuous: 1, practical: 1, test: 1, exam: 2 };
    // Practical enabled: its automatic 0 means student 11 is only missing the test;
    // student 13 would have been auto-filled too, so simulate the filled 0.
    students[2].practicalScore = 0;
    const enabled = core.missingMarks(students, groups, { hasPractical: true }, rule);
    expect(enabled.totalStudents).toBe(2);
    expect(enabled.totalMissing).toBe(2);
    expect(enabled.groups).toHaveLength(1);
    expect(enabled.groups[0].students.map((s: any) => s.missingLabels)).toEqual([["الفروض"], ["الاختبار"]]);

    // Practical disabled: a missing practical mark is not requested.
    students[2].practicalScore = null;
    const disabled = core.missingMarks(students, groups, { hasPractical: false, hasOral: false }, rule);
    expect(disabled.totalStudents).toBe(2);
    expect(disabled.requiredComponents).not.toContain("practical");

    // Zero-weight components are not requested either.
    const noExam = core.missingMarks(students, groups, { hasPractical: true },
      { continuous: 1, practical: 1, test: 1, exam: 0 });
    expect(noExam.groups[0].students.map((s: any) => s.id)).toEqual([11]);
  });

  it("compares current term with the previous archive without changing statistics math", () => {
    const rule = { continuous: 1, practical: 1, test: 1, exam: 2 };
    const previous = [
      { continuous: 10, practical: 10, test: 10, exam: 10 },
      { continuous: 8, practical: 8, test: 8, exam: 8 },
      { continuous: 14, practical: null, test: 14, exam: 14 },
    ];
    const current = [
      { continuous: 12, practical: 12, test: 12, exam: 12 },
      { continuous: 10, practical: 10, test: 10, exam: 10 },
    ];
    const comparison = core.compareTerms(current, previous, rule);
    expect(comparison.previous).toMatchObject({ count: 2, average: 9, successRate: 50 });
    expect(comparison.current).toMatchObject({ count: 2, average: 11, successRate: 100 });
    expect(comparison.averageDelta).toBe(2);
    expect(comparison.successRateDelta).toBe(50);
    expect(comparison.distribution).toHaveLength(7);

    const archive = core.previousTermArchive([
      { term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية", scoredCount: 40, scores: [{}] },
      { term: "الفصل الثالث", schoolYear: "2026-2027", subject: "المعلوماتية", scoredCount: 40, scores: [{}] },
      { term: "الفصل الأول", schoolYear: "2025-2026", subject: "المعلوماتية", scoredCount: 40, scores: [{}] },
    ], "الفصل الثاني", "2026-2027", "المعلوماتية");
    expect(archive.term).toBe("الفصل الأول");
  });

  it("wires the UI, native plugins, translations and version 1.6.56", () => {
    for (const marker of [
      "round-two-core.js", "backupReminder.due",
      "unlockWithBiometric", "toggleBiometricUnlock",
      "missingMarksList", "openMissingStudent", "termComparison",
      "مقارنة نتائج الفصول", "علامات ناقصة", "فتح بالبصمة",
      "إصدار التطبيق 1.6.111",
    ]) expect(html).toContain(marker);
    // PIN remains the permanent fallback; disabling fingerprint keeps it.
    expect(html).toContain("البصمة تفتح التطبيق بسرعة، والرقم السري يبقى احتياطًا دائمًا");
    expect(mainActivity).toContain("registerPlugin(BiometricPlugin.class)");
    expect(mainActivity).not.toContain("GoogleDriveAuthPlugin");
    expect(biometric).toContain("android.hardware.biometrics.BiometricPrompt");
    expect(driveAuthExists).toBe(false); // 1.6.101: Drive remnants removed, backup stays manual
    expect(manifest).toContain("android.permission.USE_BIOMETRIC");
    expect(gradle).not.toContain("play-services-auth");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(buildScript).toContain("round-two-core.js");
    for (const phrase of ["علامات ناقصة", "مقارنة نتائج الفصول", "فتح بالبصمة", "تذكير بالنسخ الاحتياطي"]) {
      expect(i18n).toContain(phrase);
    }
  });
});
