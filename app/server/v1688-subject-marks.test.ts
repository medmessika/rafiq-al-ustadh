import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser core loaded for its global
await import("../client/subjects-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/term-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/round-two-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/students-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/backup-core.js");

const subjects = (globalThis as any).TeacherAssistantSubjects;
const terms = (globalThis as any).TeacherAssistantTerms;
const roundTwo = (globalThis as any).TeacherAssistantRoundTwo;
const studentsCore = (globalThis as any).TeacherAssistantStudents;
const backup = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../client/i18n.js", import.meta.url), "utf8");

const infoKey = subjects.subjectKey("high", "المعلوماتية");
const arabicKey = subjects.subjectKey("high", "اللغة العربية وآدابها");

function baseStudent() {
  return {
    id: 7, name: "تلميذ تجريبي", groupId: 1,
    continuousScore: 12, practicalScore: 10, oralScore: null, testScore: 11, examScore: 15,
    marks: { [infoKey]: { continuous: 12, practical: 10, oral: null, test: 11, exam: 15 } },
  };
}

describe("all-subjects round B: per-subject marks (1.6.101)", () => {
  it("writes second-subject marks without touching the first or the legacy mirror", () => {
    let student: any = baseStudent();
    student = subjects.setMark(student, arabicKey, "oral", 14, infoKey);
    student = subjects.setMark(student, arabicKey, "test", 9, infoKey);
    student = subjects.setMark(student, arabicKey, "exam", 13, infoKey);
    expect(subjects.marksFor(student, arabicKey, infoKey)).toEqual(
      { continuous: null, practical: null, oral: 14, test: 9, exam: 13, descriptive: null });
    expect(subjects.marksFor(student, infoKey, infoKey)).toEqual(
      { continuous: 12, practical: 10, oral: null, test: 11, exam: 15, descriptive: null });
    // Legacy mirror still belongs to the first subject only.
    expect(student.practicalScore).toBe(10);
    expect(student.testScore).toBe(11);
    expect(student.examScore).toBe(15);
  });

  it("syncs the legacy mirror only when writing the default subject", () => {
    let student: any = baseStudent();
    student = subjects.setMark(student, infoKey, "exam", 17, infoKey);
    expect(student.examScore).toBe(17);
    expect(subjects.marksFor(student, infoKey, infoKey).exam).toBe(17);
    // رقمنة writes legacy directly; default-subject reads follow it.
    student = { ...student, examScore: 8 };
    expect(subjects.marksFor(student, infoKey, infoKey).exam).toBe(8);
  });

  it("keeps oral independent from practical, zero only in its own subject", () => {
    const arabic = subjects.makeProfile("high", "اللغة العربية وآدابها", null, false);
    const info = subjects.makeProfile("high", "المعلوماتية", null, false);
    let rows = [baseStudent()];
    rows = subjects.applyComponentZeros(rows, arabic, infoKey).students;
    expect(subjects.marksFor(rows[0], arabicKey, infoKey).oral).toBe(0);
    expect(subjects.marksFor(rows[0], arabicKey, infoKey).practical).toBeNull();
    expect(subjects.marksFor(rows[0], infoKey, infoKey).practical).toBe(10);
    rows = subjects.applyComponentZeros(
      [{ ...baseStudent(), practicalScore: null, marks: {} }], info, infoKey).students;
    expect(rows[0].practicalScore).toBe(0);
    expect(subjects.marksFor(rows[0], infoKey, infoKey).oral).toBeNull();
  });

  it("archives every subject and zeroes every subject for a new term", () => {
    let student: any = baseStudent();
    student = subjects.setMark(student, arabicKey, "oral", 14, infoKey);
    const archive = terms.buildTermArchive({
      term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية",
      students: [student], behaviorLogs: [], studentNotes: [], lessons: [],
    });
    expect(archive.scoredCount).toBe(1);
    expect(archive.scores[0].marks[arabicKey].oral).toBe(14);
    const reset = terms.resetStudentsForNewTerm([student])[0];
    expect(reset.examScore).toBeNull();
    expect(reset.marks[infoKey].exam).toBeNull();
    expect(reset.marks[arabicKey].oral).toBeNull();
    const restored = terms.applyTermArchive([reset], archive).students[0];
    expect(restored.examScore).toBe(15);
    expect(restored.marks[arabicKey].oral).toBe(14);
    // Old archive without marks still restores legacy fields.
    const oldArchive = { scores: [{ studentId: 7, name: student.name, groupId: 1, continuousScore: 1, practicalScore: 2, testScore: 3, examScore: 4 }] };
    expect(terms.applyTermArchive([reset], oldArchive).students[0].examScore).toBe(4);
  });

  it("missing marks follow the active subject components, oral separate", () => {
    const groups = [{ id: 1, name: "قسم" }];
    const rule = { continuous: 1, practical: 1, oral: 1, test: 1, exam: 2 };
    const rows = [{ id: 1, name: "أ", groupId: 1, _continuousValue: 15, practicalScore: null, oralScore: null, testScore: 10, examScore: 10 }];
    const oralOnly = roundTwo.missingMarks(rows, groups, { hasPractical: false, hasOral: true }, rule);
    expect(oralOnly.groups[0].students[0].missingLabels).toEqual(["التعبير الشفوي"]);
    const practicalOnly = roundTwo.missingMarks(rows, groups, { hasPractical: true, hasOral: false }, rule);
    expect(practicalOnly.groups[0].students[0].missingLabels).toEqual(["الأعمال التطبيقية"]);
  });

  it("student card shows active-subject marks including oral", () => {
    const stats = studentsCore.studentCardStats(baseStudent(), [], [], {
      continuousScore: null, practicalScore: null, oralScore: 14, testScore: 9, examScore: 13,
    });
    expect(stats.marks.map((m: any) => [m.field, m.value])).toContainEqual(["oralScore", 14]);
    expect(stats.marks.map((m: any) => m.value)).not.toContain(10);
  });

  it("backup carries per-subject marks and oral, old versions still restore", () => {
    const stores: Record<string, unknown[]> = {};
    for (const store of backup.STORE_NAMES) stores[store] = [];
    let student: any = baseStudent();
    student = subjects.setMark(student, arabicKey, "oral", 14, infoKey);
    stores.students = [student];
    const payload = backup.createPayload(stores, { reason: "manual", includeLocalStores: true, schoolYear: "2026-2027" });
    const text = JSON.stringify(payload);
    expect(text).toContain(arabicKey);
    expect(text).toContain('"oral":14');
    for (const version of [2, 3, 4, 5]) {
      expect(backup.summarizePayload({ ...payload, version }).version).toBe(version);
    }
  });

  it("wires grading, gradebook and card to the active subject", () => {
    expect(html).toContain("marksFor(activeGradeStudent).oral");
    expect(html).toContain("saveStudentScore(activeGradeStudent,'oralScore'");
    expect(html).toContain("const marks = marksFor(s); // علامات المادة النشطة وحدها");
    expect(html).toContain("showOralColumn");
    expect(html).toContain("العلامات — {{ settings.profile.subject");
    expect(html).toContain("defaultSubjectName()");
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(i18n).toContain("Enter grades");
    expect(i18n).toContain("Saisir les notes");
    expect(i18n).toContain("Introducir notas");
    expect(i18n).toContain("Noten eingeben");
    expect(i18n).toContain("Inserisci voti");
    expect(html).not.toMatch(/const missingMarksList = computed\(\(\)=>\{[^}]*settings\.[a-zA-Z]+ *=[^=]/);
  });
});
