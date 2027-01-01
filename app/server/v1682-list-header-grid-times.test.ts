import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error وحدة جافاسكربت نقية بلا أنواع
import "../client/silent-fixes-core.js";

const html = readFileSync("client/index.html", "utf8");
const gradle = readFileSync("android/app/build.gradle", "utf8");
const core = (globalThis as any).TeacherAssistantSilentFixes;

describe("1.6.84 ملاحظات المستخدم بعد 1.6.81", () => {
  it("قائمة التلاميذ بلا عمود قسم، وعرضه لعمود الملاحظات PDF وExcel", () => {
    expect(html).toContain("{key:'notes',label:'ملاحظات',width:83}");
    expect(html).not.toContain("{key:'className',label:'القسم'");
    expect(9 + 68 + 15 + 27 + 83).toBe(202);
    expect(html).toContain("['الرقم','الاسم واللقب','الجنس','تاريخ الميلاد','الولي','هاتف الولي','ملاحظات']");
    expect(html).toContain("{wch:58}]");
    // نموذج الاستيراد بلا تغيير
    expect(html).toContain("['اللقب','الاسم','رقم التسجيل'");
  });

  it("اسم القسم في رأس الصفحة بقطع مرسومة من اليمين، وورقة لكل قسم عند تصدير الكل", () => {
    expect(html).toContain("const classLabel=section.group?generateShortName(section.group.name):'كل الأقسام'");
    expect(html).toContain("classLabel.split(/\\s+/).filter(Boolean)");
    expect(html).toContain("align:'right'");
    expect(html).toContain("sections.push({group:null,list:orphanList})");
    expect(html).toContain("XLSX.utils.book_append_sheet(wb,buildSheet(classList),sheetName)");
  });

  it("بطاقة استثناء مؤقت مطوية مثل ملخص اليوم، ومنطقها كما هو", () => {
    expect(html).toContain('<summary class="cursor-pointer font-black text-lg">استثناء مؤقت ليوم محدد');
    expect(html).toContain('<summary class="cursor-pointer font-black text-lg">ملخص اليوم');
    expect(html).toContain("saveTimetableException");
    expect(html).toContain("deleteTimetableException(item)");
    expect(html).toContain("جدول التوقيت");
  });

  it("صفوف الشبكة على حدود الحصص الفعلية: لا صف وهمي 14:00 داخل حصة 13:30-14:30", () => {
    const slots = [
      { day: "sunday", start: "10:00", end: "11:00" },
      { day: "sunday", start: "11:00", end: "12:00" },
      { day: "monday", start: "13:30", end: "14:30" },
      { day: "tuesday", start: "14:30", end: "15:30" },
      { day: "wednesday", start: "15:30", end: "16:30" },
    ];
    const rows = core.timetableGridRows(slots);
    const starts = rows.map((r: any) => r.start);
    expect(starts).not.toContain("14:00");
    expect(starts).not.toContain("15:00");
    expect(starts).not.toContain("16:00");
    expect(rows).toContainEqual({ start: "13:30", end: "14:30", minutes: 60 });
    expect(rows).toContainEqual({ start: "14:30", end: "15:30", minutes: 60 });
    expect(rows).toContainEqual({ start: "15:30", end: "16:30", minutes: 60 });
    // متتالية بلا فجوات: نهاية كل صف بداية الذي بعده
    for (let i = 0; i + 1 < rows.length; i++) expect(rows[i].end).toBe(rows[i + 1].start);
    // فراغات الإضافة باقية بحدود افتراضية خارج الحصص
    expect(starts).toContain("08:00");
    expect(starts).toContain("12:00");
    // بلا حصص: شبكة افتراضية ساعية كاملة
    expect(core.timetableGridRows([]).map((r: any) => r.start)).toEqual([
      "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00",
    ]);
    // الواجهة تستعمل الصفوف وارتفاعات متناسبة، والشبكة كاملة العرض
    expect(html).toContain("timetableRows");
    expect(html).toContain("gridTemplateRows:'auto '+timetableRows.map");
    expect(html).toContain("grid-template-columns:32px repeat(6,minmax(0,1fr))");
    expect(html).not.toContain("timeSlots");
  });

  it("الإصدار 1.6.84", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
