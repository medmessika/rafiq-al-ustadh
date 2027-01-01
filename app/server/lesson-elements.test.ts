import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const registerCore = readFileSync(resolve(process.cwd(), "client/lesson-register-core.js"), "utf8");

describe("عناصر كراس النصوص", () => {
  it("يقبل عناصر الدرس كسطور مستقلة ويحفظها بنقاط موحّدة", () => {
    expect(indexHtml).toContain("function lessonItemsList(value)");
    expect(indexHtml).toContain("split(/\\r?\\n/)");
    expect(indexHtml).toContain("items=lessonItemsList(lessonForm.items).map(item=>`• ${item}`).join('\\n')");
  });

  it("يعرض العناصر والكفاءات كقائمة مرتبة في PDF كراس النصوص", () => {
    expect(indexHtml).toContain("function lessonItemsPdfList(value)");
    expect(indexHtml).toContain("<ul style=\"margin:5px 0 0;padding:0 18px 0 0;line-height:1.55;text-align:right\">");
    expect(indexHtml).toContain("textbookRowHtml(l,formatDate,{stage:currentStage()");
    expect(registerCore).toContain('<ul class="lr-items">');
    expect(indexHtml).toContain("اكتب كل عنصر في سطر مستقل. سيظهر في دفتر النصوص والكراس اليومي كنقطة مرتبة.");
  });
});
