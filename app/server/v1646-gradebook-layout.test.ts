import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18nSource = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");

function loadI18n() {
  const document: any = {
    documentElement: { dataset: {}, lang: "", dir: "", classList: { add() {}, remove() {} } },
    body: null,
    title: "",
  };
  const window: any = {};
  const run = new Function("window", "document", "localStorage", "MutationObserver", "Node", "NodeFilter", i18nSource);
  run(window, document, { getItem: () => null }, class {}, { TEXT_NODE: 3, ELEMENT_NODE: 1 }, { SHOW_TEXT: 4 });
  return window.teacherAssistantI18n;
}

describe("1.6.46 gradebook print layout and entered-name protection", () => {
  it("never clips gradebook text vertically or horizontally", () => {
    // أسباب القص القديمة أُزيلت: صف 17px وline-height:1 وoverflow hidden وnowrap وإزاحة لأعلى.
    expect(indexHtml).not.toContain("line-height:1.05;transform:translateY(-2px)");
    expect(indexHtml).not.toContain("rows.length>44?17");
    expect(indexHtml).toContain("line-height:1.45");
    expect(indexHtml).toContain("white-space:normal;overflow:visible;overflow-wrap:break-word");
    expect(indexHtml).toContain(".gradebook-pdf-chip{display:inline-block;margin-top:6px;padding:2px 9px");
    expect(indexHtml).toContain("line-height:1.5}");
    expect(indexHtml).toContain(".gradebook-pdf-meta{flex:none;width:230px");
    expect(indexHtml).toContain("white-space:normal;overflow:visible}");
  });

  it("paginates large classes instead of squeezing rows", () => {
    expect(indexHtml).toContain("const pageCount=Math.max(1,Math.ceil(rows.length/32));");
    expect(indexHtml).toContain("const rowsPerPage=Math.ceil(rows.length/pageCount)||1;");
    expect(indexHtml).toContain("rows.slice(pageIndex*rowsPerPage,(pageIndex+1)*rowsPerPage)");
    expect(indexHtml).toContain("${pageIndex*rowsPerPage+rowIndex+1}");
    expect(indexHtml).toContain("${pageIndex+1}/${pageCount}");
    // 46 تلميذًا = صفحتان متوازنتان 23+23 بدل صفحة واحدة مضغوطة.
    const pageCount = Math.ceil(46 / 32);
    expect(pageCount).toBe(2);
    expect(Math.ceil(46 / pageCount)).toBe(23);
  });

  it("keeps entered student names fully Arabic in other languages", () => {
    const api = loadI18n();
    const names = ["بن سالم خديجة", "بن النوي عبد الرحمان", "بن لحرش بشير", "مسيكة محمد", "بن سالم"];
    for (const language of ["en", "fr", "es", "de", "it"]) {
      for (const name of names) {
        expect(api.translateText(name, language), `${name} -> ${language}`).toBe(name);
      }
    }
    // العبارات الكاملة ما تزال تترجم دون بقايا عربية.
    expect(api.translateText("كراس التنقيط", "fr")).not.toMatch(/[\u0600-\u06ff]/);
    expect(api.translateText("معدل المادة", "fr")).toBe("Moyenne de la matière");
    // حماية صريحة لخلايا الأسماء وقيم الترويسة في دفتر التنقيط.
    expect(indexHtml).toContain('class="gradebook-pdf-cell-text" data-i18n-ignore>${escapeHtml(row.name)}');
    expect(indexHtml).toContain("<span data-i18n-ignore>${teacherName}</span>");
    expect(indexHtml).toContain("<span data-i18n-ignore>${schoolName}</span>");
  });
});
