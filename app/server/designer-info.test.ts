import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("معلومات مصمم التطبيق", () => {
  it("تعرض بطاقة حول التطبيق الإصدار فقط دون بيانات المصمم", () => {
    const aboutSection = indexHtml.match(/حول التطبيق<\/p><p[^>]*>إصدار التطبيق [^<]+/)?.[0] || "";
    expect(aboutSection).toContain("إصدار التطبيق 1.6.111");
    expect(aboutSection).not.toContain("الأستاذ مسيكة محمد");
    expect(aboutSection).not.toContain("0663906526");
    expect(aboutSection).not.toContain("you@example.com");
  });
});
