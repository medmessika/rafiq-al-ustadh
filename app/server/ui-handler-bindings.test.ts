import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/* انحدار 1.6.41: زرّا تصدير PDF للإحصاءات لم يفعلا شيئًا لأن
   exportStatisticsPdf كانت معرّفة داخل setup() وغير مُعادة منه،
   فلا يراها قالب Vue ويبتلع الخطأ في وحدة التحكم بصمت.
   هذا الاختبار يتحقق أن كل معالج في القالب مربوط فعليًا. */
describe("ui handler bindings", () => {
  it("returns every template event handler from setup()", () => {
    const html = fs.readFileSync(path.resolve(__dirname, "../client/index.html"), "utf8");
    const template = html.slice(0, html.indexOf("<script>\n    const { createApp") > 0
      ? html.indexOf("<script>\n    const { createApp")
      : html.indexOf("createApp({"));
    const handlers = new Set<string>();
    for (const match of template.matchAll(/@(?:click|change|input|submit|keydown|keyup|focus|blur)(?:\.[a-z]+)*="([A-Za-z_$][\w$]*)/g)) {
      handlers.add(match[1]);
    }
    expect(handlers.size).toBeGreaterThan(50);
    expect(handlers.has("exportStatisticsPdf")).toBe(true);

    const returnStart = html.lastIndexOf("return {");
    const returnBlock = html.slice(returnStart, html.indexOf("};", returnStart));
    const returned = new Set(
      returnBlock.replace(/^return \{/, "").split(",").map((part) => part.trim().split(":")[0].trim()).filter(Boolean),
    );
    // إعدادات مجمعة في كائن settings ومتغيرات قوالب محلية
    const allowed = new Set(["settings", "group", "student", "item", "archive", "sheet", "slot", "lesson", "plan", "doc", "toast"]);
    const missing = [...handlers].filter((name) => !returned.has(name) && !allowed.has(name) && !name.startsWith("settings"));
    expect(missing).toEqual([]);
    expect(returned.has("exportStatisticsPdf")).toBe(true);
  });
});
