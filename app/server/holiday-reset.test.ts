import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

// 1.6.52: أرشفة الموسم وإعادة ضبط البيانات دُمجتا في «نهاية الموسم»
// واحدة؛ لم تعد هناك بطاقة عطلة مكررة محيرة.
describe("نهاية الموسم الموحدة", () => {
  it("يعرض عملية واحدة واضحة دون بطاقة إعادة ضبط مكررة", () => {
    expect(html).toContain("نهاية الموسم");
    expect(html).toContain("أرشفة هذا الموسم");
    expect(html).toContain("بدء موسم جديد");
    expect(html).not.toContain("إدارة العطلة");
    expect(html).not.toContain("holidayReset");
  });

  it("يؤرشف وينشئ نسخة احتياطية قبل تفريغ البيانات التعليمية فقط", () => {
    expect(html).toContain("const archive={id:snapshotId('season')");
    expect(html).toContain("await createLocalBackup('before-new-season')");
    expect(html).toContain("for(const store of academicStoreNames)await clearStore(store)");
    expect(html).toContain("const academicStoreNames = backupCore.ACADEMIC_STORES");
    expect(html).toContain("تبقى بيانات الأستاذ وإعدادات التطبيق كما هي");
  });

  it("يطلب تأكيدًا واضحًا قبل أي تفريغ", () => {
    expect(html).toContain("تُنشأ نسخة احتياطية أولاً");
    expect(html).toContain("متابعة؟");
  });
});
