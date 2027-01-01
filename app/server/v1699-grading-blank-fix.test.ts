import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

describe("1.6.101 grading blank-screen fix", () => {
  it("exposes averageIncomplete to the template (was missing from setup return in 1.6.101)", () => {
    // template calls it in grading + student card
    expect(html).toContain('v-if="averageIncomplete(activeGradeStudent)"');
    expect(html).toContain('v-if="averageIncomplete(student)"');
    // and setup must return it, otherwise Vue render throws and the screen is blank
    const ret = html.slice(html.lastIndexOf("return {guideQuery"));
    expect(ret.slice(0, ret.indexOf("};"))).toContain("averageIncomplete,");
  });

  it("every function called in the template is returned from setup", () => {
    const lines = html.split("\n");
    const tpl = lines.slice(470, 925).join("\n");
    const ret = html.slice(html.lastIndexOf("return {guideQuery"));
    const retBody = ret.slice(0, ret.indexOf("};"));
    const keys = new Set([...retBody.matchAll(/(?:^|[,{])\s*([A-Za-z_$][\w$]*)\s*(?=[,:}])/g)].map(m => m[1]));
    const calls = new Set([...tpl.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)].map(m => m[1]));
    const builtin = new Set(["if", "for", "String", "Number", "Boolean", "Math", "JSON", "Object", "Array", "Date", "parseInt", "parseFloat", "Excel", "calc", "min", "minmax", "repeat", "rgba", "var"]);
    const missing = [...calls].filter(c => !keys.has(c) && !builtin.has(c));
    expect(missing).toEqual([]);
  });

  it("ships as 1.6.101 / 132", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
