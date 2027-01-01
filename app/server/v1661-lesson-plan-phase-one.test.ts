import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import "../client/lesson-plan-core.js";

const core = (globalThis as any).TeacherAssistantLessonPlans;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

const plan = {
  id: 7, title: "الخوارزميات", subject: "المعلوماتية", stage: "high",
  level: "الأولى ثانوي", track: "علوم", schoolYear: "2026-2027", unit: "البرمجة",
  objectives: "فهم التكرار", competencies: "حل مشكلة", resources: "حاسوب",
  steps: "وضعية انطلاق ثم تطبيق", assessment: "تمرين قصير",
  homework: "إنهاء التمرين", notes: "الانتباه للوقت",
};

describe("1.6.61 phase one: closing the lesson loop", () => {
  it("searches all lesson-plan content and filters from existing values", () => {
    const other = { ...plan, id: 8, title: "قواعد البيانات", steps: "جداول", objectives: "إنشاء جدول", resources: "سبورة", unit: "البيانات" };
    expect(core.filterLessonPlans([plan, other], { search: "التكرار" })).toHaveLength(1);
    expect(core.filterLessonPlans([plan, other], { search: "حاسوب" })[0].id).toBe(7);
    expect(core.filterLessonPlans([plan, other], { unit: "البيانات" })[0].id).toBe(8);
    expect(core.filterOptions([plan, other], "unit")).toEqual(["البرمجة", "البيانات"]);
    expect(html).toContain("المستوى / القسم: اكتب للتصفية"); // 1.6.65: free text, no limited options
    expect(html).toContain("ابحث بالعنوان أو رقم الدرس أو الوحدة أو المجال");
  });

  it("copies to the next school year and transfers every field", () => {
    const copy = core.copyForNewSchoolYear(plan);
    expect(copy.id).toBeUndefined();
    expect(copy.schoolYear).toBe("2027-2028");
    expect(copy.title).toBe(plan.title);
    const items = core.lessonItemsText(plan);
    for (const label of ["الأهداف التعليمية", "الكفاءة المستهدفة", "الوسائل والموارد",
      "مراحل سير الدرس", "التقويم والدعم", "الواجب المنزلي", "ملاحظات الأستاذ"]) {
      expect(items).toContain(label);
    }
    expect(html).toContain("duplicateLessonPlanForNewYear(item)");
    expect(html).toContain("نسخ لسنة جديدة");
  });

  it("picks current then next timetable slot and derives completion status", () => {
    const timetable = [
      { day: "monday", start: "08:00", end: "09:00", groupId: 3 },
      { day: "monday", start: "10:00", end: "11:00", groupId: 4 },
    ];
    // Monday 2026-12-28 08:30 local
    expect(core.pickTimetableSlot(timetable, new Date(2026, 11, 28, 8, 30)))
      .toMatchObject({ groupId: 3, dateISO: "2026-12-28", timeSlot: "08:00 - 09:00", current: true });
    expect(core.pickTimetableSlot(timetable, new Date(2026, 11, 28, 9, 30)))
      .toMatchObject({ groupId: 4, current: false });
    expect(core.completionStatus(plan, [])).toBe("planned");
    expect(core.completionStatus(plan, [{ lessonPlanId: 7, completionStatus: "partial" }])).toBe("partial");
    expect(core.completionStatus(plan, [
      { lessonPlanId: 7, completionStatus: "partial" },
      { lessonPlanId: 7, completionStatus: "full" },
    ])).toBe("full");
    expect(html).not.toContain("useLessonPlan(item)");
    expect(html).toContain("openLessonLibraryDocument(item,'memo')");
  });

  it("builds official A4 lesson-plan pages without clipping long content", () => {
    const longPlan = { ...plan, steps: Array.from({ length: 80 }, (_, i) =>
      `خطوة ${i + 1}: نشاط تطبيقي مفصل داخل المخبر مع متابعة فردية`).join("\n") };
    const pages = core.buildPrintPages(longPlan, {
      schoolName: "ثانوية نموذجية", teacherName: "الأستاذ", groupName: "1 ج م ع ت 3",
      term: "الفصل الأول", dateLabel: "28/12/2026", timeSlot: "08:00 - 09:00", dir: "rtl",
    });
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0]).toContain("الجمهورية الجزائرية الديمقراطية الشعبية");
    expect(pages[0]).toContain("مذكرة درس: الخوارزميات");
    expect(pages[0]).toContain("ثانوية نموذجية");
    expect(pages.join("")).toContain("الواجب المنزلي");
    expect(pages.join("")).toContain("خطوة 80");
    for (const page of pages) {
      expect(page).toContain("width:794px;height:1123px");
      expect(page).toContain('dir="rtl"');
    }
    const ltr = core.buildPrintPages(plan, { dir: "ltr" });
    expect(ltr[0]).toContain('dir="ltr"');
    expect(html).toContain("exportLessonPlanPdf(item)");
    expect(html).toContain("طباعة مذكرة منشأة");
  });

  it("autosaves a draft and makes tracking summary prominent for supervisor", () => {
    expect(html).toContain("teacher_assistant_lesson_plan_draft_v1");
    expect(html).toContain("watch(lessonPlanForm,persistLessonPlanDraft,{deep:true})");
    expect(html).toContain("restoreLessonPlanDraft()");
    expect(html).toContain("مسودة محفوظة تلقائيًا");
    expect(html).toContain("g-btn g-btn-primary !min-h-12 !px-5 text-sm font-black shadow");
    expect(html).toContain("ملخص التتبع للمراقب");
    expect(html).toContain("currentLessonSummary.absentCount");
  });

  it("wires core, translations and version 1.6.65 / 96", () => {
    expect(html).toContain('<script src="/lesson-plan-core.js"></script>');
    expect(buildScript).toContain('"lesson-plan-core.js"');
    for (const phrase of ["ملخص التتبع للمراقب", "طباعة المذكرة PDF", "نسخ لسنة جديدة",
      "منجزة كليًا", "منجزة جزئيًا", "حالة إنجاز المذكرة"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
