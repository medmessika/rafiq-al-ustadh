import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const indexHtml = readFileSync(resolve(root, "client/index.html"), "utf8");
const capacitorConfig = readFileSync(resolve(root, "capacitor.config.ts"), "utf8");
const androidBundleScript = readFileSync(resolve(root, "scripts/build-android-web.mjs"), "utf8");
const androidManifest = readFileSync(resolve(root, "android/app/src/main/AndroidManifest.xml"), "utf8");
const filePaths = readFileSync(resolve(root, "android/app/src/main/res/xml/file_paths.xml"), "utf8");
const androidIndex = readFileSync(resolve(root, "android-web/index.html"), "utf8");
const androidBuild = readFileSync(resolve(root, "android/app/build.gradle"), "utf8");
const signingExample = readFileSync(resolve(root, "android/signing.properties.example"), "utf8");

describe("تكامل Android الأصلي", () => {
  it("يهيئ حزمة Capacitor بمعرف Android ومجلد واجهة منفصل", () => {
    expect(capacitorConfig).toContain('appId: "dz.messika.teacherassistant.latest"');
    expect(capacitorConfig).toContain('webDir: "android-web"');
  });

  it("يستخدم الحفظ والمشاركة الأصلية عند تشغيله داخل Android", () => {
    expect(indexHtml).toContain("async shareGenerated(title,filename,dataUri)");
    expect(indexHtml).toContain("directory:'CACHE'");
    expect(indexHtml).toContain("files:[uri]");
    expect(indexHtml).toContain("const gradebookData=XLSX.write");
    expect(indexHtml).not.toContain("XLSX.writeFile(wb, 'كراس-التنقيط-الوزاري.xlsx');\n            notify('تم تصدير كراس التنقيط وفق القالب الوزاري بنجاح.'");
  });

  it("يحفظ ملفات PDF في مجلد المستندات مع تنزيل المتصفح كخطة بديلة", () => {
    expect(indexHtml).toContain("async saveGeneratedFile(filename,dataUri)");
    expect(indexHtml).toContain("directory:'DOCUMENTS'");
    expect(indexHtml).toContain("await capacitor.saveGeneratedFile(filename,pdfData)");
    expect(indexHtml).toContain("await capacitor.saveGeneratedFile('دفتر-النصوص.pdf', pdfData)");
    expect(indexHtml).toContain("const filename='الكراس-اليومي.pdf'");
    expect(indexHtml).toContain("if(!nativeSaved&&download)pdf.save(filename)");
  });

  it("يرسم محتوى PDF في نسخة مرئية قبل التصوير لتفادي الملفات الفارغة", () => {
    expect(indexHtml).toContain("async function capturePdfArea(area)");
    expect(indexHtml).toContain("onclone:clonedDocument=>");
    expect(indexHtml).toContain("clonedArea.style.left='0'");
    expect(indexHtml).toContain("clonedArea.style.visibility='visible'");
    expect(indexHtml).toContain("const canvas=await capturePdfArea(area)");
    expect(indexHtml).toContain("PDF render area is empty");
  });

  it("يتيح اختبار مسار ملخص التتبع النهائي دون تنزيل فعلي", () => {
    expect(indexHtml).toContain("async function exportTrackingPdf(forcedId,download=true)");
    expect(indexHtml).toContain("if(new URLSearchParams(window.location.search).has('pdfE2e'))window.__teacherAssistantPdfE2E={renderPdf,renderPdfPages,exportTrackingPdf,exportStatisticsPdf,seatingPrintHtml,printSeatingPlans,gradebookPdfPages,gradebookPdfDirectData,exportGradebookPdf");
    expect(indexHtml).toContain("setTrackingPdfDataForE2E");
    expect(indexHtml).toContain("return {filename:trackingName,pdfData,nativeSaved};");
  });

  it("يصدر مخطط الجلوس كملف PDF بدلاً من نافذة الطباعة غير المدعومة على الهاتف", () => {
    expect(indexHtml).toContain("async function printSeatingPlans(allGroups=false,testOptions=null)");
    expect(indexHtml).toContain("const pages=testOptions?.pages||(testOptions?.content?[testOptions.content]:targets.flatMap(group=>buildSeatingPlansForGroup(group).map(plan=>seatingPrintHtml(group,plan))));");
    expect(indexHtml).toContain("return await renderPdfPages(pages,'مخطط الجلوس',`مخطط-الجلوس-${suffix}.pdf`,true,testOptions?.download!==false);");
    expect(indexHtml).toContain("async function renderPdfPages(pages,title,filename,landscape=false,download=true,options={})");
    expect(indexHtml).toContain("pageCount:markupPages.length");
    expect(indexHtml).not.toContain("window.setTimeout(()=>window.print(),100)");
    expect(indexHtml).toContain("seat-export-grid");
    expect(indexHtml).toContain("seat-export-card");
    expect(indexHtml).not.toContain("<br>${dates}</div>");
    expect(indexHtml).not.toContain("background:var(--seat-accent)");
    expect(indexHtml).toContain(".seat-export-title{display:block;margin-top:10px;text-align:center;direction:rtl;unicode-bidi:plaintext}");
    expect(indexHtml).toContain("letter-spacing:normal;word-spacing:normal;white-space:normal;direction:rtl;unicode-bidi:plaintext");
    expect(indexHtml).not.toContain("letter-spacing:.1px");
  });

  it("يجدول تذكيرات Android بمواعيد فردية تتخطى فترات الإيقاف ويُنشئ قناة إشعارات", () => {
    expect(indexHtml).toContain("async ensureNotificationChannel()");
    expect(indexHtml).toContain("if(when<=new Date()||notificationsPausedAt(when))continue;");
    expect(indexHtml).not.toContain("repeats:true");
    expect(indexHtml).toContain("await capacitor.clearScheduledNotifications()");
    expect(indexHtml).toContain("id:990001");
    expect(indexHtml).toContain("channelId:'teacher_alerts_audio_v4'");
    expect(indexHtml).toContain("smallIcon:'ic_stat_teacher'");
    expect(indexHtml).toContain("new Date(Date.now()+1500)");
    expect(indexHtml).toContain("name:'تنبيهات رفيق الأستاذ بصوت'");
    expect(indexHtml).toContain("sound:'teacher_alert'");
    expect(indexHtml).not.toContain("nativeResult?.display==='prompt'");
  });

  it("ينشئ نسخة واجهة Android بمكتبات محلية", () => {
    expect(androidBundleScript).toContain("vue.global.prod.js");
    expect(androidBundleScript).toContain("xlsx.full.min.js");
    expect(androidBundleScript).toContain("html2canvas.min.js");
    expect(androidBundleScript).toContain("tajawal-arabic-400-normal.woff2");
    expect(androidIndex).toContain("./vendor/vue.global.prod.js");
    expect(androidIndex).not.toContain("https://unpkg.com/vue@3/dist/vue.global.js");
  });

  it("يعلن أذونات التنبيه ومسارات مشاركة ملفات Android", () => {
    expect(androidManifest).toContain("android.permission.POST_NOTIFICATIONS");
    expect(androidManifest).toContain("android.permission.SCHEDULE_EXACT_ALARM");
    expect(filePaths).toContain('name="teacher_exports"');
    expect(filePaths).toContain('name="teacher_documents"');
  });

  it("يدعم توقيع إصدار AAB محلياً من دون تخزين بيانات التوقيع", () => {
    expect(androidBuild).toContain("rootProject.file('signing.properties')");
    expect(androidBuild).toContain("signingConfig signingConfigs.release");
    expect(signingExample).toContain("storeFile=");
    expect(signingExample).toContain("CHANGE_ME");
  });

  it("يرفع رقم نسخة Android ويعرض علامة الإصدار الحالية في الإعدادات", () => {
    expect(capacitorConfig).toContain('appName: "رفيق الأستاذ"');
    expect(androidBuild).toContain("versionCode 144");
    expect(androidBuild).toContain('versionName "1.6.111"');
    expect(indexHtml).toContain("إصدار التطبيق 1.6.111");
    expect(indexHtml).not.toContain("الأيقونة والمواد المنقحة");
  });

  it("يضم قائمة مواد التدريس المباشرة داخل واجهة Android المضمنة", () => {
    expect(indexHtml).toContain("high:['اللغة العربية وآدابها'");
    expect(indexHtml).toContain("الهندسة الميكانيكية");
    expect(indexHtml).toContain("التسيير المحاسبي والمالي");
    expect(indexHtml).not.toContain("secondaryTracks");
    expect(androidIndex).toContain("الهندسة الميكانيكية");
    expect(androidIndex).not.toContain("secondaryTracks");
  });
});
