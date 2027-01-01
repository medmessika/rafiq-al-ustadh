import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const sessionActionsCore = readFileSync(resolve(process.cwd(), "client/session-actions-core.js"), "utf8");

describe("قواعد الغياب في التتبع المباشر", () => {
  it("يعطل التأخر والسلوك والكراس والمشاركة والملاحظة عند غياب التلميذ في الحصة", () => {
    expect(html).toContain("isStudentAbsentForTracking(student)&&action.type!=='absence'");
    expect(html).toContain(":disabled=\"isStudentAbsentForTracking(student)\"");
    expect(html).toContain("أُوقفت بقية العمليات");
  });

  it("يبقي السلوك الأصلي للأزرار ويمنع فقط العملية الجديدة عند وجود غياب", () => {
    expect(html).toContain("التلميذ مسجل غائباً في هذه الحصة؛ لا يمكن تنفيذ عملية أخرى");
    expect(html).not.toContain("for(const log of sameLessonLogs) await deleteRow('behaviorLogs',log.id)");
    expect(html).not.toContain("هذه العملية مسجلة مسبقاً في الحصة");
  });

  it("يسجل التأخر والكراس مرة واحدة ويتيح إلغاء كل منهما بالنقرة الثانية", () => {
    expect(html).toContain("function currentTrackingAction(student,type)");
    expect(html).toContain("function isSingleTrackingActionRecorded(student,type)");
		expect(html).toContain("const singleAction=['late','notebook','escape'].includes(type)?currentTrackingAction(student,type):null;");
		expect(html).toContain("removeRecord('behaviorLogs',singleAction.id)");
		expect(html).toContain("تم إلغاء تسجيل ${actionMeta.find(x=>x.type===type)?.label}");
		expect(html).toContain("التأخر والكراس والهروب تسجل مرة واحدة فقط");
	});

	it("يضيف إجراء الهروب إلى قائمة التتبع ويسمح بإلغائه بالنقرة الثانية", () => {
		expect(sessionActionsCore).toContain("{ type: 'escape', label: 'هروب', icon: '↗'");
		expect(html).toContain("const actionMeta = computed");
		expect(html).toContain("currentTrackingAction(student,'escape')");
		expect(html).toContain("escapeCount");
		expect(html).toContain("{{ currentLessonSummary.escapeCount }}");
	});

	it("يضيف معامل الهروب إلى قواعد التنقيط ويحتسب أثره مثل بقية الإجراءات", () => {
		expect(html).toContain("escape:-1");
		expect(sessionActionsCore).toContain("type: 'escape'");
		expect(html).toContain("data-session-actions-panel");
		expect(sessionActionsCore).toContain("rules[log.type]");
		expect(html).toContain("sessionActionsCore().scoreTotals");
		expect(html).toContain("followUpScoreByStudent");
	});

  it("يلغي غياب الحصة الحالية عند النقر الثاني على زر الغياب", () => {
    expect(html).toContain("const currentAbsence=currentTrackingAction(student,'absence');");
    expect(html).toContain("removeRecord('behaviorLogs',currentAbsence.id)");
    expect(html).toContain("تم إلغاء غياب");
    expect(html).toContain("أعيد تفعيل الأزرار");
  });

  it("يسمح بتبرير آخر غياب سابق ويزيل أثره من الحسابات والتقارير", () => {
    expect(html).toContain("function latestUnjustifiedAbsence(student)");
    expect(html).toContain("async function justifyLatestAbsence(student)");
    expect(html).toContain("justified:true");
    expect(html).toContain("!x.justified");
    expect(html).toContain("تم تبرير غياب");
  });

  it("يفتح إجراءات التلميذ في نافذة مستقلة ويحمي من الطبقة الفارغة", () => {
    expect(html).toContain("function openTrackingActions(student)");
    expect(html).toContain("activeModal.value='trackingActions'");
    expect(html).toContain("activeModal==='trackingActions' && activeTrackingActionStudent");
    expect(html).toContain("function performTrackingAction(type)");
    expect(html).toContain("function closeModal(){if(activeModal.value==='lessonDocument')closeLessonDocumentViewer();activeModal.value=null;trackingActionStudentId.value=null;}");
    expect(html).toContain("isSingleTrackingActionRecorded");
  });
});
