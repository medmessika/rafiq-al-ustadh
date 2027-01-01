import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = process.cwd();
const indexHtml = readFileSync(resolve(projectRoot, "client/index.html"), "utf8");
const capacitorConfig = readFileSync(resolve(projectRoot, "capacitor.config.ts"), "utf8");
const androidStrings = readFileSync(resolve(projectRoot, "android/app/src/main/res/values/strings.xml"), "utf8");

describe("هوية التطبيق", () => {
  it("تعرض اسم رفيق الأستاذ فقط في هوية الويب وAndroid", () => {
    expect(indexHtml).toContain("<title>رفيق الأستاذ</title>");
    expect(indexHtml).toContain('class="font-black text-xl">رفيق الأستاذ</div>');
    expect(indexHtml).toContain('class="font-black text-lg">رفيق الأستاذ</div>');
    expect(indexHtml).not.toContain("Teacher Assistant</title>");
    expect(indexHtml).not.toContain(">TEACHER ASSISTANT<");
    expect(capacitorConfig).toContain('appName: "رفيق الأستاذ"');
    expect(androidStrings).toContain('<string name="app_name">رفيق الأستاذ</string>');
    expect(androidStrings).toContain('<string name="title_activity_main">رفيق الأستاذ</string>');
  });
});
