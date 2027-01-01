import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-report.js";

const report = (globalThis as any).TeacherAssistantStatisticsReport;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const reportSrc = readFileSync(resolve(process.cwd(), "client/statistics-report.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const count = (text: string, needle: string) => text.split(needle).length - 1;

describe("1.6.59 feedback: missing-marks motion, report margins/pages, archive delete, backup merge", () => {
  it("keeps missing marks below single-student grading with stable smooth motion", () => {
    const card = html.indexOf("تنقيط تلميذ واحد");
    const missing = html.indexOf("العلامات الناقصة أسفل تنقيط تلميذ واحد");
    expect(missing).toBeGreaterThan(card);
    expect(html).toContain('id="single-student-grading"');
    expect(html).toContain('class="g-card p-5 space-y-4 missing-marks-card"');
    expect(html).toContain("overflow-anchor: none");
    expect(html).toContain("max-height: 62vh; overflow-y: auto; overscroll-behavior: contain");
    expect(html).toContain("@click=\"toggleMissingMarks($event)\"");
    expect(html).toContain("function toggleMissingMarks(event)");
    expect(html).toContain("getBoundingClientRect().top-beforeTop");
    expect(html).toContain("toggleMissingMarks,exportTermComparisonPdf,openMissingStudent");
    // opening a student no longer routes through navigate(), which forced the
    // context group over the student's group and smooth-scrolled twice
    const open = html.slice(html.indexOf("function openMissingStudent"), html.indexOf("const termComparison"));
    expect(open).toContain("applyContextGroup(student.groupId)");
    expect(open).not.toContain("navigate('grades')");
    expect(open).toContain("scrollIntoView({behavior:'smooth',block:'start'})");
    expect(count(open, "scroll")).toBe(1);
  });

  it("fixes the left report margin with fixed-layout tables inside the page", () => {
    expect(reportSrc).toContain("table-layout:fixed");
    expect(reportSrc).toContain("max-width:100%");
    expect(reportSrc).toContain("overflow-wrap:break-word");
    expect(reportSrc).toContain("sr-dist-table");
    expect(reportSrc).toContain('<col style="width:9%">');
    expect(reportSrc).toContain("padding:20px 24px 54px");
    expect(reportSrc).toContain("right:24px;left:24px");
    expect(reportSrc).toContain("overflow:visible");
  });

  it("merges report content into far fewer filled pages without losing sections", () => {
    const dist = Array.from({ length: 7 }, (_, i) => ({
      label: ["أقل من 8", "من 8 إلى أقل من 10", "من 10 إلى أقل من 12", "من 12 إلى أقل من 14",
        "من 14 إلى أقل من 16", "من 16 إلى أقل من 18", "من 18 إلى 20"][i],
      count: 3, percent: 14.3, color: "#3d8aa8",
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
        name: "ناقص " + (i + 1), missing: ["الأعمال التطبيقية", "معدل الفروض", "الاختبار"],
      })),
    });
    const analyses = [analysis("قسم أ", 46), analysis("قسم ب", 36),
      analysis("قسم ج", 36), analysis("قسم د", 10)];
    const pages = report.buildReportPages({
      meta: { subject: "المعلوماتية", term: "الفصل الثالث", schoolYear: "2026-2027",
        teacherName: "أستاذ", schoolName: "مؤسسة", allGroups: true,
        sourceLabel: "نموذجي", formula: { text: "قاعدة", latin: "Moyenne" } },
      overall: analyses[0], analyses,
      levels: [{ label: "الأولى", analysis: analyses[0] }, { label: "الثانية", analysis: analyses[1] }],
      comparison: analyses.map((a) => ({ groupName: a.groupName, count: 46,
        average: a.average, median: a.median, successRate: a.successRate })),
    });
    // 1.6.58 model: 27 pages. 1.6.59: cover + levels-with-ranking +
    // per group (analysis-with-components + 2 packed follow-up pages)
    expect(pages.length).toBe(14);
    expect(pages[1]).toContain("ترتيب الأقسام حسب المتوسط");
    expect(pages[2]).toContain("توزيع المعدلات على الفئات");
    expect(pages[2]).toContain("مكونات التقويم");
    expect(pages[2]).toContain("الفئات الواسعة");
    const joined = pages.join("");
    for (const section of ["المتفوقون الخمسة", "قائمة المتابعة دون 10",
      "تتمة قائمة المتابعة دون 10", "حالات خاصة قبل مجلس القسم",
      "القراءة التربوية والتوصيات", "نقاط القوة", "نقاط الضعف", "توصيات"]) {
      expect(joined).toContain(section);
    }
    expect(joined).toContain("14/14");
    expect(joined).not.toContain("__PAGE__");
  });

  it("deletes an archived term only after clear confirmation and a prior backup", () => {
    expect(html).toContain("@click=\"settings.deleteTermArchive(archive)\"");
    expect(html).toContain("async function deleteTermArchive(archive)");
    expect(html).toContain("نهائيًا؟");
    expect(html).toContain("لن يؤثر الحذف على الفصل الحالي");
    expect(html).toContain("ولا على بياناته أو نقاطه");
    expect(html).toContain("createLocalBackup('before-term-archive-delete')");
    expect(html).toContain("await deleteRow('termArchives',archive.id)");
    expect(html).toContain("deleteTermArchive,archiveCurrentTerm");
    const del = html.slice(html.indexOf("async function deleteTermArchive"),
      html.indexOf("async function restoreTermArchive"));
    expect(del.indexOf("confirm(")).toBeLessThan(del.indexOf("deleteRow("));
    expect(del.indexOf("createLocalBackup(")).toBeLessThan(del.indexOf("deleteRow("));
    expect(del).not.toContain("clearStore");
  });

  it("merges backup and archives into one place without losing any function", () => {
    expect(count(html, "data-backup-archive")).toBe(1);
    expect(count(html, "تنزيل نسخة خارجية")).toBe(1);
    expect(count(html, "استيراد نسخة خارجية")).toBe(1);
    expect(count(html, ">استعادة آخر نسخة</button>")).toBe(1);
    expect(count(html, "تذكير بالنسخ الاحتياطي")).toBeGreaterThanOrEqual(1);
    expect(html).not.toContain("↓ تنزيل نسخة احتياطية");
    const security = html.indexOf('data-settings-section="security"');
    const calculation = html.indexOf('data-settings-section="calculation"');
    const advanced = html.indexOf('data-settings-section="advanced"');
    const merged = html.indexOf("data-backup-archive");
    expect(merged).toBeGreaterThan(security);
    expect(merged).toBeLessThan(calculation);
    for (const kept of ["settings.backupCloud.reminderEnabled", "settings.backupCloud.reminderDays",
      "settings.backupData", "settings.restoreData", "settings.restoreLatestBackup",
      "آخر حفظ تلقائي", "آخر نسخة خارجية", "أرشيف الفصول السابقة",
      "settings.startNextTerm", "settings.restoreTermArchive(archive)",
      "نهاية الموسم", "settings.archiveCurrentSeason", "settings.startNewSchoolYear",
      "الأرشيف الموسمي", "settings.restoreSeasonArchive(archive)"]) {
      const at = html.indexOf(kept, security);
      expect(at, kept).toBeGreaterThan(security);
      expect(at, kept).toBeLessThan(calculation);
    }
    expect(html.slice(advanced)).not.toContain("نهاية الموسم</b>");
    expect(i18n).toContain("كل ما يخص النسخ الاحتياطي والأرشيف في مكان واحد");
  });

  it("bumps version to 1.6.65 / 96", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
