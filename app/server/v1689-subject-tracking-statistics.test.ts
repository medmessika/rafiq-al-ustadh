import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser core loaded for its global
await import("../client/subjects-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/session-actions-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/random-draw-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/students-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/statistics-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/backup-core.js");

const subjects = (globalThis as any).TeacherAssistantSubjects;
const sessionActions = (globalThis as any).TeacherAssistantSessionActions;
const draw = (globalThis as any).TeacherAssistantRandomDraw;
const studentsCore = (globalThis as any).TeacherAssistantStudents;
const stats = (globalThis as any).TeacherAssistantStatistics;
const backup = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../client/i18n.js", import.meta.url), "utf8");
const gradle = readFileSync(new URL("../android/app/build.gradle", import.meta.url), "utf8");

const infoKey = subjects.subjectKey("high", "المعلوماتية");
const arabicKey = subjects.subjectKey("high", "اللغة العربية وآدابها");
const econKey = subjects.subjectKey("high", "الاقتصاد والمناجمنت");

const logs = [
  { studentId: 7, type: "participation", points: 1, dateISO: "2026-12-30" }, // old, untagged -> default
  { studentId: 7, type: "participation", points: 1, dateISO: "2026-12-30", subjectKey: infoKey },
  { studentId: 7, type: "participation", points: 1, dateISO: "2026-12-30", subjectKey: arabicKey },
  { studentId: 7, type: "absence", points: -2, dateISO: "2026-12-30", subjectKey: arabicKey },
  { studentId: 7, type: "late", points: -0.5, dateISO: "2026-12-30", subjectKey: arabicKey },
];
const notes = [
  { studentId: 7, points: 2, text: "قديمة" },
  { studentId: 7, points: 3, text: "عربية", subjectKey: arabicKey },
];

describe("all-subjects round C: tracking, statistics, رقمنة (1.6.101)", () => {
  it("tags tracking by subject: untagged logs belong to the default subject", () => {
    expect(subjects.logSubjectKey(logs[0], infoKey)).toBe(infoKey);
    expect(subjects.logsForSubject(logs, infoKey, infoKey)).toHaveLength(2);
    expect(subjects.logsForSubject(logs, arabicKey, infoKey)).toHaveLength(3);
    expect(html).toContain("subjectKey:activeSubjectKey(),subjectName:activeSubjectProfile.value?.name");
    expect(html).toContain("subjectKey:existing?.subjectKey||activeSubjectKey()");
  });

  it("computes continuous follow-up totals per subject only", () => {
    const info = sessionActions.scoreTotals(logs, notes, [], {}, infoKey, infoKey);
    const arabic = sessionActions.scoreTotals(logs, notes, [], {}, arabicKey, infoKey);
    expect(info[7]).toBe(1 + 1 + 2); // untagged + info participation + untagged note
    expect(arabic[7]).toBe(1 - 2 - 0.5 + 3);
    expect(html).toContain("followUpTotalsForSubject(activeSubjectKey())");
    expect(html).toContain("studentGrade(student,key||activeSubjectKey())");
  });

  it("keeps supervisor absence whole-day while card counters follow the active subject", () => {
    const student = { id: 7, name: "تلميذ تجريبي" };
    const card = studentsCore.studentCardStats(student, logs, notes, {}, { subjectKey: arabicKey, defaultKey: infoKey });
    expect(card.absences).toBe(1); // whole day, any subject
    expect(card.lates).toBe(1);
    expect(card.participations).toBe(1); // Arabic only, not the two informatics ones
    const infoCard = studentsCore.studentCardStats(student, logs, notes, {}, { subjectKey: infoKey, defaultKey: infoKey });
    expect(infoCard.participations).toBe(2);
    expect(infoCard.lates).toBe(0);
    // Absence checks in tracking stay whole-day; other actions are per subject.
    expect(html).toContain("log.type==='absence'||log.type==='escape'"); // 1.6.101 escape = whole-day absence
    expect(html).toContain("drawAbsentIds(){ return new Set(behaviorLogs.value.filter(x=>isAbsenceLog(x)");
  });

  it("counts least-participated per subject; draw participation goes through tagged addAction", () => {
    expect(draw.participationCounts(logs, infoKey, infoKey)["7"]).toBe(2);
    expect(draw.participationCounts(logs, arabicKey, infoKey)["7"]).toBe(1);
    expect(html).toContain("participationCounts(behaviorLogs.value,activeSubjectKey(),defaultSubjectKey())");
  });

  it("parses a synthetic multi-subject رقمنة workbook split by sheet and subject, oral included", () => {
    const header = ["رقم التسجيل", "اللقب", "الاسم", "التقييم المستمر", "أعمال تطبيقية", "التعبير الشفوي", "معدل الفروض", "الاختبار"];
    const parsed = stats.parseWorkbookMatrices([
      { name: "معلوماتية", matrix: [
        ["الفوج التربوي: أولى ثانوي جذع مشترك علوم وتكنولوجيا 1 مادة: المعلوماتية"],
        header,
        ["1001", "تجريبي", "أول", 12, 10, "", 11, 15],
        ["1002", "تجريبي", "ثان", 9, 0, "", "", 8],
      ]},
      { name: "عربية", matrix: [
        ["الفوج التربوي: أولى ثانوي جذع مشترك علوم وتكنولوجيا 1 مادة: اللغة العربية وآدابها"],
        header,
        ["1001", "تجريبي", "أول", 13, "", 14, 12, 16],
        ["1002", "تجريبي", "ثان", 10, "", 0, 9, 10],
      ]},
      { name: "اقتصاد", matrix: [
        ["الفوج التربوي: ثانية ثانوي تسيير واقتصاد 1 مادة: الاقتصاد والمناجمنت"],
        header,
        ["2001", "تجريبي", "ثالث", 11, "", "", 10, 12],
      ]},
    ]);
    expect(parsed.meta.subjects).toEqual(["المعلوماتية", "اللغة العربية وآدابها", "الاقتصاد والمناجمنت"]);
    expect(parsed.rows).toHaveLength(5);
    const arabicRows = parsed.rows.filter((r: any) => r.subject === "اللغة العربية وآدابها");
    expect(arabicRows[0].oral).toBe(14);
    expect(arabicRows[1].oral).toBe(0); // true zero kept
    expect(arabicRows[0].practical).toBeNull(); // empty is not zero
    expect(parsed.warnings.join(" ")).toContain("أكثر من مادة");
  });

  it("updates a non-active subject from the file without touching the active/default marks", () => {
    const student: any = {
      id: 7, name: "تجريبي أول", groupId: 1, regId: "1001",
      continuousScore: 12, practicalScore: 10, oralScore: null, testScore: 11, examScore: 15,
      marks: { [infoKey]: { continuous: 12, practical: 10, oral: null, test: 11, exam: 15 } },
    };
    const groups = [{ id: 1, name: "أولى ثانوي جذع مشترك علوم وتكنولوجيا 1" }];
    const row = {
      name: "تجريبي أول", regId: "1001", groupName: groups[0].name, subject: "اللغة العربية وآدابها",
      continuous: 13, practical: null, oral: 14, test: 12, exam: 16,
      statuses: { continuous: "ok", practical: "empty", oral: "ok", test: "ok", exam: "ok" },
    };
    const plan = stats.planUpdate([row], [student], groups, {
      subjectKey: arabicKey, subjectName: "اللغة العربية وآدابها",
      currentMarks: (s: any) => subjects.marksFor(s, arabicKey, infoKey),
    });
    expect(plan.summary.confirmedChanges).toBe(4); // empty practical skipped
    const grouped = stats.groupSelectedChanges(plan.pending);
    const applied = stats.applyGroupedChanges([student], grouped, { defaultKey: infoKey });
    const updated = applied.students[0];
    expect(subjects.marksFor(updated, arabicKey, infoKey)).toEqual(
      { continuous: 13, practical: null, oral: 14, test: 12, exam: 16, descriptive: null });
    expect(subjects.marksFor(updated, infoKey, infoKey)).toEqual(
      { continuous: 12, practical: 10, oral: null, test: 11, exam: 15, descriptive: null });
    expect(updated.examScore).toBe(15); // legacy mirror untouched
    expect(applied.previous.every((item: any) => item.subjectKey === arabicKey)).toBe(true);
    const restored = stats.restorePrevious(applied.students, applied.previous, { defaultKey: infoKey });
    expect(subjects.marksFor(restored[0], arabicKey, infoKey)).toEqual(
      { continuous: null, practical: null, oral: null, test: null, exam: null, descriptive: null });
    expect(subjects.marksFor(restored[0], infoKey, infoKey).exam).toBe(15);
  });

  it("keeps per-subject undo separate in a multi-subject import", () => {
    const student: any = { id: 7, name: "تجريبي أول", groupId: 1, regId: "1001", marks: {} };
    const groups = [{ id: 1, name: "قسم تجريبي" }];
    const mkRow = (subject: string, exam: number) => ({
      name: "تجريبي أول", regId: "1001", groupName: "قسم تجريبي", subject,
      continuous: null, practical: null, oral: null, test: null, exam,
      statuses: { continuous: "empty", practical: "empty", oral: "empty", test: "empty", exam: "ok" },
    });
    const planA = stats.planUpdate([mkRow("اللغة العربية وآدابها", 16)], [student], groups,
      { subjectKey: arabicKey, subjectName: "اللغة العربية وآدابها", currentMarks: (s: any) => subjects.marksFor(s, arabicKey, infoKey) });
    const planE = stats.planUpdate([mkRow("الاقتصاد والمناجمنت", 12)], [student], groups,
      { subjectKey: econKey, subjectName: "الاقتصاد والمناجمنت", currentMarks: (s: any) => subjects.marksFor(s, econKey, infoKey) });
    const grouped = stats.groupSelectedChanges([...planA.pending, ...planE.pending]);
    expect(grouped).toHaveLength(2); // same student, two subjects, two writes
    const applied = stats.applyGroupedChanges([student], grouped, { defaultKey: infoKey });
    expect(subjects.marksFor(applied.students[0], arabicKey, infoKey).exam).toBe(16);
    expect(subjects.marksFor(applied.students[0], econKey, infoKey).exam).toBe(12);
    const arabicPrevious = applied.previous.filter((item: any) => item.subjectKey === arabicKey);
    const restored = stats.restorePrevious(applied.students, arabicPrevious, { defaultKey: infoKey });
    expect(subjects.marksFor(restored[0], arabicKey, infoKey).exam).toBeNull();
    expect(subjects.marksFor(restored[0], econKey, infoKey).exam).toBe(12); // other subject untouched
    expect(html).toContain("لقطة تراجع مستقلة لكل مادة");
    expect(html).toContain("confirmGradeImportUpdate(subjectGroup.key)");
  });

  it("never writes an unknown file subject silently: decision UI is required", () => {
    expect(html).toContain("ليست من موادك — اختر قبل أي تحديث");
    expect(html).toContain("ربطها بمادة {{ profile.name }}");
    expect(html).toContain("إضافتها مادة جديدة: {{ group.fileSubject }}");
    expect(html).toContain("تخطي هذه المادة");
    expect(html).toContain("لن يُكتب شيء قبل قرارك");
    expect(html).toContain("gradeImport.subjectDecisions[group.fileSubject]");
  });

  it("runs app statistics and term comparison on the active subject", () => {
    expect(html).toContain("statisticsRowForStudent");
    expect(html).toContain("continuous:continuousGrade(student,key)");
    expect(html).not.toContain("continuousGrade(student,defaultSubjectKey())");
    expect(html).toContain("entry.marks&&key?entry.marks[key]:null");
    expect(html).toContain("gradeImport.analysisSubject||gradeImport.meta.subject");
    const analysis = stats.analyzeRows(
      [{ name: "أ", continuous: 12, practical: null, oral: 14, test: 11, exam: 15 }],
      { continuous: 1, practical: 0, oral: 1, test: 1, exam: 2, requireOral: true }, "قسم");
    expect(analysis.completeCount).toBe(1);
    expect(analysis.components.find((c: any) => c.key === "oral").count).toBe(1);
  });

  it("backup carries subject tags and restores them", () => {
    const stores: Record<string, any[]> = {};
    for (const store of backup.STORE_NAMES) stores[store] = [];
    stores.settings = [{ key: "subjectProfiles", value: { profiles: [], activeKey: arabicKey } }];
    stores.behaviorLogs = logs.map((log, i) => ({ id: i + 1, ...log }));
    stores.studentNotes = notes.map((note, i) => ({ id: i + 1, ...note }));
    const payload = backup.createPayload(stores, { reason: "manual-export", includeLocalStores: true });
    const empty: Record<string, any[]> = {};
    for (const store of backup.STORE_NAMES) empty[store] = [];
    const plan = backup.planRestore(JSON.parse(JSON.stringify(payload)), empty);
    expect(plan.replace.behaviorLogs.some((log: any) => log.subjectKey === arabicKey)).toBe(true);
    expect(plan.replace.studentNotes.some((note: any) => note.subjectKey === arabicKey)).toBe(true);
    expect(JSON.stringify(plan.replace.settings)).toContain(arabicKey);
  });

  it("wires UI, translations and version 1.6.101", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(html).toContain("importSubjectGroups,gradeImportUpdateGroups,resolveImportSubject");
    for (const phrase of ["مادة الملف", "تخطي هذه المادة", "اختر قرارك", "التعبير الشفوي"]) {
      expect(i18n).toContain(phrase);
    }
    // No reactive assignment inside a computed (1.6.73 freeze lesson).
    expect(html).not.toMatch(/computed\(\(\)=>\{[^}]*settings\.[a-zA-Z]+=/);
  });
});
