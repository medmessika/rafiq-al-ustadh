import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser cores loaded for their globals
await import("../client/students-core.js");
// @ts-expect-error plain browser cores loaded for their globals
await import("../client/statistics-core.js");
// @ts-expect-error plain browser cores loaded for their globals
await import("../client/subjects-core.js");

const students = (globalThis as any).TeacherAssistantStudents;
const stats = (globalThis as any).TeacherAssistantStatistics;
const subjects = (globalThis as any).TeacherAssistantSubjects;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");

/* بنية ملف رقمنة علوم الطبيعة والحياة للمتوسط الحقيقي (1.6.101)
   مجهّلة: 6 أوراق مرمّزة 2200001..2200006 + Worksheet فارغة،
   سطر وصف بمادة «ع الطبيعة و الحياة»، سطر أكواد برمز مادة 10،
   ترويسة 01/04/09 بلا عمود تطبيقي مستقل. أسماء اصطناعية. */
function sciencesSheet(code: string, classNumber: number, count: number, withSubjectText = true) {
  const rows: any[][] = [
    ["الجمهورية الجزائرية الديمقراطية الشعبية"],
    ["وزارة التربية الوطنية"],
    ["مديرية التربية لولاية اختبار"],
    ["متوسطة اختبار"],
    [`وثيقة حجز النقاط  الخاصة بـ:الفصل الأول السنة الدراسية : 2026-2027  الفوج التربوي : ثانية  متوسط    ${classNumber}${withSubjectText ? " مادة : ع الطبيعة و الحياة" : ""}`],
    [Number(code), 20261, 10, 17012006],
    ["matricule", "nom", "prenom", "date_n", "01", "04", "09", "obs"],
    ["رقم التعريف", "اللقب", "الاسم", "تاريخ الميلاد", "معدل تقويم النشاطات /20", "الفرض /20", "الإختبار /20", "التقديرات"],
  ];
  for (let i = 0; i < count; i++) {
    rows.push([`1000000000000${i}`, `لقب${i}`, `اسم${i}`, "2013-01-01", i === 0 ? 14 : "", i === 0 ? 10 : "", i === 0 ? 9 : "", ""]);
  }
  return { name: code, matrix: rows };
}

describe("middle natural sciences رقمنة (1.6.101)", () => {
  it("statistics: columns 01/04/09 map نشاطات/فرض/اختبار, no practical column", () => {
    const sheets = [sciencesSheet("2200001", 1, 3), sciencesSheet("2200006", 6, 2), { name: "Worksheet", matrix: [] }];
    const parsed = stats.parseWorkbookMatrices(sheets);
    expect(parsed.sheets).toHaveLength(2);
    expect(parsed.rows).toHaveLength(5);
    expect(parsed.rows[0].groupName).toBe("2 متوسط 1");
    expect(parsed.rows[0].continuous).toBe(14);
    expect(parsed.rows[0].test).toBe(10);
    expect(parsed.rows[0].exam).toBe(9);
    expect(parsed.rows[0].practical).toBeNull();
    expect(parsed.rows[0].oral).toBeNull();
    expect(parsed.rows[1].continuous).toBeNull(); // فارغ ليس صفرًا
    expect(parsed.meta.subject).toBe("ع الطبيعة و الحياة");
  });

  it("abbreviated subject name normalizes to catalog name and same key", () => {
    expect(subjects.normalizeSubjectName("ع الطبيعة و الحياة")).toBe("علوم الطبيعة والحياة");
    expect(subjects.subjectKey("middle", "ع الطبيعة و الحياة"))
      .toBe(subjects.subjectKey("middle", "علوم الطبيعة والحياة"));
    expect(subjects.middleCoefficient("ع الطبيعة و الحياة", 2)).toBe(2);
  });

  it("subject code 10 fallback when descriptive subject text absent", () => {
    const parsed = stats.parseWorkbookMatrices([sciencesSheet("2200002", 2, 1, false)]);
    expect(parsed.meta.subject).toBe("علوم الطبيعة والحياة");
  });

  it("students import: real names, decoded 2 متوسط classes", () => {
    const parsed = students.parseStudentWorkbookMatrices([
      sciencesSheet("2200001", 1, 4), sciencesSheet("2200003", 3, 2), { name: "Worksheet", matrix: [] },
    ]);
    expect(parsed.totalCount).toBe(6);
    expect(parsed.groups.map((g: any) => g.sourceName)).toEqual(["2 متوسط 1", "2 متوسط 3"]);
    const all = parsed.groups.flatMap((g: any) => g.students);
    expect(all.every((s: any) => !/^[\d\s]+$/.test(s.name))).toBe(true);
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
