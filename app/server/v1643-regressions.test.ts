import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
// @ts-expect-error plain browser scripts, register globals
import "../client/statistics-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-report.js";
// @ts-expect-error plain browser script, registers a global
import "../client/term-core.js";

const core = (globalThis as any).TeacherAssistantStatistics;
const report = (globalThis as any).TeacherAssistantStatisticsReport;
const terms = (globalThis as any).TeacherAssistantTerms;
const html = fs.readFileSync(path.join(process.cwd(), "client/index.html"), "utf8");
const rule = { continuous: 1, practical: 1, test: 1, exam: 2 };

describe("1.6.43 group fingerprint matching", () => {
  it("matches full digitalization group names with short app names", () => {
    expect(core.groupMatches("أولى ثانوي جدع مشترك علوم وتكنولوجيا 3", "1 ج م ع ت 3")).toBe(true);
    expect(core.groupMatches("أولى ثانوي جذع مشترك آداب 3", "1 ج م ا 3")).toBe(true);
    expect(core.groupMatches("الثانية متوسط 2", "2 م 2")).toBe(true);
    expect(core.groupMatches("أولى ثانوي جدع مشترك علوم وتكنولوجيا 4", "1 ج م ع ت 3")).toBe(false);
    expect(core.groupMatches("أولى ثانوي جذع مشترك آداب 3", "1 ج م ع ت 3")).toBe(false);
  });

  it("confirms duplicated records of the same student in the matched group", () => {
    const groups = { 1: { id: 1, name: "1 ج م ع ت 3" }, 2: { id: 2, name: "1 ج م ع ت 3" } };
    const students = [
      { id: 10, name: "بن أحمد أمين", groupId: 1, groupName: "1 ج م ع ت 3" },
      { id: 11, name: "أمين بن أحمد", groupId: 2, groupName: "1 ج م ع ت 3" },
    ];
    const match = core.matchStudent(
      { name: "بن أحمد أمين", groupName: "أولى ثانوي جدع مشترك علوم وتكنولوجيا 3" },
      students, groups,
    );
    expect(match.status).toBe("confirmed");
    expect(match.alsoStudents).toHaveLength(1);
  });

  it("matches glued compound names and unique shortened names in the group", () => {
    const groups = { 1: { id: 1, name: "1 ج م ا 3" } };
    const students = [
      { id: 20, name: "نورالدين بنعيسى", groupId: 1, groupName: "1 ج م ا 3" },
      { id: 21, name: "حمداني سارة الزهراء", groupId: 1, groupName: "1 ج م ا 3" },
    ];
    expect(core.matchStudent(
      { name: "بن عيسى نور الدين", groupName: "أولى ثانوي جذع مشترك آداب 3" }, students, groups,
    ).status).toBe("confirmed");
    expect(core.matchStudent(
      { name: "حمداني سارة", groupName: "أولى ثانوي جذع مشترك آداب 3" }, students, groups,
    ).status).toBe("confirmed");
  });

  it("gives distinct report filenames for group and overall reports", () => {
    const date = new Date(2026, 11, 27, 15, 30, 5);
    const group = core.reportFileName({ allGroups: false, groupName: "1 ج م ع ت 3", subject: "المعلوماتية", term: "الفصل الأول", schoolYear: "2026/2027", date });
    const overall = core.reportFileName({ allGroups: true, subject: "المعلوماتية", term: "الفصل الأول", schoolYear: "2026/2027", date });
    expect(group).toContain("قسم");
    expect(group).toContain("1 ج م ع ت 3");
    expect(overall).toContain("الشامل");
    expect(group).not.toBe(overall);
    expect(group.endsWith(".pdf")).toBe(true);
  });
});

describe("1.6.43 term round trip", () => {
  it("finds the richest archive and clears scores of students absent from it", () => {
    const archives = [
      { id: "a", term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية", scoredCount: 0, archivedAt: "2027-02-01" },
      { id: "b", term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية", scoredCount: 5, archivedAt: "2027-01-01" },
    ];
    expect(terms.findTermArchive(archives, "الفصل الأول", "2026-2027", "المعلوماتية").id).toBe("b");

    const students = [
      { id: 1, name: "أ", groupId: 1, continuousScore: 7 },
      { id: 2, name: "ب", groupId: 1, continuousScore: 18 },
    ];
    const archive = terms.buildTermArchive({
      id: "t1", term: "الفصل الأول", schoolYear: "2026-2027", subject: "المعلوماتية",
      students: [{ id: 1, name: "أ", groupId: 1, continuousScore: 14 }],
      behaviorLogs: [], studentNotes: [], lessons: [],
    });
    const applied = terms.applyTermArchive(students, archive);
    expect(applied.students[0].continuousScore).toBe(14);
    expect(applied.students[1].continuousScore).toBeNull();
  });

  it("wires term change to restore the target archive", () => {
    expect(html).toContain("findTermArchive(termArchives.value,toTerm");
    expect(html).toContain("applyTermState(targetArchive)");
    expect(html).toContain("mergeDuplicateGroups");
    expect(html).toContain("backdrop-filter:none!important");
    expect(html).toContain("isMobileViewport");
    expect(html).toContain("statistics-report.js");
    expect(html).toContain("reportFileName");
  });
});

describe("1.6.43 statistics report pages", () => {
  it("builds cover, levels, group and follow-up pages with correct numbers", () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({
      name: `تلميذ ${i + 1}`, groupName: i < 15 ? "أولى ثانوي جدع مشترك علوم وتكنولوجيا 3" : "الثانية متوسط 1",
      continuous: 8 + (i % 10), practical: 9 + (i % 9), test: 7 + (i % 11), exam: 10 + (i % 8),
    }));
    const grouped = core.analyzeByGroup(rows, rule);
    const levels = grouped.groups.map((g: any) => ({ label: g.groupName, analysis: g }));
    const pages = report.buildReportPages({
      overall: grouped.overall, analyses: grouped.groups, comparison: grouped.comparison, levels,
      meta: {
        subject: "المعلوماتية", term: "الفصل الأول", schoolYear: "2026/2027", allGroups: true,
        teacherName: "أستاذ", schoolName: "ثانوية", sourceLabel: "ملف الرقمنة",
        formula: { text: "معدل المادة يساوي مجموع تقويم الأنشطة زائد الفرض زائد ضعف الاختبار، الكل مقسوم على أربعة.", latin: "Moyenne = (Activites + Devoir + 2 Examen) / 4" },
      },
    });
    // 1.6.59 merged: cover + levels-with-ranking + (analysis-with-components + packed follow-up) x2
    expect(pages).toHaveLength(6);
    expect(pages[0]).toContain("الجمهورية الجزائرية الديمقراطية الشعبية");
    expect(pages[0]).toContain("قاعدة حساب المعدل");
    expect(pages[0]).toContain(grouped.overall.average);
    expect(pages[1]).toContain("مقارنة المستويات");
    expect(pages[1]).toContain("ترتيب الأقسام حسب المتوسط");
    expect(pages[2]).toContain("توزيع المعدلات على الفئات");
    expect(pages[2]).toContain("مكونات التقويم");
    expect(pages[3]).toContain("المتفوقون الخمسة");
    expect(pages[3]).toContain("حالات خاصة قبل مجلس القسم");
    expect(pages[3]).toContain("القراءة التربوية");
    expect(pages.join("")).not.toContain("__PAGE__");
  });
});
