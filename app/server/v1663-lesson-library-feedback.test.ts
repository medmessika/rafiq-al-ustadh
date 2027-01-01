import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import "../client/lesson-plan-core.js";

const core = (globalThis as any).TeacherAssistantLessonPlans;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const section = html.slice(html.indexOf("<section v-if=\"view==='lessonPlans'\""), html.indexOf("<section v-if=\"view==='timetable'\""));

describe("1.6.63 lesson library phone feedback", () => {
  it("1. level/class is free text to type, not a limited options list", () => {
    expect(section).toContain(
      '<input class="g-input flex-1" v-model="lessonLibraryClassFilter" placeholder="المستوى / القسم: اكتب للتصفية، مثال: أولى ثانوي علوم">');
    expect(section).not.toContain("المستوى / القسم: الكل");
    expect(html).not.toContain("lessonLibraryClassOptions");
    // import review and card editor level fields were already free text and stay so
    expect(section).toContain('v-model="file.level"');
    expect(section).toContain('v-model="lessonPlanForm.level"');
    // typed partial level/class still filters existing cards
    const plans = [
      { id: 1, lessonNumber: "9", title: "نظام التشغيل", level: "أولى ثانوي", track: "علوم", schoolYear: "2026-2027" },
      { id: 2, lessonNumber: "1", title: "مقدمة", level: "أولى ثانوي", track: "آداب", schoolYear: "2026-2027" },
    ];
    expect(core.filterLibrary(plans, [], { classFilter: "أولى ثانوي علوم" }).map((p: any) => p.id)).toEqual([1]);
    expect(core.filterLibrary(plans, [], { classFilter: "ثانوي" })).toHaveLength(2);
    expect(i18n).toContain("المستوى / القسم: اكتب للتصفية، مثال: أولى ثانوي علوم");
  });

  it("2. written trace is renamed lesson document in the UI, internal kind unchanged", () => {
    expect(html).not.toContain("الأثر الكتابي");
    expect(i18n).not.toContain("الأثر الكتابي");
    expect(section).toContain("openLessonLibraryDocument(item,'effect')\">وثيقة الدرس</button>");
    expect(section).toContain('<option value="effect">وثيقة الدرس</option>');
    expect(section).toContain("إرفاق وثيقة الدرس");
    expect(html).toContain("أُرفقت وثيقة الدرس بالدرس.");
    expect(i18n).toContain('"وثيقة الدرس", "Lesson document"');
    expect(i18n).toContain('"إرفاق وثيقة الدرس", "Attach lesson document"');
  });

  it("3. DOCX extracted text is dark on light with RTL, readable in dark theme", () => {
    expect(html).toContain('class="lesson-document-text whitespace-pre-wrap break-words leading-8 p-4 rounded-xl text-right"');
    expect(html).toContain('style="background:#ffffff;color:#17202a"');
    expect(html).toContain('<pre v-else-if="lessonDocumentViewer.text" dir="rtl"');
    expect(html).not.toContain('p-4 bg-white rounded-xl" :style="{fontSize:(15*lessonDocumentViewer.zoom)');
  });

  it("3. main screen shows search, cards and import only; the rest stays folded, nothing removed", () => {
    const mainPart = section.slice(0, section.indexOf("التصفية وأدوات المكتبة والسنة الدراسية"));
    expect(mainPart).toContain("استيراد ملفات PDF أو Word");
    expect(mainPart).toContain('v-model="lessonPlanSearch"');
    expect(mainPart).not.toContain("بطاقة درس جديدة");
    expect(mainPart).not.toContain("آخر ما فتحته:");
    expect(mainPart).not.toContain("حجم الملفات");
    // folded, still present and functional
    expect(section).toContain("التصفية وأدوات المكتبة والسنة الدراسية");
    expect(section).toContain("آخر ما فتحته:");
    expect(section).toContain("حجم الملفات");
    expect(section).toContain("archiveLessonLibraryYear");
    expect(section).toContain("copyPreviousLessonLibrary");
    expect(section).toContain("إنشاء أو تعديل بطاقة درس داخل التطبيق");
    expect(section).toContain('@click="openNewLessonCard">بطاقة درس جديدة</button>');
    expect(section).toContain("إجراءات البطاقة");
    expect(i18n).toContain("التصفية وأدوات المكتبة والسنة الدراسية");
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
