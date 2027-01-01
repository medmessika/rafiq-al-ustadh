import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("الإعداد الأولي والقرعة", () => {
  it("يعرض الإعداد الأولي عند أول تشغيل", () => {
    expect(indexHtml).toContain("showOnboarding.value=!settings.profile.teacherName;");
    expect(indexHtml).toContain("إعداد أولي سريع");
  });

  it("ينقل القرعة من لوحة المتابعة إلى قائمة كل المهام", () => {
    expect(indexHtml).toContain("{key:'random',label:'القرعة',icon:'✦',isAction:true}");
    expect(indexHtml).not.toContain('bg-white/10 text-white border border-white/20" @click="openRandomDraw"');
  });

  it("يزيل بطاقة الترحيب الزرقاء من لوحة المتابعة", () => {
    expect(indexHtml).not.toContain("مساحتك التعليمية لهذا اليوم");
    expect(indexHtml).not.toContain("ابدأ التتبع <span>←</span>");
  });

  it("يزيل قسم الاختصارات من لوحة المتابعة", () => {
    expect(indexHtml).not.toContain('<h3 class="font-black text-xl">اختصارات</h3>');
    expect(indexHtml).not.toContain("أكثر المهام استخدامًا");
  });

  it("يجعل رفع ملف التلاميذ اختيارياً ويسمح بإضافته لاحقاً", () => {
    expect(indexHtml).toContain("رفع ملف التلاميذ");
    expect(indexHtml).toContain("onboardingImportDone");
    expect(indexHtml).toContain("قائمة التلاميذ (اختيارية)");
    expect(indexHtml).toContain("يمكن تخطي هذه الخطوة بأمان");
    expect(indexHtml).toContain("إضافة القوائم لاحقاً من واجهة التلاميذ");
    expect(indexHtml).not.toContain("if(!onboardingImportDone.value) return notify('ارفع ملف التلاميذ لإتمام الإعداد.','error');");
  });
});
