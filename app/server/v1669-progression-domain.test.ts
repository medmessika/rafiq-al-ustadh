import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/lesson-register-core.js";
const core = (globalThis as any).TeacherAssistantLessonRegister;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const server = readFileSync(resolve(process.cwd(), "server/progression.ts"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

// بنية ملف المستخدم: عنوان «المجال التعلمي: بيئة التعامل مع الحاسوب»
// فوق جدول وحداته الست الأولى، والتحليل يعيد الوحدات دون domain.
const headingOnly = {
  id: 31, subject: "المعلوماتية", level: "الأولى ثانوي",
  units: [
    { title: "تقنية المعلومات", notes: "المجال التعلمي: بيئة التعامل مع الحاسوب", lessons: [{ title: "تقنية المعلومات", elements: ["مفهوم المعلوماتية"] }] },
    { title: "تجميع الحاسوب", lessons: [{ title: "تركيب الحاسوب ومكوناته", elements: ["تعريف الحاسوب"] }] },
    { title: "نظام التشغيل", lessons: [{ title: "لوحة التحكم", elements: ["واجهة لوحة التحكم"] }] },
    { title: "تمثيل البيانات", lessons: [{ title: "تمثيل البيانات", elements: [] }] },
    { title: "الشبكة المحلية", lessons: [{ title: "الشبكة المحلية", elements: [] }] },
    { title: "حماية الحاسوب", lessons: [{ title: "حماية الحاسوب", elements: [] }] },
    { title: "المخطط الانسيابي", domain: "مقدمة في البرمجة", lessons: [{ title: "المخطط الانسيابي", elements: [] }] },
    { title: "الخوارزميات", lessons: [{ title: "هيكل الخوارزمية", elements: [] }] },
  ],
};

describe("1.6.70 learning-domain extraction", () => {
  it("inherits the domain heading above the table to all its units and lessons", () => {
    const flat = core.flattenProgression(headingOnly);
    expect(flat.slice(0, 6).every((item: any) => item.domain === "بيئة التعامل مع الحاسوب")).toBe(true);
    // عنوان مجال جديد يبدل التوريث لما بعده فقط
    expect(flat[6].domain).toBe("مقدمة في البرمجة");
    expect(flat[7].domain).toBe("مقدمة في البرمجة");
    const control = flat.find((item: any) => item.topic === "لوحة التحكم");
    expect(control).toMatchObject({ domain: "بيئة التعامل مع الحاسوب", unit: "نظام التشغيل", topic: "لوحة التحكم" });
    expect(core.missingDomainUnits(headingOnly)).toEqual([]);
  });

  it("inherits from a root/lesson domain and never invents a missing domain", () => {
    const rootOnly = { id: 32, domain: "بيئة التعامل مع الحاسوب", units: [
      { title: "تقنية المعلومات", lessons: [{ title: "تقنية المعلومات", elements: [] }] },
    ] };
    expect(core.flattenProgression(rootOnly)[0].domain).toBe("بيئة التعامل مع الحاسوب");
    const noDomain = { id: 33, units: [
      { title: "وحدة بلا مجال", lessons: [{ title: "درس", elements: [] }] },
    ] };
    expect(core.flattenProgression(noDomain)[0].domain).toBe("");
    expect(core.missingDomainUnits(noDomain)).toHaveLength(1);
  });

  it("review shows editable domain per unit, warns on empty, edit reflects on lessons", () => {
    expect(html).toContain("المجال التعلمي لهذه الوحدة");
    expect(html).toContain("settings.setDraftUnitDomain(unit,$event.target.value)");
    expect(html).toContain("unit.lessons||[]).forEach(lesson=>{lesson.domain=value;})");
    expect(html).toContain("settings.draftMissingDomainCount()");
    expect(html).toContain("تنبيه: توجد وحدات دون مجال تعلمي مستخرج");
    // التطبيع عند وصول المسودة حتى يظهر المجال الموروث في المراجعة
    expect(html).toContain("analysis.curricula=analysis.curricula.map(item=>draftCore.normalizeProgression(item))");
    // تعليمات التحليل المحلية تطلب قراءة عنوان المجال فوق الجدول
    expect(server).toContain("عنوان «المجال التعلمي: ...» المكتوب فوق كل جدول");
    expect(server).toContain("inheritedDomain");
    // العبارات الجديدة مترجمة
    expect(i18n).toContain("Learning domain of this unit");
    expect(i18n).toContain("some units have no extracted learning domain");
  });

  it("bumps version to 1.6.70 / 102", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
