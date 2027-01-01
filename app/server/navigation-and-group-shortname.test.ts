import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const packageJson = readFileSync(resolve(process.cwd(), "package.json"), "utf8");

describe("التنقل الآمن واختصارات الأقسام", () => {
  it("يغلق النافذة والقائمة قبل العودة للرئيسية ثم يتطلب ضغطتين للخروج", () => {
    expect(html).toContain("function handleBackNavigation()");
    expect(html).toContain("if(activeModal.value){closeModal();return 'modal';}");
    expect(html).toContain("if(mobileMenuOpen.value){mobileMenuOpen.value=false;return 'menu';}");
    expect(html).toContain("if(view.value==='prints'&&printTab.value){printTab.value='';window.scrollTo({top:0,behavior:'smooth'});return 'prints';}");
    expect(html.indexOf("return 'prints'")).toBeLessThan(html.indexOf("navigate('dashboard');return 'dashboard'"));
    expect(html).toContain("if(view.value!=='dashboard'){navigate('dashboard');return 'dashboard';}");
    expect(html).toContain("if(now-lastBackPressAt<2000)");
    expect(html).toContain("اضغط مرة أخرى للخروج.");
    expect(html).toContain("addBackButtonListener(handleBackNavigation)");
    expect(packageJson).toContain('"@capacitor/app"');
  });

  it("يحافظ على تأكيد حذف الحصة قبل إزالة سجلها", () => {
    expect(html).toContain("async function deleteSlot(slot){if(!confirm('حذف هذه الحصة من الجدول؟ ستُلغى تنبيهاتها أيضًا.'))return;");
  });

  it("ينشئ اختصاراً تلقائياً للسنوات والجذوع والمسارات من الاسم الرسمي", () => {
    expect(html).toContain("function generateShortName(name)");
    expect(html).toContain("الاولي|اولي|الاول|اول");
    expect(html).toContain("[/جذع\\s*مشترك/,'ج م']");
    expect(html).toContain("[/علوم\\s*تجريبيه/,'ع ت']");
    expect(html).toContain("[/اداب\\s*(و|و\\s*)?فلسفه/,'آ ف']");
    expect(html).toContain("map(group=>({...group,shortName:generateShortName(group.name)}))");
    expect(html).toContain("sectionNumber=numbers.length>1?numbers[numbers.length-1]:''");
  });

  it("يحوّل اسم القسم عند استيراد Excel ويعيد استخدام القسم المختصر نفسه", () => {
    expect(html).toContain("async function resolveImportedGroup(sourceGroupName)");
    expect(html).toContain("const baseName=generateShortName(sourceName)||'قسم';");
    expect(html).toContain("await saveRecord('groups',{name:baseName,shortName:baseName,sourceName});");
    expect(html).toContain("const group=await resolveImportedGroup(row.sourceGroupName);");
  });

  it("يعرض اختصار القسم كبطاقة واضحة في دليل التلاميذ والتتبع", () => {
    expect(html).toContain("/* اختصارات الأقسام: رمز واضح للقراءة السريعة");
    expect(html).toContain("section[v-else-if=\"view==='students'\"] .action-row > div:first-child");
    expect(html).toContain("section[v-else-if=\"view==='tracking'\"] .g-card > div:first-child .tag");
  });

  it("يوفر لوحة مهام واختيار قسم داخلياً مع انتقال سريع للتتبع والتنقيط", () => {
    expect(html).not.toContain("aria-label=\"سياق العمل الحالي\"");
    expect(html).toContain("function applyContextGroup(groupId)");
    expect(html).toContain("function startTodayWork(target)");
    expect(html).toContain("contextGroupId.value=id; trackingGroupId.value=id; gradesGroupId.value=id;");
    expect(html).toContain("أول تلميذ بلا علامة");
    expect(html).toContain("function goToFirstIncompleteGrade()");
  });

  it("يبقي الاستيراد الاعتيادي آمناً ويطلب تأكيداً صريحاً قبل الاستبدال الكامل", () => {
    expect(html).toContain("خيارات الاستيراد المتقدمة");
    expect(html).toContain("دمج وتحديث البيانات — آمن ومقترح");
    expect(html).toContain("const approved=confirm('الاستبدال الكامل سيحذف القوائم التعليمية الحالية");
    expect(html).toContain("before-import-overwrite");
  });

  it("يعرض تأكيدات قصيرة مع خيار تراجع للعلامات وإجراءات التتبع الجديدة", () => {
    expect(html).toContain("function offerUndo(message,label,action)");
    expect(html).toContain("function runToastUndo(toast)");
    expect(html).toContain("تراجع عن آخر علامة");
    expect(html).toContain("تراجع عن الإجراء");
    expect(html).toContain('v-if="toast.undo"');
  });

  it("يخفي الإحصاءات افتراضياً ويعرض الرئيسية كلوحة دخول إلى المهام", () => {
    expect(html).toContain("task-launcher-grid");
    expect(html).toContain("const dashboardStatsOpen=ref(false);");
    expect(html).toContain("الإحصاءات والمتابعة");
    expect(html).toContain("const dashboardTasks=computed");
    expect(html).toContain("function openDashboardTask(target)");
    expect(html).toContain("key:'random',label:'القرعة العشوائية',icon:'✦'");
    expect(html).toContain("if(target==='random') return openRandomDraw();");
    expect(html).toContain("مرحباً أستاذ{{ settings.profile.teacherName");
    expect(html).toContain("if(key==='settings') requestAnimationFrame(arrangeSettingsPage);");
    expect(html).toContain("function arrangeSettingsPage(){");
    expect(html).toContain('data-settings-section="security"');
    expect(html).not.toContain("<header v-if=\"view!=='dashboard'\"");
    expect(html).not.toContain("aria-label=\"سياق العمل الحالي\"");
    expect(html).not.toContain("إلى أي مهمة تريد الذهاب؟");
  });
});
