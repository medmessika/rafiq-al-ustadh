import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("عزل تخزين رفيق الأستاذ", () => {
  it("لا يستخدم اسماً عاماً يمكن أن يتعارض مع أدوات الصفحة الخارجية", () => {
    expect(indexHtml).toContain("let teacherAssistantDb = null;");
    expect(indexHtml).not.toContain("let db = null;");
    expect(indexHtml).toContain("teacherAssistantDb = new Dexie('teacher_assistant_db')");
  });

  it("يسجل سبب تعذر الحفظ في وحدة التحكم مع إبقاء رسالة المستخدم البسيطة", () => {
    expect(indexHtml).toContain("console.error(`[Storage] Failed to save ${store}.`,error)");
    expect(indexHtml).toContain("تعذر حفظ البيانات، حاول مرة أخرى.");
  });

  it("يحذف المعرّف الفارغ قبل الإضافة كي يمنح التخزين معرفاً مختلفاً لكل درس جديد", () => {
    expect(indexHtml).toContain("const hasStoredId=payload.id!==undefined&&payload.id!==null&&payload.id!==''");
    expect(indexHtml).toContain("if(!hasStoredId)delete payload.id");
    expect(indexHtml).toContain("if(hasStoredId) await putRow(store,payload); else await addRow(store,payload)");
  });
});
