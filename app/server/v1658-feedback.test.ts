import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-report.js";

const report = (globalThis as any).TeacherAssistantStatisticsReport;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const core = readFileSync(resolve(process.cwd(), "client/round-two-core.js"), "utf8");
const reportSrc = readFileSync(resolve(process.cwd(), "client/statistics-report.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

describe("1.6.59 feedback: no Drive, missing marks placement, comparison print, report pagination", () => {
  it("removes the Drive option completely, keeping manual backup and reminder", () => {
    for (const gone of ["Google Drive", "shareBackupToCloud", "uploadBackupToDrive",
      "restoreBackupFromDrive", "driveBusy"]) {
      expect(html).not.toContain(gone);
      expect(i18n).not.toContain(gone);
      expect(core).not.toContain(gone);
    }
    expect(html).toContain("تنزيل نسخة احتياطية");
    expect(html).toContain("backupReminder.due");
  });

  it("places missing marks directly below the single-student grading card", () => {
    const card = html.indexOf("تنقيط تلميذ واحد");
    const missing = html.indexOf("العلامات الناقصة أسفل تنقيط تلميذ واحد");
    const desktop = html.indexOf("overflow-x-auto hidden md:block");
    expect(card).toBeGreaterThan(-1);
    expect(missing).toBeGreaterThan(card);
    expect(missing).toBeLessThan(desktop);
    expect(html).toContain("toggleMissingMarks($event)");
    expect(html).toContain("openMissingStudent(student)");
  });

  it("always shows the comparison print button, disabled with explanation without archive", () => {
    expect(html).toContain("data-term-comparison-card");
    expect(html).not.toContain('v-if="gradeImport.source!==\'file\' && termComparison"');
    expect(html).toContain(':disabled="!termComparison');
    expect(html).toContain("لا يوجد فصل سابق مؤرشف للمقارنة بعد");
    expect(html).toContain("exportTermComparisonPdf");
    expect(i18n).toContain("زر الطباعة معطّل حاليًا");
  });

  it("splits long report content onto extra pages and never clips overflow", () => {
    expect(reportSrc).toContain("min-height:1123px");
    expect(reportSrc).toContain("overflow:visible");
    expect(reportSrc).not.toContain("width:794px;height:1123px");
    expect(reportSrc).toContain("مكونات التقويم");
    expect(reportSrc).toContain("القراءة التربوية والتوصيات");
    expect(reportSrc).toContain("ترتيب الأقسام حسب المتوسط");
    expect(html).toContain("fitScale=Math.min(210/canvas.width,297/canvas.height)");

    const dist = Array.from({ length: 7 }, (_, i) => ({
      label: "فئة " + i, count: 3, percent: 14.3, color: "#3d8aa8",
    }));
    const below = Array.from({ length: 22 }, (_, i) => ({
      name: "نموذجي " + (i + 1), continuous: 12, practical: "—",
      test: 0, exam: 0, appAverage: "5.00",
    }));
    const analysis = (name: string, missing: number) => ({
      groupName: name, rows: below, completeRows: below, completeCount: 24,
      missingCount: missing, average: "11.66", successRate: "68.9",
      passed: 17, failed: 7, median: "11.80", deviation: "3.40",
      highest: "19.50", lowest: "3.25", distribution: dist,
      components: [
        { key: "continuous", label: "التقييم المستمر", average: "15.00", averageValue: 15, count: 46 },
        { key: "test", label: "معدل الفروض", average: "8.50", averageValue: 8.5, count: 24 },
        { key: "exam", label: "الاختبار", average: "9.25", averageValue: 9.25, count: 24 },
        { key: "average", label: "معدل المادة", average: "11.66", averageValue: 11.66, count: 24 },
      ],
      topStudents: below.slice(0, 5), belowTen: below,
      reviewRows: Array.from({ length: missing }, (_, i) => ({
        name: "ناقص " + (i + 1), missing: ["الاختبار"],
      })),
    });
    const analyses = [analysis("قسم أ", 46), analysis("قسم ب", 36)];
    const pages = report.buildReportPages({
      meta: { subject: "المعلوماتية", term: "الفصل الثالث", schoolYear: "2026-2027",
        teacherName: "أستاذ", schoolName: "مؤسسة", allGroups: true,
        sourceLabel: "نموذجي", formula: { text: "قاعدة", latin: "Moyenne" } },
      overall: analyses[0], analyses,
      levels: [{ label: "الأولى", analysis: analyses[0] }, { label: "الثانية", analysis: analyses[1] }],
      comparison: analyses.map((a) => ({ groupName: a.groupName, count: 46,
        average: a.average, median: a.median, successRate: a.successRate })),
    });
    // 1.6.59 merged: cover + levels-with-ranking + per group
    // (analysis-with-components + 2 packed follow-up pages) = 2 + 3*2
    expect(pages.length).toBe(8);
    expect(pages.join("")).toContain("8/8");
  });

  it("bumps version to 1.6.65 / 96", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
