import { describe, expect, it } from "vitest";
import { normalizeProgressionAnalysis, progressionInputSchema } from "./progression";

describe("استيراد التدرجات", () => {
  it("يقبل PDF وصور التدرجات ضمن حد الرفع الآمن", () => {
    expect(progressionInputSchema.parse({
      fileName: "تدرج المعلوماتية.pdf",
      mimeType: "application/pdf",
      dataUrl: "data:application/pdf;base64,AA==",
    }).fileName).toBe("تدرج المعلوماتية.pdf");
  });

  it("ينظف النتائج ويحافظ على الوحدات والعناصر القابلة للاختيار", () => {
    const result = normalizeProgressionAnalysis({
      sourceSummary: "  برنامج   معلوماتية ",
      curricula: [{
        subject: " المعلوماتية ", stage: " الثانوي ", level: " 1 ثانوي ", track: " جذع مشترك علوم وتكنولوجيا ", schoolYear: "", notes: " ", confidence: 1.2,
        units: [{ title: " بيئة التعامل ", notes: "", hours: " 12 س ", lessons: [{ title: " تقنية المعلومات ", elements: [" المعلومات ", "المعلومات"], competencies: [" استيعاب المفهوم "], activities: [], notes: "", hours: "" }] }],
      }],
    });
    expect(result.sourceSummary).toBe("برنامج معلوماتية");
    expect(result.curricula[0].confidence).toBe(1);
    expect(result.curricula[0].units[0].lessons[0].elements).toEqual(["المعلومات"]);
  });
});
