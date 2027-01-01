import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/notification-pause-core.js";

const pause = (globalThis as any).TeacherAssistantNotificationPause;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");

/* نتيجة فعلية من إجراء progression.analyze على الخادم المستضاف
   لصورة رزنامة 2026-2027 الرسمية التي أرفقها المستخدم
   (مختصرة: طوران وصياغتان للعطل كما وردتا). */
const serverAnalysis = {
  sourceSummary: "رزنامة الاختبارات الفصلية والعطل المدرسية للسنة الدراسية 2026-2027",
  curricula: [
    {
      subject: "التنظيم التربوي (رزنامة الاختبارات والعطل)",
      stage: "مرحلة التعليم الابتدائي",
      units: [
        {
          title: "رزنامة الاختبارات الفصلية",
          lessons: [
            { title: "اختبارات الفصل الأول", elements: ["من 06 إلى 10 ديسمبر 2026"] },
            { title: "اختبارات الفصل الثاني", elements: ["أيام: 2، 3، 4، 7، 8 مارس 2027"] },
            { title: "اختبارات الفصل الثالث", elements: ["من 23 إلى 27 ماي 2027"] },
          ],
        },
        {
          title: "العطل المدرسية",
          lessons: [
            { title: "عطلة الخريف", elements: ["من مساء الثلاثاء 27 أكتوبر 2026 إلى صباح الاثنين 02 نوفمبر 2026"] },
            { title: "عطلة الشتاء", elements: ["من مساء الخميس 17 ديسمبر 2026 إلى صباح الأحد 03 جانفي 2027"] },
            { title: "عطلة الربيع", elements: ["من مساء الخميس 18 مارس 2027 إلى صباح الأحد 04 أفريل 2027"] },
            { title: "العطلة الصيفية", elements: ["بعد الانتهاء من إجراء اختبارات الفصل الثالث"] },
          ],
        },
      ],
    },
    {
      subject: "التنظيم التربوي (رزنامة الاختبارات والعطل)",
      stage: "مرحلة التعليم المتوسط",
      units: [
        {
          title: "رزنامة الاختبارات الفصلية",
          lessons: [
            { title: "اختبارات الفصل الأول (جميع السنوات)", elements: ["من 06 إلى 10 ديسمبر 2026"] },
            { title: "اختبارات الفصل الثاني (جميع السنوات)", elements: ["أيام: 2، 3، 4، 7، 8 مارس 2027"] },
            { title: "اختبارات الفصل الثالث (السنوات 1، 2، 3)", elements: ["من 23 إلى 27 ماي 2027"] },
            { title: "اختبارات الفصل الثالث (السنة الرابعة متوسط)", elements: ["من 09 إلى 11 ماي 2027"] },
          ],
        },
        {
          title: "العطل المدرسية",
          lessons: [
            {
              title: "عطلة الخريف والشتاء والربيع والصيف",
              elements: [
                "خريف: 27 أكتوبر - 02 نوفمبر 2026",
                "شتاء: 17 ديسمبر 2026 - 03 جانفي 2027",
                "ربيع: 18 مارس - 04 أفريل 2027",
              ],
            },
          ],
        },
      ],
    },
  ],
};

const ranges = (periods: any[]) => periods.map(p => `${p.type}|${p.start}|${p.end}`);

describe("1.6.53 calendar extraction on the phone", () => {
  it("parses Arabic and French date ranges with evening/morning bounds", () => {
    expect(pause.parseCalendarDateRange("من 06 إلى 10 ديسمبر 2026"))
      .toEqual({ start: "2026-12-06", end: "2026-12-10" });
    expect(pause.parseCalendarDateRange("أيام: 2، 3، 4، 7، 8 مارس 2027"))
      .toEqual({ start: "2027-03-02", end: "2027-03-08" });
    expect(pause.parseCalendarDateRange("من مساء الخميس 17 ديسمبر 2026 إلى صباح الأحد 03 جانفي 2027"))
      .toEqual({ start: "2026-12-18", end: "2027-01-02" });
    expect(pause.parseCalendarDateRange("du 6 au 10 décembre 2026"))
      .toEqual({ start: "2026-12-06", end: "2026-12-10" });
    expect(pause.parseCalendarDateRange("بعد اختبارات الفصل الثالث")).toBeNull();
  });

  it("converts the hosted progression analysis of the user's calendar image", () => {
    const middle = pause.periodsFromProgressionAnalysis(serverAnalysis, "middle");
    expect(ranges(middle)).toEqual([
      "holiday|2026-10-28|2026-11-01",
      "exams|2026-12-06|2026-12-10",
      "holiday|2026-12-18|2027-01-02",
      "exams|2027-03-02|2027-03-08",
      "holiday|2027-03-19|2027-04-03",
      "exams|2027-05-09|2027-05-11",
      "exams|2027-05-23|2027-05-27",
    ]);
    const primary = pause.periodsFromProgressionAnalysis(serverAnalysis, "primary");
    expect(primary).toHaveLength(6);
    expect(ranges(primary)).not.toContain("exams|2027-05-09|2027-05-11");
  });

  it("has no builtin calendar option after the user's request", () => {
    expect(pause.builtinCalendarPeriods).toBeUndefined();
    expect(html).not.toContain("استيراد رزنامة 2026-2027 الرسمية");
    expect(html).not.toContain("importBuiltinCalendar");
    expect(i18n).not.toContain("استيراد رزنامة 2026-2027 الرسمية");
  });

  it("reuses the deployed progression endpoint and hides raw English errors", () => {
    // Server-round prep: same progression procedure via the one configurable base.
    expect(html).toContain("function calendarApiUrl(){return importApiUrl('progression.analyze');}");
    expect(html).not.toContain("calendar.analyze");
    expect(html).toContain("periodsFromProgressionAnalysis(analysis,currentStage())");
    expect(html).toContain("calendarErrorMessage");
    expect(html).toContain("رفع صورة رزنامة العطل والاختبارات");
    expect(html).toContain("رزنامة العطل المدرسية والاختبارات الفصلية - ");
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
