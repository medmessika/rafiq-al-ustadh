import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-report.js";
// @ts-expect-error plain browser script, registers a global
import "../client/round-two-core.js";

const report = (globalThis as any).TeacherAssistantStatisticsReport;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const reportSrc = readFileSync(resolve(process.cwd(), "client/statistics-report.js"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

describe("1.6.57 user feedback", () => {
  it("keeps manual backup only after Drive removal in 1.6.61", () => {
    expect(html).not.toContain("Google Drive");
    expect(html).toContain("تنزيل نسخة احتياطية");
  });

  it("hides missing marks behind a toggle button showing the count", () => {
    expect(html).toContain("const missingMarksOpen = ref(false)");
    expect(html).toContain('@click="toggleMissingMarks($event)"');
    expect(html).toContain('<div v-if="missingMarksOpen" id="missing-marks-body"');
    expect(html).toContain("إظهار العلامات الناقصة");
    expect(html).toContain("إخفاء العلامات الناقصة");
  });

  it("builds a printable comparative analysis page with footer", () => {
    const pages = report.buildTermComparisonPages({
      meta: { subject: "المعلوماتية", term: "الفصل الثاني", schoolYear: "2026-2027",
        teacherName: "أستاذ", schoolName: "مؤسسة", groupName: "جميع الأقسام" },
      comparison: {
        previousTerm: "الفصل الأول", averageDelta: 1.5, successRateDelta: 10,
        current: { average: 12.5, successRate: 80, median: 12, count: 40 },
        previous: { average: 11, successRate: 70, median: 10.5, count: 40 },
        distribution: [{ label: "من 10 إلى أقل من 12", previousCount: 10, previousPercent: 25,
          currentCount: 14, currentPercent: 35, percentDelta: 10 }],
      },
    });
    expect(pages).toHaveLength(1);
    expect(pages[0]).toContain("التحليل المقارن لنتائج الفصول");
    expect(pages[0]).toContain("sr-foot");
    expect(pages[0]).toContain("صفحة");
    expect(html).toContain("exportTermComparisonPdf");
    expect(html).toContain("طباعة التحليل المقارن PDF");
  });

  it("reserves bottom space so report footer info is not clipped", () => {
    expect(reportSrc).toContain("padding:20px 24px 54px");
    expect(reportSrc).toContain("bottom:14px");
    expect(reportSrc).toContain("below.slice(belowDone, belowDone + take)");
    expect(reportSrc).toContain("belowDone += take");
  });

  it("wires translations and version 1.6.57", () => {
    for (const phrase of ["إظهار العلامات الناقصة",
      "طباعة التحليل المقارن PDF", "التحليل المقارن لنتائج الفصول"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
