import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/lesson-register-core.js";
const core = (globalThis as any).TeacherAssistantLessonRegister;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

// بنية مستخرجة من ملف المستخدم الحقيقي: التدرجات السنوية، مادة المعلوماتية،
// الأولى ثانوي جذع مشترك علوم وتكنولوجيا وآداب، جويلية 2019 (22 صفحة):
// مجال تعلمي ← وحدات، لكل وحدة مدة زمنية وموارد مستهدفة وكفاءات.
const userProgression = {
  id: 11, subject: "المعلوماتية", level: "الأولى ثانوي", track: "جذع مشترك علوم وتكنولوجيا",
  units: [
    { title: "تقنية المعلومات", domain: "بيئة التعامل مع الحاسوب", hours: "02 ساعة", lessons: [
      { title: "تقنية المعلومات", elements: ["مفهوم تكنولوجيا الإعلام والاتصال TIC", "مفهوم المعلوماتية", "أهم مراحل تطور تقنية المعلومات"], competencies: ["يتعرف على مفهوم تكنولوجيا الإعلام والاتصال"], hours: "02 ساعة" },
    ] },
    { title: "تجميع الحاسوب", domain: "بيئة التعامل مع الحاسوب", hours: "04 ساعات", lessons: [
      { title: "تجميع الحاسوب ومكوناته", elements: ["المكونات العامة للحاسوب", "وحدات الإدخال والإخراج", "الوحدة المركزية"], competencies: [], hours: "" },
      { title: "نظام التشغيل", elements: ["تهيئة القرص الصلب", "تثبيت نظام التشغيل"], competencies: [], hours: "" },
    ] },
    { title: "المخططات الانسيابية", domain: "مقدمة في البرمجة", hours: "", lessons: [
      { title: "هيكل الخوارزمية", elements: ["المفردات", "مثال تطبيقي"], competencies: [], hours: "" },
    ] },
  ],
};

const lesson = (id: number, items = 4) => ({
  id, groupId: 1, dateISO: `2026-09-${String(10 + id).padStart(2, "0")}`, timeSlot: "08:00 - 09:00",
  domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", topic: "تقنية المعلومات",
  items: Array.from({ length: items }, (_, i) => `عنصر الدرس رقم ${i + 1} في الحصة`).join("\n"),
  notes: "",
});

describe("1.6.70 print fixes: no coloring, full pages, user progression structure", () => {
  it("prints both notebooks in clean black and white, bold titles only", () => {
    expect(core.TEXTBOOK_CSS).not.toContain("background");
    expect(core.TEXTBOOK_CSS).not.toMatch(/#[0-9a-f]{6}/i);
    expect(core.TEXTBOOK_CSS).toContain(".lr-unit-mark{font-weight:800}");
    expect(core.TEXTBOOK_CSS).toContain(".lr-topic-mark{font-weight:800}");
    const row = core.textbookRowHtml(lesson(1), (d: string) => d);
    expect(row).toContain("الوحدة:");
    expect(row).toContain("الموضوع:");
    expect(row).not.toContain("background");
    const daily = core.dailyPageHtml(core.dailyRows([lesson(1)], [{ id: 1, name: "1 ج م ع تك 1" }]),
      { teacherName: "أستاذ", subject: "المعلوماتية", schoolYear: "2026/2027" }, (d: string) => d);
    expect(daily).not.toContain("#cdeedd");
    expect(daily).not.toContain("#fde2c8");
    expect(html).not.toContain("#cdeedd");
    expect(html).not.toContain("#fde2c8");
  });

  it("fills pages consecutively without large bottom gaps or clipped rows", () => {
    // دفتر النصوص: حد الصفحة الجديد في الواجهة
    expect(html).toContain("maxPageHeight=880");
    expect(html).toContain("paginate(dailyRows,635)");
    const six = Array.from({ length: 6 }, (_, i) => lesson(i + 1));
    // ست حصص عادية تدخل صفحة دفتر نصوص واحدة بدل صفحتين نصف فارغتين
    const textbookPages = core.paginate(six, 880);
    expect(textbookPages).toHaveLength(1);
    expect(textbookPages.flat()).toHaveLength(6);
    // الكراس اليومي: حصص متوالية تمتلئ بها الصفحة الأفقية
    const dailyRows = core.dailyRows(six, [{ id: 1, name: "1 ج م ع تك 1" }]);
    const dailyPages = core.paginate(dailyRows, 635);
    expect(dailyPages.flat()).toHaveLength(6);
    expect(dailyPages[0].length).toBeGreaterThanOrEqual(4);
    // بيانات كثيرة: لا صف يضيع ولا صفحة تتجاوز الحد إلا صفًا واحدًا أطول منه
    const many = Array.from({ length: 40 }, (_, i) => lesson(i + 1, 3 + (i % 5)));
    const pages = core.paginate(many, 880);
    expect(pages.flat()).toHaveLength(40);
    expect(pages.length).toBeLessThanOrEqual(8);
    for (const page of pages) {
      const height = page.reduce((sum: number, l: any) => sum + core.rowHeightEstimate(l), 0);
      expect(height).toBeLessThanOrEqual(880);
    }
    // بيانات قليلة: صفحة واحدة
    expect(core.paginate([lesson(1)], 880)).toHaveLength(1);
    expect(core.paginate([], 880)).toEqual([]);
  });

  it("flattens and suggests from the user's real progression structure, elements only", () => {
    const flat = core.flattenProgression(userProgression);
    expect(flat).toHaveLength(4);
    expect(flat[0]).toMatchObject({ domain: "بيئة التعامل مع الحاسوب", unit: "تقنية المعلومات", topic: "تقنية المعلومات", hours: "02 ساعة" });
    // التعبئة مبسطة: العناصر فقط، لا تُخلط الكفاءات فيها
    expect(flat[0].elements).toEqual(["مفهوم تكنولوجيا الإعلام والاتصال TIC", "مفهوم المعلوماتية", "أهم مراحل تطور تقنية المعلومات"]);
    expect(flat[3].domain).toBe("مقدمة في البرمجة");
    // اقتراح الدرس التالي بعد إنجاز الوحدة الأولى كليًا
    const recorded = [{ id: 1, groupId: 1, dateISO: "2026-09-22", topic: "تقنية المعلومات", unit: "تقنية المعلومات", completionStatus: "full", progressionId: 11, progressionUnitIndex: 0, progressionLessonIndex: 0 }];
    const progress = core.groupProgress(userProgression, recorded, 1);
    expect(progress.next.topic).toBe("تجميع الحاسوب ومكوناته");
    expect(progress.next.domain).toBe("بيئة التعامل مع الحاسوب");
    // مراجعة قبل الاعتماد باقية في الواجهة، ولا تدرج رسمي مضمّن
    expect(html).toContain("مراجعة قبل الحفظ");
    expect(html).toContain("اعتماد جميع التدرجات المستخرجة");
    expect(html).not.toContain("plan_annuel2020");
  });

  it("bumps version to 1.6.70 / 100", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
