import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser cores
await import("../client/subjects-core.js");
// @ts-expect-error plain browser cores
await import("../client/statistics-core.js");
// @ts-expect-error plain browser cores
await import("../client/students-core.js");
const subjects=(globalThis as any).TeacherAssistantSubjects;
const stats=(globalThis as any).TeacherAssistantStatistics;
const students=(globalThis as any).TeacherAssistantStudents;
const html=readFileSync(new URL("../client/index.html",import.meta.url),"utf8");

describe("primary stage (1.6.101)",()=>{
  it("average /10: languages+maths (continuous+exam)/2, others exam, art/music/PE continuous",()=>{
    expect(subjects.primarySubjectAverage({continuous:8,exam:6},{},"اللغة العربية")).toBe(7);
    expect(subjects.primarySubjectAverage({continuous:8,exam:6},{},"الرياضيات")).toBe(7);
    expect(subjects.primarySubjectAverage({continuous:8,exam:6},{},"اللغة الإنجليزية")).toBe(7);
    expect(subjects.primarySubjectAverage({continuous:8,exam:6},{},"التربية الإسلامية")).toBe(6);
    expect(subjects.primarySubjectAverage({continuous:9,exam:2},{},"التربية التشكيلية")).toBe(9);
    expect(subjects.primarySubjectAverage({continuous:null,exam:6},{},"اللغة العربية",true)).toBeNull();
  });
  it("subjects by level 1-5 and class codes",()=>{
    expect(subjects.primarySubjectsForLevel(1)).toContain("التربية التشكيلية");
    expect(subjects.primarySubjectsForLevel(1)).not.toContain("اللغة الإنجليزية");
    expect(subjects.primarySubjectsForLevel(3)).toContain("اللغة الإنجليزية");
    expect(subjects.primarySubjectsForLevel(5)).toContain("اللغة الفرنسية");
    expect(subjects.primaryClassNameFromCode("1100002")).toBe("1 ابتدائي 2");
    expect(subjects.primaryLevelFromClassName("خامسة ابتدائي 1")).toBe(5);
    expect(students.decodeClassCode("1500003")).toBe("5 ابتدائي 3");
  });
  it("descriptive year1 grades stored per subject, cleared with marks",()=>{
    const key=subjects.subjectKey("primary","اللغة العربية");
    let st={id:1,name:"تلميذ",marks:{}};
    st=subjects.setDescriptive(st,key,{grade:"ب",mastery:"نص"});
    expect(subjects.marksFor(st,key,key).descriptive.grade).toBe("ب");
    expect(subjects.descriptiveGradeLabel("أ")).toBe("تحكم أقصى");
    expect(subjects.DESCRIPTIVE_GRADES.map((g:any)=>g.key)).toEqual(["أ","ب","ج","د"]);
    expect(subjects.PRIMARY_YEAR1_SUBJECTS).toHaveLength(6);
    expect(subjects.clearAllMarks(st).marks[key].descriptive).toBeNull();
  });
  it("statistics primary: pass 5/10, bands /10, رقمنة primary code",()=>{
    const rows=[{name:"أ",groupName:"3 ابتدائي 1",subject:"اللغة العربية",level:"primary",continuous:8,exam:6},
                {name:"ب",groupName:"3 ابتدائي 1",subject:"اللغة العربية",level:"primary",continuous:4,exam:4}];
    const a=stats.analyzeRows(rows,{formula:"primary",continuous:1,exam:1});
    expect(a.passed).toBe(1); expect(a.average).toBe("5.50");
    expect(a.distribution[a.distribution.length-1].label).toContain("10");
    const sheet={name:"1300001",matrix:[["وثيقة حجز النقاط الفصل الأول 2026-2027 الفوج التربوي : ثالثة ابتدائي 1 مادة : اللغة العربية"],
      [1300001,20261,1,1],["matricule","nom","prenom","date_n","01","09","obs"],
      ["رقم التعريف","اللقب","الاسم","تاريخ الميلاد","التقويم المستمر /10","الاختبار /10","التقديرات"],
      ["123","لقب","اسم","2018-01-01",8,6,""]]};
    const parsed=stats.parseWorkbookMatrices([sheet]);
    expect(parsed.rows[0].groupName).toBe("3 ابتدائي 1");
    expect(parsed.rows[0].level).toBe("primary");
    const imp=students.parseStudentWorkbookMatrices([sheet]);
    expect(imp.groups[0].sourceName).toBe("3 ابتدائي 1");
    expect(imp.totalCount).toBe(1);
  });
  it("UI: descriptive context منشور 522, mastery print, /10 gradebook, version",()=>{
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(html).toContain("كشف مستويات التحكم");
    expect(html).toContain("exportMasteryPdf");
    expect(html).toContain("level===3&&subject==='اللغة الإنجليزية'");
    expect(html).toContain("العلامة من 10 · بلا معامل");
    expect(html).toContain("stageMaxScore()");
  });
});
