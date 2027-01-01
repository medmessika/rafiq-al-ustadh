import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error وحدة جافاسكربت نقية بلا أنواع
import "../client/random-draw-core.js";
// @ts-expect-error وحدة جافاسكربت نقية بلا أنواع
import "../client/silent-fixes-core.js";

const html = readFileSync("client/index.html", "utf8");
const i18n = readFileSync("client/i18n.js", "utf8");
const gradle = readFileSync("android/app/build.gradle", "utf8");
const buildWeb = readFileSync("scripts/build-android-web.mjs", "utf8");
const core = (globalThis as any).TeacherAssistantRandomDraw;
const silent = (globalThis as any).TeacherAssistantSilentFixes;

const roster = (n: number, males = Math.ceil(n / 2)) =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `تلميذ ${String(i + 1).padStart(2, "0")}`,
    gender: i < males ? "ذكر" : "أنثى",
    score: 20 - (i % 10),
  }));

describe("1.6.84 الجولة هـ: السحب العشوائي", () => {
  it("12: أزرار بعد الاختيار وسجل بأسماء وحذف واحد يعيد للاحتمال", () => {
    for (const label of ["سجّل مشاركة", "تخطَّ", "التالي", "سجل مختاري هذه الجولة", "مسح سجل الاختيارات"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("@click=\"recordDrawParticipation\"");
    expect(html).toContain("@click=\"skipDrawCurrent\"");
    expect(html).toContain("@click=\"removeDrawHistoryOne(st)\"");
    expect(core.removeFromHistory([1, 2, 3], 2)).toEqual([1, 3]);
    expect(core.removeFromHistory(["1", 2], 1)).toEqual([2]);
  });

  it("12: تسجيل المشاركة يستدعي إجراء التتبع القائم نفسه دون تغيير منطق التتبع", () => {
    // الاستدعاء الوحيد من القرعة إلى التتبع هو إجراء المشاركة القائم
    expect(html).toContain("await addAction(student,'participation')");
    // منطق التتبع كما كان: حفظ السجل بأثر نقاط الإجراء وقت التسجيل
    expect(html).toContain(
      "saveRecord('behaviorLogs',{studentId:student.id,groupId:student.groupId,type,dateISO:trackingDate.value,subjectKey:activeSubjectKey()",
    );
    expect(html).toContain("if(type!=='absence'&&isStudentAbsentForTracking(student))");
    // التراجع الفوري يحذف السجل المنشأ نفسه
    expect(html).toContain("removeRecord('behaviorLogs',last.logId)");
    expect(html).toContain("تراجع عن تسجيل مشاركة");
    // فتح القرعة يزامن القسم مع التتبع وتاريخ الحصة اليوم (جولة أ محفوظة)
    expect(html).toContain("trackingDate.value=todayISO()");
    expect(html).toContain("drawGroupId.value=trackingGroupId.value");
  });

  it("إصلاحات الجولة أ باقية: إعلان الدورة والغياب والفوج والعدّاد", () => {
    expect(html).toContain("شارك الجميع، بدأت جولة جديدة.");
    expect(html).toContain("غائبو اليوم مستبعدون");
    expect(html).toContain("drawAbsentIds()");
    expect(html).toContain("balancedSplit(pool,st=>balanceGrade(st))[drawTeam.value-1]");
    expect(html).toContain("drawProgress.chosen");
    // الافتراضي هو سحب الجولة أ العادل نفسه، والأقل مشاركة خيار فقط
    expect(html).toContain("drawLeastFirst.value&&fair?fair.drawPickFair");
    expect(html).toContain("silentFixesCore()?.drawPick(pool,drawHistory.value,drawCurrent.value?.id)");
    expect(html).toContain("const drawLeastFirst = ref(false)");
    const pool = roster(3);
    expect(silent.drawPick(pool, [1, 2, 3], 3, 0).newCycle).toBe(true);
  });

  it("13: الأقل مشاركة أولًا من سجلات المشاركة القائمة، عشوائي بينهم", () => {
    const logs = [
      { studentId: 1, type: "participation" },
      { studentId: 1, type: "participation" },
      { studentId: 2, type: "participation" },
      { studentId: 3, type: "participation", justified: true },
      { studentId: 3, type: "absence" },
    ];
    const counts = core.participationCounts(logs);
    expect(counts).toEqual({ "1": 2, "2": 1 });
    const pool = roster(4);
    // الأقل مشاركة هما 3 و4 (صفر) فيُختار أحدهما فقط
    for (const r of [0, 0.49, 0.5, 0.99]) {
      const res = core.drawPickFair(pool, [], null, { leastFirst: true, counts, randomValue: r });
      expect([3, 4]).toContain(res.picked.id);
    }
    // اكتمال الدورة يعلن دورة جديدة ولا يكرر آخر مختار
    const cycle = core.drawPickFair(pool, [1, 2, 3, 4], 4, { leastFirst: true, counts, randomValue: 0 });
    expect(cycle.newCycle).toBe(true);
    expect(cycle.picked.id).not.toBe(4);
    expect(cycle.history).toEqual([cycle.picked.id]);
  });

  it("13: اختيار عدة دفعة واحدة دون تكرار، حتى عبر حد الدورة", () => {
    const pool = roster(10);
    const batch = core.drawMany(pool, [], 4, { randomValues: [0, 0, 0, 0] });
    expect(batch.picked).toHaveLength(4);
    expect(new Set(batch.picked.map((s: any) => s.id)).size).toBe(4);
    expect(batch.history).toHaveLength(4);
    // دفعة أكبر من الباقي: دورة جديدة معلنة وبلا تكرار داخل الدفعة
    const across = core.drawMany(pool, [1, 2, 3, 4, 5, 6, 7, 8], 5, {
      randomValues: [0, 0, 0, 0, 0, 0, 0, 0],
    });
    expect(across.newCycle).toBe(true);
    expect(across.picked).toHaveLength(5);
    expect(new Set(across.picked.map((s: any) => s.id)).size).toBe(5);
    // مع الأقل مشاركة ينتشر الاختيار بدل تركيزه على واحد
    const counts = { "1": 5, "2": 5, "3": 5 };
    const fair = core.drawMany(pool, [], 3, { leastFirst: true, counts, randomValues: [0, 0, 0] });
    expect(fair.picked.every((s: any) => s.id > 3)).toBe(true);
    // العدد محصور بحجم القسم
    expect(core.drawMany(pool, [], 99).picked).toHaveLength(10);
  });

  it("13: فرق مخبر متوازنة بالجنس والنتائج من المختارين أو القسم", () => {
    const pool = roster(20, 10);
    const teams = core.makeTeams(pool, 4, (s: any) => s.score);
    expect(teams).toHaveLength(4);
    expect(teams.flat()).toHaveLength(20);
    for (const team of teams) {
      const males = team.filter((s: any) => s.gender === "ذكر").length;
      expect(Math.abs(males - (team.length - males))).toBeLessThanOrEqual(1);
    }
    const sums = teams.map((t: any[]) => t.reduce((a, s) => a + s.score, 0));
    expect(Math.max(...sums) - Math.min(...sums)).toBeLessThanOrEqual(10);
    expect(html).toContain("drawBatch.value.length>1?drawBatch.value:drawPool()");
    // رقم تمرين/جهاز بلا تكرار آخر رقم، ومؤقّت إجابة خفيف مطوي
    expect(core.drawNumber(10, 5, 0)).toBe(1);
    expect(core.drawNumber(1, 1, 0)).toBe(1);
    expect(html).toContain("خيارات إضافية: عدالة أوسع وفرق");
    expect(html).toContain("toggleDrawTimer");
  });

  it("ربط الوحدة والإصدار والترجمات، بلا إسناد حالة داخل computed", () => {
    expect(html).toContain('<script src="/random-draw-core.js"></script>');
    expect(buildWeb).toContain('"random-draw-core.js"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    for (const phrase of ["سجّل مشاركة", "الأقل مشاركة أولًا", "فرق مخبر متوازنة", "مؤقّت إجابة (دقائق)"]) {
      expect(i18n).toContain(phrase);
    }
    // computed القرعة للقراءة فقط (انحدار تعليق 1.6.73)
    const historyNames = html.match(/const drawHistoryNames = computed\(\(\)=>[^;]+;/);
    expect(historyNames?.[0]).not.toContain(".value=");
    const timerLabel = html.match(/const drawTimerLabel = computed\(\(\)=>[^;]+;/);
    expect(timerLabel?.[0]).not.toContain(".value=");
  });
});
