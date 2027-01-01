import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("تسمية الكراس", () => {
  it("يعتمد الاسم الذي طلبه المستخدم في مطبوعة النصوص وتصديرها", () => {
    expect(indexHtml).toContain("دفتر النصوص");
    expect(indexHtml).toContain("الكراس اليومي");
    expect(indexHtml).toContain("كراس التنقيط");
    expect(indexHtml).toContain("دفتر-النصوص.pdf");
    expect(indexHtml).toContain("الكراس-اليومي.pdf");
    expect(indexHtml).toContain("كراس-التنقيط-تقويم-وتقديرات");
    expect(indexHtml).toContain("كراس-التنقيط-كامل");
  });
});
