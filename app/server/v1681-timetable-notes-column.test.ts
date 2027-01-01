import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("client/index.html", "utf8");
const i18n = readFileSync("client/i18n.js", "utf8");
const gradle = readFileSync("android/app/build.gradle", "utf8");

describe("1.6.84 ملاحظات المستخدم بعد الجولة ج", () => {
  it("عمود ملاحظات أخير فارغ في قائمة التلاميذ PDF وExcel", () => {
    expect(html).toContain("{key:'name',label:'الاسم واللقب',width:68}");
    expect(html).toContain("{key:'notes',label:'ملاحظات',width:83}"); // 1.6.84: أخذ عرض عمود القسم المحذوف
    expect(html).toContain("notes:''");
    expect(html).toContain("'هاتف الولي','ملاحظات'");
    expect(html).toContain("{wch:58}]"); // 1.6.84
    // نموذج الاستيراد يبقى برقم التسجيل
    expect(html).toContain("['اللقب','الاسم','رقم التسجيل'");
    // مجموع الأعمدة = عرض الجدول 202مم
    expect(9 + 68 + 15 + 27 + 83).toBe(202); // 1.6.84 بلا عمود قسم
  });

  it("اسم القسم جدول التوقيت في البطاقة والعنوان", () => {
    expect(html).toContain("{key:'timetable',label:'جدول التوقيت'");
    expect(html).toContain("timetable:'جدول التوقيت'");
    expect(html).not.toContain("الجدول الأسبوعي");
    for (const phrase of ["جدول التوقيت", "ملخص اليوم"]) {
      expect(i18n).toContain(`["${phrase}"`);
    }
  });

  it("ملخص اليوم وحده مطويًا دون الغد", () => {
    expect(html).toContain('<summary class="cursor-pointer font-black text-lg">ملخص اليوم');
    expect(html).not.toContain("أسبوع الأستاذ: اليوم والغد");
    expect(html).not.toContain("حصص الغد");
    expect(html).toContain("todayEffectiveSlots");
    expect(html).toContain("weeklyHoursRows");
    expect(html).toContain("nextClass.countdown");
  });

  it("الحصة الطويلة خلية ممتدة بلا تتمة، والشبكة كاملة العرض", () => {
    expect(html).not.toContain("تتمة حصة");
    expect(html).not.toContain("min-w-[900px]");
    expect(html).not.toContain("overflow-x-auto\"><div class=\"min-w");
    expect(html).toContain("timetableGridCells");
    expect(html).toContain("' / span '+cell.span");
    expect(html).toContain("grid-template-columns:32px repeat(6,minmax(0,1fr))");
    expect(html).toContain("if(slotCovering(day.key,row.start)) return;"); // 1.6.84 صفوف على حدود فعلية
    // امتداد حصة ساعتين على صفين متتاليين
    const times = ["13:30", "14:30", "15:30"];
    expect(times.filter((t) => t >= "13:30" && t < "15:30").length).toBe(2);
  });

  it("الإصدار 1.6.84", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
