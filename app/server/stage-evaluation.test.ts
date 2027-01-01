import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(path.resolve(process.cwd(), "client/index.html"), "utf8");

describe("stage-aware evaluation", () => {
  it("defines primary, middle, and high evaluation profiles", () => {
    expect(source).toContain("primary:{label:'التعليم الابتدائي'");
    expect(source).toContain("middle:{label:'التعليم المتوسط'");
    expect(source).toContain("high:{label:'التعليم الثانوي'");
  });

  it("uses the shared stage-aware average in gradebook and Excel paths", () => {
    expect(source).toContain("const average = calculateSubjectAverage(continuous, marks.practical, testScore, examScore, marks.oral);");
    expect(source).toContain("const average=calculateSubjectAverage(continuous,marks.practical,testScore,examScore,marks.oral);");
    expect(source).toContain("const rule=evaluationRulesFor(currentStage(),activeSubjectProfile.value?.name||settings.profile.subject);");
    expect(source).toContain("مجموع (العلامة × المعامل)");
  });

  it("changes manual score labels with the selected stage", () => {
    expect(source).toContain("{{ evaluationProfile(currentStage()).testLabel }} / 20");
    expect(source).toContain("{{ evaluationProfile(currentStage()).examLabel }} / 20");
    expect(source).toContain("v-if=\"evaluationProfile(currentStage()).allowPractical\"");
  });

  it("provides locally saved stage and subject coefficient settings", () => {
    expect(source).toContain("const defaultEvaluationRules=");
    expect(source).toContain("evaluationRuleStage");
    expect(source).toContain("evaluationRuleSubject");
    expect(source).toContain("persistSetting('evaluation',settings.evaluation)");
    expect(source).toContain("data-evaluation-rules-panel");
    expect(source).toContain("حفظ معاملات");
    expect(source).toContain("استعادة الافتراضي");
  });
});
