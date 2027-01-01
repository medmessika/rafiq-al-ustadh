import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/silent-fixes-core.js";
const core = (globalThis as any).TeacherAssistantSilentFixes;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");

describe("1.6.84 round A silent fixes", () => {
  it("1: data check finds duplicates, orphans, duplicate reg ids and gaps", () => {
    const students = [
      { id: 1, name: "أحمد بن يوسف", groupId: 1, gender: "ذكر", birthDate: "2008-01-01", regId: "R1" },
      { id: 2, name: "احمد بن يوسف", groupId: 1, gender: "", birthDate: "", regId: "R1" },
      { id: 3, name: "سارة علي", groupId: 99, gender: "أنثى", birthDate: "2008-02-02", regId: "" },
      { id: 4, name: "سارة علي", groupId: 1, gender: "أنثى", birthDate: "2008-02-02", regId: "R4" },
    ];
    const check = core.studentDataCheck(students, [{ id: 1 }]);
    expect(check.duplicates).toHaveLength(1);
    expect(check.duplicates[0].map((s: any) => s.id)).toEqual([1, 2]);
    expect(check.duplicateRegIds).toHaveLength(1);
    expect(check.orphans.map((s: any) => s.id)).toEqual([3]);
    expect(check.missing.gender.map((s: any) => s.id)).toEqual([2]);
    expect(check.missing.regId.map((s: any) => s.id)).toEqual([3]);
  });

  it("1: merge fills blanks without overwriting marks; deletion impact counts records", () => {
    const merged = core.mergeStudentRecords(
      { id: 1, name: "أحمد", groupId: 1, gender: "", regId: "", testScore: 12, examScore: null },
      { id: 2, name: "احمد", groupId: 1, gender: "ذكر", regId: "R9", testScore: 5, examScore: 14 },
    );
    expect(merged).toMatchObject({ id: 1, name: "أحمد", gender: "ذكر", regId: "R9", testScore: 12, examScore: 14 });
    const impact = core.deletionImpact(
      { id: 1, testScore: 12, examScore: null, practicalScore: 0 },
      [{ studentId: 1 }, { studentId: 1 }, { studentId: 2 }],
      [{ studentId: "1" }],
    );
    expect(impact).toEqual({ logs: 2, notes: 1, marks: 2 });
    expect(html).toContain("offerUndo('تم حذف التلميذ.','تراجع'");
    expect(html).toContain("لا يمكن حذف قسم فيه");
    expect(html).toContain("فحص البيانات: مكررون ويتامى ونواقص");
    expect(html).toContain("mergeDuplicateStudents(pair)");
  });

  it("5: clock normalization and overlap conflict (not just same start)", () => {
    expect(core.normalizeClock("8:00")).toBe("08:00");
    expect(core.normalizeClock("٨:٣٠")).toBe("08:30");
    expect(core.normalizeClock("25:00")).toBe("");
    const slots = [{ id: 1, day: "sunday", start: "08:00", end: "10:00", groupId: 1 }];
    expect(core.findSlotConflict(slots, { day: "sunday", start: "9:00", end: "10:00" }, null)?.id).toBe(1);
    expect(core.findSlotConflict(slots, { day: "sunday", start: "10:00", end: "11:00" }, null)).toBeNull();
    expect(core.findSlotConflict(slots, { day: "monday", start: "08:00", end: "09:00" }, null)).toBeNull();
    expect(core.findSlotConflict(slots, { day: "sunday", start: "08:00", end: "10:00" }, 1)).toBeNull();
  });

  it("5: next upcoming slot is nearest across days and skips paused dates", () => {
    // الثلاثاء 2026-12-29 12:00 — حصة الأربعاء 08:00 أقرب من الخميس 08:00
    const now = new Date(2026, 11, 29, 12, 0);
    const slots = [
      { id: 1, day: "thursday", start: "08:00", end: "09:00", groupId: 1 },
      { id: 2, day: "wednesday", start: "08:00", end: "09:00", groupId: 2 },
      { id: 3, day: "tuesday", start: "08:00", end: "09:00", groupId: 3 },
    ];
    expect(core.nextUpcomingSlot(slots, now, () => false).slot.id).toBe(2);
    // الأربعاء داخل اختبارات: تُتخطى إلى الخميس
    const paused = (iso: string) => iso === "2026-12-30";
    expect(core.nextUpcomingSlot(slots, now, paused).slot.id).toBe(1);
    // كل الأيام موقوفة أسبوعين ثم تعود: يجدها بعد الفترة
    const found = core.nextUpcomingSlot(slots, now, (iso: string) => iso <= "2027-01-12");
    expect(found.dateISO).toBe("2027-01-13");
    expect(html).toContain("scheduleTimetableNotifications(true).catch");
    expect(html).toContain("تم حذف الحصة وإلغاء تنبيهاتها.");
    expect(html).toContain("slotCovering(day.key,row.start)");
    expect(html).toContain("if(notificationsPausedAt(at)) return null");
  });

  it("11: draw cycle announces new round and never repeats last pick across the boundary", () => {
    const pool = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const mid = core.drawPick(pool, [1], 1, 0);
    expect(mid.newCycle).toBe(false);
    expect(mid.picked.id).toBe(2);
    expect(mid.chosenCount).toBe(2);
    const boundary = core.drawPick(pool, [1, 2, 3], 3, 0);
    expect(boundary.newCycle).toBe(true);
    expect(boundary.picked.id).not.toBe(3);
    expect(boundary.history).toEqual([boundary.picked.id]);
    expect(boundary.chosenCount).toBe(1);
    const single = core.drawPick([{ id: 7 }], [7], 7, 0);
    expect(single.newCycle).toBe(true);
    expect(single.picked.id).toBe(7);
    expect(html).toContain("شارك الجميع، بدأت جولة جديدة.");
    expect(html).toContain("drawAbsentIds");
    expect(html).toContain("اختير {{ drawProgress.chosen }} من {{ drawProgress.total }}");
    // 1.6.84: المزامنة مع قسم التتبع باقية، مع تصفير الجولة عند تبدّل القسم
    expect(html).toContain("if(trackingGroupId.value&&String(drawGroupId.value)!==String(trackingGroupId.value)){drawGroupId.value=trackingGroupId.value;resetDrawState();}");
  });

  it("11: balanced split balances gender and results deterministically", () => {
    const students = [
      { id: 1, name: "أ", gender: "ذكر" }, { id: 2, name: "ب", gender: "ذكر" },
      { id: 3, name: "ج", gender: "ذكر" }, { id: 4, name: "د", gender: "ذكر" },
      { id: 5, name: "ه", gender: "أنثى" }, { id: 6, name: "و", gender: "أنثى" },
      { id: 7, name: "ز", gender: "أنثى" }, { id: 8, name: "ح", gender: "أنثى" },
    ];
    const grades: Record<number, number> = { 1: 18, 2: 16, 3: 10, 4: 8, 5: 17, 6: 15, 7: 9, 8: 7 };
    const [first, second] = core.balancedSplit(students, (s: any) => grades[s.id]);
    expect(first).toHaveLength(4);
    expect(second).toHaveLength(4);
    const sum = (list: any[]) => list.reduce((t, s) => t + grades[s.id], 0);
    expect(Math.abs(sum(first) - sum(second))).toBeLessThanOrEqual(2);
    const males = (list: any[]) => list.filter((s) => s.gender === "ذكر").length;
    expect(males(first)).toBe(2);
    expect(males(second)).toBe(2);
    const again = core.balancedSplit(students, (s: any) => grades[s.id]);
    expect(again[0].map((s: any) => s.id)).toEqual(first.map((s: any) => s.id));
  });

  it("version, wiring and translations", () => {
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(html).toContain("silent-fixes-core.js");
    expect(buildScript).toContain("silent-fixes-core.js");
    for (const phrase of ["فحص البيانات: مكررون ويتامى ونواقص", "شارك الجميع، بدأت جولة جديدة.", "الفوج 1", "تم حذف الحصة وإلغاء تنبيهاتها."]) {
      expect(i18n).toContain(phrase);
    }
  });
});
