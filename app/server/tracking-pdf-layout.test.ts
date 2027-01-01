import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("tracking PDF print layout", () => {
  it("uses the direct A4 drawing system of the gradebook", () => {
    expect(indexHtml).toContain("function drawTrackingPdfPage(pdf,page,metadata)");
    expect(indexHtml).toContain("await configureGradebookPdfFont(pdf)");
    expect(indexHtml).toContain("pdf.setFillColor(16,58,90)");
    expect(indexHtml).toContain("pdf.setFillColor(82,197,220)");
  });

  it("keeps tracking columns in gradebook-style bordered cells", () => {
    expect(indexHtml).toContain("{key:'absence',label:'غياب',width:12}");
    expect(indexHtml).toContain("{key:'late',label:'تأخر',width:12}");
    expect(indexHtml).toContain("{key:'behavior',label:'سلوك',width:12}");
    expect(indexHtml).toContain("{key:'notebook',label:'الكراس',width:14}");
    expect(indexHtml).toContain("{key:'participation',label:'المشاركة',width:14}");
    expect(indexHtml).toContain("{key:'score',label:'النقطة',width:17}");
    expect(indexHtml).toContain("{key:'notes',label:'الملاحظات',width:76}");
    expect(indexHtml).toContain("إمضاء الأستاذ: __________________");
    expect(indexHtml).toContain("الصفحة: 1/1");
  });

  it("renders tracking rows directly from reviewed report data", () => {
    expect(indexHtml).toContain("function trackingPdfDirectData(groupId)");
    expect(indexHtml).toContain("function trackingPdfCellText(pdf,value,maxWidth,fontSize)");
    expect(indexHtml).toContain("participationPoints");
    expect(indexHtml).toContain("notebookPoints");
    expect(indexHtml).toContain("score:row[4]??'—'");
    expect(indexHtml).toContain("notes:row[5]||'—'");
  });
});
