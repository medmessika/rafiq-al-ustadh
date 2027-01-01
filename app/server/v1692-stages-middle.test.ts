import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser cores loaded for their globals
await import("../client/subjects-core.js");
// @ts-expect-error plain browser cores loaded for their globals
await import("../client/statistics-core.js");
// @ts-expect-error plain browser cores loaded for their globals
await import("../client/round-two-core.js");
// @ts-expect-error plain browser cores loaded for their globals
await import("../client/lesson-register-core.js");

const subjects = (globalThis as any).TeacherAssistantSubjects;
const stats = (globalThis as any).TeacherAssistantStatistics;
const roundTwo = (globalThis as any).TeacherAssistantRoundTwo;
const lessonRegister = (globalThis as any).TeacherAssistantLessonRegister;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const worker = readFileSync(new URL("../../server/src/worker.js", import.meta.url), "utf8");

const middleRule = { continuous: 1, practical: 1, oral: 1, test: 1, exam: 2, formula: "middle" };

/* ملف مجهّل يحاكي بنية رقمنة متوسط حقيقية: 21 ورقة أقسام مرمزة
   2100001..2400005 + ورقة Worksheet فارغة، ترويسات رمزية وعربية،
   خانات علامات فارغة. أسماء اصطناعية فقط. */
function middleSheet(code: string, levelWord: string, classNumber: number, count: number, grades: any[] = []) {
  const rows: any[][] = [
    ["الجمهورية الجزائرية الديمقراطية الشعبية"],
    ["وزارة التربية الوطنية"],
    ["مديرية التربية لولاية اختبار"],
    ["متوسطة اختبار"],
    [`وثيقة حجز النقاط  الخاصة بـ:الفصل الأول السنة الدراسية : 2026-2027  الفوج التربوي : ${levelWord}  متوسط    ${classNumber} مادة : المعلوماتية`],
    [Number(code), 20261, 12, 17012006],
    ["matricule", "nom", "prenom", "date_n", "01", "04", "09", "obs"],
    ["رقم التعريف", "اللقب", "الاسم", "تاريخ الميلاد", "معدل تقويم النشاطات /20", "الفرض /20", "الإختبار /20", "التقديرات"],
  ];
  for (let i = 0; i < count; i++) {
    const g = grades[i] || ["", "", ""];
    rows.push([`REG${code}-${i}`, `لقب${i}`, `اسم${i}`, "2014-01-01", g[0], g[1], g[2], ""]);
  }
  return { name: code, matrix: rows };
}

function middleWorkbook() {
  const words = ["أولى", "ثانية", "ثالثة", "رابعة"];
  const counts = [7, 5, 4, 5];
  const sheets: any[] = [];
  counts.forEach((classes, levelIndex) => {
    for (let c = 1; c <= classes; c++) {
      sheets.push(middleSheet(`2${levelIndex + 1}0000${c}`, words[levelIndex], c, 3));
    }
  });
  sheets.push({ name: "Worksheet", matrix: [] });
  return sheets;
}

describe("stages round B: middle school (1.6.101)", () => {
  it("middle average follows [(continuous+test)/2 + exam*2]/3", () => {
    expect(subjects.middleSubjectAverage({ continuous: 14, test: 10, exam: 9 }, middleRule)).toBeCloseTo(10, 10);
    expect(subjects.middleSubjectAverage({ continuous: 15, test: 13, exam: 12 }, middleRule)).toBeCloseTo(38 / 3, 10);
    // not the old weighted /4
    expect(subjects.middleSubjectAverage({ continuous: 14, test: 10, exam: 9 }, middleRule)).not.toBeCloseTo(10.5, 5);
  });

  it("practical/oral fold into continuous, continuous-only subjects need no test/exam", () => {
    // effContinuous=(16+12)/2=14 -> [(14+10)/2+20]/3
    expect(subjects.middleSubjectAverage({ continuous: 16, practical: 12, test: 10, exam: 10 }, middleRule)).toBeCloseTo(32 / 3, 10);
    expect(subjects.middleSubjectAverage({ continuous: 18, oral: 12, test: 12, exam: 12 }, middleRule)).toBeCloseTo(37.5 / 3, 10);
    const continuousOnly = { ...middleRule, test: 0, exam: 0 };
    expect(subjects.middleSubjectAverage({ continuous: 15 }, continuousOnly)).toBe(15);
    expect(subjects.isMiddleContinuousOnly("التربية التشكيلية")).toBe(true);
    expect(subjects.isMiddleContinuousOnly("التربية الموسيقية")).toBe(true);
    expect(subjects.isMiddleContinuousOnly("التربية البدنية والرياضية")).toBe(true);
    expect(subjects.isMiddleContinuousOnly("المعلوماتية")).toBe(false);
    expect(html).toContain("activeSubjectContinuousOnly()");
  });

  it("coefficients by level 1-4AM from the corrected catalog", () => {
    expect([1, 2, 3, 4].map((l) => subjects.middleCoefficient("اللغة العربية", l))).toEqual([2, 3, 3, 5]);
    expect([1, 2, 3, 4].map((l) => subjects.middleCoefficient("الرياضيات", l))).toEqual([2, 3, 3, 4]);
    expect([1, 2, 3, 4].map((l) => subjects.middleCoefficient("اللغة الإنجليزية", l))).toEqual([1, 2, 2, 3]);
    expect([1, 2, 3, 4].map((l) => subjects.middleCoefficient("المعلوماتية", l))).toEqual([1, 1, 1, 1]);
    expect(subjects.middleCoefficient("مادة غير موجودة", 1)).toBeNull();
    expect(subjects.middleLevelFromClassName("1 متوسط 3")).toBe(1);
    expect(subjects.middleLevelFromClassName("أولى متوسط 1")).toBe(1);
    expect(subjects.middleLevelFromClassName("رابعة متوسط 5")).toBe(4);
    expect(html).toContain("coefficientsByLevel");
    expect(html).toContain("evaluationRuleLevel");
  });

  it("class code decodes to middle display name, other codes untouched", () => {
    expect(subjects.middleClassNameFromCode("2100003")).toBe("1 متوسط 3");
    expect(subjects.middleClassNameFromCode("2400005")).toBe("4 متوسط 5");
    expect(subjects.middleClassNameFromCode("3100001")).toBeNull();
    expect(stats.middleClassNameFromCode("2300002")).toBe("3 متوسط 2");
  });

  it("parses the anonymized 21-sheet middle رقمنة structure, empty Worksheet ignored", () => {
    const parsed = stats.parseWorkbookMatrices(middleWorkbook());
    expect(parsed.sheets).toHaveLength(21);
    expect(parsed.rows).toHaveLength(63);
    expect(parsed.meta.subject).toBe("المعلوماتية");
    expect(parsed.meta.term).toBe("الفصل الأول");
    expect(parsed.sheets[2].meta.groupName).toBe("1 متوسط 3");
    expect(parsed.sheets[20].meta.groupName).toBe("4 متوسط 5");
    expect(parsed.sheets.every((s: any) => s.meta.level === "middle")).toBe(true);
    // empty grades are null, never zero
    expect(parsed.rows.every((r: any) => r.continuous === null && r.test === null && r.exam === null)).toBe(true);
    expect(parsed.warnings).toHaveLength(1);
    const recognized = parsed.sheets[0].recognized.map((r: any) => r.field);
    expect(recognized).toContain("continuous");
    expect(recognized).toContain("test");
    expect(recognized).toContain("exam");
  });

  it("subject code 12 maps to informatique only as fallback when name text is absent", () => {
    const sheet = middleSheet("2100001", "أولى", 1, 1, [[14, 10, 9]]);
    sheet.matrix[4] = ["وثيقة حجز النقاط الفصل الأول 2026-2027 الفوج التربوي : أولى متوسط 1"];
    const parsed = stats.parseWorkbookMatrices([sheet]);
    expect(parsed.meta.subject).toBe("المعلوماتية");
    expect(parsed.rows[0].continuous).toBe(14);
    expect(parsed.rows[0].test).toBe(10);
    expect(parsed.rows[0].exam).toBe(9);
  });

  it("statistics and term comparison use the middle formula, missing stays incomplete", () => {
    const rows = [
      { name: "أ", groupName: "1 متوسط 1", continuous: 14, test: 10, exam: 9 },
      { name: "ب", groupName: "1 متوسط 1", continuous: 14, test: null, exam: 9 },
    ];
    const analysis = stats.analyzeRows(rows, { ...middleRule, practical: 0, oral: 0 });
    expect(analysis.completeCount).toBe(1);
    expect(analysis.rows[0].average).toBe(10);
    expect(analysis.rows[1].complete).toBe(false);
    expect(roundTwo.rowAverage(rows[0], { ...middleRule, practical: 0, oral: 0 })).toBe(10);
    expect(roundTwo.rowAverage(rows[1], { ...middleRule, practical: 0, oral: 0 })).toBeNull();
    // secondary weighted formula unchanged without formula flag
    expect(roundTwo.rowAverage(rows[0], { continuous: 1, practical: 0, oral: 0, test: 1, exam: 2 })).toBe(10.5);
  });

  it("middle progression fields: الميدان inherits, المقطع is the unit", () => {
    const normalized = lessonRegister.normalizeProgression({
      subject: "المعلوماتية", stage: "التعليم المتوسط", level: "السنة الأولى من التعليم المتوسط",
      units: [
        { title: "بيئة التعامل مع الحاسوب", domain: "استخدام الحاسوب", lessons: [{ title: "مكونات الحاسوب", elements: ["المكونات الأساسية"] }] },
        { title: "نظام التشغيل", lessons: [{ title: "التعرف على نظام التشغيل" }] },
        { title: "تقديم معالج النصوص", domain: "معالج النصوص", lessons: [{ title: "عناصر واجهة معالج النصوص" }] },
      ],
    });
    expect(normalized.units[0].domain).toBe("استخدام الحاسوب");
    expect(normalized.units[1].domain).toBe("استخدام الحاسوب");
    expect(normalized.units[1].lessons[0].domain).toBe("استخدام الحاسوب");
    expect(normalized.units[2].domain).toBe("معالج النصوص");
    expect(worker).toContain("المقطع التعلمي");
    expect(worker).toContain("هيكلة تعلمات المقطع");
    expect(worker).toContain("الكفاءة الختامية");
  });

  it("seating science lab label, timetable defaults and print stage title are middle-only", () => {
    expect(html).toContain("middleLabLabel()");
    expect(html).toContain("مخبر العلوم");
    expect(html).toContain("التعليم المتوسط · معامل المادة");
    // Sat-Thu and 60-minute default session stay as they are
    expect(html).toContain("{key:'saturday',label:'السبت'}");
    expect(html).toContain("{key:'thursday',label:'الخميس'}");
    expect(html).toContain("function inferSlotEnd(start,end='')");
    // secondary formula path untouched
    expect(html).toContain("const parts=[[continuousValue,rule.continuous],[practicalValue,rule.practical],[oralValue,rule.oral??rule.practical],[testValue,rule.test],[examValue,rule.exam]]");
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
