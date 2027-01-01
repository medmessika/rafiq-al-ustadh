import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/students-core.js";

const core = (globalThis as any).TeacherAssistantStudents;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

describe("1.6.84 student list PDF uses gradebook rules, text centred in cell", () => {
  it("layout fills A4 in mm: 4mm margin, 202mm table, rows fill length", () => {
    const l46 = core.studentListPdfLayout(46);
    expect(l46.pages).toBe(1);
    expect(l46.perPage).toBe(46);
    expect(l46.margin).toBe(4);
    expect(l46.tableWidth).toBe(202);
    expect(l46.rowHeight).toBeGreaterThanOrEqual(5.2);
    const used = l46.margin * 2 + l46.titleHeight + l46.headerHeight + l46.perPage * l46.rowHeight + l46.footerHeight;
    expect(used).toBeLessThanOrEqual(297);
    expect(used).toBeGreaterThan(295);
    expect(core.studentListPdfLayout(50).pages).toBe(1);
    expect(core.studentListPdfLayout(51).pages).toBe(2);
    expect(core.studentListPdfLayout(51).perPage).toBe(26);
    expect(core.studentListPdfLayout(100).pages).toBe(2);
  });

  it("export is direct jsPDF + Amiri like gradebook, baseline middle at cell centre", () => {
    const start = html.indexOf("async function exportStudentsPdf()");
    const fn = html.slice(start, html.indexOf("async function downloadStudentImportTemplate", start));
    expect(fn).toContain("new jsPDF({orientation:'portrait',unit:'mm',format:'a4'})");
    expect(fn).toContain("await configureGradebookPdfFont(pdf)");
    expect(fn).toContain("gradebookPdfText(pdf,values[column.key],column.x+column.width/2,y+layout.rowHeight/2");
    expect(fn).toContain("raw:column.key!=='gender'");
    expect(fn).not.toContain("renderPdfPages");
    expect(fn).not.toContain("vertical-align");
    // gradebook centring primitive itself
    expect(html).toContain("baseline:'middle'");
    expect(html).toContain("pdf.setR2L(false)");
  });

  it("bulk duplicate decision untouched, version bumped", () => {
    expect(html).toContain("applyImportDuplicateDecision('update')");
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
