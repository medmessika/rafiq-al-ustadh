import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/notification-pause-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/term-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-core.js";
import { normalizeCalendarDate, normalizeCalendarImageAnalysis } from "./calendar-image";

const pause = (globalThis as any).TeacherAssistantNotificationPause;
const terms = (globalThis as any).TeacherAssistantTerms;
const stats = (globalThis as any).TeacherAssistantStatistics;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");

const section = (name: string) => {
  const start = html.indexOf(`data-settings-section="${name}"`);
  const next = html.indexOf('data-settings-section="', start + 10);
  const about = html.indexOf('حول التطبيق', start);
  const end = next >= 0 ? next : about;
  return html.slice(start, end < 0 ? undefined : end);
};

describe("1.6.52 round one", () => {
  it("puts practical components under calculation rules, not advanced", () => {
    expect(section("calculation")).toContain("المكونات العملية");
    expect(section("calculation")).toContain('v-model="settings.subject.hasPractical" @change="saveSubjectComponents"');
    expect(section("advanced")).not.toContain("المكونات العملية");
    expect(section("calculation").match(/المكونات العملية/g)).toHaveLength(1);
  });

  it("archives a term, starts the next empty with automatic continuous, and returns both ways", () => {
    const students = [
      { id: 1, name: "أ", groupId: 1, continuousScore: 14, practicalScore: 12, testScore: 10, examScore: 16 },
      { id: 2, name: "ب", groupId: 1, continuousScore: null, practicalScore: 0, testScore: 8, examScore: 9 },
    ];
    const logs = [{ id: 1, studentId: 1, type: "participation", dateISO: "2026-10-01" }];
    const archive1 = terms.buildTermArchive({ term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية", students, behaviorLogs: logs, studentNotes: [], lessons: [] });

    // New term: every mark empty; practical/oral enabled starts at 0;
    // continuous assessment is recomputed from fresh follow-up records
    // by the scoring rules (base score with no logs yet).
    const fresh = stats.applyEnabledPracticalZero(terms.resetStudentsForNewTerm(students), { hasPractical: true }).students;
    expect(fresh.map((s: any) => [s.continuousScore, s.practicalScore, s.testScore, s.examScore]))
      .toEqual([[null, 0, null, null], [null, 0, null, null]]);
    expect(html).toContain("continuousGrade(student)");
    expect(html).toContain("studentGrade(student)");

    // Give term 2 its own marks, archive it, return to term 1 intact,
    // then return to term 2 intact.
    const term2 = fresh.map((s: any, i: number) => ({ ...s, continuousScore: 15 + i, testScore: 11, examScore: 13 }));
    const archive2 = terms.buildTermArchive({ term: "الفصل الثاني", schoolYear: "2026-2027", subject: "المعلوماتية", students: term2, behaviorLogs: [], studentNotes: [], lessons: [] });
    const back1 = terms.applyTermArchive(term2, archive1);
    expect(back1.students.map((s: any) => s.examScore)).toEqual([16, 9]);
    const back2 = terms.applyTermArchive(back1.students, archive2);
    expect(back2.students.map((s: any) => s.examScore)).toEqual([13, 13]);
    expect(terms.nextTerm("الفصل الأول")).toBe("الفصل الثاني");
  });

  it("merges season archive and holiday reset into one end-of-year process", () => {
    expect(html).toContain("نهاية الموسم");
    expect(html).toContain("settings.archiveCurrentSeason");
    expect(html).toContain("settings.startNewSchoolYear");
    expect(html).not.toContain("إدارة العطلة");
    expect(html).not.toContain("holidayReset");
    expect(html).not.toContain("openHolidayReset");
    expect(html).not.toContain("performHolidayReset");
  });

  it("pauses all notifications in holidays, exams and the Algerian weekend", () => {
    const periods = [
      { id: "w", name: "عطلة الشتاء", type: "holiday", start: "2026-12-24", end: "2027-01-02" },
      { id: "e", name: "اختبارات الفصل الأول", type: "exams", start: "2026-12-06", end: "2026-12-10" },
    ];
    expect(pause.isPausedAt(periods, true, new Date(2026, 11, 24, 8))).toBe(true);
    expect(pause.isPausedAt(periods, true, new Date(2027, 0, 2, 23))).toBe(true);
    expect(pause.isPausedAt(periods, true, new Date(2026, 11, 8, 8))).toBe(true); // exams
    expect(pause.isPausedAt(periods, false, new Date(2026, 11, 14, 8))).toBe(false); // Monday
    // Friday 2026-12-18 and Saturday 2026-12-19 pause only when enabled.
    expect(pause.pauseStatusAt(periods, true, new Date(2026, 11, 18, 8))).toMatchObject({ paused: true, weekend: true, until: "2026-12-19" });
    expect(pause.isPausedAt(periods, true, new Date(2026, 11, 19, 8))).toBe(true);
    expect(pause.isPausedAt(periods, false, new Date(2026, 11, 18, 8))).toBe(false);
    expect(pause.normalizePeriods([{ name: "x", type: "holiday", start: "2026-02-31", end: "2026-03-01" }])).toEqual([]);
    expect(pause.mergePeriods(periods, periods)).toHaveLength(2);
  });

  it("wires pause periods, weekend option, calendar image review and scheduling", () => {
    expect(html).toContain("weekendPause:true,pausePeriods:[]");
    expect(html).toContain('v-model="settings.notifications.weekendPause"');
    expect(html).toContain("فترات إيقاف الإشعارات (العطل والاختبارات)");
    expect(html).toContain('@click="savePausePeriod"');
    expect(html).toContain('@click="editPausePeriod(period)"');
    expect(html).toContain('@click="deletePausePeriod(period)"');
    expect(html).toContain('@change="importCalendarImage"');
    expect(html).toContain("مراجعة الفترات المستخرجة قبل الحفظ");
    expect(html).toContain('@click="confirmCalendarImport"');
    expect(html).toContain("progression.analyze");
    expect(html).not.toContain("calendar.analyze");
    expect(html).toContain("الإشعارات متوقفة الآن:");
    // Native scheduling skips paused dates instead of blind weekly repeats.
    expect(html).toContain("if(when<=new Date()||notificationsPausedAt(when))continue;");
    expect(html).toContain("!notificationsPausedAt(new Date(n.reminderAt))");
    expect(html).toContain("notificationsPausedAt(new Date())) return;");
    expect(html).not.toContain("repeats:true");
    expect(buildScript).toContain("notification-pause-core.js");
  });

  it("normalizes AI-extracted calendar periods and rejects invalid dates", () => {
    expect(normalizeCalendarDate("24/12/2026")).toBe("2026-12-24");
    expect(normalizeCalendarDate("٢٠٢٧-٠١-٠٢")).toBe("2027-01-02");
    expect(normalizeCalendarDate("2026-02-31")).toBe("");
    const analysis = normalizeCalendarImageAnalysis({
      sourceSummary: "رزنامة",
      periods: [
        { name: "عطلة الشتاء", type: "holiday", start: "2027-01-02", end: "2026-12-24", confidence: 0.9 },
        { name: "عطلة الشتاء", type: "holiday", start: "2026-12-24", end: "2027-01-02", confidence: 0.8 },
        { name: "اختبارات", type: "exams", start: "bad", end: "", confidence: 0.2 },
      ],
    });
    expect(analysis.periods).toEqual([
      { name: "عطلة الشتاء", type: "holiday", start: "2026-12-24", end: "2027-01-02", confidence: 0.9 },
    ]);
  });

  it("translates the new phrases and keeps version 1.6.55", () => {
    for (const phrase of ["نهاية الموسم", "فترات إيقاف الإشعارات (العطل والاختبارات)", "رفع صورة رزنامة العطل والاختبارات", "إيقاف الإشعارات في عطلة نهاية الأسبوع (الجمعة والسبت)"]) {
      expect(i18n).toContain(`"${phrase}"`);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
