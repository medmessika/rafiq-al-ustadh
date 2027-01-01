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
    { day: "sunday", start: "09:00", end: "10:00", groupId: 1, room: "قاعة سرية" },
    { day: "monday", start: "10:00", end: "11:00", groupId: 1, room: "" },
  ],
  pausePeriods: [], extraDocuments: { councils: [], religious: [] },
};

describe("1.6.84 extra documents page fill + 09:00 column", () => {
  it("09:00-10:00 column exists in chronological place and its cells stay empty even with a slot there", () => {
    const tt = core.buildDocument("timetable", data, {}).html;
    const i8 = tt.indexOf("08:00 - 09:00");
    const i9 = tt.indexOf("09:00 - 10:00");
    const i10 = tt.indexOf("10:00 - 11:00");
    expect(i8).toBeGreaterThan(-1);
    expect(i9).toBeGreaterThan(i8);
    expect(i10).toBeGreaterThan(i9);
    // حصة 09:00-10:00 لا تظهر في المطبوع (لا قسمها ولا قاعتها في ذلك العمود)، وبقية الحصص ظاهرة
    expect(tt).not.toContain("قاعة سرية");
    expect(tt).toContain("قاعة 3");
    expect((tt.match(/1 ج م ع تك 1/g) || []).length).toBe(2);
    // موجود حتى دون أي حصص، وحتى لو كانت الحصص بعد الظهر فقط
    expect(core.buildDocument("timetable", { ...data, timetable: [] }, {}).html).toContain("09:00 - 10:00");
    const afternoon = core.buildDocument("timetable", {
      ...data,
      timetable: [{ day: "tuesday", start: "14:30", end: "15:30", groupId: 1, room: "" }],
    }, {}).html;
    expect(afternoon.indexOf("09:00 - 10:00")).toBeLessThan(afternoon.indexOf("14:30 - 15:30"));
  });

  it("all five documents use full-page aspect and tight padding", () => {
    for (const kind of ["cover", "assessment", "holidays"]) {
      const out = core.buildDocument(kind, data, {}).html;
      expect(out).toContain("min-height:1136px");
      expect(out).toContain("padding:16px 20px 24px");
    }
    for (const kind of ["timetable", "dailyBlank"]) {
      const out = core.buildDocument(kind, data, {}).html;
      expect(out).toContain("min-height:785px");
      expect(out).toContain("padding:16px 20px 24px");
    }
    // محتوى أكبر: صفوف أطول وخطوط كتابة مضبوطة على ملء الصفحة الأفقية
    expect(core.buildDocument("cover", data, {}).html).toContain("height:54px");
    expect(core.buildDocument("timetable", data, {}).html).toContain("height:99px");
    expect(core.buildDocument("assessment", data, {}).html).toContain("height:45px");
    expect(core.buildDocument("dailyBlank", data, {}).html).toContain("height:28px");
  });

  it("extra documents print with 4mm margin and no capture-area padding, other prints unchanged", () => {
    expect(html).toContain("{margin:4,areaPadding:'0px'}");
    expect(html).toContain("margin=options.margin??10");
    expect(html).toContain("area.style.padding=''");
  });

  it("no return of 1.6.70 distortions: RLI names and generous line-height remain", () => {
    for (const kind of ["cover", "timetable", "assessment", "holidays", "dailyBlank"]) {
      const out = core.buildDocument(kind, data, {}).html;
      expect(out).not.toContain("\u2066");
      expect(out).toContain("line-height:1.9");
      expect(out).toContain("line-height:1.8");
    }
    expect(core.buildDocument("cover", data, {}).html).toContain("\u2067أستاذ تجريبي\u2069");
  });

  it("bumps version to 1.6.84 / 105", () => {
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
