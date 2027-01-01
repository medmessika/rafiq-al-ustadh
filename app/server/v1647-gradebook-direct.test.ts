import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("1.6.47 gradebook PDF: previous export conditions + user modifications", () => {
  it("uses the direct vector path, not html2canvas, for the gradebook", () => {
    expect(indexHtml).toContain("const pages=gradebookPdfDirectData({blank});");
    expect(indexHtml).toContain("return await renderGradebookPdfDirect(pages,filename,testOptions?.download!==false,{manual:blank});");
  });

  it("does not double-reverse Arabic: processArabic output is already visual order", () => {
    expect(indexHtml).toContain("pdf.setR2L(false);");
    expect(indexHtml).not.toContain("pdf.setR2L(settings.language==='ar')");
  });

  it("keeps previous page conditions: A4 portrait, 4mm margins, header/footer, column widths", () => {
    expect(indexHtml).toContain("const pageLeft=4,pageRight=206,headerY=4,headerH=25,tableY=33,headerHeight=12.5,footerY=289;");
    expect(indexHtml).toContain("{key:'name',label:'اسم التلميذ',width:46}");
    expect(indexHtml).toContain("{key:'advice',label:'الإرشاد',width:52}");
    expect(indexHtml).toContain("orientation:'portrait',unit:'mm',format:'a4'");
  });

  it("never clips cell text: shrink-to-fit and pagination above 50 rows", () => {
    expect(indexHtml).toContain("options.maxWidth");
    expect(indexHtml).toContain("maxWidth:column.width-2");
    expect(indexHtml).toContain("start+=50");
    expect(indexHtml).toContain("pageLabel:`${index+1}/${chunks.length}`");
  });

  it("entered student names are drawn raw, never partially translated", () => {
    expect(indexHtml).toContain("raw:column.key==='name'");
    expect(indexHtml).toContain("options.raw?String(rawText)");
  });

  it("mirrors layout for LTR languages and timestamps the filename", () => {
    expect(indexHtml).toContain("rtl:(settings.language||'ar')==='ar'");
    expect(indexHtml).toContain("const rtl=metadata.rtl!==false;");
    expect(indexHtml).toContain("stamp=`${now.getFullYear()}-");
    expect(indexHtml).toContain("تم حفظ «${finalName}» في مجلد المستندات/رفيق الأستاذ.");
  });

  it("generates a real PDF with correctly ordered Arabic via jsPDF processArabic", async () => {
    const { jsPDF } = await import("jspdf");
    const font = readFileSync(resolve(process.cwd(), "client/public/assets/amiri-regular-gradebook-pdf.ttf")).toString("base64");
    const pdf: any = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    pdf.addFileToVFS("Amiri-Regular.ttf", font);
    pdf.addFont("Amiri-Regular.ttf", "Amiri", "normal");
    pdf.setFont("Amiri", "normal");
    pdf.setR2L(false);
    const shaped = pdf.processArabic("كراس التنقيط");
    // Visual-order presentation forms: first glyph is the final letter's form, not a plain reversal.
    expect(shaped).not.toBe("طيقنتلا سارك");
    pdf.text(shaped, 105, 30, { align: "center" });
    pdf.text(pdf.processArabic("عدد التلاميذ: 46"), 105, 45, { align: "center" });
    const bytes = new Uint8Array(pdf.output("arraybuffer"));
    expect(bytes.length).toBeGreaterThan(1000);
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("%PDF");
  });
});
