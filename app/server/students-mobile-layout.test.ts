import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("واجهة التلاميذ والاستيراد على الهاتف", () => {
  it("تستخدم تخطيطاً ثابتاً بعرض الشاشة وبطاقات تلاميذ بدلاً من جدول عريض", () => {
    expect(html).toContain('class="students-page page-enter space-y-6"');
    expect(html).toContain(".students-page { width:100%; overflow-x:clip; }");
    expect(html).toContain("#app, .app-shell, .main-content { width:100%; max-width:100%; min-width:0; overflow-x:clip; }");
    expect(html).toContain('class="students-mobile-list"');
    expect(html).toContain('students-desktop-table');
    expect(html).toContain(".students-mobile-list { display:grid; gap:.55rem; min-width:0; }");
    expect(html).toContain(".students-desktop-table { display:none; }");
  });

  it("يضع زري الاستيراد وإضافة التلميذ في صفين متساويين دون تجاوز العرض", () => {
    expect(html).toContain(".students-toolbar > div:last-child { display:grid; grid-template-columns:1fr 1fr; gap:.5rem; width:100%; }");
    expect(html).toContain(".students-toolbar > div:last-child > label, .students-toolbar > div:last-child > button { width:100%; min-width:0; }");
    expect(html).toContain(".students-layout { display:flex!important; flex-direction:column; gap:1rem!important; }");
    expect(html).toContain(".students-groups-card, .students-list-card { width:100%; max-width:100%; padding:.85rem!important; }");
  });

  it("يبقي استيراد Excel نفسه ويعرض بطاقة التلميذ مع التعديل والحذف", () => {
    expect(html).toContain('@change="importExcel"');
    expect(html).toContain('accept=".xlsx,.xls,.csv"');
    expect(html).toContain('class="student-mobile-card"');
    expect(html).toContain('class="student-mobile-actions"');
    expect(html).toContain("@click=\"openStudentForm(student)\"");
    expect(html).toContain("@click=\"deleteStudent(student)\"");
  });
});
