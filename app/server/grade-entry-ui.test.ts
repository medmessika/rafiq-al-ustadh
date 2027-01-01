import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("واجهة التنقيط المستقلة", () => {
  it("تربط اختيار القسم بقائمة تلاميذه ودالة حفظ العلامات", () => {
    expect(indexHtml).toContain("const gradesGroupId = ref(0)");
    expect(indexHtml).toContain("const gradesGroupStudents = computed");
    expect(indexHtml).toContain("async function saveStudentScore");
    expect(indexHtml).toContain("gradesGroupId,gradesGroupStudents,gradesActiveIndex,activeGradeStudent");
    expect(indexHtml).toContain("validateScoreInput,saveStudentScore");
  });

  it("تعرض التقويم التلقائي وحقول الفرض والاختبار والتطبيقي والمعدل النهائي", () => {
    expect(indexHtml).toContain('<th class="py-3 px-3 w-32">التقويم المستمر</th>');
    expect(indexHtml).toContain("marksFor(student,key).continuous");
    expect(indexHtml).toContain("imported!==null");
    expect(indexHtml).toContain("حُسب من التتبع");
    expect(indexHtml).toContain("const continuous = continuousGrade(s); // التقويم المستمر (01)");
    expect(indexHtml).toContain("const continuous=continuousGrade(student);");
    expect(indexHtml).toContain('>أعمال تطبيقية</th>');
    expect(indexHtml).toContain('>التعبير الشفوي</th>');
    expect(indexHtml).toContain('معدل الفروض</th>');
    expect(indexHtml).toContain('علامة الاختبار</th>');
    expect(indexHtml).not.toContain('>التقويم المستمر (01)<');
    expect(indexHtml).not.toContain('>أعمال تطبيقية (02)<');
    expect(indexHtml).toContain("finalGrade(student)");
  });

  it("تقدم بطاقة هاتفية تثبت هوية التلميذ وتدعم التنقل المباشر والمتسلسل", () => {
    expect(indexHtml).toContain('class="mobile-grade-entry g-card p-4 md:hidden"');
    expect(indexHtml).toContain("const gradesActiveIndex = ref(0)");
    expect(indexHtml).toContain("const activeGradeStudent = computed");
    expect(indexHtml).toContain("const gradeEntryPosition = computed");
    expect(indexHtml).toContain("function selectGradeStudent(index)");
    expect(indexHtml).toContain("function moveGradeStudent(step)");
    expect(indexHtml).toContain("انتقل مباشرة إلى تلميذ");
    expect(indexHtml).toContain("التالي ›");
    expect(indexHtml).toContain("‹ السابق");
    expect(indexHtml).toContain("gradesActiveIndex,activeGradeStudent,gradeEntryPosition,firstIncompleteGradeIndex,remainingGradeEntries,goToFirstIncompleteGrade,selectGradeStudent,moveGradeStudent");
    expect(indexHtml).toContain("أول تلميذ بلا علامة");
    expect(indexHtml).toContain("بقي <span class=\"numeric-display\">{{ formatLatinNumber(remainingGradeEntries) }}");
  });

  it("يمنع حفظ العلامات خارج المجال من 0 إلى 20 حتى لو تجاوزت خصائص الحقل", () => {
    expect(indexHtml).toContain("function clampScore(value)");
    expect(indexHtml).toContain("Math.max(0,Math.min(stageMaxScore(),num))");
    expect(indexHtml).toContain("function validateScoreInput(event)");
    expect(indexHtml).toContain("بين 0 و'+stageMaxScore()+'؛ صُححت تلقائياً.");
    expect(indexHtml).toContain("@input=\"validateScoreInput($event)\"");
    expect(indexHtml).toContain("inputmode=\"decimal\"");
    expect(indexHtml).toContain("oralScore:'oral'");
  });

  it("يحافظ على العلامات الخارجية في الكراس المستورد ويضيف التقويم والتقديرات فقط", () => {
    expect(indexHtml).toContain("function mergeImportedGradebookSheet(ws,group)");
    expect(indexHtml).toContain("const existingSheet=gradebookTemplate&&wb.Sheets[sheetName];");
    expect(indexHtml).toContain("const result=externalOnly?mergeImportedGradebookSheet(existingSheet,group):fillApplicationGradebookSheet(existingSheet,group);");
    expect(indexHtml).toContain("setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:4}),continuous,'n');");
    expect(indexHtml).toContain("const practical=gradebookNumericValue(ws[XLSX.utils.encode_cell({r:row,c:5})]?.v);");
    expect(indexHtml).toContain("const testScore=gradebookNumericValue(ws[XLSX.utils.encode_cell({r:row,c:6})]?.v);");
    expect(indexHtml).toContain("const examScore=gradebookNumericValue(ws[XLSX.utils.encode_cell({r:row,c:7})]?.v);");
    expect(indexHtml).toContain("تم تحميل كراس التنقيط وربط ${autoLinked} قسم/أقسام تلقائياً.");
    expect(indexHtml).toContain("Object.keys(sheetMapping).forEach(key=>delete sheetMapping[key]);");
    expect(indexHtml).toContain("window.__teacherAssistantGradebookE2E={mergeImportedGradebookSheet,fillApplicationGradebookSheet");
    expect(indexHtml).not.toContain("wb.Sheets[sheetName] = ws");
  });

  it("يعرض زرين واضحين لمساري التعبئة الجزئية والكاملة", () => {
    expect(indexHtml).toContain("@click=\"exportGradebook('external')\"");
    expect(indexHtml).toContain("تعبئة التقويم والتقديرات فقط");
    expect(indexHtml).toContain("يحافظ على الفروض والاختبار والتطبيقي الموجودة في الملف.");
    expect(indexHtml).toContain("@click=\"exportGradebook('all')\"");
    expect(indexHtml).toContain("تعبئة جميع خانات التنقيط");
    expect(indexHtml).toContain("function fillApplicationGradebookSheet(ws,group)");
    expect(indexHtml).toContain("const externalOnly=mode==='external';");
    expect(indexHtml).toContain("setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:5}),practical!==null&&!isNaN(practical)?practical:'','n');");
  });

  it("يستبدل قيمة حقل العلامة عند أول كتابة بلا تحديد نص ولا حفظ أثناء الكتابة", () => {
    expect(indexHtml).not.toContain("event?.target?.select?.()");
    expect(indexHtml).toContain("input.dataset.scoreReplace='1'");
    expect(indexHtml).toContain("delete input.dataset.scoreReplace");
    expect(indexHtml).toContain("input.dataset.scoreDraft=input.value");
    expect(indexHtml).toContain("studentNotesList(student.id)");
    expect(indexHtml).toContain("@blur=\"saveStudentScore(activeGradeStudent,'testScore'");
  });
});
