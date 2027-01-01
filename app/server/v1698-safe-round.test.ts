import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/guide-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/students-core.js";

const guide = (globalThis as any).TeacherAssistantGuide;
const students = (globalThis as any).TeacherAssistantStudents;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const manifest = readFileSync(resolve(process.cwd(), "android/app/src/main/AndroidManifest.xml"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const mainActivity = readFileSync(resolve(process.cwd(),
  "android/app/src/main/java/dz/messika/teacherassistant/latest/MainActivity.java"), "utf8");

describe("1.6.101 safe round", () => {
  it("marks incomplete averages with a warning, formula untouched", () => {
    expect(html).toContain("function averageMissingComponents");
    expect(html).toContain("⚠ غير مكتمل");
    expect(html).toContain("معدل غير مكتمل");
    expect(html).toContain("row.incomplete?row.average+' ⚠'");
    // formula still coerces a missing exam to zero; only the marking is new
    expect(html).toContain("function calculateSubjectAverage");
  });

  it("guide search knows synonyms and has a security topic", () => {
    expect(guide.search("قرعة", "ar").map((t: any) => t.key)).toContain("seatingRandom");
    expect(guide.search("مذكرة", "ar").map((t: any) => t.key)).toContain("library");
    expect(guide.search("قفل", "ar").map((t: any) => t.key)).toContain("security");
    expect(guide.search("بصمة", "ar").map((t: any) => t.key)).toContain("security");
    expect(guide.search("هروب", "ar").map((t: any) => t.key)).toContain("tracking");
    expect(guide.topics).toHaveLength(13);
  });

  it("tracking and grading touch targets are large", () => {
    expect(html).toContain(".action-btn { min-width: 56px; min-height: 56px;");
    expect(html).toContain("!min-h-14 !min-w-14");
  });

  it("settings search opens and scrolls to the matching group", () => {
    expect(html).toContain("settingsQuery");
    expect(html).toContain("function searchSettings()");
    expect(html).toContain("details.settings-accordion");
    expect(html).toContain("scrollIntoView");
  });

  it("test notification fires now and after one minute with sound", () => {
    expect(html).toContain("id:990001");
    expect(html).toContain("id:990002");
    expect(html).toContain("Date.now()+60000");
    expect(html).toContain("sound:'teacher_alert'");
    expect(html).toContain("تنبيه تجريبي الآن وبعد دقيقة");
    // rescheduling the timetable must not cancel the minute test
    expect(html).toContain("![990001,990002].includes");
  });

  it("disables Android auto backup; manual backup untouched", () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(html).toContain("النسخ الاحتياطي");
  });

  it("removes unused Drive/GMS remnants only", () => {
    expect(existsSync(resolve(process.cwd(),
      "android/app/src/main/java/dz/messika/teacherassistant/latest/GoogleDriveAuthPlugin.java"))).toBe(false);
    expect(mainActivity).not.toContain("GoogleDriveAuthPlugin");
    expect(mainActivity).toContain("registerPlugin(BiometricPlugin.class)");
    expect(gradle).not.toContain("play-services-auth");
    expect(gradle).not.toContain("google-services");
  });

  it("presents Excel first and warns explicitly about minors/external service", () => {
    const excel = html.indexOf("استيراد Excel (محلي، المفضّل)");
    const pdf = html.indexOf("PDF / صورة", excel);
    expect(excel).toBeGreaterThan(-1);
    expect(pdf).toBeGreaterThan(excel);
    expect(html).toContain("خدمة خارجية");
    expect(html).toContain("قُصّر");
  });

  it("start screen defaults to home; current-session button opens tracking", () => {
    expect(html).toContain("startScreen:'dashboard'");
    expect(html).toContain("شاشة البداية عند فتح التطبيق");
    expect(html).toContain("currentSessionSlot");
    expect(html).toContain("حصة الآن");
    expect(html).toContain("افتح التتبع");
  });

  it("escape counts as absence for the day, without duplication, old logs included", () => {
    expect(html).toContain("function isAbsenceLog");
    expect(html).toContain("log.type==='absence'||log.type==='escape'");
    expect(html).toContain("function absenceDayCount");
    expect(html).toContain("الهارب يعتبر غائبًا");
    // explicit absence on top of an escape is refused
    expect(html).toContain("لا غياب ثانٍ في اليوم نفسه");
    // student card: escape + explicit absence same day = one absence day
    const stats = students.studentCardStats({ id: 7 }, [
      { studentId: 7, type: "escape", dateISO: "2026-12-30" },
      { studentId: 7, type: "absence", dateISO: "2026-12-30" },
      { studentId: 7, type: "escape", dateISO: "2026-12-29" },
      { studentId: 7, type: "absence", dateISO: "2026-12-28", justified: true },
    ], [], {}, null);
    expect(stats.absences).toBe(2);
  });

  it("ships as 1.6.101 / 132", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
