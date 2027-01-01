import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/lesson-register-core.js";
// @ts-expect-error plain browser script
import "../client/backup-core.js";
const core = (globalThis as any).TeacherAssistantLessonRegister;
const backupCore = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");

// بنية عامة كتدرجات الوزارة: مجال ← وحدات ← دروس بعناصر ومدة (بيانات نموذجية)
const progression = {
  id: 7, subject: "المعلوماتية", level: "الأولى ثانوي", track: "جذع مشترك علوم وتكنولوجيا",
  units: [
    { title: "تقنية المعلومات", domain: "بيئة التعامل مع الحاسوب", hours: "02 ساعة", lessons: [
      { title: "مفهوم تكنولوجيا الإعلام والاتصال", elements: ["البيانات", "المعلومات"], competencies: [], hours: "01 ساعة" },
      { title: "تجميع الحاسوب", elements: ["المكونات العامة"], competencies: [], hours: "04 ساعات" },
    ] },
    { title: "نظام التشغيل", domain: "بيئة التعامل مع الحاسوب", hours: "04 ساعات", lessons: [
      { title: "تثبيت نظام التشغيل", elements: ["مراحل التثبيت"], competencies: [], hours: "" },
    ] },
  ],
};
const groups = [{ id: 1, name: "1 ج م ع تك 1" }, { id: 2, name: "1 ج م ع تك 2" }];

describe("1.6.70 round two: text notebook, progression, daily notebook", () => {
  it("flattens a ministry-style progression (domain/unit/topic/elements/hours)", () => {
    const flat = core.flattenProgression(progression);
    expect(flat).toHaveLength(3);
    expect(flat[0]).toMatchObject({ domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", topic: "مفهوم تكنولوجيا الإعلام والاتصال", hours: "01 ساعة" });
    expect(flat[0].elements).toEqual(["البيانات", "المعلومات"]);
    // تدرج قديم بلا مجال/دروس صريحة لا ينكسر
    expect(core.flattenProgression({ id: 1, units: [{ title: "وحدة", lessons: [] }] })[0].topic).toBe("وحدة");
    expect(core.flattenProgression(null)).toEqual([]);
  });

  it("suggests the next lesson; partial keeps it, full advances (linked and legacy matching)", () => {
    const linked = [{ id: 1, groupId: 1, dateISO: "2026-09-14", topic: "مفهوم تكنولوجيا الإعلام والاتصال", unit: "تقنية المعلومات", completionStatus: "full", progressionId: 7, progressionUnitIndex: 0, progressionLessonIndex: 0 }];
    let progress = core.groupProgress(progression, linked, 1);
    expect(progress.next.topic).toBe("تجميع الحاسوب");
    expect(progress.doneCount).toBe(1);
    expect(progress.percent).toBe(33);
    expect(progress.lastRecorded.topic).toContain("مفهوم");

    const partial = [...linked, { id: 2, groupId: 1, dateISO: "2026-09-21", topic: "تجميع الحاسوب", unit: "تقنية المعلومات", completionStatus: "partial", progressionId: 7, progressionUnitIndex: 0, progressionLessonIndex: 1 }];
    progress = core.groupProgress(progression, partial, 1);
    expect(progress.partial).toBe(true);
    expect(progress.next.topic).toBe("تجميع الحاسوب"); // الجزئي يبقى مقترحًا

    // دروس قديمة بلا رابط تدرج: المطابقة بالعنوان والوحدة
    const legacy = [{ id: 3, groupId: 2, dateISO: "2026-09-14", topic: "تجميع الحاسوب", unit: "تقنية المعلومات", items: "• المكونات" }];
    progress = core.groupProgress(progression, legacy, 2);
    expect(progress.next.topic).toBe("تثبيت نظام التشغيل");

    const done = [...partial, { id: 4, groupId: 1, dateISO: "2026-09-28", topic: "تجميع الحاسوب", completionStatus: "full", progressionId: 7, progressionUnitIndex: 0, progressionLessonIndex: 1 },
      { id: 5, groupId: 1, dateISO: "2026-10-05", topic: "تثبيت نظام التشغيل", completionStatus: "full", progressionId: 7, progressionUnitIndex: 1, progressionLessonIndex: 0 }];
    progress = core.groupProgress(progression, done, 1);
    expect(progress.finished).toBe(true);
    expect(progress.next).toBeNull();
  });

  it("copies a recorded lesson to another class with its timetable slot", () => {
    const lesson = { id: 9, groupId: 1, dateISO: "2026-09-14", timeSlot: "11:00 - 12:00", domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", topic: "تجميع الحاسوب", items: "• المكونات العامة", sessionType: "practical", notes: "واجب: وحدات قياس الذاكرة", progressionId: 7, progressionUnitIndex: 0, progressionLessonIndex: 1 };
    const timetable = [{ id: 1, day: "tuesday", start: "13:30", end: "15:30", groupId: 2 }];
    // الاثنين 2026-09-14
    const draft = core.copyLessonDraft(lesson, 2, timetable, new Date(2026, 8, 14, 12, 0));
    expect(draft.groupId).toBe(2);
    expect(draft.dateISO).toBe("2026-09-15");
    expect(draft.timeSlot).toBe("13:30 - 15:30");
    expect(draft.topic).toBe("تجميع الحاسوب");
    expect(draft.items).toBe("المكونات العامة");
    expect(draft.notes).toContain("واجب");
    expect(draft.id).toBeNull();
    // دون جدول للقسم الثاني تبقى القيم قابلة للتعديل
    expect(core.copyLessonDraft(lesson, 2, [], new Date(2026, 8, 14)).dateISO).toBe("2026-09-14");
  });

  it("generates the daily notebook from the same recording, seven columns in order", () => {
    const lessons = [
      { id: 2, groupId: 2, dateISO: "2026-09-15", timeSlot: "13:30 - 15:30", domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", topic: "تجميع الحاسوب", items: "• المكونات", sessionType: "practical", notes: "مراقبة الدفاتر" },
      { id: 1, groupId: 1, dateISO: "2026-09-14", timeSlot: "11:00 - 12:00", domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", topic: "مفهوم تكنولوجيا الإعلام والاتصال", items: "• البيانات\n• المعلومات", notes: "" },
      { id: 3, groupId: 1, dateISO: "2026-09-21", timeSlot: "11:00 - 12:00", topic: "", sessionType: "holiday", holiday: true },
    ];
    const rows = core.dailyRows(lessons, groups);
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3]); // ترتيب زمني
    expect(rows[1]).toMatchObject({ level: "1 ج م ع تك 2", domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", notes: "مراقبة الدفاتر" });
    expect(rows[2].flow).toBe("عطلة");
    const page = core.dailyPageHtml(rows, { teacherName: "أستاذ", subject: "المعلوماتية", schoolYear: "2026/2027" }, (d: string) => d);
    for (const head of ["التاريخ", "التوقيت", "المستوى", "المجال", "الوحدة", "سير الحصة", "الملاحظات"]) {
      expect(page).toContain(`<th>${head}</th>`);
    }
    expect(page).toContain("مراقبة الدفاتر");
    expect(page).toContain("data-i18n-ignore");
    expect(core.paginate(rows, 635).flat()).toHaveLength(3);
  });

  it("prints the approved text-notebook shape with bold unit/topic and type", () => {
    const row = core.textbookRowHtml(
      { dateISO: "2026-09-14", timeSlot: "13:30 - 15:30", unit: "الخوارزميات", topic: "هيكل الخوارزمية", items: "• تعريفه\n• مثال", sessionType: "practical", completionStatus: "partial" },
      (d: string) => d,
    );
    expect(row).toContain("lr-unit-mark");
    expect(row).toContain("الوحدة:");
    expect(row).toContain("lr-topic-mark");
    expect(row).toContain("الموضوع:");
    expect(row).toContain("/ تطبيقي");
    expect(row).toContain("(منجز جزئيًا)");
    expect(row).toContain("lesson-print-signature");
    expect(core.TEXTBOOK_CSS).not.toContain("background"); // بلا تلوين منذ 1.6.70
    expect(core.TEXTBOOK_CSS).toContain("font-weight:800");
    // درس قديم بلا نوع/مجال/ملاحظات يظهر كما كان
    const legacy = core.textbookRowHtml({ dateISO: "2026-09-14", unit: "وحدة", topic: "درس", items: "عنصر" }, (d: string) => d);
    expect(legacy).toContain("درس");
    expect(core.sessionTypeOf({ holiday: true })).toBe("holiday");
    expect(core.sessionTypeOf({ topic: "تقويم تحصيلي" })).toBe("assessment");
  });

  it("keeps old lessons and new fields inside backup stores without breaking restore", () => {
    expect(backupCore.STORE_NAMES).toContain("lessons");
    expect(backupCore.STORE_NAMES).toContain("progressions");
    const payload = backupCore.createPayload({
      lessons: [{ id: 1, groupId: 1, topic: "درس", sessionType: "practical", notes: "واجب", domain: "مجال", progressionId: 7, progressionUnitIndex: 0, progressionLessonIndex: 1 }],
      progressions: [{ id: 7, subject: "المعلوماتية", units: [] }],
    }, { schoolYear: "2026/2027", includeLocalStores: true });
    const roundTripped = JSON.parse(JSON.stringify(payload));
    backupCore.validatePayload(roundTripped);
    const restored = roundTripped;
    expect(restored.stores.lessons[0]).toMatchObject({ sessionType: "practical", notes: "واجب", progressionId: 7 });
    expect(restored.stores.progressions).toHaveLength(1);
  });

  it("wires UI, core script, translations and version 1.6.70 / 99", () => {
    expect(html).toContain('src="/lesson-register-core.js"');
    expect(buildScript).toContain("lesson-register-core.js");
    expect(html).toContain("تسجيل حصة");
    expect(html).toContain("الدرس التالي المقترح:");
    expect(html).toContain("هذا هو الدرس");
    expect(html).toContain("اختيار درس آخر");
    expect(html).toContain("تقدم الأقسام في التدرج");
    expect(html).toContain("نسخ الدرس");
    expect(html).toContain("copyLessonToGroup(lesson)");
    expect(html).toContain("prepareLessonFromTimetable");
    expect(html).toContain("openAnnualProgressions");
    expect(html).toContain('id="annual-progressions"');
    expect(html).toContain("dailyNotebookRows");
    expect(html).toContain("textbookRowHtml(l,formatDate,{stage:currentStage()");
    expect(html).toContain("dailyPageHtml(pageRows");
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    for (const phrase of ["تسجيل حصة", "الدرس التالي المقترح:", "سير الحصة", "نسخ الدرس"]) {
      expect(i18n).toContain(phrase);
    }
  });
});
