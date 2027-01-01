import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
const root = path.resolve(__dirname, "..");
const html = readFileSync(path.join(root, "client/index.html"), "utf8");
const gradle = readFileSync(path.join(root, "android/app/build.gradle"), "utf8");
describe("1.6.101 raw-template fix", () => {
  it("inline app script parses (stray async broke Vue mount in 1.6.100)", () => {
    const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
      .map((m) => m[1]).filter((c) => c.includes("createApp"));
    expect(scripts.length).toBe(1);
    expect(() => new Function(scripts[0])).not.toThrow();
    expect(html).toContain("async function exportDailyNotebookPdf");
    expect(html).not.toMatch(/async\s*\n\s*async function saveTrainingEntry/);
  });
  it("ships as 1.6.101 / 134", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
