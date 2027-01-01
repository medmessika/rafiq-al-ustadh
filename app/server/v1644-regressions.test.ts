import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("1.6.44 targeted regressions", () => {
  it("exports the gradebook direct-vector without double-reversing Arabic (1.6.47)", () => {
    expect(indexHtml).toContain("const pages=gradebookPdfDirectData({blank});");
    expect(indexHtml).toContain("return await renderGradebookPdfDirect(pages,filename,testOptions?.download!==false,{manual:blank});");
    expect(indexHtml).toContain("pdf.setR2L(false);");
    expect(indexHtml).not.toContain("pdf.setR2L(settings.language==='ar')");
  });
  it("keeps blank manual gradebook cells empty and labels the manual book", () => {
    expect(indexHtml).toContain("options.blank?'':'—'");
    expect(indexHtml).toContain("كراس التنقيط اليدوي");
  });
});

describe("1.6.44 app lock and statistics page margins", () => {
  const report = readFileSync(resolve(process.cwd(), "client/statistics-report.js"), "utf8");
  it("wires PIN lock overlay, settings and relock after absence", () => {
    expect(indexHtml).toContain('src="/app-lock-core.js"');
    expect(indexHtml).toContain('v-else-if="appLocked"');
    expect(indexHtml).toContain('@click="enableAppLock"');
    expect(indexHtml).toContain('@click="changeAppLock"');
    expect(indexHtml).toContain('@click="disableAppLock"');
    expect(indexHtml).toContain("visibilitychange");
    expect(indexHtml).toContain("if(isAppLockEnabled())appLocked.value=true");
  });
  it("uses tighter statistics page margins and reduced decoration", () => {
    expect(report).toContain("padding:20px 24px 54px");
    expect(report).toContain("bottom:14px;right:24px;left:24px");
    expect(report).not.toContain("padding:32px 40px");
  });
  it("translates statistics report pages and follows language direction", () => {
    expect(indexHtml).toContain("window.teacherAssistantI18n?.translateRoot?.(area);");
    expect(report).toContain("direction:inherit");
  });
});
