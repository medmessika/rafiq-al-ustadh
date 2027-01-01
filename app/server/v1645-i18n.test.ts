import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const i18nSource = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const ARABIC = /[\u0600-\u06ff]/;
const LANGUAGES = ["en", "fr", "es", "de", "it"];

// DOM بسيط يكفي لتشغيل i18n.js كما في المتصفح دون بيئة كاملة.
function loadI18n() {
  const document: any = {
    documentElement: { dataset: {}, lang: "", dir: "", classList: { add() {}, remove() {} } },
    body: null,
    title: "",
  };
  const window: any = {};
  const run = new Function("window", "document", "localStorage", "MutationObserver", "Node", "NodeFilter", i18nSource);
  run(window, document, { getItem: () => null }, class {}, { TEXT_NODE: 3, ELEMENT_NODE: 1 }, { SHOW_TEXT: 4 });
  return { api: window.teacherAssistantI18n, document };
}

describe("1.6.45 complete phrase translation, direction and language-switch performance", () => {
  it("has a complete, non-empty dictionary for every supported language", () => {
    const { api } = loadI18n();
    const arabicKeys = Object.keys(api.dictionaries.ar);
    // 489 عبارة قبل 1.6.45 + 672 عبارة مضافة من تدقيق الواجهات والمطبوعات.
    expect(arabicKeys.length).toBeGreaterThanOrEqual(1150);
    for (const language of LANGUAGES) {
      expect(Object.keys(api.dictionaries[language]).sort()).toEqual([...arabicKeys].sort());
      for (const [arabic, translated] of Object.entries<string>(api.dictionaries[language])) {
        expect(translated.trim(), `${arabic} -> ${language}`).not.toBe("");
        // كلمة التأكيد «تصفير» تبقى عربية عمدًا لأن المستخدم يكتبها حرفيًا.
        if (arabic !== "اكتب كلمة تصفير لتأكيد الحذف.") {
          expect(translated, `${arabic} -> ${language}`).not.toMatch(ARABIC);
        }
      }
    }
  });

  it("translates whole interface phrases in all five languages without Arabic remnants", () => {
    const { api } = loadI18n();
    const phrases = [
      // الرئيسية والمهام والأقسام
      "المهام",
      "التتبع المباشر",
      "جدول التوقيت",
      "كراس التنقيط",
      "المطبوعات",
      "الإعدادات",
      "قفل التطبيق",
      "الإحصاءات والمتابعة",
      "اختر العمل الذي تريد إنجازه الآن؛ سيبقى القسم نفسه في التتبع والتنقيط والمطبوعات.",
      // التقديرات والإرشادات المولدة في دفتر التنقيط
      "ممتاز",
      "جيد جدًا",
      "مقبول",
      "يحتاج متابعة",
      "التقدير",
      "الإرشاد",
      "التقويم",
      "التطبيقي",
      "الفرض",
      "الاختبار",
      "معدل المادة",
      "اسم التلميذ",
      // المطبوعات والتقارير
      "سجل العلامات والتقديرات والإرشادات",
      "ملخص المتابعة التربوية",
      "ختم وتوقيع الإدارة",
      "الملخص الإجمالي لجميع الأقسام",
      "التحليل المعروض الآن من ملف الرقمنة مباشرة — لم تتغير بيانات التطبيق.",
    ];
    for (const language of LANGUAGES) {
      for (const phrase of phrases) {
        const translated = api.translateText(phrase, language);
        expect(translated, `${phrase} -> ${language}`).not.toMatch(ARABIC);
        expect(translated, `${phrase} -> ${language}`).not.toBe(phrase);
      }
    }
    // أسماء يدخلها المستخدم تبقى كما هي.
    expect(api.translateText("محمد مسيكة", "en")).toBe("محمد مسيكة");
    // العربية لا تُمسّ.
    expect(api.translateText("كراس التنقيط", "ar")).toBe("كراس التنقيط");
  });

  it("never mixes foreign words into an untranslated Arabic sentence", () => {
    const { api } = loadI18n();
    const untranslated = "هذه جملة عربية طويلة غير موجودة في القاموس إطلاقا وتحتوي التلاميذ والأقسام والإعدادات";
    for (const language of LANGUAGES) {
      expect(api.translateText(untranslated, language)).toBe(untranslated);
    }
    // عبارة مترجمة مع رقم/اسم مدخل تترجم دون خلط.
    expect(api.translateText("عدد التلاميذ: 164", "en")).not.toMatch(ARABIC);
    expect(api.translateText("كراس التنقيط — الفصل الأول", "en")).toBe("Gradebook — Term 1");
  });

  it("matches phrases despite Arabic spelling variants", () => {
    const { api } = loadI18n();
    expect(api.translateText("جيد جدا", "en")).toBe(api.translateText("جيد جدًا", "en"));
    expect(api.translateText("الاعدادات", "en")).toBe(api.translateText("الإعدادات", "en"));
  });

  it("sets LTR for non-Arabic languages and keeps Arabic RTL", () => {
    const { api, document } = loadI18n();
    for (const language of LANGUAGES) {
      api.install(language);
      expect(document.documentElement.dir).toBe("ltr");
    }
    api.install("ar");
    expect(document.documentElement.dir).toBe("rtl");
    // قواعد اتجاه الواجهة والمطبوعات في CSS.
    expect(indexHtml).toContain('html[dir="ltr"] body { text-align:left; }');
    expect(indexHtml).toContain('html[dir="ltr"] .pdf-render-area { direction:ltr; }');
    expect(indexHtml).toContain('html[dir="ltr"] .seat-export-page');
    expect(indexHtml).toContain("firstElementChild.style.direction=printDir");
    expect(indexHtml).toContain("html.i18n-switching * { transition:none !important; }");
  });

  it("switches language without a full page reload or a full rescan on navigation", () => {
    const saveLanguage = indexHtml.slice(indexHtml.indexOf("async function saveApplicationLanguage"), indexHtml.indexOf("function ensureLanguagePanel"));
    expect(saveLanguage).not.toContain("location.reload");
    expect(saveLanguage).toContain("applyAppLanguage()");
    const navigate = indexHtml.slice(indexHtml.indexOf("function navigate(key)"), indexHtml.indexOf("function navigate(key)") + 400);
    expect(navigate).toContain("teacherAssistantI18n?.refresh?.()");
    expect(navigate).not.toContain(".install(");
    // تجميع الطفرات في إطار واحد بدل المعالجة المتزامنة داخل تحديثات Vue.
    expect(i18nSource).toContain("requestAnimationFrame");
    expect(i18nSource).toContain("i18n-switching");
  });

  it("translates Excel gradebook headers and ratings through the real i18n API", () => {
    expect(indexHtml).not.toContain("window.__i18n?.translateText");
    expect(indexHtml).toContain("window.teacherAssistantI18n.translateText(value,settings.language||'ar')");
  });

  it("never renders undefined or null scores in the gradebook PDF", () => {
    const displayScore = indexHtml.slice(indexHtml.indexOf("const displayScore="), indexHtml.indexOf("const displayScore=") + 500);
    expect(displayScore).toContain("'undefined'");
    expect(displayScore).toContain("'null'");
    expect(displayScore).toContain("Number.isFinite");
    expect(displayScore).toContain("options.blank?'':'—'");
  });

  it("keeps translation fast with the enlarged dictionary", () => {
    const { api } = loadI18n();
    const keys = Object.keys(api.dictionaries.en);
    api.translateText(keys[0], "en"); // بناء الفهرس مرة واحدة
    const started = performance.now();
    for (let index = 0; index < 20000; index++) api.translateText(`${keys[index % keys.length]} ${index % 50}`, "en");
    for (let index = 0; index < 5000; index++) api.translateText(`اسم غير موجود ${index}`, "fr");
    // حد سخي حتى لا يكون الاختبار هشًا على أجهزة بطيئة.
    expect(performance.now() - started).toBeLessThan(3000);
  });
});
