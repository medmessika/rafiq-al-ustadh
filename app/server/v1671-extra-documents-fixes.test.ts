import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/extra-documents-core.js";
const core = (globalThis as any).TeacherAssistantExtraDocuments;
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

const data = {
  profile: { teacherName: "أستاذ تجريبي", schoolName: "ثانوية تجريبية", wilaya: "البيض", rank: "", inspectorName: "", stage: "high", subject: "المعلوماتية", schoolYear: "2026-2027" },
  groups: [{ id: 1, name: "أولى جذع مشترك علوم وتكنولوجيا 1", shortName: "1 ج م ع تك 1", level: "الأولى ثانوي" }],
  timetable: [
    { day: "sunday", start: "08:00", end: "09:00", groupId: 1, room: "قاعة 3" },
    { day: "sunday", start: "09:00", end: "10:00", groupId: 1, room: "" },
    { day: "monday", start: "10:00", end: "11:00", groupId: 1, room: "" },
  ],
  pausePeriods: [], extraDocuments: { councils: [], religious: [] },
};

describe("1.6.71 extra documents distortions fix", () => {
  it("titles and pills carry generous line-height, no vertical clipping styles", () => {
    for (const kind of ["cover", "timetable", "assessment", "holidays", "dailyBlank"]) {
      const out = core.buildDocument(kind, data, { color: true }).html;
      expect(out).toContain("line-height:1.9");
      expect(out).toContain("line-height:1.8");
    }
    expect(core.buildDocument("assessment", data, {}).html).toContain("1 . رزنامة التقويم البيداغوجي");
  });
  it("entered Arabic names are RLI-isolated in order, never LRI", () => {
    const cover = core.buildDocument("cover", data, {}).html;
    const tt = core.buildDocument("timetable", data, {}).html;
    for (const out of [cover, tt]) {
      expect(out).not.toContain("\u2066");
      expect(out).toContain("\u2067أستاذ تجريبي\u2069");
      expect(out).toContain("\u2067المعلوماتية\u2069");
    }
    expect(tt).toContain("\u20671 ج م ع تك 1\u2069");
  });
  it("timetable keeps the 09:00-10:00 column present but empty (1.6.84 correction)", () => {
    const tt = core.buildDocument("timetable", data, {}).html;
    expect(tt).toContain("09:00 - 10:00");
    expect(tt).toContain("08:00 - 09:00");
    expect(tt).toContain("10:00 - 11:00");
    const empty = core.buildDocument("timetable", { ...data, timetable: [] }, {}).html;
    expect(empty).toContain("09:00 - 10:00");
  });
  it("landscape pages fill the sheet with tall rows", () => {
    expect(core.buildDocument("timetable", data, {}).html).toContain("height:99px");
    expect(core.buildDocument("dailyBlank", data, {}).html).toContain("height:28px");
  });
  it("bumps version to 1.6.71 / 104", () => {
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
