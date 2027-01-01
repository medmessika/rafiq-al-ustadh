import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("PDF كراس التنقيط", () => {
  it("يقدم مطبوعة PDF تلقائية البيانات من قسم كراس التنقيط", () => {
    expect(indexHtml).toContain("function gradebookPdfPages(options={})");
    expect(indexHtml).toContain("async function exportGradebookPdf(testOptions)");
    expect(indexHtml).toContain("تصدير PDF");
    expect(indexHtml).toContain('@click="exportGradebookPdf"');
    expect(indexHtml).toContain("settings.profile.teacherName");
    expect(indexHtml).toContain("settings.profile.subject");
    expect(indexHtml).toContain("settings.profile.schoolYear");
    expect(indexHtml).toContain("gradebookPdfDirectData({blank:Boolean(options.blank)})");
    expect(indexHtml).toContain("const pageCount=Math.max(1,Math.ceil(rows.length/32));");
    expect(indexHtml).toContain("const rowHeight=pageRows.length>28?22:pageRows.length>24?26:30;");
    expect(indexHtml).toContain("const bodyRows=pageRows.map((row,rowIndex)=>{");
    expect(indexHtml).toContain("gradebook-pdf-page ${density}");
    expect(indexHtml).toContain('<col class="col-name">');
    expect(indexHtml).toContain("const compactAdvice=value=>");
    expect(indexHtml).toContain("function autoMapGradebookSheets(workbook=gradebookTemplate)");
    expect(indexHtml).toContain("if(gradebookTemplate)autoMapGradebookSheets(gradebookTemplate);");
    expect(indexHtml).toContain("const compactRating=value=>");
    expect(indexHtml).toContain('class="gradebook-pdf-cell-text"');
    expect(indexHtml).toContain(".gradebook-pdf-page .gradebook-pdf-cell-text{display:block;width:100%;box-sizing:border-box;overflow:visible");
    expect(indexHtml).toContain(".gradebook-pdf-name{text-align:center!important");
    expect(indexHtml).toContain(".gradebook-pdf-advice{text-align:center!important");
    expect(indexHtml).not.toContain("line-height:1.05;transform:translateY(-2px)");
    expect(indexHtml).toContain("function gradebookPdfImportedScores(group,student)");
    expect(indexHtml).toContain("const average=blank?'':calculateSubjectAverage(continuous,imported?.practical??marks.practical,test,exam,oral);");
    expect(indexHtml).toContain('<th rowspan="2">معدل المادة</th>');
    expect(indexHtml).toContain("async function renderGradebookPdfPages(pages,filename,download=true)");
    expect(indexHtml).toContain("const pages=gradebookPdfDirectData({blank});");
    expect(indexHtml).toContain("return await renderGradebookPdfDirect(pages,filename,testOptions?.download!==false,{manual:blank});");
    expect(indexHtml).toContain("width:794px;height:1123px");
    expect(indexHtml).toContain("pdf.addImage(canvas.toDataURL('image/png'),'PNG',4,4,202,286");
  });

  it("يصدر ملف Excel مباشراً من قاعدة البيانات دون قالب رقمنة", () => {
    expect(indexHtml).toContain("async function exportGradebookDatabaseExcel(download=true)");
    expect(indexHtml).toContain("const activeGroups=groups.value.filter(group=>students.value.some(student=>student.groupId===group.id));");
    expect(indexHtml).toContain("XLSX.utils.book_new()");
    expect(indexHtml).toContain("headerRows.map(row=>row.map(cell=>typeof cell==='string'?tr(cell):cell))");
    expect(indexHtml).toContain("معدل المادة /20");
    expect(indexHtml).toContain("كراس-التنقيط-من-قاعدة-البيانات");
    expect(indexHtml).toContain('@click="exportGradebookDatabaseExcel"');
    expect(indexHtml).toContain("دون رفع قالب رقمنة");
    expect(indexHtml).toContain("exportGradebookDatabaseExcel,isInitialized");
  });

  it("يطبع كراساً يدوياً بأسماء التلاميذ فقط من دون أي علامة أو معدل", () => {
    expect(indexHtml).toContain('@click="exportGradebookPdf({blank:true})"');
    expect(indexHtml).toContain('طباعة كراس دون نقاط');
    expect(indexHtml).toContain('const blank=Boolean(testOptions?.blank);');
    expect(indexHtml).toContain("const imported=blank?null:gradebookPdfImportedScores(group,student);");
    expect(indexHtml).toContain("const continuous=blank?'':continuousGrade(student);");
    expect(indexHtml).toContain("const [rating,advice]=blank?['','']:getObservationAndCounsel(average);");
    expect(indexHtml).toContain('كراس التنقيط اليدوي');
  });
});


describe('v1.6.44 generated Excel language',()=>{
 it('translates generated gradebook sheets and filenames but leaves imported templates untouched',()=>{
  expect(indexHtml).toContain("tr(row[8]),tr(row[9])");
  expect(indexHtml).toContain("كراس-التنقيط-كامل')}-${settings.profile.subject");
 });
});
