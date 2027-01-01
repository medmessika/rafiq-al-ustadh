import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../client/i18n.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../../server/src/worker.js", import.meta.url), "utf8");
const readme = readFileSync(new URL("../../server/README_AR.md", import.meta.url), "utf8");

describe("server round deployed (1.6.85)", () => {
  it("points the one import server constant at the deployed Worker, no Manus path left", () => {
    expect(html).toContain("const IMPORT_SERVER_URL='https://rafiq-al-ustadh-import.medmessika.workers.dev';");
    expect(html).toContain("function importApiUrl(procedure)");
    expect(html).not.toContain("manus.space");
    for (const procedure of ["studentImport.analyze", "timetable.analyze", "progression.analyze"]) {
      expect(html).toContain(`importApiUrl('${procedure}')`);
    }
  });

  it("warns before sending any import file, in five languages", () => {
    expect(html).toContain("function confirmImportUpload()");
    expect(html.match(/confirmImportUpload\(\)/g)?.length).toBeGreaterThanOrEqual(5);
    expect(html).toContain("قد يُستعمل في الطبقة المجانية لتحسين منتجات Google");
    expect(html).toContain("الاستيراد من Excel والإدخال اليدوي يبقيان على هاتفك بلا إرسال");
    expect(html).toContain("قُصّر");
    expect(i18n).toContain("may be used to improve Google products");
    expect(i18n).toContain("améliorer les produits Google");
    expect(i18n).toContain("mejorar productos de Google");
    expect(i18n).toContain("Verbesserung von Google-Produkten");
    expect(i18n).toContain("migliorare i prodotti Google");
  });

  it("sends a stable anonymous device id for the daily limit", () => {
    expect(html).toContain("rafiq-import-device-id");
    expect(html).toContain("'X-Device-Id':importDeviceId()");
    expect(html).toContain('headers:importRequestHeaders()');
  });

  it("worker hides the key, limits files/devices, and falls back on quota", () => {
    expect(worker).toContain("env.GEMINI_API_KEY");
    expect(worker).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
    expect(worker).toContain("MAX_FILE_BYTES = 12 * 1024 * 1024");
    expect(worker).toContain("consumeDailyQuota");
    expect(worker).toContain("gemini-3.5-flash-lite");
    expect(worker).toContain("gemini-3.1-flash-lite");
    expect(worker).toContain("انتهت حصة التحليل المجانية لليوم");
    for (const route of ["studentImport.analyze", "timetable.analyze", "progression.analyze", "calendar.analyze"]) {
      expect(worker).toContain(`"${route}"`);
    }
    expect(readme).toContain("wrangler secret put GEMINI_API_KEY");
    expect(readme).toContain("IMPORT_SERVER_URL");
  });

  it("bumps the app version with the deployed server", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(readme).toContain("rafiq-al-ustadh-import.medmessika.workers.dev");
  });
});
