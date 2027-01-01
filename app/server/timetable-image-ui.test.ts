import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const indexHtml = fs.readFileSync(path.resolve(import.meta.dirname, "../client/index.html"), "utf8");

describe("واجهة استيراد جدول التوقيت من صورة", () => {
  it("تعرض مراجعة قابلة للتعديل قبل اعتماد الحصص", () => {
    expect(indexHtml).toContain("استيراد جدول التوقيت من صورة");
    expect(indexHtml).toContain("مراجعة الحصص المستخرجة");
    expect(indexHtml).toContain("اختر القسم المطابق");
    expect(indexHtml).toContain("اعتماد الحصص وتحديث التنبيهات");
  });

  it("يحدث الحصة المطابقة أو يضيفها ثم يعيد جدولة التنبيهات المفعلة", () => {
    expect(indexHtml).toContain("const byKey=new Map(timetable.value.map(slot=>[`${slot.day}|${slot.start}`,slot]))");
    expect(indexHtml).toContain("if(current)await putRow('timetable',{id:current.id,...row});else await addRow('timetable',row)");
    expect(indexHtml).toContain("if(settings.notifications.enabled)await scheduleTimetableNotifications(true)");
  });

  it("يعرض الحصة الحالية ويستعملها افتراضياً في التتبع ودفتر النصوص", () => {
    expect(indexHtml).not.toContain("الحصة المجدولة الآن");
    expect(indexHtml).toContain("فتح دفتر النصوص وتسجيل الدرس");
    expect(indexHtml).toContain("function currentScheduledSlot");
    expect(indexHtml).toContain("function applyCurrentTimetableSlot");
    expect(indexHtml).toContain("watch(printTab,tab=>{if(tab==='lessons')applyCurrentTimetableSlot('lesson');})");
  });
});
