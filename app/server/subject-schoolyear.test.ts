import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const catalogMatch = html.match(/const subjectCatalog=(\{[\s\S]*?\});\s*const evaluationProfiles/);
if (!catalogMatch) throw new Error("تعذر استخراج قائمة المواد من الواجهة");
const subjectCatalog = Function(`return (${catalogMatch[1]})`)() as {
  primary: string[];
  middle: string[];
  high: string[];
};
const normalizeStageMatch = html.match(/function normalizeStage[^\n]+/);
const subjectsForStageMatch = html.match(/function subjectsForStage[^\n]+/);
if (!normalizeStageMatch || !subjectsForStageMatch) throw new Error("تعذر استخراج دالة ترشيح المواد من الواجهة");
const subjectsForStage = Function(
  "subjectCatalog",
  `${normalizeStageMatch[0]}\n${subjectsForStageMatch[0]}; return subjectsForStage;`,
)(subjectCatalog) as (stage: string, secondaryTrack?: string) => string[];

describe("قائمة المواد والموسم الدراسي", () => {
  it("يوفر مواد تدريس جزائرية مباشرة بحسب الطور", () => {
    expect(html).toContain("const subjectCatalog=");
    expect(html).toContain("primary:['اللغة العربية'");
    expect(html).toContain("middle:['اللغة العربية'");
    expect(html).toContain("high:['اللغة العربية وآدابها'");
    expect(html).toContain("علوم الطبيعة والحياة");
    expect(html).toContain("الهندسة الميكانيكية");
    expect(html).toContain("هندسة الطرائق");
    expect(html).toContain("التسيير المحاسبي والمالي");
    expect(subjectCatalog.middle).toContain("المعلوماتية");
    expect(subjectCatalog.high).toContain("المعلوماتية");
    expect(subjectCatalog.middle).not.toContain("الإعلام الآلي");
    expect(subjectCatalog.high).not.toContain("الإعلام الآلي");
    expect(html).not.toContain("الهندسة المعمارية");
    expect(html).not.toContain("الطاقوية");
    expect(html).not.toContain("الأشغال العمومية");
    expect(html).not.toContain("اللغة الإيطالية");
    expect(html).toContain("التربية البدنية والرياضية");
    expect(html).not.toContain("علوم وتقنيات النشاطات البدنية والرياضية");
    expect(html).not.toContain("تخصص تقني أو مهني آخر");
    expect(html).toContain("subjectsForStage(onboardingForm.stage)");
    expect(html).toContain("subjectsForStage(currentStage())");
    expect(html).not.toContain("secondaryTracks");
    expect(html).not.toContain("secondaryTrack");
    expect(html).toContain("onboardingForm.subject=''\"");
    expect(html).not.toContain('v-model="settings.profile.stage"');
  });

  it("يعرض قائمة مواد الثانوي نفسها مباشرة من دون اختيار شعبة", () => {
    const highOptions = subjectsForStage("high");
    expect(highOptions).toEqual(subjectCatalog.high);
    expect(subjectsForStage("التعليم الثانوي")).toEqual(subjectCatalog.high);
    expect(subjectsForStage("التعليم المتوسط")).toEqual(subjectCatalog.middle);
    expect(subjectsForStage("التعليم الابتدائي")).toEqual(subjectCatalog.primary);
    expect(highOptions).toContain("الهندسة الميكانيكية");
    expect(highOptions).toContain("الهندسة الكهربائية");
    expect(highOptions).toContain("الهندسة المدنية");
    expect(highOptions).toContain("التسيير المحاسبي والمالي");
    expect(highOptions).toContain("هندسة الطرائق");
    expect(highOptions).toContain("اللغة الإسبانية");
    expect(highOptions).not.toContain("الهندسة المعمارية");
    expect(highOptions).not.toContain("الطاقوية");
    expect(highOptions).not.toContain("الأشغال العمومية");
  });

  it("يحصر مواد الثانوي في مواد التدريس المعتمدة ويستبعد التخصصات الزائدة", () => {
    const approvedSubjects = [
      "اللغة العربية وآدابها",
      "الفلسفة",
      "العلوم الفيزيائية",
      "علوم الطبيعة والحياة",
      "اللغة الإسبانية",
      "اللغة الألمانية",
      "التسيير المحاسبي والمالي",
      "الهندسة الميكانيكية",
      "الهندسة الكهربائية",
      "الهندسة المدنية",
      "هندسة الطرائق",
    ];
    const excludedSubjects = ["الهندسة المعمارية", "الطاقوية", "الأشغال العمومية", "اللغة الإيطالية"];

    approvedSubjects.forEach((subject) => expect(subjectCatalog.high).toContain(subject));
    excludedSubjects.forEach((subject) => expect(subjectCatalog.high).not.toContain(subject));
  });

  it("يحفظ الموسم الدراسي ويستخدمه في المطبوعات", () => {
    expect(html).toContain("const defaultSchoolYear");
    expect(html).toContain("academicStartYear");
    expect(html).toContain("schoolYear:defaultSchoolYear");
    expect(html).toContain('v-model="onboardingForm.schoolYear"');
    expect(html).toContain('v-model="settings.profile.schoolYear"');
    expect(html).toContain("settings.profile.schoolYear||defaultSchoolYear");
    expect(html).not.toContain("السنة الدراسية : 2025-2026");
  });
});
