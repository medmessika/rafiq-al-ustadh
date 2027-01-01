import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("تنسيق الأرقام", () => {
  it("يوحّد الأرقام الهندية والعربية الشرقية إلى أرقام 0–9", () => {
    expect(indexHtml).toContain("function formatLatinNumber(value)");
    expect(indexHtml).toContain("const arabicIndic='٠١٢٣٤٥٦٧٨٩',easternArabicIndic='۰۱۲۳۴۵۶۷۸۹';");
    expect(indexHtml).toContain("replace(/[٠-٩]/g,digit=>String(arabicIndic.indexOf(digit)))");
    expect(indexHtml).toContain("replace(/[۰-۹]/g,digit=>String(easternArabicIndic.indexOf(digit)))");
  });

  it("يعرض معدل المادة في الواجهة وPDF بالأرقام 0–9", () => {
    expect(indexHtml).toContain("{{ formatLatinNumber(finalGrade(activeGradeStudent)) }}/{{ stageMaxScore() }}");
    expect(indexHtml).toContain("{{ formatLatinNumber(finalGrade(student)) }}/{{ stageMaxScore() }}");
    expect(indexHtml).toContain("input[type=\"number\"],input[type=\"date\"],input[type=\"time\"],input[type=\"datetime-local\"],input[data-latin-numeric],input[data-latin-date],.numeric-display{direction:ltr!important");
    expect(indexHtml).toContain("const shaped=formatLatinNumber(typeof pdf.processArabic==='function'?pdf.processArabic(text):text);");
  });

  it("يفرض الأرقام 0–9 في إعدادات القاعة وقواعد التنقيط وتاريخ التتبع", () => {
    expect(indexHtml).toContain('<html lang="ar-u-nu-latn" dir="rtl">');
    expect(indexHtml).toContain("input[type=\"date\"],input[type=\"time\"],input[type=\"datetime-local\"]");
    expect(indexHtml).toContain('function enforceLatinNumeralInputs(root=document)');
    expect(indexHtml).toContain('input.setAttribute(\'lang\',\'en\')');
    expect(indexHtml).toContain('input.setAttribute(\'dir\',\'ltr\')');
    expect(indexHtml).toContain("new Intl.DateTimeFormat('ar-DZ-u-nu-latn'");
  });

  it("لا يترك حقول Android الأصلية تعرض أرقام لغة الهاتف المحلية", () => {
    expect(indexHtml).toContain('input[type="number"]:not([data-latin-numeric]),input[type="date"]:not([data-latin-date])');
    expect(indexHtml).toContain("input.dataset.latinNumeric='true';input.setAttribute('type','text');input.setAttribute('inputmode','decimal');");
    expect(indexHtml).toContain("input.dataset.latinDate='true';input.setAttribute('type','text');input.setAttribute('inputmode','numeric');input.setAttribute('placeholder','YYYY-MM-DD');");
    expect(indexHtml).toContain('function normalizeLatinNumeralInput(event)');
    expect(indexHtml).toContain("document.addEventListener('input',normalizeLatinNumeralInput,true)");
  });
});
