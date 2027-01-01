import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const androidBuild = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");

describe("دعم لغات رفيق الأستاذ", () => {
  it("يربط محرك الترجمة بالواجهة ويحتفظ باللغة المختارة", () => {
    expect(indexHtml).toContain('<script src="/i18n.js"></script>');
    expect(indexHtml).toContain("language:'ar'");
    expect(indexHtml).toContain("saveApplicationLanguage");
    expect(indexHtml).toContain("persistSetting('language',code)");
    expect(indexHtml).toContain("ensureLanguagePanel");
  });

  it("يعرّف العربية والإنجليزية والفرنسية والإسبانية والألمانية والإيطالية", () => {
    for (const code of ["ar", "en", "fr", "es", "de", "it"]) {
      expect(i18n).toContain(`code: '${code}'`);
    }
    expect(i18n).toContain("Teacher's Companion");
    expect(i18n).toContain("Compagnon de l'enseignant");
    expect(i18n).toContain("Asistente del profesor");
    expect(i18n).toContain("Lehrerbegleiter");
    expect(i18n).toContain("Compagno dell’insegnante");
    expect(i18n).toContain("document.documentElement.dir = option.dir");
  });

  it("ينسخ ملف اللغة إلى حزمة Android المحلية", () => {
    expect(androidBuild).toContain('client", "i18n.js"');
    expect(androidBuild).toContain('outputDir, "i18n.js"');
    expect(androidBuild).toContain("src=\"/i18n.js\"");
    expect(androidBuild).toContain("src=\"./i18n.js\"");
  });
});
