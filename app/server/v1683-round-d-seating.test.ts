import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error وحدة جافاسكربت نقية بلا أنواع
import "../client/seating-core.js";
// @ts-expect-error وحدة جافاسكربت نقية بلا أنواع
import "../client/silent-fixes-core.js";
// @ts-expect-error وحدة جافاسكربت نقية بلا أنواع
import "../client/backup-core.js";

const html = readFileSync("client/index.html", "utf8");
const i18n = readFileSync("client/i18n.js", "utf8");
const gradle = readFileSync("android/app/build.gradle", "utf8");
const core = (globalThis as any).TeacherAssistantSeating;
const silent = (globalThis as any).TeacherAssistantSilentFixes;
const backup = (globalThis as any).TeacherAssistantBackup;

const roster = (n: number, males = Math.ceil(n / 2)) =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `تلميذ ${String(i + 1).padStart(2, "0")}`,
    gender: i < males ? "ذكر" : "أنثى",
    score: 20 - (i % 10),
  }));
const opts = { gradeOf: (s: any) => s.score, balancedSplit: silent.balancedSplit };

describe("1.6.84 الجولة د: مخطط الجلوس", () => {
  it("8: الحفظ لكل قسم داخل الإعدادات والنسخ الاحتياطي، والاسترجاع كما هو", () => {
    expect(html).toContain("seatingPlans:{}");
    expect(html).toContain("persistSetting('seatingPlans',settings.seatingPlans)");
    expect(html).toContain("normalizeAll(settings.seatingPlans");
    expect(html).toContain("if(key==='seating')loadSeatingForGroup();");
    // settings مخزن يُستبدل كاملًا عند الاستعادة فيدخل المخطط النسخ
    expect(backup.REPLACE_STORES).toContain("settings");
    const saved = core.normalizeSaved({ roomType: "lab", pcCount: 12, split: "mixed", pinned: [3], disabledLab: [1] });
    expect(saved.roomType).toBe("lab");
    expect(saved.pcCount).toBe(12);
    expect(core.normalizeSaved(null, { roomType: "lab" }).roomType).toBe("lab");
    expect(core.normalizeSaved({ pcCount: 99 }).pcCount).toBe(30);
  });

  it("8: التوزيع المحفوظ يُسترجع، والجدد في الفائضين دون مسح المخطط", () => {
    const students = roster(10);
    const saved = core.normalizeSaved({ roomType: "lab", pcCount: 15, seed: 5 });
    const first = core.buildPlans(students, saved, opts).plans;
    const stored = { ...saved, ...core.plansToSaved(first) };
    const again = core.buildPlans(students, stored, opts).plans;
    expect(again[0].desks.map((d: any[]) => d.map((s) => s.id)))
      .toEqual(first[0].desks.map((d: any[]) => d.map((s) => s.id)));
    const withNew = [...students, { id: 99, name: "جديد", gender: "ذكر", score: 10 }];
    const reconciled = core.buildPlans(withNew, stored, opts).plans[0];
    expect(reconciled.overflow.map((s: any) => s.id)).toContain(99);
    expect(reconciled.desks.flat()).toHaveLength(10);
    const removed = core.buildPlans(students.slice(1), stored, opts).plans[0];
    expect(removed.desks.flat().map((s: any) => s.id)).not.toContain(1);
  });

  it("9: تبديل بنقرتين وتثبيت لا يتحرك عند إعادة التوزيع وتعطيل ينقل للفائضين", () => {
    const students = roster(12);
    const saved = core.normalizeSaved({ roomType: "standard", tableCount: 15, seed: 7 });
    const plans = core.buildPlans(students, saved, opts).plans;
    const stored = { ...saved, ...core.plansToSaved(plans) };
    const a = plans[0].desks[0][0].id, b = plans[0].desks[1][0].id;
    const swapped = core.swapStudents(stored, a, b);
    expect(swapped.desksByPlan.full[0]).toContain(b);
    expect(swapped.desksByPlan.full[1]).toContain(a);
    const pinned = core.togglePinned(stored, a);
    expect(pinned.pinned).toContain(a);
    const redistributed = core.buildPlans(students,
      { ...pinned, seed: 999 }, { ...opts, redistribute: true }).plans[0];
    // المثبّت يبقى في طاولته الأصلية (المكتب 0) رغم بذرة جديدة
    expect(redistributed.desks[0].map((s: any) => s.id)).toContain(a);
    const disabled = core.toggleDisabled(stored, "full", 0);
    expect(disabled.disabledStandard).toContain(0);
    expect(disabled.desksByPlan.full[0]).toEqual([]);
    expect(disabled.overflowByPlan.full.length).toBeGreaterThan(0);
    const view = core.buildPlans(students, disabled, opts).plans[0];
    expect(view.desks[0]).toEqual([]);
    expect(view.overflow.length).toBeGreaterThan(0);
    expect(html).toContain("seatingStudentTap(student)");
    expect(html).toContain("seatingTogglePin(student)");
    expect(html).toContain("seatingToggleDisabled(plan,index)");
    expect(html).toContain("الفائضون عن الأماكن");
    expect(html).toContain('v-model="seatingRoomType"');
  });

  it("10: مختلطان متوازنان بالجنس والنتائج، وشروط المخبر كما كانت", () => {
    const students = roster(40, 20);
    const mixed = core.buildPlans(students,
      core.normalizeSaved({ roomType: "lab", pcCount: 15, split: "mixed", seed: 3 }), opts).plans;
    expect(mixed).toHaveLength(2);
    for (const plan of mixed) {
      expect(Math.abs(plan.maleCount - plan.femaleCount)).toBeLessThanOrEqual(1);
      const avg = plan.students.reduce((t: number, s: any) => t + s.score, 0) / plan.students.length;
      expect(avg).toBeGreaterThan(13);
      expect(avg).toBeLessThan(17);
    }
    // مخبر: فردي على كل جهاز أولًا ثم ثنائيات من الجنس نفسه
    const lab = core.buildPlans(roster(20, 10),
      core.normalizeSaved({ roomType: "lab", pcCount: 15, seed: 4 }), opts).plans[0];
    expect(lab.desks.filter((d: any[]) => d.length === 2)).toHaveLength(5);
    for (const desk of lab.desks) {
      if (desk.length === 2) expect(core.normalizedGender(desk[0])).toBe(core.normalizedGender(desk[1]));
    }
    expect(lab.overflow).toHaveLength(0);
    const crowded = core.buildPlans(roster(46),
      core.normalizeSaved({ roomType: "lab", pcCount: 15, seed: 4 }), opts).plans[0];
    expect(crowded.overflow).toHaveLength(46 - 30);
  });

  it("10: أبجدي وخلط أزواج القاعة واستبعاد غائبي اليوم دون مس التتبع", () => {
    const students = roster(12);
    const alpha = core.buildPlans(students,
      core.normalizeSaved({ roomType: "standard", tableCount: 15, orderMode: "alpha", seed: 1 }), opts).plans[0];
    const firstNames = alpha.desks.filter((d: any[]) => d.length).map((d: any[]) => d[0].name);
    expect(firstNames).toEqual([...firstNames].sort((x, y) => x.localeCompare(y, "ar")));
    const absent = core.buildPlans(students,
      core.normalizeSaved({ roomType: "standard", tableCount: 15, excludeAbsent: true, seed: 1 }),
      { ...opts, absentIds: [1, 2] });
    expect(absent.excludedAbsent.map((s: any) => s.id)).toEqual([1, 2]);
    expect(absent.plans[0].desks.flat().map((s: any) => s.id)).not.toContain(1);
    expect(html).toContain("drawAbsentIds()");
    expect(html).toContain("استبعاد غائبي اليوم");
    expect(html).toContain("student.photoDataUrl");
  });

  it("الربط والإصدار والترجمات", () => {
    expect(html).toContain('<script src="/seating-core.js"></script>');
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    for (const phrase of ["ترتيب التوزيع", "استبعاد غائبي اليوم", "جهاز معطّل", "طاولة معطلة", "تثبيت في مكانه"]) {
      expect(i18n).toContain(phrase);
    }
    // لا إسناد حالة داخل computed (انحدار 1.6.73)
    expect(html).not.toContain("seatingExcludedAbsent.value=result.excludedAbsent");
  });
});
