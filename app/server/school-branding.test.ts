import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("شعار وختم المؤسسة", () => {
  it("يضيف حقول الصور إلى الملف المهني ويحفظها محلياً", () => {
    expect(indexHtml).toContain("schoolLogo:'',schoolStamp:''");
    expect(indexHtml).toContain("function compressSchoolBrand(file)");
    expect(indexHtml).toContain("async function saveSchoolBrand(kind,input)");
    expect(indexHtml).toContain("await persistSetting('profile',settings.profile)");
  });

  it("يوفر واجهة رفع ومعاينة وحذف للشعار والختم", () => {
    expect(indexHtml).toContain('data-school-brand-input="schoolLogo"');
    expect(indexHtml).toContain('data-school-brand-input="schoolStamp"');
    expect(indexHtml).toContain("رفع الشعار");
    expect(indexHtml).toContain("رفع الختم");
  });

  it("يضيف الصور المحفوظة إلى كراس النصوص وملخص التتبع PDF", () => {
    expect(indexHtml).toContain("function schoolBrandingPrintHtml()");
    expect(indexHtml).toContain("const lessonBranding=schoolBrandingPrintHtml()");
    expect(indexHtml).toContain("const trackingBranding=schoolBrandingPrintHtml()");
  });
});
