import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

// انحدار 1.6.73 على هاتف المستخدم: الرئيسية تظهر لكن النقر على البطاقات
// لا ينتقل. السبب: nextClass (computed) يستدعي
// ensureNotificationPauseSettings التي كانت تعيد إسناد
// settings.notifications.pausePeriods بمصفوفة جديدة في كل تقييم،
// فيُعاد تشغيل العرض بلا نهاية ويتجمّد خيط الواجهة.
// أُعيد إنتاج التعليق محليًا بتشغيل الواجهة في DOM والنقر على كل
// البطاقات والعودة للرئيسية؛ الإصلاح جعل الإسناد مشروطًا بالتغيّر.
describe("1.6.84 navigation freeze regression", () => {
  it("ensureNotificationPauseSettings does not reassign pausePeriods when unchanged", () => {
    expect(html).toContain("const normalizedPausePeriods=notificationPauseCore()?.normalizePeriods(settings.notifications.pausePeriods)||[];");
    expect(html).toContain("if(JSON.stringify(normalizedPausePeriods)!==JSON.stringify(settings.notifications.pausePeriods||[]))settings.notifications.pausePeriods=normalizedPausePeriods;");
    // الصيغة القديمة غير المشروطة يجب ألا تعود
    expect(html).not.toContain("settings.notifications.pausePeriods=notificationPauseCore()?.normalizePeriods(settings.notifications.pausePeriods)||[];");
  });

  it("version bumped to 1.6.84 / 107", () => {
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
