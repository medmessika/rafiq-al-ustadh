import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("ملخص الحصة في التتبع المباشر", () => {
	it("يميز الذكور والإناث بنقاط لونية واضحة", () => {
		expect(html).toContain("gender-legend");
		expect(html).toContain("gender-male");
		expect(html).toContain("gender-female");
		expect(html).toContain("normalizedGender(student)");
	});

	it("يفتح دفتر النصوص من نهاية صفحة التتبع مع تجهيز القسم والتاريخ", () => {
		expect(html).toContain("@click=\"openTextbookFromTracking\"");
		expect(html).toContain("function openTextbookFromTracking()");
		expect(html).toContain("printTab.value=currentStage()==='primary'?'record':'lessons'");
		expect(html).not.toContain('@click="openScheduledLesson"');
	});

	it("يعرض زر ملخص التتبع البارز بجانب اختيار التاريخ والقسم", () => {
    expect(html).toContain("@click=\"openCurrentLessonSummary\"");
    expect(html).toContain("▤ ملخص التتبع للمراقب");
    expect(html).toContain("g-btn-primary !min-h-12");
    expect(html).toContain("title=\"عرض ملخص التتبع والغياب للمراقب\"");
  });

  it("يعرض الغياب الخاص بالقسم والتاريخ الحاليين فقط", () => {
    expect(html).toContain("activeModal==='lessonSummary'");
    expect(html).toContain("currentLessonSummary.absentStudents");
    expect(html).toContain("isStudentAbsentForTracking(student)");
    expect(html).toContain("dateISO:trackingDate.value");
    expect(html).toContain("لم يُسجل أي غياب في هذه الحصة.");
  });

  it("يثبت تباين النص داخل البطاقة البيضاء في الوضع الليلي", () => {
    expect(html).toContain(".lesson-summary-modal { color: var(--text-primary); }");
    expect(html).toContain(".lesson-summary-list { background: #ffffff !important; color: #173543 !important; }");
    expect(html).toContain(".lesson-summary-list .text-muted, .lesson-summary-list .text-faint { color: #526b74 !important; }");
    expect(html).toContain("class=\"g-modal lesson-summary-modal g-card");
    expect(html).toContain("class=\"lesson-summary-list rounded-2xl");
  });

	it("يُبقي نافذة الملخص قابلة للإغلاق عبر زر الرجوع العام", () => {
		expect(html).toContain("function openCurrentLessonSummary()");
		expect(html).toContain("function closeModal(){if(activeModal.value==='lessonDocument')closeLessonDocumentViewer();activeModal.value=null;trackingActionStudentId.value=null;}");
		expect(html).toContain("currentLessonSummary.presentCount");
		expect(html).toContain("currentLessonSummary.lateCount");
	});

	it("يزيل بطاقة الحصة المجدولة المكررة من التتبع ويحافظ على زر دفتر النصوص", () => {
		expect(html).not.toContain("الحصة المجدولة الآن");
		expect(html).toContain("فتح دفتر النصوص وتسجيل الدرس");
		expect(html).toContain("@click=\"openTextbookFromTracking\"");
	});
});
