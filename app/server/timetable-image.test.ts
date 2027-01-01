import { describe, expect, it } from "vitest";
import { normalizeTimetableImageAnalysis, normalizeTimetableTime, timetableImageInputSchema } from "./timetable-image";

describe("تحليل صورة الجدول", () => {
  it("يقبل صورة جدول ويمنع صيغ الملفات غير المدعومة", () => {
    expect(timetableImageInputSchema.parse({ fileName: "جدول.jpg", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,AA==" }).mimeType).toBe("image/jpeg");
    expect(() => timetableImageInputSchema.parse({ fileName: "جدول.pdf", mimeType: "application/pdf", dataUrl: "data:application/pdf;base64,AA==" })).toThrow();
  });

  it("يوحّد توقيت رؤوس الأعمدة ويزيل الصفوف غير القابلة للحفظ والتكرار", () => {
    expect(normalizeTimetableTime("08h")).toBe("08:00");
    expect(normalizeTimetableTime("١٣:٣٠")).toBe("13:30");
    expect(normalizeTimetableTime("25:00")).toBe("");
    const result = normalizeTimetableImageAnalysis({
      sourceSummary: "  جدول  أسبوعي ",
      slots: [
        { day: "sunday", start: "08h", end: "09h", groupLabel: " 1ع1 ", room: "", confidence: 1.4 },
        { day: "sunday", start: "08:00", end: "09:00", groupLabel: "1ع1", room: "", confidence: 0.7 },
        { day: "monday", start: "غير معروف", end: "09h", groupLabel: "2ع1", room: "", confidence: 0.5 },
      ],
    });
    expect(result.sourceSummary).toBe("جدول أسبوعي");
    expect(result.slots).toEqual([{ day: "sunday", start: "08:00", end: "09:00", groupLabel: "1ع1", room: "", confidence: 1 }]);
  });
});
