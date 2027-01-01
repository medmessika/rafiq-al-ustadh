import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-core.js";

const core = (globalThis as any).TeacherAssistantStatistics;
const rule = { continuous: 1, practical: 1, test: 1, exam: 2 };

function digitalizationSheet(groupLabel: string, students: any[][]) {
  return [
    ["الجمهورية الجزائرية الديمقراطية الشعبية"],
    ["وزارة التربية الوطنية"],
    ["مديرية التربية لولاية اختبار"],
    ["ثانوية الاختبار"],
    [`وثيقة حجز النقاط الخاصة بـ:الفصل الأول السنة الدراسية : 2026-2027 الفوج التربوي : ${groupLabel} مادة : المعلوماتية`],
    [3112003, 20261, "09", 17043001],
    ["matricule", "nom", "prenom", "date_n", "01", "02", "03", "09", "obs", "cons"],
    ["رقم التعريف", "اللقب", "الاسم", "تاريخ الميلاد", "التقييم المستمر /20", "أعمال تطبيقية أو تعبير شفوي /20", "معدل الفروض /20", "الاختبار /20", "التقديرات", "الارشادات"],
    ...students,
  ];
}

describe("statistics digitalization import", () => {
  it("reads the double header, symbolic grade codes and descriptive line", () => {
    const parsed = core.parseWorkbookMatrices([
      { name: "3112003", matrix: digitalizationSheet("أولى ثانوي جدع مشترك علوم وتكنولوجيا 3", [
        ["1000000000000001", "بن أحمد", "أمين", "2010-01-02", 14, 12, 10, 16, "جيد", "واصل"],
        ["1000000000000002", "حمداني", "سارة", "2010-03-04", 0, "", "غ", 25, "", ""],
      ]) },
      { name: "Worksheet", matrix: [] },
    ]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.meta).toMatchObject({ subject: "المعلوماتية", term: "الفصل الأول", schoolYear: "2026-2027" });
    expect(parsed.sheets[0].meta.groupName).toContain("علوم وتكنولوجيا 3");
    expect(parsed.sheets[0].componentCounts).toEqual({ continuous: 2, practical: 1, oral: 0, test: 1, exam: 1 });
    expect(parsed.rows[0]).toMatchObject({ continuous: 14, practical: 12, test: 10, exam: 16 });
    // الصفر الحقيقي علامة، والفارغ/الغياب ليس صفرًا، وخارج المجال غير صالح
    expect(parsed.rows[1].continuous).toBe(0);
    expect(parsed.rows[1].statuses).toMatchObject({ practical: "empty", test: "empty", exam: "invalid" });
    expect(parsed.rows[1].invalidFields).toEqual(["exam"]);
  });

  it("does not mistake a student row for a repeated header", () => {
    const parsed = core.parseWorkbookMatrices([
      { name: "3112005", matrix: digitalizationSheet("أولى ثانوي جدع مشترك علوم وتكنولوجيا 5", [
        ["1000000000000009", "الاسماعيلي", "الاختبار", "2010-01-01", 9, 12, 6, 3, "تقدير", "إرشاد"],
      ]) },
    ]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({ continuous: 9, practical: 12, test: 6, exam: 3 });
  });

  it("analyzes file rows directly and excludes missing marks from component averages", () => {
    const rows = [
      { name: "أ", groupName: "قسم 1", continuous: 10, practical: 10, test: 10, exam: 10 },
      { name: "ب", groupName: "قسم 1", continuous: 20, practical: null, test: 20, exam: 20 },
      { name: "ج", groupName: "قسم 2", continuous: 0, practical: 0, test: 0, exam: 0 },
    ];
    const result = core.analyzeByGroup(rows, rule);
    expect(result.overall.completeCount).toBe(2);
    expect(result.overall.missingCount).toBe(1);
    const practical = result.overall.components.find((c: any) => c.key === "practical");
    expect(practical).toMatchObject({ average: "5.00", count: 2 });
    expect(result.comparison).toHaveLength(2);
    expect(result.comparison[0].groupName).toBe("قسم 1");
  });

  it("plans confirmed updates for all four fields, keeps ambiguous unselected, applies and undoes", () => {
    const students = [
      { id: 1, name: "بن أحمد أمين", regId: "1000000000000001", groupId: 7, groupName: "أولى ثانوي جدع مشترك علوم وتكنولوجيا 3", continuousScore: null, practicalScore: 1, testScore: 2, examScore: 3 },
      { id: 2, name: "حمداني سارة", regId: "", groupId: 7, groupName: "أولى ثانوي جدع مشترك علوم وتكنولوجيا 3", continuousScore: 8, practicalScore: 8, testScore: 8, examScore: 8 },
    ];
    const parsed = core.parseWorkbookMatrices([
      { name: "3112003", matrix: digitalizationSheet("أولى ثانوي جدع مشترك علوم وتكنولوجيا 3", [
        ["1000000000000001", "بن احمد", "امين", "2010-01-02", 14, 12, 10, 16, "", ""],
        ["", "حمداني", "سارة", "", "", 15, "خطأ", 0, "", ""],
        ["1000000000000999", "غير", "موجود", "", 10, 10, 10, 10, "", ""],
      ]) },
    ]);
    const plan = core.planUpdate(parsed.rows, students, [{ id: 7, name: "أولى ثانوي جدع مشترك علوم وتكنولوجيا 3" }]);
    expect(plan.summary).toMatchObject({ confirmedStudents: 2, confirmedChanges: 6, unmatched: 1, invalidValues: 1, skippedEmpty: 1 });
    const grouped = core.groupSelectedChanges([...plan.pending, ...plan.ambiguous]);
    const applied = core.applyGroupedChanges(students, grouped);
    expect(applied.students[0]).toMatchObject({ continuousScore: 14, practicalScore: 12, testScore: 10, examScore: 16 });
    // الخانة الفارغة لم تستبدل المستمر، وغير الصالح لم يحدّث الفرض، والصفر الحقيقي حدّث الاختبار
    expect(applied.students[1]).toMatchObject({ continuousScore: 8, practicalScore: 15, testScore: 8, examScore: 0 });
    const restored = core.restorePrevious(applied.students, applied.previous);
    expect(restored[0]).toMatchObject({ continuousScore: null, practicalScore: 1, testScore: 2, examScore: 3 });
    expect(restored[1]).toMatchObject({ practicalScore: 8, examScore: 8 });
  });

  it("keeps similar-name matches ambiguous and unselected by default", () => {
    const students = [
      { id: 1, name: "بن أحمد أمين يوسف", regId: "", groupId: 7, groupName: "قسم 3", practicalScore: 1, testScore: 1, examScore: 1 },
      { id: 2, name: "بن أحمد أمين سفيان", regId: "", groupId: 7, groupName: "قسم 3", practicalScore: 1, testScore: 1, examScore: 1 },
    ];
    const rows = [{ name: "بن أحمد أمين", regId: "", groupName: "قسم 3", continuous: 10, practical: 10, test: 10, exam: 10, statuses: { continuous: "ok", practical: "ok", test: "ok", exam: "ok" } }];
    const plan = core.planUpdate(rows, students, [{ id: 7, name: "قسم 3" }]);
    expect(plan.pending).toHaveLength(0);
    expect(plan.ambiguous).toHaveLength(1);
    expect(plan.ambiguous[0].changes.every((c: any) => !c.selected)).toBe(true);
  });

  it("wires preview, file analysis and confirmed update into the statistics UI", () => {
    const html = fs.readFileSync(path.resolve(__dirname, "../client/index.html"), "utf8");
    expect(html).toContain("معاينة ملف الرقمنة");
    expect(html).toContain("التحليل المعروض الآن من ملف الرقمنة مباشرة");
    expect(html).toContain("مقارنة الأقسام في المادة نفسها");
    expect(html).toContain("تأكيد نهائي: تنفيذ تحديث العلامات المحددة الآن؟");
    expect(html).toContain('src="/statistics-core.js"');
  });

  it("confirms unique full-name matches in any order and spelling, across group labels", () => {
    // حالة الهاتف: أسماء التطبيق «الاسم اللقب» وأقسام بصياغة مختلفة عن ملف الرقمنة
    const students = [
      { id: 1, name: "أمين بن أحمد", regId: "", groupId: 7, continuousScore: null, practicalScore: null, testScore: null, examScore: null },
      { id: 2, name: "فاطمه الزهراء ابن محمدي", regId: "", groupId: 8, continuousScore: null, practicalScore: null, testScore: null, examScore: null },
      { id: 3, name: "عبدالله حمداني", regId: "", groupId: 8, continuousScore: null, practicalScore: null, testScore: null, examScore: null },
      { id: 4, name: "سارة حمداني", regId: "", groupId: 8, continuousScore: null, practicalScore: null, testScore: null, examScore: null },
      { id: 5, name: "سارة حمداني", regId: "", groupId: 9, continuousScore: null, practicalScore: null, testScore: null, examScore: null },
    ];
    const groups = [
      { id: 7, name: "1 ثانوي علوم 3" },
      { id: 8, name: "1 ثانوي علوم 4" },
      { id: 9, name: "1 ثانوي علوم 5" },
    ];
    const parsed = core.parseWorkbookMatrices([
      { name: "3112003", matrix: digitalizationSheet("أولى ثانوي جدع مشترك علوم وتكنولوجيا 3", [
        ["", "بن احمد", "امين", "", 14, 12, 10, 16, "", ""],
      ]) },
      { name: "3112004", matrix: digitalizationSheet("أولى ثانوي جدع مشترك علوم وتكنولوجيا 4", [
        ["", "محمدي", "فاطمة الزهراء", "", 15, 15, 15, 15, "", ""],
        ["", "حمداني", "عبد الله", "", 11, 11, 11, 11, "", ""],
        ["", "حمداني", "سارة", "", 9, 9, 9, 9, "", ""],
      ]) },
    ]);
    const enriched = students.map((student: any) => ({ ...student, groupName: groups.find((g) => g.id === student.groupId)?.name }));
    const plan = core.planUpdate(parsed.rows, enriched, groups);
    // ثلاثة تطابقات اسم كامل وحيدة مؤكدة (منها ترتيب معكوس وصياغات عربية مختلفة)،
    // والاسم المكرر في قسم آخر يُحسم بقسم الملف
    expect(plan.summary.confirmedStudents).toBe(4);
    expect(plan.summary.confirmedChanges).toBe(16);
    expect(plan.summary.ambiguous).toBe(0);
    expect(plan.summary.unmatched).toBe(0);
    const grouped = core.groupSelectedChanges(plan.pending);
    const applied = core.applyGroupedChanges(students, grouped);
    expect(applied.students[0]).toMatchObject({ continuousScore: 14, practicalScore: 12, testScore: 10, examScore: 16 });
    expect(applied.students[3]).toMatchObject({ continuousScore: 9, examScore: 9 });
    expect(applied.students[4].continuousScore).toBeNull();
  });

  it("keeps duplicate full names without a deciding group or birthdate in review", () => {
    const students = [
      { id: 1, name: "سارة حمداني", regId: "", groupId: 7 },
      { id: 2, name: "حمداني سارة", regId: "", groupId: 7 },
    ];
    const rows = [{ name: "حمداني سارة", regId: "", groupName: "قسم غير معروف", continuous: 10, practical: 10, test: 10, exam: 10, statuses: { continuous: "ok", practical: "ok", test: "ok", exam: "ok" } }];
    const plan = core.planUpdate(rows, students, [{ id: 7, name: "قسم 3" }]);
    expect(plan.pending).toHaveLength(0);
    expect(plan.ambiguous).toHaveLength(1);
    expect(plan.ambiguous[0].changes.every((c: any) => !c.selected)).toBe(true);
  });
});
