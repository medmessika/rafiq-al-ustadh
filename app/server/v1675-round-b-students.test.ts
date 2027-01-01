import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser scripts, register globals
import "../client/students-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/backup-core.js";

const core = (globalThis as any).TeacherAssistantStudents;
const backup = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

const students = [
  { id: 1, name: "بن أحمد يوسف", regId: "100", gender: "ذكر", birthDate: "2010-01-01", groupId: 1, examScore: 12 },
  { id: 2, name: "فاطمة الزهراء", regId: "200", gender: "أنثى", birthDate: "", groupId: 2 },
  { id: 3, name: "إبراهيم خليل", regId: "300", gender: "ذكر", birthDate: "", groupId: 2 },
];

describe("round B students", () => {
  it("searches all students with Arabic normalization and any word order", () => {
    expect(core.searchAllStudents(students, "يوسف بن احمد").map((s: any) => s.id)).toEqual([1]);
    expect(core.searchAllStudents(students, "فاطمه").map((s: any) => s.id)).toEqual([2]);
    expect(core.searchAllStudents(students, "ابراهيم").map((s: any) => s.id)).toEqual([3]);
    expect(core.searchAllStudents(students, "٢٠٠").map((s: any) => s.id)).toEqual([2]);
    expect(core.sortStudents(students).map((s: any) => s.name)).toEqual(
      [...students].sort((a, b) => a.name.localeCompare(b.name, "ar")).map((s) => s.name),
    );
  });

  it("plans import matching regId across classes as a move, empty fields never overwrite", () => {
    const plan = core.planStudentImport(
      [
        { name: "بن أحمد يوسف", regId: "100", gender: "", birthDate: "", groupId: 2 },
        { name: "تلميذ جديد", regId: "400", gender: "ذكر", birthDate: "", groupId: 1 },
        { name: "فاطمة الزهراء", regId: "", gender: "", birthDate: "2011-02-02", groupId: 2 },
      ],
      students,
    );
    expect(plan[0]).toMatchObject({ action: "update", existingId: 1, matchedBy: "regId", moved: true });
    expect(plan[0].merged.groupId).toBe(2);
    expect(plan[0].merged.gender).toBe("ذكر");
    expect(plan[0].merged.birthDate).toBe("2010-01-01");
    expect(plan[0].merged.examScore).toBe(12);
    expect(plan[1].action).toBe("add");
    expect(plan[2]).toMatchObject({ action: "update", existingId: 2, matchedBy: "name", moved: false });
    expect(plan[2].merged.birthDate).toBe("2011-02-02");
    expect(core.importPlanSummary(plan)).toEqual({ total: 3, added: 1, updated: 2, moved: 1, ambiguous: 0, duplicatesInFile: 0 });
  });

  it("builds student card stats from existing logs and notes", () => {
    const stats = core.studentCardStats(
      students[0],
      [
        { studentId: 1, type: "absence" },
        { studentId: 1, type: "late" },
        { studentId: 1, type: "participation" },
        { studentId: 2, type: "absence" },
      ],
      [
        { id: 9, studentId: 1, text: "مثبتة", pinned: true, dateTime: "2026-12-01" },
        { id: 10, studentId: 1, text: "عادية", pinned: false, dateTime: "2026-12-02" },
      ],
    );
    expect(stats.absences).toBe(1);
    expect(stats.lates).toBe(1);
    expect(stats.participations).toBe(1);
    expect(stats.pinnedNote.text).toBe("مثبتة");
    expect(stats.marks.find((m: any) => m.field === "examScore").value).toBe(12);
    expect(stats.marks.find((m: any) => m.field === "testScore").value).toBeNull();
  });

  it("deduplicates student photos in backup payloads and restores them", () => {
    const photo = "data:image/jpeg;base64,PHOTO";
    const stores = {
      groups: [{ id: 1, name: "قسم" }],
      students: [{ id: 1, name: "أ", groupId: 1, photoDataUrl: photo, guardianName: "ولي", guardianPhone: "0550" }],
    };
    const exported = backup.createPayload(stores, { includeLocalStores: true });
    expect(exported.stores.students[0].photoDataUrl).toBeUndefined();
    expect(exported.stores.students[0].photoRef).toBeTruthy();
    expect(exported.stores.documentBlobs).toHaveLength(1);
    expect(JSON.stringify(exported).split("PHOTO").length - 1).toBe(1);
    const inner = backup.createPayload(stores, {});
    expect(inner.stores.students[0].photoDataUrl).toBeUndefined();
    const plan = backup.planRestore(exported, {});
    expect(plan.replace.students[0].photoDataUrl).toBe(photo);
    expect(plan.replace.students[0].guardianPhone).toBe("0550");
    expect(plan.merge.documentBlobs).toHaveLength(0);
  });

  it("wires round B UI, version and translations", () => {
    expect(html).toContain("ابحث في جميع التلاميذ...");
    expect(html).toContain("نتائج البحث في جميع الأقسام");
    expect(html).toContain("searchAllStudents");
    expect(html).toContain("planStudentImport");
    expect(html).toContain("parseStudentWorkbookMatrices");
    expect(html).toContain("moveSelectedStudents");
    expect(html).toContain("exportStudentsExcel");
    expect(html).toContain("exportStudentsPdf");
    expect(html).toContain("downloadStudentImportTemplate");
    expect(html).toContain("حقول اختيارية: الولي والهاتف والصورة");
    expect(html).toContain("الصورة تُحفظ داخل التطبيق فقط ولا تُرسل لأي خادم.");
    expect(html).toContain('src="/students-core.js"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    for (const phrase of ["ابحث في جميع التلاميذ...", "نقل المحددين", "هاتف الولي", "نموذج الاستيراد"]) {
      expect(i18n).toContain(phrase);
    }
  });
});
