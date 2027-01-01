import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/notification-pause-core.js";

const pause = (globalThis as any).TeacherAssistantNotificationPause;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const ranges = (periods: any[]) => periods.map(p => `${p.type}|${p.start}|${p.end}`);

/* ما ظهر على هاتف المستخدم في 1.6.55: اختبارات فقط بلا عطل،
   وطوره ثانوي ففترة السنة الثالثة ثانوي صحيحة له. */
const phoneExamsOnly = {
  sourceSummary: "رزنامة الاختبارات الفصلية والعطل المدرسية للسنة الدراسية 2026-2027",
  curricula: [{
    subject: "التنظيم التربوي",
    stage: "مرحلة التعليم الثانوي",
    notes: "عطلة الخريف: من مساء الثلاثاء 27 أكتوبر 2026 إلى صباح الاثنين 02 نوفمبر 2026؛ عطلة الشتاء: من مساء الخميس 17 ديسمبر 2026 إلى صباح الأحد 03 جانفي 2027؛ عطلة الربيع: من مساء الخميس 18 مارس 2027 إلى صباح الأحد 04 أفريل 2027",
    units: [{
      title: "رزنامة الاختبارات الفصلية",
      lessons: [
        { title: "الفصل الأول", elements: ["من 06 إلى 10 ديسمبر 2026"] },
        { title: "الفصل الثاني", elements: ["أيام: 2، 3، 4، 7، 8 مارس 2027"] },
        { title: "السنة الثالثة ثانوي", elements: ["من 09 إلى 13 ماي 2027"] },
        { title: "الفصل الثالث", elements: ["من 23 إلى 27 ماي 2027"] },
      ],
    }],
  }],
};

describe("1.6.55 calendar holidays and stage respect", () => {
  it("recovers the three holidays from fields the old parser ignored", () => {
    const high = pause.periodsFromProgressionAnalysis(phoneExamsOnly, "high");
    expect(ranges(high)).toEqual([
      "holiday|2026-10-28|2026-11-01",
      "exams|2026-12-06|2026-12-10",
      "holiday|2026-12-18|2027-01-02",
      "exams|2027-03-02|2027-03-08",
      "holiday|2027-03-19|2027-04-03",
      "exams|2027-05-09|2027-05-13",
      "exams|2027-05-23|2027-05-27",
    ]);
    expect(high.map((p: any) => p.name)).toContain("عطلة الخريف");
    expect(high.map((p: any) => p.name)).toContain("عطلة الشتاء");
    expect(high.map((p: any) => p.name)).toContain("عطلة الربيع");
  });

  it("reads holidays from every analysis field and splits combined texts", () => {
    const analysis = {
      sourceSummary: "رزنامة 2027-2028",
      curricula: [{
        stage: "ثانوي",
        notes: "عطلة الخريف: من مساء الثلاثاء 26 أكتوبر 2027 إلى صباح الاثنين 1 نوفمبر 2027؛ عطلة الشتاء: 16/12/2027 مساءً إلى 2/1/2028 صباحًا",
        units: [{
          title: "العطل والاختبارات",
          notes: "عطلة الربيع من 16 مارس إلى 1 أفريل",
          lessons: [
            { title: "الفصل الأول", competencies: ["اختبارات الفصل الأول من 5 إلى 9 ديسمبر"] },
            { title: "عطلة الصيف", activities: ["بعد اختبارات الفصل الثالث"] },
          ],
        }],
      }],
    };
    expect(ranges(pause.periodsFromProgressionAnalysis(analysis, "التعليم الثانوي"))).toEqual([
      "holiday|2027-10-27|2027-10-31",
      "exams|2027-12-05|2027-12-09",
      "holiday|2027-12-17|2028-01-01",
      "holiday|2028-03-16|2028-04-01",
    ]);
    expect(pause.parseCalendarDateRange("من مساء الخميس 17 ديسمبر 2026 إلى صباح الأحد 03 جانفي 2027"))
      .toEqual({ start: "2026-12-18", end: "2027-01-02" });
    expect(pause.parseCalendarDateRange("17 ديسمبر 2026 مساءً إلى 3 جانفي 2027 صباحًا"))
      .toEqual({ start: "2026-12-18", end: "2027-01-02" });
  });

  it("respects each stage in extracted calendars", () => {
    const allStages = {
      sourceSummary: "رزنامة 2026-2027",
      curricula: [
        { stage: "مرحلة التعليم الابتدائي", units: [{ title: "الاختبارات", lessons: [
          { title: "الفصل الثالث", elements: ["من 23 إلى 27 ماي 2027"] },
        ] }] },
        { stage: "مرحلة التعليم المتوسط", units: [{ title: "الاختبارات", lessons: [
          { title: "السنة الرابعة متوسط", elements: ["من 09 إلى 11 ماي 2027"] },
        ] }] },
        { stage: "مرحلة التعليم الثانوي", units: [{ title: "الاختبارات", lessons: [
          { title: "السنة الثالثة ثانوي", elements: ["من 09 إلى 13 ماي 2027"] },
        ] }] },
      ],
    };
    expect(ranges(pause.periodsFromProgressionAnalysis(allStages, "primary")))
      .not.toContain("exams|2027-05-09|2027-05-11");
    expect(ranges(pause.periodsFromProgressionAnalysis(allStages, "primary")))
      .not.toContain("exams|2027-05-09|2027-05-13");
    expect(ranges(pause.periodsFromProgressionAnalysis(allStages, "متوسط")))
      .toContain("exams|2027-05-09|2027-05-11");
    expect(ranges(pause.periodsFromProgressionAnalysis(allStages, "متوسط")))
      .not.toContain("exams|2027-05-09|2027-05-13");
    expect(ranges(pause.periodsFromProgressionAnalysis(allStages, "ثانوي")))
      .toContain("exams|2027-05-09|2027-05-13");
    expect(ranges(pause.periodsFromProgressionAnalysis(allStages, "ثانوي")))
      .not.toContain("exams|2027-05-09|2027-05-11");

    expect(pause.builtinCalendarPeriods).toBeUndefined();
    expect(html).not.toContain("استيراد رزنامة 2026-2027 الرسمية");
    expect(pause.normalizeStage("secondaire")).toBe("high");
    expect(pause.normalizeStage("moyen")).toBe("middle");
    expect(pause.normalizeStage("primaire")).toBe("primary");
  });

  it("normalizes and syncs the stage in settings, subjects and coefficients", () => {
    expect(html).toContain("function normalizeStage(value)");
    expect(html).toContain("subjectCatalog[normalizeStage(stage)]");
    expect(html).toContain("evaluationProfiles[normalizeStage(stage)]");
    expect(html).toContain("settings.evaluation[stageKey]");
    expect(html).toContain("settings.profile.stage=currentStage()");
    expect(html).toContain("evaluationRuleStage.value=currentStage()");
    expect(html).toContain("onboardingForm.stage=normalizeStage(onboardingForm.stage)||'middle'");
    expect(html).toContain("filterLibrary(records.lessonPlans");
    expect(readFileSync(resolve(process.cwd(), "client/lesson-plan-core.js"), "utf8")).toContain("stageKey(item.stage) !== stageKey(filters.stage)");
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
