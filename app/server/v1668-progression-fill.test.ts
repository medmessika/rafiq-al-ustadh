import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/lesson-register-core.js";
const core = (globalThis as any).TeacherAssistantLessonRegister;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

// بنية تحاكي حالة المستخدم على هاتفه: تدرج معلوماتية أولى ثانوي كما يعيده
// التحليل (مجالات ووحدات ومواضيع وعناصر، منها «لوحة التحكم» داخل وحدة
// نظام التشغيل)، وبأسماء حقول بديلة كما من خادم قديم.
const progression = {
  id: 21, subject: "المعلوماتية", level: "الأولى ثانوي", track: "جذع مشترك علوم وتكنولوجيا",
  units: [
    { title: "تقنية المعلومات", field: "بيئة التعامل مع الحاسوب", lessons: [
      { title: "تقنية المعلومات", elements: ["مفهوم تكنولوجيا الإعلام والاتصال TIC", "مفهوم المعلوماتية"] },
    ] },
    { title: "تجميع الحاسوب", field: "بيئة التعامل مع الحاسوب", lessons: [
      { title: "تركيب الحاسوب ومكوناته", elements: ["تعريف الحاسوب", "المكونات المادية للحاسوب"] },
      { title: "تجميع الحاسوب", elements: ["استعمال برنامج المحاكاة"] },
    ] },
    { title: "نظام التشغيل", field: "بيئة التعامل مع الحاسوب", lessons: [
      { topic: "تثبيت وإعداد نظام التشغيل", unit: "نظام التشغيل", elements: ["استعمال برنامج محاكاة لتثبيت النظام"] },
      { topic: "لوحة التحكم", unit: "نظام التشغيل", elements: ["واجهة لوحة التحكم", "تحديد خصائص العرض"] },
    ] },
    { title: "تمثيل البيانات", field: "بيئة التعامل مع الحاسوب", lessons: [
      { title: "تمثيل البيانات", elements: ["تطبيقات حول تمثيل البيانات"] },
      { title: "الشبكة المحلية", elements: ["مفهوم الشبكة"] },
    ] },
  ],
};

// دروسه القديمة المسجلة يدويًا كما في صورته: خانة الوحدة تحمل المجال،
// والعناوين بصياغته (تطبيقي/تمارين/تطبيقات حول).
const oldLessons = [
  { id: 1, groupId: 3, dateISO: "2026-09-22", unit: "بيئة التعامل مع الحاسوب", topic: "تقنية المعلومات", items: "مفهوم المعلوماتية" },
  { id: 2, groupId: 3, dateISO: "2026-10-06", unit: "تجميع الحاسوب", topic: "تركيب الحاسوب ومكوناته", items: "تعريف الحاسوب" },
  { id: 3, groupId: 3, dateISO: "2026-10-18", unit: "بيئة التعامل مع الحاسوب", topic: "تجميع الحاسوب تطبيقي", items: "استعمال برنامج المحاكاة" },
  { id: 4, groupId: 3, dateISO: "2026-10-25", unit: "بيئة التعامل مع الحاسوب", topic: "تثبيت وإعداد نظام التشغيل تطبيقي", items: "نشاط" },
  { id: 5, groupId: 3, dateISO: "2026-10-27", unit: "بيئة التعامل مع الحاسوب", topic: "تطبيقات حول تمثيل البيانات", items: "تطبيق 01" },
];

describe("1.6.70 progression fill and old-lesson linking", () => {
  it("fills domain/unit/topic/elements each in its own field, no duplication", () => {
    const flat = core.flattenProgression(progression);
    const control = flat.find((item: any) => item.topic === "لوحة التحكم");
    expect(control).toMatchObject({
      domain: "بيئة التعامل مع الحاسوب",
      unit: "نظام التشغيل",
      topic: "لوحة التحكم",
    });
    expect(control.elements).toContain("واجهة لوحة التحكم");
    for (const item of flat) expect(item.domain).toBeTruthy();
    // التطبيع يحفظ البنية القانونية عند الاعتماد والعرض
    const normalized = core.normalizeProgression(progression);
    expect(normalized.units[2].domain).toBe("بيئة التعامل مع الحاسوب");
    expect(normalized.units[2].lessons[1]).toMatchObject({ title: "لوحة التحكم", unit: "نظام التشغيل" });
    // الواجهة: تعبئة من التسطيح، وتطبيع عند الاعتماد، واسم ملف بلا بادئة رزنامة
    expect(html).toContain("core.flattenProgression(item).find");
    expect(html).toContain("core.normalizeProgression(clone(item))");
    const progressionImport = html.slice(html.indexOf("async function importProgressionFile"), html.indexOf("function draftCurriculum"));
    expect(progressionImport).not.toContain("رزنامة العطل");
  });

  it("links old recorded lessons so position is not zero and next is not repeated", () => {
    const progress = core.groupProgress(progression, oldLessons, 3);
    expect(progress.total).toBe(7);
    expect(progress.doneCount).toBe(6);
    expect(progress.next.topic).toBe("الشبكة المحلية");
    expect(progress.next.domain).toBe("بيئة التعامل مع الحاسوب");
  });

  it("keeps a partial lesson suggested and does not count ambiguous matches", () => {
    const partial = [...oldLessons.slice(0, 1),
      { id: 9, groupId: 3, dateISO: "2026-10-06", unit: "تجميع الحاسوب", topic: "تركيب الحاسوب ومكوناته", completionStatus: "partial" }];
    const progress = core.groupProgress(progression, partial, 3);
    expect(progress.partial).toBe(true);
    expect(progress.next.topic).toBe("تركيب الحاسوب ومكوناته");
    // عنوان يطابق موضعين بالتساوي لا يُحتسب تقدمًا
    const ambiguous = {
      id: 22, units: [
        { title: "وحدة أولى", domain: "مجال", lessons: [{ title: "درس مشترك", elements: [] }] },
        { title: "وحدة ثانية", domain: "مجال", lessons: [{ title: "درس مشترك", elements: [] }] },
      ],
    };
    const none = core.groupProgress(ambiguous, [{ id: 1, groupId: 3, dateISO: "2026-09-22", topic: "درس مشترك" }], 3);
    expect(none.doneCount).toBe(0);
    expect(none.next.topic).toBe("درس مشترك");
  });

  it("bumps version to 1.6.70 / 102", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
