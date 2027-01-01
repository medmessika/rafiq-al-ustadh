import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser cores
await import("../client/silent-fixes-core.js");
// @ts-expect-error plain browser cores
await import("../client/extra-documents-core.js");
// @ts-expect-error plain browser cores
await import("../client/lesson-register-core.js");
// @ts-expect-error plain browser cores
await import("../client/seating-core.js");
// @ts-expect-error plain browser cores
await import("../client/random-draw-core.js");
const sf = (globalThis as any).TeacherAssistantSilentFixes;
const ex = (globalThis as any).TeacherAssistantExtraDocuments;
const lr = (globalThis as any).TeacherAssistantLessonRegister;
const se = (globalThis as any).TeacherAssistantSeating;
const rd = (globalThis as any).TeacherAssistantRandomDraw;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const gradle = readFileSync(new URL("../android/app/build.gradle", import.meta.url), "utf8");

const primarySlots = [
  { day: "sunday", start: "08:00", end: "08:45", groupId: 1, subject: "اللغة العربية" },
  { day: "sunday", start: "08:45", end: "09:30", groupId: 1, subject: "الرياضيات" },
  { day: "monday", start: "13:00", end: "13:45", groupId: 1, subject: "التربية الإسلامية" },
];
const primaryDoc = (kind: string, shift = "single") => ex.buildDocument(kind, {
  profile: { stage: "primary", subject: "اللغة العربية", teacherName: "أستاذ", schoolName: "مدرسة", schoolYear: "2026-2027" },
  stage: "primary", primaryShift: shift,
  groups: [{ id: 1, name: "3 ابتدائي 1" }], timetable: primarySlots,
  pausePeriods: [], extraDocuments: { councils: [], religious: [] },
});

describe("primary timetable/prints round D (1.6.101)", () => {
  it("primary defaults: Sun-Thu, 45-min, Tue morning only, single vs double shift", () => {
    expect(sf.PRIMARY_DAYS.map((d: any) => d.key)).toEqual(["sunday", "monday", "tuesday", "wednesday", "thursday"]);
    const single = sf.primarySessionTimes("single");
    expect(single.every((t: any) => t.minutes === 45)).toBe(true);
    expect(single[0]).toEqual({ start: "08:00", end: "08:45", minutes: 45 });
    expect(single[single.length - 1].end).toBe("16:15");
    expect(sf.primarySessionTimes("single", "tuesday").every((t: any) => t.start < "12:00")).toBe(true);
    const dbl = sf.primarySessionTimes("double");
    expect(dbl).toHaveLength(12);
    expect(dbl.every((t: any) => t.minutes === 45)).toBe(true);
    expect(dbl[dbl.length - 1].end).toBe("17:15");
    expect(sf.primarySessionTimes("double", "tuesday").every((t: any) => t.start < "12:00")).toBe(true);
    expect(sf.normalizePrimaryShift("x")).toBe("single");
    expect(sf.primaryDefaultEnd("09:45", "single", "sunday")).toBe("10:30");
    expect(sf.primaryDefaultEnd("10:20", "double", "sunday")).toBe("11:05");
    // grid rows are the 45-min sessions, no hourly rows, no 09:00-10:00 row
    const rows = sf.timetableGridRows(primarySlots, { stage: "primary", primaryShift: "single" });
    expect(rows.map((r: any) => r.start)).toEqual(single.map((t: any) => t.start));
    expect(rows.some((r: any) => r.start === "09:00")).toBe(false);
    // a manual slot outside defaults still appears (editable)
    const manual = sf.timetableGridRows([{ day: "tuesday", start: "13:00", end: "13:45", groupId: 1 }], { stage: "primary", primaryShift: "single" });
    expect(manual.some((r: any) => r.start === "13:00")).toBe(true);
    // secondary/middle grid unchanged (hourly defaults)
    expect(sf.timetableGridRows([]).map((r: any) => r.start)).toContain("09:00");
    expect(sf.timetableGridRows([], { stage: "middle" }).map((r: any) => r.start)).toContain("09:00");
  });

  it("one-class vs many-classes inferred from sessions; auto-switch within day", () => {
    expect(sf.timetableMode(primarySlots).kind).toBe("one-class");
    expect(sf.timetableMode([
      { groupId: 1, subject: "اللغة الإنجليزية" }, { groupId: 2, subject: "اللغة الإنجليزية" },
    ]).kind).toBe("many-classes");
    expect(sf.timetableMode([]).kind).toBe("empty");
    // many short sessions same class: current slot follows the clock
    const at = new Date(2026, 11, 27, 8, 50); // Sunday 08:50
    expect(sf.currentEffectiveSlot(primarySlots, [], at)?.subject).toBe("الرياضيات");
    expect(html).toContain("autoSwitchSubjectFromCurrentSession");
    expect(html).toContain("currentStage()==='primary')autoSwitchSubjectFromCurrentSession()");
    expect(html).toContain("setPrimaryShift('double')");
    expect(html).toContain("primaryShift:'single'");
  });

  it("timetable print: primary NO blank 09-10 column, secondary/middle keep it", () => {
    expect(ex.timetableTimes(primarySlots, "primary", "single")).not.toContain("09:00-10:00");
    expect(ex.timetableTimes([], "primary", "double")).toHaveLength(12);
    expect(ex.timetableTimes([{ start: "08:00", end: "09:00" }], "high", "single")).toContain("09:00-10:00");
    expect(ex.timetableTimes([], "middle", "single")).toContain("09:00-10:00");
    const doc = primaryDoc("timetable");
    expect(doc.html).not.toContain("09:00 - 10:00");
    expect(doc.html).toContain("التعليم الابتدائي · دوام واحد");
    expect(doc.html).toContain("data-subject-label");
    expect(doc.html).toContain("08:00 - 08:45");
    const secondary = ex.buildDocument("timetable", {
      profile: { stage: "high", subject: "المعلوماتية", schoolYear: "2026-2027" },
      groups: [{ id: 1, name: "1 ثانوي 1" }],
      timetable: [{ day: "sunday", start: "09:00", end: "10:00", groupId: 1, subject: "المعلوماتية" }],
    });
    expect(secondary.html).toContain("09:00 - 10:00"); // column exists…
    // …and stays empty even though a slot falls in it (secondary rule)
    expect(secondary.html).not.toContain("1 ثانوي 1");
  });

  it("extra documents primary identity: cover/assessment/holidays/blank daily", () => {
    expect(primaryDoc("cover").html).toContain("نظام الدوام");
    expect(primaryDoc("cover", "double").html).toContain("دوامان");
    const assessment = primaryDoc("assessment").html;
    expect(assessment).toContain("التقويم المستمر");
    expect(assessment).toContain("الاختبار الفصلي");
    expect(assessment).not.toContain("الأعمال التطبيقية والمخبرية");
    expect(primaryDoc("holidays").html).toContain("التعليم الابتدائي");
    const blank = primaryDoc("dailyBlank").html;
    expect(blank).toContain("كراس التحضير اليومي");
    expect(blank).toContain("الميدان / المقطع");
    const secondaryBlank = ex.buildDocument("dailyBlank", { profile: { stage: "high", subject: "المعلوماتية", schoolYear: "2026-2027" } }).html;
    expect(secondaryBlank).toContain("المجال");
    expect(secondaryBlank).not.toContain("كراس التحضير");
  });

  it("daily notebook primary shape from one recording; textbook subject-tagged", () => {
    const lessons = [{ id: 1, dateISO: "2026-12-27", timeSlot: "08:00 - 08:45", groupId: 1, domain: "ميدان اللغة", unit: "المقطع الأول", topic: "درس", items: ["عنصر"], notes: "واجب", subjectName: "اللغة العربية" }];
    const rows = lr.dailyRows(lessons, [{ id: 1, name: "3 ابتدائي 1" }]);
    const page = lr.dailyPageHtml(rows, { stage: "primary", subject: "اللغة العربية", teacherName: "أ", schoolYear: "2026-2027" });
    expect(page).toContain("كراس التحضير اليومي — التعليم الابتدائي");
    expect(page).toContain("الميدان / المقطع");
    expect(page).toContain("ميدان اللغة / المقطع الأول");
    const secondaryPage = lr.dailyPageHtml(rows, { stage: "high", subject: "المعلوماتية", teacherName: "أ", schoolYear: "2026-2027" });
    expect(secondaryPage).toContain("المستوى");
    expect(secondaryPage).not.toContain("كراس التحضير");
    const row = lr.textbookRowHtml(lessons[0], undefined, { stage: "primary", subject: "اللغة العربية" });
    expect(row).toContain("المادة:");
    expect(row).toContain("المقطع التعلمي:");
    expect(lr.progressionLabels("primary")).toEqual({ domain: "الميدان", unit: "المقطع التعلمي" });
    const prog = lr.normalizeProgression({ units: [{ "الميدان": "ميدان 1", "المقطع": "مقطع 1", lessons: [{ title: "درس" }] }] });
    expect(prog.units[0].domain).toBe("ميدان 1");
    expect(prog.units[0].title).toBe("مقطع 1");
  });

  it("seating primary: classroom only, lab forced off; secondary lab intact", () => {
    expect(se.normalizeSaved({ roomType: "lab" }, { stage: "primary" }).roomType).toBe("standard");
    expect(se.normalizeSaved({ roomType: "lab" }, { stage: "high" }).roomType).toBe("lab");
    expect(se.normalizeSaved({ roomType: "lab" }, { stage: "middle" }).roomType).toBe("lab");
    expect(html).toContain(`v-if="currentStage()!=='primary'" class="text-sm font-bold">نوع القاعة`);
    const roster = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `تلميذ ${i + 1}`, gender: i % 2 ? "أنثى" : "ذكر" }));
    const saved = se.normalizeSaved({ roomType: "lab", tableCount: 5 }, { stage: "primary" });
    const { plans } = se.buildPlans(roster, saved, { gradeOf: () => 0, balancedSplit: sf.balancedSplit });
    expect(plans[0].desks.flat().length + plans[0].overflow.length).toBe(10); // ثنائيات الجنس نفسه: الفردي فائض مسمى لا يضيع
    expect(plans[0].desks.every((d: any[]) => d.length <= 2)).toBe(true);
  });

  it("random draw descriptive balance fallback أ-د then alphabetical/gender", () => {
    expect(rd.descriptiveBalanceValue("أ")).toBe(4);
    expect(rd.descriptiveBalanceValue("ب")).toBe(3);
    expect(rd.descriptiveBalanceValue("ج")).toBe(2);
    expect(rd.descriptiveBalanceValue("د")).toBe(1);
    expect(rd.descriptiveBalanceValue("")).toBe(0);
    const pupils = [
      { id: 1, name: "أحمد", gender: "ذكر", g: "أ" }, { id: 2, name: "بشير", gender: "ذكر", g: "د" },
      { id: 3, name: "خديجة", gender: "أنثى", g: "أ" }, { id: 4, name: "مريم", gender: "أنثى", g: "د" },
    ];
    const [a, b] = sf.balancedSplit(pupils, (s: any) => rd.descriptiveBalanceValue(s.g));
    const sum = (list: any[]) => list.reduce((n, s) => n + rd.descriptiveBalanceValue(s.g), 0);
    expect(Math.abs(sum(a) - sum(b))).toBeLessThanOrEqual(0);
    expect(a.filter((s: any) => s.gender === "ذكر")).toHaveLength(1);
    // no grades at all: deterministic alphabetical within gender
    const [c, d] = sf.balancedSplit(pupils, () => 0);
    expect(c.map((s: any) => s.id).sort()).toEqual([1, 4]);
    expect(d.map((s: any) => s.id).sort()).toEqual([2, 3]);
    expect(html).toContain("function balanceGrade(student)");
  });

  it("notifications respect primary weekend; version 1.6.101/130", () => {
    expect(html).toContain("currentStage()==='primary'&&(at.getDay()===5||at.getDay()===6)");
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
    // library/progression active-subject filter already in place
    expect(html).toContain("progressionShowAllSubjects");
    expect(html).toContain("lessonLibraryShowAllSubjects");
  });
});
