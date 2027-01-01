import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import "../client/lesson-plan-core.js";

const core = (globalThis as any).TeacherAssistantLessonPlans;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const mainActivity = readFileSync(resolve(process.cwd(),
  "android/app/src/main/java/dz/messika/teacherassistant/latest/MainActivity.java"), "utf8");
const viewerPlugin = readFileSync(resolve(process.cwd(),
  "android/app/src/main/java/dz/messika/teacherassistant/latest/DocumentViewerPlugin.java"), "utf8");

describe("1.6.62 lesson file library", () => {
  it("infers memo/effect metadata from the teacher's document names and text", () => {
    const memo = core.inferDocumentMetadata(
      "المذكرة 09 - إعداد وتثبيت نظام التشغيل - أولى علوم.pdf", "",
      { subject: "المعلوماتية", stage: "high", schoolYear: "2026-2027" });
    expect(memo).toMatchObject({
      kind: "memo", lessonNumber: "9", subject: "المعلوماتية",
      schoolYear: "2026-2027",
    });
    expect(memo.title).toContain("إعداد وتثبيت نظام التشغيل");

    const effect = core.inferDocumentMetadata("الأثر الكتابي 09.docx",
      "السنة الدراسية\n2026-2027\nالمادة\nمعلوماتية\nالقسم\nأول علوم\nالمجال\nبيئة التعامل مع الحاسوب\nالوحدة\nنظام التشغيل\nرقم المذكرة\n09",
      {});
    expect(effect).toMatchObject({
      kind: "effect", lessonNumber: "9", subject: "معلوماتية",
      domain: "بيئة التعامل مع الحاسوب", unit: "نظام التشغيل",
      schoolYear: "2026-2027",
    });
  });

  it("pairs one memo and one written trace into a single lesson card", () => {
    const groups = core.groupImportedDocuments([
      { kind: "memo", lessonNumber: "9", title: "تثبيت نظام التشغيل", level: "الأولى", track: "علوم", schoolYear: "2026-2027", include: true },
      { kind: "effect", lessonNumber: "9", title: "إعداد وتثبيت نظام التشغيل", level: "الأولى", track: "علوم", schoolYear: "2026-2027", include: true },
      { kind: "memo", lessonNumber: "9", title: "نسخة أخرى", level: "الأولى", track: "آداب", schoolYear: "2026-2027", include: true },
      { kind: "effect", lessonNumber: "10", title: "مكرر", include: false },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].memo.kind).toBe("memo");
    expect(groups[0].effect.kind).toBe("effect");
    expect(groups[1].effect).toBeNull();
  });

  it("detects exact duplicate files by fingerprint", () => {
    const a = core.documentFingerprint("المذكرة 09.pdf", 1234, "data:application/pdf;base64,AAAA");
    const b = core.documentFingerprint("المذكرة 09.pdf", 1234, "data:application/pdf;base64,AAAA");
    const c = core.documentFingerprint("المذكرة 09.pdf", 1235, "data:application/pdf;base64,AAAA");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(html).toContain("ملف مكرر — لن يُحفظ");
  });

  it("searches, filters by class, sorts pinned then lesson number, and lists recent", () => {
    const plans = [
      { id: 1, lessonNumber: "10", title: "الشبكات", level: "الأولى", track: "علوم", unit: "الاتصال", schoolYear: "2026-2027" },
      { id: 2, lessonNumber: "9", title: "تثبيت نظام التشغيل", level: "الأولى", track: "علوم", domain: "بيئة التعامل", unit: "نظام التشغيل", schoolYear: "2026-2027", lastOpenedAt: "2026-12-28T09:00:00Z" },
      { id: 3, lessonNumber: "1", title: "مقدمة", level: "الأولى", track: "آداب", schoolYear: "2026-2027", pinned: true, lastOpenedAt: "2026-12-28T10:00:00Z" },
      { id: 4, lessonNumber: "2", title: "قديم", level: "الأولى", track: "علوم", schoolYear: "2025-2026", archived: true },
    ];
    expect(core.filterLibrary(plans, [], {}).map((p: any) => p.id)).toEqual([3, 2, 1]);
    expect(core.filterLibrary(plans, [], { search: "نظام التشغيل" }).map((p: any) => p.id)).toEqual([2]);
    expect(core.filterLibrary(plans, [], { classFilter: "آداب" }).map((p: any) => p.id)).toEqual([3]);
    expect(core.filterLibrary(plans, [], { showArchived: true })).toHaveLength(4);
    expect(core.recentLibraryCards(plans, 5).map((p: any) => p.id)).toEqual([3, 2]);
  });

  it("keeps existing cards/documents and reports library size", () => {
    const plan = { id: 7, title: "قديمة", sourceDocumentId: "old-doc" };
    const docs = [
      { id: "old-doc", fileName: "old.pdf", size: 1024 * 1024 },
      { id: "effect-doc", fileName: "effect.docx", size: 512 * 1024 },
    ];
    expect(core.cardDocuments(plan, docs).memo.id).toBe("old-doc");
    expect(core.librarySizeBytes(docs)).toBe(1536 * 1024);
    expect(core.formatBytes(1536 * 1024)).toContain("1.5");
    expect(html).toContain("حجم الملفات");
    expect(html).toContain("في النسخة الاحتياطية");
  });

  it("simplifies the section and does not link it to the class textbook", () => {
    const section = html.slice(html.indexOf("<section v-if=\"view==='lessonPlans'\""), html.indexOf("<section v-if=\"view==='timetable'\""));
    expect(section).toContain("استيراد ملفات PDF أو Word");
    expect(section).toContain("multiple");
    expect(section).toContain("openLessonLibraryDocument(item,'memo')");
    expect(section).toContain("openLessonLibraryDocument(item,'effect')");
    expect(section).toContain("إنشاء أو تعديل بطاقة درس داخل التطبيق");
    expect(section).not.toContain("استخدام في الحصة");
    expect(section).not.toContain("تصفية المادة: الكل");
    expect(section).not.toContain("تصفية الوحدة: الكل");
    expect(section).not.toContain("تصفية الطور: الكل");
  });

  it("views PDF natively offline and Word as extracted text", () => {
    expect(mainActivity).toContain("registerPlugin(DocumentViewerPlugin.class)");
    expect(viewerPlugin).toContain("PdfRenderer");
    expect(viewerPlugin).toContain("renderPage");
    expect(html).toContain("window.Capacitor?.Plugins?.DocumentViewer");
    expect(html).toContain("extractDocxText");
    expect(html).toContain("طباعة ومشاركة");
    expect(html).toContain("حفظ نسخة");
  });

  it("archives/copies school years and wires translations and version", () => {
    expect(html).toContain("archiveLessonLibraryYear");
    expect(html).toContain("copyPreviousLessonLibrary");
    expect(html).toContain("toggleLessonPinned");
    for (const phrase of ["مكتبة ملفات العام الدراسي", "وثيقة الدرس",
      "مراجعة الملفات قبل الحفظ", "آخر ما فتحته:", "طباعة ومشاركة"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
