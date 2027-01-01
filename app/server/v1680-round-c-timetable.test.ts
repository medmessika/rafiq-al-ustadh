import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/silent-fixes-core.js";

const core = (globalThis as any).TeacherAssistantSilentFixes;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

// 2026-12-27 is a Sunday, 2026-12-26 a Saturday.
const slots = [
  { id: 1, day: "sunday", start: "08:00", end: "10:00", groupId: 2, room: "مخبر 1" },
  { id: 2, day: "sunday", start: "10:00", end: "11:00", groupId: 3, type: "test", team: "team1", subject: "الرياضيات", roomType: "standard" },
  { id: 3, day: "saturday", start: "09:00", end: "10:00", groupId: 2 },
];

describe("1.6.84 registration column removed from student list exports", () => {
  it("PDF columns have no regId and name takes its width, total 202mm", () => {
    const start = html.indexOf("async function exportStudentsPdf()");
    const fn = html.slice(start, html.indexOf("async function downloadStudentImportTemplate", start));
    expect(fn).not.toContain("regId");
    expect(fn).toContain("{key:'name',label:'الاسم واللقب',width:68}");
    const widths = [...fn.matchAll(/width:(\d+)\}/g)].map((m) => Number(m[1]));
    expect(widths.reduce((a, b) => a + b, 0)).toBe(202);
  });
  it("Excel list drops regId too, import template keeps it", () => {
    const start = html.indexOf("async function exportStudentsExcel()");
    const fn = html.slice(start, html.indexOf("async function exportStudentsPdf", start));
    expect(fn).not.toContain("regId");
    expect(html).toContain("['اللقب','الاسم','رقم التسجيل'");
  });
});

describe("1.6.84 round C: slot type, team, subject, room", () => {
  it("old slots get safe defaults, summary and lesson type", () => {
    const old = core.normalizeSlot(slots[0]);
    expect(old.type).toBe("theory");
    expect(old.team).toBe("full");
    expect(old.roomType).toBe("lab");
    expect(core.slotSummary(slots[1])).toContain("فرض");
    expect(core.slotSummary(slots[1])).toContain("الفوج 1");
    expect(core.lessonTypeForSlot({ type: "practical" })).toBe("practical");
    expect(core.lessonTypeForSlot({ type: "test" })).toBe("assessment");
    expect(core.lessonTypeForSlot({})).toBe("theory");
  });
  it("Saturday exists in the grid and import card is folded", () => {
    expect(html).toContain("{key:'saturday',label:'السبت'}");
    expect(html).toContain("timetable-grid");
    expect(html).toContain('<details class="g-card p-5 md:p-6"><summary class="cursor-pointer font-black text-lg">استيراد جدول التوقيت من صورة</summary>');
  });
  it("weekly hours per group", () => {
    expect(core.weeklyHoursByGroup(slots)).toEqual({ "2": 3, "3": 1 });
  });
});

describe("1.6.84 round C: one-day exceptions and teacher week", () => {
  it("cancel, swap, makeup and guard apply only on their date", () => {
    const exc = [
      { id: "a", dateISO: "2026-12-27", kind: "cancel", slotId: 1 },
      { id: "b", dateISO: "2026-12-27", kind: "swap", slotId: 2, groupId: 4, start: "13:00", end: "14:00", type: "practical", team: "team2" },
      { id: "c", dateISO: "2026-12-27", kind: "makeup", groupId: 2, start: "15:00", end: "16:00" },
      { id: "d", dateISO: "2026-12-27", kind: "guard", start: "11:00", end: "12:00" },
    ];
    const eff = core.effectiveSlotsForDate(slots, exc, "2026-12-27");
    expect(eff.map((s: any) => s.start)).toEqual(["11:00", "13:00", "15:00"]);
    expect(eff[0].type).toBe("guard");
    expect(eff[1].groupId).toBe(4);
    expect(eff[1].team).toBe("team2");
    // fixed timetable untouched the following Sunday
    expect(core.effectiveSlotsForDate(slots, exc, "2027-01-03").map((s: any) => s.id)).toEqual([1, 2]);
  });
  it("next/current effective slot respect exceptions and pauses", () => {
    const exc = [{ id: "a", dateISO: "2026-12-27", kind: "cancel", slotId: 1 }];
    const found = core.nextEffectiveSlot(slots, exc, new Date(2026, 11, 27, 7, 0), () => false);
    expect(found.slot.id).toBe(2);
    expect(found.dateISO).toBe("2026-12-27");
    expect(core.currentEffectiveSlot(slots, exc, new Date(2026, 11, 27, 8, 30))).toBeNull();
    expect(core.currentEffectiveSlot(slots, [], new Date(2026, 11, 27, 8, 30)).id).toBe(1);
    const paused = core.nextEffectiveSlot(slots, [], new Date(2026, 11, 27, 7, 0), (iso: string) => iso === "2026-12-27");
    expect(paused.dateISO).toBe("2027-01-02");
    expect(core.countdownLabel(90)).toContain("1 ساعة");
  });
  it("notifications schedule from effective slots, UI wired, translations, version", () => {
    expect(html).toContain("effectiveSlotsForDate(timetable.value,settings.timetableExceptions,iso)");
    expect(html).toContain("core.slotSummary(row)");
    expect(html).toContain("ملخص اليوم");
    expect(html).toContain("saveTimetableException");
    expect(html).toContain("lessonTypeForSlot(slot)");
    for (const phrase of ["ملخص اليوم", "استثناء مؤقت ليوم محدد", "حفظ الاستثناء", "تطبيقي مخبر", "السبت"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(gradle).toContain("versionCode 144");
  });
});
