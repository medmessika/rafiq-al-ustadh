import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const plugin = readFileSync(resolve(process.cwd(), "android/app/src/main/java/dz/messika/teacherassistant/latest/DocumentViewerPlugin.java"), "utf8");
const manifest = readFileSync(resolve(process.cwd(), "android/app/src/main/AndroidManifest.xml"), "utf8");

describe("1.6.65 original document display", () => {
  it("Word opens as the original document in the phone Office app", () => {
    expect(html).toContain('@click="openOriginalLessonDocument">فتح الوثيقة الأصلية</button>');
    expect(html).toContain("plugin.openExternal({base64:");
    expect(html).toContain("await openOriginalLessonDocument();");
    expect(html).toContain("'application/msword'");
    expect(html).toContain("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(plugin).toContain("public void openExternal(PluginCall call)");
    expect(plugin).toContain("Intent.ACTION_VIEW");
    expect(plugin).toContain("FileProvider.getUriForFile");
    expect(plugin).toContain('getPackageName() + ".fileprovider"');
    expect(plugin).toContain("FLAG_GRANT_READ_URI_PERMISSION");
    expect(manifest).toContain("androidx.core.content.FileProvider");
  });

  it("PDF still displays inside the app as it is", () => {
    expect(html).toContain("plugin.openPdf({base64:");
    expect(html).toContain("lessonDocumentViewer.pageImage");
    expect(plugin).toContain("PdfRenderer");
    expect(plugin).toContain("public synchronized void openPdf(PluginCall call)");
  });

  it("extracted text stays secondary and folded for Word", () => {
    const wordPart = html.slice(html.indexOf("lessonDocumentViewer.isWord"), html.indexOf("lessonDocumentViewer.pageImage"));
    expect(wordPart).toContain("<details");
    expect(wordPart).toContain("النص المستخرج (قراءة سريعة)");
    expect(wordPart.indexOf("فتح الوثيقة الأصلية")).toBeLessThan(wordPart.indexOf("النص المستخرج (قراءة سريعة)"));
    expect(html).not.toContain("صيغة Word القديمة DOC لا تُعرض نصيًا");
  });

  it("missing Office app gives a clear Arabic message, phrases translated, version bumped", () => {
    expect(plugin).toContain("ActivityNotFoundException");
    expect(plugin).toContain("لا يوجد على هاتفك تطبيق يفتح ملفات Word");
    expect(html).toContain("لا يوجد على هاتفك تطبيق يفتح ملفات Word");
    expect(i18n).toContain('"فتح الوثيقة الأصلية", "Open original document"');
    expect(i18n).toContain('"النص المستخرج (قراءة سريعة)", "Extracted text (quick read)"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
