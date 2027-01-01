import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../client/i18n.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../../server/src/worker.js", import.meta.url), "utf8");

describe("import analysis timeout and distinct errors (1.6.101)", () => {
  it("worker times out each Gemini call and falls back fast", () => {
    expect(worker).toContain("DEFAULT_GEMINI_TIMEOUT_MS = 50000");
    expect(worker).toContain("new AbortController()");
    expect(worker).toContain("thinkingLevel");
    expect(worker).toContain("describeGeminiFailure");
    expect(worker).toContain("خدمة التحليل بطيئة الآن ولم ترد في الوقت المحدد");
    expect(worker).toContain("رفضت خدمة التحليل هذا الطلب");
    expect(worker).toContain("خطأ مؤقت في خدمة التحليل");
    expect(worker).toContain("رمز الخدمة:");
    expect(worker).not.toContain("تأكد من وضوحه واتصال الإنترنت");
  });

  it("app infers mime from extension and shows progress with cancel", () => {
    expect(html).toContain("function importMimeFromFile(file)");
    expect(html).toContain("application/octet-stream");
    expect(html).toContain("async function fetchImportAnalysis(url,payload,label)");
    expect(html.match(/fetchImportAnalysis\(/g)?.length).toBeGreaterThanOrEqual(5);
    expect(html).toContain("importProgress.seconds");
    expect(html).toContain("cancelImportAnalysis");
    expect(html).toContain("أُلغي التحليل.");
    expect(html).not.toContain("تأكد من وضوحها واتصال الإنترنت");
    expect(i18n).toContain("Cancel analysis");
    expect(i18n).toContain("Annuler l");
    expect(i18n).toContain("Cancelar el análisis");
    expect(i18n).toContain("Analyse abbrechen");
    expect(i18n).toContain("Annulla analisi");
  });

  it("bumps the app version", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
