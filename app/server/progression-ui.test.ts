import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const appPath = new URL("../client/index.html", import.meta.url);

describe("واجهة التدرجات ودفتر النصوص", () => {
  it("تسمي المطبوعات وPDF بالاسم المعتمد", async () => {
    const html = await readFile(appPath, "utf8");
    expect(html).toContain("دفتر النصوص");
    expect(html).toContain("الكراس اليومي");
    expect(html).toContain("دفتر-النصوص.pdf");
    expect(html).toContain("الكراس-اليومي.pdf");
  });

  it("تحفظ التدرجات محلياً وتوفر مراجعة قبل الاعتماد وملء الدرس", async () => {
    const html = await readFile(appPath, "utf8");
    expect(html).toContain("progressions:'++id,subject,stage,level,track,schoolYear,createdAt'");
    expect(html).toContain("مراجعة قبل الحفظ");
    expect(html).toContain("settings.applyProgressionLesson");
    expect(html).toContain("confirmProgressionDraft");
  });
});
