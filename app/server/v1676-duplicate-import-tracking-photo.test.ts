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

const existing = [
  { id: 1, name: "عبد الرحمان بن أحمد", regId: "", gender: "ذكر", birthDate: "2010-01-01", groupId: 1, examScore: 12 },
  { id: 2, name: "فاطمة الزهراء", regId: "200", gender: "أنثى", birthDate: "", groupId: 1 },
  { id: 3, name: "إبراهيم خليل", regId: "", gender: "ذكر", birthDate: "", groupId: 1 },
];

describe("1.6.84 duplicate names on import + tracking photo", () => {
  it("normalizes names fully for comparison only (spaces, hamzas, ة, diacritics)", () => {
    expect(core.normalizeNameKey("عبدالرحمان بن احمد")).toBe(core.normalizeNameKey("عبد الرحمان بن أحمد"));
    expect(core.normalizeNameKey("فاطمه الزهراء")).toBe(core.normalizeNameKey("فَاطِمَةُ الزَّهْرَاء"));
    expect(core.normalizeNameKey("ابراهيم")).toBe(core.normalizeNameKey("إبراهيم"));
    expect(silent.normalizeNameKey("عبدالرحمان")).toBe(silent.normalizeNameKey("عبد الرحمان"));
    // genuinely different names stay different
    expect(core.normalizeNameKey("عبد الرحمان بن أحمد")).not.toBe(core.normalizeNameKey("عبد الرحيم بن أحمد"));
    expect(core.normalizeNameKey("يوسف بن أحمد")).not.toBe(core.normalizeNameKey("يوسف بن محمد"));
  });

  it("updates instead of duplicating when only spacing/hamza differs", () => {
    const plan = core.planStudentImport(
      [
        { name: "عبدالرحمان بن احمد", regId: "", gender: "", birthDate: "", groupId: 1 },
        { name: "فاطمه الزهراء", regId: "", gender: "", birthDate: "", groupId: 1 },
        { name: "ابراهيم خليل", regId: "", gender: "", birthDate: "", groupId: 1 },
        { name: "تلميذ مختلف فعلًا", regId: "", gender: "", birthDate: "", groupId: 1 },
      ],
      existing,
    );
    expect(plan.map((p: any) => p.action)).toEqual(["update", "update", "update", "add"]);
    expect(plan[0].existingId).toBe(1);
    // stored name is not rewritten by normalization
    expect(plan[0].merged.name).toBe("عبدالرحمان بن احمد");
  });

  it("deduplicates repeated rows inside the file itself", () => {
    const plan = core.planStudentImport(
      [
        { name: "جديد واحد", regId: "", gender: "ذكر", birthDate: "", groupId: 1 },
        { name: "جديدواحد", regId: "", gender: "", birthDate: "2011-03-03", groupId: 1 },
      ],
      existing,
    );
    expect(plan).toHaveLength(1);
    expect(plan[0].action).toBe("add");
    expect(plan[0].duplicatesInFile).toBe(1);
    expect(plan[0].row.birthDate).toBe("2011-03-03");
    expect(core.importPlanSummary(plan).duplicatesInFile).toBe(1);
  });

  it("flags conflicting matches as ambiguous until the user decides", () => {
    const row = { name: "عبدالرحمان بن احمد", regId: "999", gender: "", birthDate: "2009-05-05", groupId: 1 };
    const undecided = core.planStudentImport([row], existing);
    expect(undecided[0].action).toBe("ambiguous");
    expect(undecided[0].candidates.map((c: any) => c.id)).toEqual([1]);
    const asUpdate = core.planStudentImport([{ ...row, duplicateDecision: "update" }], existing);
    expect(asUpdate[0].action).toBe("update");
    expect(asUpdate[0].existingId).toBe(1);
    const asAdd = core.planStudentImport([{ ...row, duplicateDecision: "add" }], existing);
    expect(asAdd[0].action).toBe("add");
  });

  it("data check groups normalized duplicates per class with before/after counts", () => {
    const list = [
      ...existing,
      { id: 4, name: "عبدالرحمان بن احمد", regId: "", gender: "", birthDate: "", groupId: 1 },
      { id: 5, name: "فاطمه الزهراء", regId: "", gender: "", birthDate: "", groupId: 1 },
      { id: 6, name: "وحيد في قسمه", regId: "", gender: "ذكر", birthDate: "", groupId: 2 },
    ];
    const check = silent.studentDataCheck(list, [{ id: 1 }, { id: 2 }]);
    expect(check.duplicates).toHaveLength(2);
    expect(check.duplicateClasses).toEqual([
      expect.objectContaining({ groupId: 1, sets: 2, extra: 2, before: 5, after: 3 }),
    ]);
    const merged = silent.mergeStudentRecords(
      { id: 1, name: "أ", examScore: 12, photoDataUrl: "" },
      { id: 4, name: "ب", examScore: 9, photoDataUrl: "data:image/jpeg;base64,x", guardianPhone: "0550" },
    );
    expect(merged.examScore).toBe(12);
    expect(merged.photoDataUrl).toContain("base64");
    expect(merged.guardianPhone).toBe("0550");
  });

  it("wires draft decision, class batch merge, tracking photo, translations, version", () => {
    expect(html).toContain("احتمال تكرار:");
    expect(html).toContain("student.duplicateDecision");
    expect(html).toContain("mergeDuplicateClass(item)");
    expect(html).toContain("تنظيف المكررين قسمًا قسمًا");
    expect(html).toContain('v-if="student.photoDataUrl&&!settings.privacy.hideStudentPhotos" :src="student.photoDataUrl" class="w-10 h-10 rounded-xl shrink-0"');
    for (const phrase of ["احتمال تكرار:", "تحديث الموجود", "إضافة جديد", "دمج مكرري هذا القسم"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
