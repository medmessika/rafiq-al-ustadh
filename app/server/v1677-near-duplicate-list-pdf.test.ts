import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/students-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/silent-fixes-core.js";

const core = (globalThis as any).TeacherAssistantStudents;
const silent = (globalThis as any).TeacherAssistantSilentFixes;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

// Synthetic names only.
const existing = [
  { id: 1, name: "بن أحمد يوسف", regId: "", gender: "ذكر", birthDate: "2010-01-01", groupId: 1, examScore: 12 },
  { id: 2, name: "بن أحمد ريان", regId: "", gender: "ذكر", birthDate: "2011-02-02", groupId: 1 },
  { id: 3, name: "حمداني سارة", regId: "", gender: "أنثى", birthDate: "", groupId: 1 },
];

describe("1.6.84 near duplicates + student list fills the page", () => {
  it("detects a single name inside a double name, not siblings or strangers", () => {
    expect(core.isNearDuplicateName("بن أحمد يوسف", "بن أحمد يوسف أمين")).toBe(true);
    expect(core.isNearDuplicateName("بن احمد يوسف امين", "بن أحمد يوسف")).toBe(true);
    expect(silent.isNearDuplicateName("بن أحمد يوسف", "بن أحمد يوسف أمين")).toBe(true);
    // brothers sharing a surname with different first names: no containment
    expect(core.isNearDuplicateName("بن أحمد يوسف", "بن أحمد ريان")).toBe(false);
    // genuinely different names
    expect(core.isNearDuplicateName("بن أحمد يوسف", "حمداني سارة نور")).toBe(false);
    // exact duplicates are the exact path, not near
    expect(core.isNearDuplicateName("بن أحمد يوسف", "بن احمد يوسف")).toBe(false);
    expect(core.fullerName("بن أحمد يوسف", "بن أحمد يوسف أمين")).toBe("بن أحمد يوسف أمين");
  });

  it("import flags near duplicate as ambiguous until the user decides", () => {
    const row = { name: "بن أحمد يوسف أمين", regId: "", gender: "", birthDate: "", groupId: 1 };
    const undecided = core.planStudentImport([row], existing);
    expect(undecided[0].action).toBe("ambiguous");
    expect(undecided[0].reason).toBe("near-duplicate");
    expect(undecided[0].candidates.map((c: any) => c.id)).toEqual([1]);

    const asUpdate = core.planStudentImport([{ ...row, duplicateDecision: "update" }], existing);
    expect(asUpdate[0].action).toBe("update");
    expect(asUpdate[0].existingId).toBe(1);
    expect(asUpdate[0].merged.name).toBe("بن أحمد يوسف أمين");
    expect(asUpdate[0].merged.examScore).toBe(12);

    const asAdd = core.planStudentImport([{ ...row, duplicateDecision: "add" }], existing);
    expect(asAdd[0].action).toBe("add");

    // a brother's double name that contains no existing single name is added plainly
    const brother = core.planStudentImport(
      [{ name: "بن أحمد كريم سفيان", regId: "", gender: "", birthDate: "", groupId: 1 }],
      existing,
    );
    expect(brother[0].action).toBe("add");
    expect(brother[0].ambiguous).toBe(false);
  });

  it("data check lists near-duplicate pairs per class for confirmed merge", () => {
    const list = [
      ...existing,
      { id: 4, name: "بن أحمد يوسف أمين", regId: "", gender: "", birthDate: "", groupId: 1 },
      { id: 5, name: "بن أحمد يوسف أمين", regId: "", gender: "", birthDate: "", groupId: 2 },
    ];
    const check = silent.studentDataCheck(list, [{ id: 1 }, { id: 2 }]);
    expect(check.nearDuplicates).toHaveLength(1);
    expect(check.nearDuplicates[0].groupId).toBe(1);
    expect(check.nearDuplicates[0].pair.map((s: any) => s.id).sort()).toEqual([1, 4]);
  });

  it("student list layout puts 46 on one full page, more on full pages", () => {
    const l46 = core.studentListPdfLayout(46);
    expect(l46.pages).toBe(1);
    expect(l46.perPage).toBe(46);
    expect(l46.rowHeight).toBeGreaterThanOrEqual(5.2);
    expect(l46.fontSize).toBeGreaterThanOrEqual(7.6);
    // rows + header fill the page height
    expect(l46.perPage * l46.rowHeight).toBeGreaterThan(l46.rowsArea - 1);
    expect(core.studentListPdfLayout(47).pages).toBe(1); // 1.6.84: readable rows cap one page at 46
    const l48 = core.studentListPdfLayout(48);
    expect(l48.pages).toBe(1);
    expect(l48.perPage).toBe(48);
    const l100 = core.studentListPdfLayout(100);
    expect(l100.pages).toBe(2);
    expect(l100.perPage).toBe(50);
  });

  it("wires near-duplicate UI, full-page list PDF, translations, version", () => {
    expect(html).toContain("تكرار قريب:");
    expect(html).toContain("mergeNearDuplicateStudents(item.pair)");
    expect(html).toContain("تكرار قريب: اسم داخل اسم أطول");
    expect(html).toContain("studentListPdfLayout(section.list.length)");
    expect(html).toContain("configureGradebookPdfFont(pdf)"); // 1.6.84 direct jsPDF like gradebook
    for (const phrase of ["تكرار قريب:", "تكرار قريب: اسم داخل اسم أطول", "دمج هذا الزوج"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
