import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("إضافة التلميذ يدوياً على الهاتف", () => {
  it("يجعل نافذة التلميذ قابلة للتمرير بعرض الهاتف ويثبت زر الحفظ", () => {
    expect(indexHtml).toContain("class=\"modal-viewport fixed inset-0");
    expect(indexHtml).toContain("class=\"g-modal student-modal g-card");
    expect(indexHtml).toContain("evaluationProfile(currentStage())");
    expect(indexHtml).toContain("defaultSchoolYear,evaluationProfile,evaluationRuleStage");
    expect(indexHtml).toContain("max-height:calc(100dvh - 1.5rem)");
    expect(indexHtml).toContain("overflow-y:auto");
    expect(indexHtml).toContain("class=\"student-form-actions");
    expect(indexHtml).toContain('type="button" class="g-btn g-btn-primary" @click="saveStudent"');
  });

  it("يثبت القسم تلقائياً ويتحقق من وجوده قبل حفظ التلميذ", () => {
    expect(indexHtml).toContain("const fallbackGroupId=Number(selectedStudentsGroupId.value)||Number(trackingGroupId.value)||Number(contextGroupId.value)||Number(groups.value[0]?.id)||0");
    expect(indexHtml).toContain("groupId:Number(student.groupId)||fallbackGroupId");
    expect(indexHtml).toContain("groups.value.some(group=>Number(group.id)===groupId)");
    expect(indexHtml).toContain("اختر قسماً صحيحاً قبل الحفظ.");
    expect(indexHtml).toContain("selectedStudentsGroupId.value=groupId;contextGroupId.value=groupId");
  });

  it("يحافظ على الاستيراد الموجود ولا يغيّر مسار الحفظ العام", () => {
    expect(indexHtml).toContain("async function importExcel");
    expect(indexHtml).toContain("await addRow('students',withPracticalZero(clone(item.row)))");
    expect(indexHtml).toContain("async function saveStudent()");
    expect(indexHtml).toContain("studentForm.name");
    expect(indexHtml).toContain("Number.parseInt(String(studentForm.groupId??''),10)");
    expect(indexHtml).toContain("أضف قسماً أولاً ثم سجّل التلميذ.");
  });
});
