import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
// @ts-expect-error plain browser script, registers a global
import "../client/term-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/backup-core.js";

const terms = (globalThis as any).TeacherAssistantTerms;
const backup = (globalThis as any).TeacherAssistantBackup;

describe("term archives", () => {
  it("archives the previous term, starts empty follow-up scores, and restores the archive", () => {
    const students = [
      { id: 1, name: "تلميذ نموذجي أ", groupId: 7, regId: "R1", continuousScore: 14, practicalScore: 12, testScore: 10, examScore: 16 },
      { id: 2, name: "تلميذ نموذجي ب", groupId: 7, regId: "R2", continuousScore: null, practicalScore: 9, testScore: null, examScore: 8 },
    ];
    const behaviorLogs = [{ id: 21, studentId: 1, groupId: 7, type: "absence", dateISO: "2026-10-05" }];
    const studentNotes = [{ id: 31, studentId: 1, groupId: 7, text: "ملاحظة نموذجية" }];
    const lessons = [{ id: 41, groupId: 7, dateISO: "2026-10-05", title: "حصة نموذجية" }];

    // تغيير الفصل: حفظ معلومات الفصل الأول في الأرشيف
    const archive = terms.buildTermArchive({
      id: "term-1", term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية",
      students, behaviorLogs, studentNotes, lessons,
    });
    expect(archive).toMatchObject({ term: "الفصل الأول", studentCount: 2, scoredCount: 2, behaviorCount: 1, noteCount: 1, lessonCount: 1 });
    expect(archive.scores[0]).toMatchObject({ studentId: 1, continuousScore: 14, examScore: 16 });

    // الفصل الجديد: نقاط متابعة فارغة مع بقاء التلاميذ والأقسام والهوية
    const reset = terms.resetStudentsForNewTerm(students);
    expect(reset[0]).toMatchObject({ id: 1, name: "تلميذ نموذجي أ", groupId: 7, regId: "R1", continuousScore: null, practicalScore: null, testScore: null, examScore: null });
    expect(reset[1].practicalScore).toBeNull();
    // الأصل لم يتغير
    expect(students[0].continuousScore).toBe(14);

    // استعادة أرشيف الفصل الأول تعيد نقاطه
    const applied = terms.applyTermArchive(reset, archive);
    expect(applied.restoredCount).toBe(2);
    expect(applied.students[0]).toMatchObject({ continuousScore: 14, practicalScore: 12, testScore: 10, examScore: 16 });
    expect(applied.students[1]).toMatchObject({ continuousScore: null, practicalScore: 9, examScore: 8 });

    expect(terms.nextTerm("الفصل الأول")).toBe("الفصل الثاني");
    expect(terms.nextTerm("الفصل الثالث")).toBe("");
    expect(terms.summarizeTermArchive(archive)).toMatchObject({ term: "الفصل الأول", scoredCount: 2 });
  });

  it("keeps term archives in external backups and merges them on restore", () => {
    expect(backup.STORE_NAMES).toContain("termArchives");
    expect(backup.MERGE_STORES).toContain("termArchives");
    const archive = { id: "term-1", term: "الفصل الأول", schoolYear: "2026-2027", archivedAt: "2027-01-10T10:00:00.000Z", scores: [] };
    const payload = backup.createPayload({ termArchives: [archive] }, { includeLocalStores: true });
    expect(payload.stores.termArchives).toEqual([archive]);
    // نسخة داخلية/قديمة بلا أرشيف فصول لا تمحو الأرشيف الحالي عند الاستعادة
    const internal = backup.createPayload({ students: [] }, {});
    expect(internal.stores.termArchives).toBeUndefined();
    const plan = backup.planRestore(internal, { termArchives: [archive] });
    expect(plan.merge.termArchives).toEqual([archive]);
  });

  it("wires term change, archive list and restore into settings", () => {
    const html = fs.readFileSync(path.resolve(__dirname, "../client/index.html"), "utf8");
    expect(html).toContain('src="/term-core.js"');
    expect(html).toContain("termArchives:'&id,term,schoolYear,archivedAt'");
    expect(html).toContain("أرشفة الفصل الحالي وبدء فصل جديد");
    expect(html).toContain("أرشيف الفصول السابقة");
    expect(html).toContain("استعادة نقاط هذا الفصل");
    expect(html).toContain("changeTerm(savedTerm.value,newTerm)");
  });
});
