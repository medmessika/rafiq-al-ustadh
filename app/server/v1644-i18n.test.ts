import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const i18nSource = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const ARABIC = /[\u0600-\u06ff]/;

// DOM بسيط يكفي لتشغيل i18n.js كما في المتصفح دون بيئة كاملة.
class FakeText {
  nodeType = 3;
  parentElement: any = null;
  __i18nSource?: string;
  __i18nLast?: string;
  __i18nLang?: string;
  constructor(public nodeValue: string) {}
}

class FakeElement {
  nodeType = 1;
  childNodes: any[] = [];
  dataset: Record<string, string> = {};
  parentElement: any = null;
  private attributes = new Map<string, string>();
  constructor(public tagName = "DIV") {}
  append(...nodes: any[]) {
    for (const node of nodes) {
      node.parentElement = this;
      this.childNodes.push(node);
    }
    return this;
  }
  closest() {
    return null;
  }
  hasAttribute(name: string) {
    return this.attributes.has(name);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  querySelectorAll() {
    const found: any[] = [];
    const walk = (element: FakeElement) => {
      for (const child of element.childNodes) {
        if (child.nodeType !== 1) continue;
        if (["placeholder", "title", "aria-label"].some((name) => child.hasAttribute(name))) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }
}

function loadI18n(body: FakeElement) {
  const observers: any[] = [];
  class FakeMutationObserver {
    records: any[] = [];
    disconnected = false;
    constructor(public callback: (records: any[]) => void) {
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
    takeRecords() {
      const records = this.records;
      this.records = [];
      return records;
    }
  }
  const document: any = {
    documentElement: { dataset: {}, lang: "", dir: "" },
    body,
    title: "",
    createTreeWalker(root: any) {
      const texts: FakeText[] = [];
      const walk = (node: any) => {
        for (const child of node.childNodes || []) {
          if (child.nodeType === 3) texts.push(child);
          else walk(child);
        }
      };
      walk(root);
      let index = 0;
      return { nextNode: () => texts[index++] || null };
    },
  };
  const window: any = {};
  const run = new Function("window", "document", "localStorage", "MutationObserver", "Node", "NodeFilter", i18nSource);
  run(window, document, { getItem: () => null }, FakeMutationObserver, { TEXT_NODE: 3, ELEMENT_NODE: 1 }, { SHOW_TEXT: 4 });
  return { api: window.teacherAssistantI18n, document, observers };
}

describe("1.6.44 i18n performance and missing translations", () => {
  it("keeps the public API and compiles dictionaries once with a cache", () => {
    const { api } = loadI18n(new FakeElement("BODY"));
    expect(Object.keys(api).sort()).toEqual(
      ["dictionaries", "getLanguage", "install", "languageOptions", "refresh", "translateRoot", "translateText"].sort(),
    );
    expect(api.languageOptions.map((item: any) => item.code)).toEqual(["ar", "en", "fr", "es", "de", "it"]);
    // تجميع مرة واحدة + cache + تجميع الطفرات، لا بناء قواميس داخل translateText.
    expect(i18nSource).toContain("translationCache");
    expect(i18nSource).toContain("getLanguageIndex");
    expect(i18nSource).toContain("requestAnimationFrame");
    expect(i18nSource).toContain("takeRecords");
    const translateTextBody = i18nSource.slice(i18nSource.indexOf("function translateText("), i18nSource.indexOf("let activeLanguage"));
    expect(translateTextBody).not.toContain("Object.entries");
    expect(translateTextBody).not.toContain(".sort(");
    expect(translateTextBody).not.toContain("new RegExp");
  });

  it("translates report, gradebook, export and lock samples in all five languages", () => {
    const { api } = loadI18n(new FakeElement("BODY"));
    const exactPhrases = [
      // التقرير الإحصائي
      "المتفوقون الخمسة",
      "نسبة 10 فأكثر",
      "التقرير الشامل لجميع الأقسام",
      "قاعدة حساب المعدل",
      "مكونات التقويم",
      "الحالات الخاصة والقراءة التربوية:",
      "من 10 إلى أقل من 14",
      // دفتر التنقيط
      "سجل العلامات والتقديرات والإرشادات",
      "نتائج جيدة جدا",
      "واصل الاجتهاد",
      "إمضاء الأستاذ:",
      "رقم التسجيل",
      // رسائل التصدير
      "تعذر تصدير كراس التنقيط.",
      "جارٍ إنشاء تقرير تحليل النتائج…",
      "تم تنزيل ملف PDF.",
      // القفل
      "قفل التطبيق",
      "أدخل الرقم السري",
      "رقم سري غير صحيح",
      "تفعيل القفل",
      "تغيير الرقم السري",
      "إيقاف القفل",
    ];
    for (const language of ["en", "fr", "es", "de", "it"]) {
      for (const phrase of exactPhrases) {
        const translated = api.translateText(phrase, language);
        expect(translated, `${phrase} -> ${language}`).toBe(api.dictionaries[language][phrase]);
        expect(translated, `${phrase} -> ${language}`).not.toMatch(ARABIC);
      }
      // عبارات مركّبة بأرقام/فواصل عربية كما تظهر فعلًا في الملفات المصدرة.
      for (const composite of [
        "قائمة المتابعة دون 10 (5)",
        "كراس التنقيط — الفصل الأول",
        "التقييم المستمر، الأعمال التطبيقية، معدل الفروض، الاختبار",
        "تحليل نتائج الفصل الأول في مادة الرياضيات",
        "عدد التلاميذ: 164",
        "صفحة 2/5",
      ]) {
        expect(api.translateText(composite, language), `${composite} -> ${language}`).not.toMatch(ARABIC);
      }
    }
    expect(api.translateText("قفل التطبيق", "fr")).toBe("Verrouillage de l’application");
    expect(api.translateText("أدخل الرقم السري", "en")).toBe("Enter the PIN");
    // أسماء يدخلها المستخدم والنص بلا عربي لا تُمسّ.
    expect(api.translateText("محمد مسيكة", "fr")).toBe("محمد مسيكة");
    expect(api.translateText("Mohamed Messika 123", "fr")).toBe("Mohamed Messika 123");
    expect(api.translateText("التلاميذ", "ar")).toBe("التلاميذ");
    // إعادة ترجمة نص سبق ترجمته عند الاستدعاء المباشر.
    expect(api.translateText("Exam: 12", "fr")).toBe("Examen: 12");
  });

  it("serves repeated and distinct translations fast through the compiled pattern and cache", () => {
    const { api } = loadI18n(new FakeElement("BODY"));
    api.translateText("قائمة المتابعة دون 10 (0)", "fr"); // تجميع القاموس الفرنسي مرة واحدة
    const started = performance.now();
    for (let index = 0; index < 20000; index++) api.translateText(`قائمة المتابعة دون 10 (${index % 50})`, "fr");
    for (let index = 0; index < 5000; index++) api.translateText(`التلاميذ والأقسام ${index} الإعدادات`, "de");
    for (let index = 0; index < 5000; index++) api.translateText(`Mohamed Messika ${index}`, "fr");
    // الحد سخي عمدًا حتى لا يكون الاختبار هشًا؛ التنفيذ القديم كان يبني
    // آلاف الـRegex ويفرز القواميس في كل استدعاء فيتجاوز هذا بكثير.
    expect(performance.now() - started).toBeLessThan(1500);
  });

  it("round-trips ar -> fr -> es -> ar through the saved source without stale translations", () => {
    const title = new FakeText("كراس التنقيط");
    const report = new FakeText("المتفوقون الخمسة");
    const name = new FakeText("محمد مسيكة");
    const input = new FakeElement("INPUT");
    input.setAttribute("placeholder", "بحث عن تلميذ...");
    const body = new FakeElement("BODY").append(new FakeElement().append(title), new FakeElement().append(report), new FakeElement().append(name), input);
    const { api, document } = loadI18n(body);

    expect(api.install("fr")).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");
    expect(document.documentElement.lang).toBe("fr-FR");
    expect(title.nodeValue).toBe("Cahier de notes");
    expect(report.nodeValue).toBe("Les cinq meilleurs élèves");
    expect(name.nodeValue).toBe("محمد مسيكة");
    expect(input.getAttribute("placeholder")).toBe("Rechercher un élève...");

    // من الفرنسية إلى الإسبانية مباشرة عبر المصدر العربي المحفوظ.
    expect(api.install("es")).toBe("es");
    expect(title.nodeValue).toBe("Cuaderno de calificaciones");
    expect(report.nodeValue).toBe("Los cinco alumnos destacados");
    expect(input.getAttribute("placeholder")).toBe("Buscar un alumno...");

    expect(api.install("ar")).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(title.nodeValue).toBe("كراس التنقيط");
    expect(report.nodeValue).toBe("المتفوقون الخمسة");
    expect(name.nodeValue).toBe("محمد مسيكة");
    expect(input.getAttribute("placeholder")).toBe("بحث عن تلميذ...");
    expect(api.getLanguage()).toBe("ar");
  });

  it("batches mutations, ignores its own writes and keeps refresh light", async () => {
    const existing = new FakeText("التلاميذ");
    const body = new FakeElement("BODY").append(new FakeElement().append(existing));
    const { api, observers } = loadI18n(body);
    api.install("fr");
    expect(existing.nodeValue).toBe("Élèves");
    expect(observers).toHaveLength(1);
    const observer = observers[0];

    // دفعة واحدة: عقدة مضافة + تغيير نصي، تُعالج مرة في microtask.
    const added = new FakeText("الإعدادات");
    const addedElement = new FakeElement().append(added);
    body.append(addedElement);
    existing.nodeValue = "التلاميذ والأقسام";
    observer.callback([
      { type: "childList", addedNodes: [addedElement] },
      { type: "characterData", target: existing },
      // كتابتنا نحن لو عادت كطفرة يجب أن تُتخطى بلا حلقة ذاتية.
      { type: "characterData", target: added },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(added.nodeValue).toBe("Paramètres");
    expect(existing.nodeValue).not.toMatch(ARABIC);

    // refresh بنفس اللغة لا يعيد مسح body: تغيير بلا طفرة مراقبة يبقى كما هو
    // حتى تصل طفرته، وهذا ما يجعل onUpdated خفيفًا.
    const manual = new FakeText("الجدول");
    body.append(new FakeElement().append(manual));
    expect(api.refresh()).toBe("fr");
    expect(manual.nodeValue).toBe("الجدول");
    observer.callback([{ type: "characterData", target: manual }]);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(manual.nodeValue).toBe("Emploi du temps");

    // install بنفس اللغة (التنقل بين الصفحات) خفيف أيضًا.
    const manual2 = new FakeText("الجلوس");
    body.append(new FakeElement().append(manual2));
    api.install("fr");
    expect(manual2.nodeValue).toBe("الجلوس");
  });
});
