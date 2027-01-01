import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const registerCore = readFileSync(resolve(process.cwd(), "client/lesson-register-core.js"), "utf8");

describe("تخطيط دفتر النصوص على A4", () => {
  it("يرتب الدروس زمنياً ويبني صفحات بحسب ارتفاع دروسها", () => {
    expect(indexHtml).toContain("function sortLessonsChronologically(items)");
    expect(indexHtml).toContain("const filteredLessons = computed(()=>{");
    expect(indexHtml).toContain("core.recordsForSubject(lessons.value,activeKey"); // الجولة د: المادة النشطة وحدها
    expect(indexHtml).toContain("return sortLessonsChronologically(mine);});");
    expect(indexHtml).toContain("function paginateLessonsForPrint(items)");
  });

  it("يرسم صفحة دفتر ثابتة بحدود وهوامش آمنة بدلاً من قص المحتوى", () => {
    expect(indexHtml).toContain('class="lesson-print-page"');
    expect(indexHtml).toContain('width:794px;height:1123px');
    expect(indexHtml).toContain('pageMargin=9');
    expect(indexHtml).toContain('border:1.5px solid #343434');
    expect(indexHtml).toContain("الموضوع أو العمل المطلوب إنجازه");
  });

  it("يضبط الجدول بخط أوضح وخانات توقيع فارغة من دون صفوف اصطناعية", () => {
    expect(indexHtml).toContain('class="lesson-print-table"');
    expect(indexHtml).toContain('font-size:14px;line-height:1.25;font-weight:900');
    expect(registerCore).toContain('class="lesson-print-signature"');
    expect(indexHtml).not.toContain('class="lesson-print-empty"');
  });
});
