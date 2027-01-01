import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser cores loaded for their globals
await import("../client/students-core.js");
// @ts-expect-error plain browser cores loaded for their globals
await import("../client/statistics-core.js");

const students = (globalThis as any).TeacherAssistantStudents;
const stats = (globalThis as any).TeacherAssistantStatistics;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");

/* ملف مجهّل بنفس بنية رقمنة المتوسط الحقيقية: سطر مؤسسة فيه كلمة
   «اسم»، سطر أكواد، ترويسة عربية، أوراق مرمّزة. أسماء اصطناعية. */
function middleSheet(code: string, levelWord: string, classNumber: number, count: number) {
  const rows: any[][] = [
    ["الجمهورية الجزائرية الديمقراطية الشعبية"],
    ["وزارة التربية الوطنية"],
    ["مديرية التربية لولاية اختبار"],
    ["اسم المؤسسة: متوسطة اختبار"],
    [`وثيقة حجز النقاط  الخاصة بـ:الفصل الأول السنة الدراسية : 2026-2027  الفوج التربوي : ${levelWord}  متوسط    ${classNumber} مادة : المعلوماتية`],
    [Number(code), 20261, 12, 17012006],
    ["matricule", "nom", "prenom", "date_n", "01", "04", "09", "obs"],
    ["رقم التعريف", "اللقب", "الاسم", "تاريخ الميلاد", "معدل تقويم النشاطات /20", "الفرض /20", "الإختبار /20", "التقديرات"],
  ];
  for (let i = 0; i < count; i++) {
    rows.push([`1000000000000${i}`, `لقب${i}`, `اسم${i}`, "2014-01-01", "", "", "", ""]);
  }
  return { name: code, matrix: rows };
}

describe("numeric import fix (1.6.101)", () => {
  it("students import reads real names and decoded classes, never IDs as names", () => {
    const sheets = [
      middleSheet("2100001", "أولى", 1, 47),
      middleSheet("2400005", "رابعة", 5, 3),
      { name: "Worksheet", matrix: [] },
    ];
    const parsed = students.parseStudentWorkbookMatrices(sheets);
    expect(parsed.totalCount).toBe(50);
    expect(parsed.groups.map((g: any) => g.sourceName)).toEqual(["1 متوسط 1", "4 متوسط 5"]);
    const all = parsed.groups.flatMap((g: any) => g.students);
    expect(all.every((s: any) => !/^[\d\s]+$/.test(s.name))).toBe(true);
    expect(all[0].name).toBe("لقب0 اسم0");
    expect(all[0].regId).toBe("10000000000000");
    expect(all[0].birthDate).toBe("2014-01-01");
  });

  it("class codes decode for every stage, non-codes untouched", () => {
    expect(students.decodeClassCode("2100003")).toBe("1 متوسط 3");
    expect(students.decodeClassCode("1100002")).toBe("1 ابتدائي 2");
    expect(students.decodeClassCode("3100001")).toBe("1 ثانوي 1");
    expect(students.decodeClassCode("قسم عادي")).toBe("");
    expect(students.decodeClassCode("20261")).toBe("");
  });

  it("secondary descriptive group name with stream is preserved", () => {
    const sheet = {
      name: "3100001",
      matrix: [
        ["اسم المؤسسة: ثانوية اختبار"],
        ["وثيقة حجز النقاط الفصل الأول 2026-2027 الفوج التربوي : أولى جذع مشترك علوم وتكنولوجيا 1 مادة : الإعلام الآلي"],
        ["matricule", "nom", "prenom", "date_n", "01", "02", "03", "09"],
        ["رقم التعريف", "اللقب", "الاسم", "تاريخ الميلاد", "التقويم المستمر", "الأعمال التطبيقية", "معدل الفروض", "الاختبار"],
        ["20000000000001", "لقب", "اسم", "2010-01-01", 10, 10, 10, 10],
      ],
    };
    const parsed = students.parseStudentWorkbookMatrices([sheet]);
    expect(parsed.groups[0].sourceName).toContain("جذع مشترك");
    expect(parsed.groups[0].students[0].name).toBe("لقب اسم");
    const statParsed = stats.parseWorkbookMatrices([sheet]);
    expect(statParsed.rows[0].name).toBe("لقب اسم");
    expect(statParsed.rows[0].groupName).toContain("جذع مشترك");
  });

  it("plain template import still works", () => {
    const parsed = students.parseStudentWorkbookMatrices([{
      name: "قائمة التلاميذ",
      matrix: [
        ["اللقب", "الاسم", "رقم التسجيل", "الجنس", "تاريخ الميلاد", "القسم", "الولي", "هاتف الولي"],
        ["بن أحمد", "يوسف", "123456", "ذكر", "2010-05-14", "أولى ثانوي 1", "", ""],
      ],
    }]);
    expect(parsed.totalCount).toBe(1);
    expect(parsed.groups[0].sourceName).toBe("أولى ثانوي 1");
    expect(parsed.groups[0].students[0].regId).toBe("123456");
  });

  it("cleanup targets only numeric groups with numeric-name students", () => {
    const info = students.numericImportCleanup(
      [
        { id: 1, groupId: 9, name: "10000000000001" },
        { id: 2, groupId: 9, name: "اسم حقيقي" },
        { id: 3, groupId: 8, name: "10000000000002" },
      ],
      [{ id: 9, name: "2100001" }, { id: 8, name: "1 متوسط 1" }],
    );
    expect(info.studentIds).toEqual([1]);
    expect(info.groups[0].decoded).toBe("1 متوسط 1");
    expect(html).toContain("cleanupNumericImport");
    expect(html).toContain("parseStudentWorkbookMatrices");
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});

describe("afwaji file support (1.6.101)", () => {
  it("extracts names/classes from فضاء الأستاذ أفواجي list shape", () => {
    const parsed = students.parseStudentWorkbookMatrices([{
      name: "1 متوسط 1",
      matrix: [
        ["قائمة التلاميذ"],
        ["الفوج التربوي : 1 متوسط 1"],
        ["الرقم", "اللقب والاسم", "الجنس", "تاريخ الميلاد", "الإعادة"],
        [1, "لقب اسم", "ذكر", "2014-02-03", "لا"],
        [2, "لقب2 اسم2", "أنثى", "2014-03-04", "لا"],
      ],
    }]);
    expect(parsed.fileType).toBe("afwaji");
    expect(parsed.totalCount).toBe(2);
    expect(parsed.groups[0].sourceName).toBe("1 متوسط 1");
    expect(parsed.groups[0].students[0].gender).toBe("ذكر");
  });

  it("afwaji single sheet with class column splits classes, grades file typed", () => {
    const parsed = students.parseStudentWorkbookMatrices([{
      name: "أفواجي التربوية",
      matrix: [
        ["اللقب", "الاسم", "الجنس", "تاريخ الميلاد", "القسم"],
        ["لقب", "اسم", "ذكر", "2010-01-01", "2100001"],
        ["لقب2", "اسم2", "أنثى", "2010-01-02", "1 متوسط 2"],
      ],
    }]);
    expect(parsed.groups.map((g: any) => g.sourceName)).toEqual(["1 متوسط 1", "1 متوسط 2"]);
    const grades = students.parseStudentWorkbookMatrices([middleSheet("2100001", "أولى", 1, 2)]);
    expect(grades.fileType).toBe("grades");
  });
});
