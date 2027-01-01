import { describe, expect, it } from "vitest";
import { normalizeStudentImportAnalysis, studentImportInputSchema } from "./student-import";

describe("استيراد قوائم التلاميذ من PDF والصور", () => {
  it("يقبل PDF والصور ويرفض الصيغ الأخرى", () => {
    expect(studentImportInputSchema.parse({ fileName: "قائمة.pdf", mimeType: "application/pdf", dataUrl: "data:application/pdf;base64,AA==" }).mimeType).toBe("application/pdf");
    expect(studentImportInputSchema.parse({ fileName: "قائمة.jpg", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,AA==" }).mimeType).toBe("image/jpeg");
    expect(() => studentImportInputSchema.parse({ fileName: "قائمة.xlsx", mimeType: "application/pdf", dataUrl: "bad" })).toThrow();
  });

  it("ينظف الأسماء والتواريخ ويزيل الصفوف المكررة", () => {
    const result = normalizeStudentImportAnalysis({
      sourceSummary: "  قائمة   ممسوحة ",
      groups: [{
        sourceName: "  1 ج م ع 1 ",
        confidence: 1.4,
        students: [
          { name: "  بن   صالح   أحمد ", regId: " 12 ", gender: " ذكر ", birthDate: "2010/6/8" },
          { name: "بن صالح أحمد", regId: "12", gender: "ذكر", birthDate: "2010-06-08" },
          { name: "  تلميذة ثانية ", regId: "", gender: "أنثى", birthDate: "" },
        ],
      }],
    });
    expect(result.sourceSummary).toBe("قائمة ممسوحة");
    expect(result.groups[0].sourceName).toBe("1 ج م ع 1");
    expect(result.groups[0].confidence).toBe(1);
    expect(result.groups[0].students).toHaveLength(2);
    expect(result.groups[0].students[0]).toMatchObject({ name: "بن صالح أحمد", regId: "12", birthDate: "2010-06-08" });
  });

  it("يحذف المجموعة الخالية ولا يخترع اسماً للتلميذ", () => {
    const result = normalizeStudentImportAnalysis({
      sourceSummary: "مصدر",
      groups: [
        { sourceName: "قسم فارغ", confidence: 0.4, students: [] },
        { sourceName: "قسم", confidence: 0.6, students: [{ name: "", regId: "1", gender: "", birthDate: "" }] },
      ],
    });
    expect(result.groups).toEqual([]);
  });
});
