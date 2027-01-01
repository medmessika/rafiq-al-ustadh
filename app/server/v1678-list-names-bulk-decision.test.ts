import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/students-core.js";

const core = (globalThis as any).TeacherAssistantStudents;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

describe("1.6.84 list names not clipped + bulk duplicate decision", () => {
  it("46 fit one page with gradebook mm metrics, more split evenly", () => {
    const l46 = core.studentListPdfLayout(46);
    expect(l46.pages).toBe(1);
    expect(l46.perPage).toBe(46);
    expect(l46.rowHeight).toBeGreaterThanOrEqual(5.2);
    expect(l46.margin).toBe(4);
    expect(l46.tableWidth).toBe(202);
    // title + header + rows + footer fill the 297mm page
    const used = l46.margin * 2 + l46.titleHeight + l46.headerHeight + l46.perPage * l46.rowHeight + l46.footerHeight;
    expect(used).toBeLessThanOrEqual(l46.pageHeight);
    expect(used).toBeGreaterThan(l46.pageHeight - 2);
    expect(core.studentListPdfLayout(50).pages).toBe(1);
    const l51 = core.studentListPdfLayout(51);
    expect(l51.pages).toBe(2);
    expect(l51.perPage).toBe(26);
    expect(core.studentListPdfLayout(100).pages).toBe(2);
  });

  it("export draws direct jsPDF like gradebook, text centred in cell", () => {
    expect(html).toContain("await configureGradebookPdfFont(pdf)");
    expect(html).toContain("y+layout.rowHeight/2");
    expect(html).toContain("baseline:'middle'");
    expect(html).not.toContain("padding:0 6px;height:${layout.rowHeight}px");
  });

  it("bulk decision buttons apply to all similar cases, individual override stays", () => {
    expect(html).toContain("تحديث الموجود في كل الحالات المتشابهة");
    expect(html).toContain("إضافة جديد في كلها");
    expect(html).toContain("applyImportDuplicateDecision('update')");
    expect(html).toContain("applyImportDuplicateDecision('add')");
    expect(html).toContain("importDuplicateCount()");
    // individual select remains for per-case override after the bulk choice
    expect(html).toContain('v-model="student.duplicateDecision"');
    for (const phrase of ["تحديث الموجود في كل الحالات المتشابهة", "إضافة جديد في كلها", "حالات متشابهة تحتاج قرارك:"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
