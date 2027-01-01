import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/backup-core.js";

const core = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

/* بيانات نموذجية فقط، تشمل كل مخازن Dexie وحقل continuousScore
   ومخزني استيراد الدرجات. */
function sampleStores(): Record<string, any[]> {
  return {
    settings: [
      { key: "profile", value: { teacherName: "أستاذ اختبار", schoolYear: "2026-2027" } },
      { key: "theme", value: "dark" },
    ],
    groups: [{ id: 1, name: "قسم اختبار 1", shortName: "ق1" }],
    students: [
      { id: 11, groupId: 1, regId: "R11", name: "تلميذ نموذجي أ", continuousScore: 14.5, practicalScore: 12, testScore: 10, examScore: 16 },
      { id: 12, groupId: 1, regId: "R12", name: "تلميذ نموذجي ب", continuousScore: null, examScore: 0 },
    ],
    behaviorLogs: [{ id: 21, studentId: 11, groupId: 1, type: "positive", dateISO: "2026-12-01" }],
    lessons: [{ id: 31, groupId: 1, dateISO: "2026-12-01", topic: "درس نموذجي" }],
    lessonPlans: [{ id: 41, subject: "المعلوماتية", title: "مذكرة نموذجية" }],
    lessonDocuments: [{ id: "lesson-doc-1", fileName: "نموذج.pdf", dataUrl: "data:application/pdf;base64,AAAA" }],
    timetable: [{ id: 51, day: "الأحد", start: "08:00", end: "09:00", groupId: 1 }],
    studentNotes: [{ id: 61, studentId: 11, groupId: 1, text: "ملاحظة نموذجية", pinned: true }],
    progressions: [{ id: 71, subject: "المعلوماتية", stage: "high", units: [] }],
    gradeImportSnapshots: [{ id: "grade-import-1", createdAt: "2026-12-17T10:00:00.000Z", sourceName: "رقمنة.xlsx" }],
    gradeImportChanges: [{ id: 81, importId: "grade-import-1", studentId: 11, field: "continuousScore", previousValue: null, newValue: 14.5 }],
    backupSnapshots: [{ id: "backup-1", createdAt: "2026-12-20T10:00:00.000Z", schoolYear: "2026-2027", payload: { format: "teacher-assistant-backup", version: 2, stores: {} } }],
    termArchives: [{ id: "term-1", term: "الفصل الأول", schoolYear: "2026-2027", archivedAt: "2027-01-10T10:00:00.000Z", scores: [] }],
    seasonArchives: [{ id: "season-1", schoolYear: "2025-2026", archivedAt: "2026-07-01T10:00:00.000Z", payload: { format: "teacher-assistant-backup", version: 2, stores: {} } }],
  };
}

describe("النسخ الاحتياطي والاستعادة — دورة كاملة", () => {
  it("يصدّر كل المخازن في النسخة الخارجية ويستعيدها مطابقة بعد مسح كامل", () => {
    const stores = sampleStores();
    const payload = core.createPayload(stores, {
      reason: "manual-export", includeLocalStores: true,
      exportedAt: "2026-12-27T10:00:00.000Z", schoolYear: "2026-2027",
    });
    expect(payload.version).toBe(5);
    expect(Object.keys(payload.stores).sort()).toEqual([...core.STORE_NAMES].sort());

    /* محاكاة ملف JSON ثم قاعدة فارغة تمامًا */
    const filePayload = JSON.parse(JSON.stringify(payload));
    const empty: Record<string, any[]> = {};
    for (const store of core.STORE_NAMES) empty[store] = [];
    const plan = core.planRestore(filePayload, empty);

    for (const store of core.REPLACE_STORES) {
      if (store === "lessonDocuments") continue; // 1.6.65: يكتسب blobRef عند الاستعادة
      expect(plan.replace[store], store).toEqual(stores[store]);
    }
    expect(plan.replace.lessonDocuments[0].dataUrl).toBe(stores.lessonDocuments[0].dataUrl);
    expect(plan.replace.lessonDocuments[0].blobRef).toBeTruthy();
    for (const store of core.MERGE_STORES) {
      if (store === "documentBlobs") continue; // 1.6.65: محتوى الوثيقة في سجلها الحي مرة واحدة
      expect(plan.merge[store], store).toEqual(stores[store]);
    }
    expect(plan.merge.documentBlobs).toEqual([]);
    expect(plan.replace.students[0].continuousScore).toBe(14.5);
    expect(plan.replace.gradeImportChanges[0].field).toBe("continuousScore");
  });

  it("النسخة الداخلية تستثني مخزني النسخ والأرشيف تجنبًا للتضخم المتداخل", () => {
    const payload = core.createPayload(sampleStores(), { reason: "auto" });
    expect(payload.stores.backupSnapshots).toBeUndefined();
    expect(payload.stores.seasonArchives).toBeUndefined();
    expect(payload.stores.students).toHaveLength(2);
  });

  it("استعادة نسخة قديمة version 2 تحفظ النسخ التلقائية والأرشيف الحاليين", () => {
    const stores = sampleStores();
    const oldPayload = {
      format: "teacher-assistant-backup", version: 2, exportedAt: "2026-12-17T10:00:00.000Z",
      stores: Object.fromEntries(core.REPLACE_STORES.map((s: string) => [s, stores[s]])),
    };
    const current = {
      backupSnapshots: [{ id: "backup-before-restore", createdAt: "2026-12-27T11:00:00.000Z" }],
      seasonArchives: stores.seasonArchives,
    };
    const plan = core.planRestore(oldPayload, current);
    expect(plan.merge.backupSnapshots).toEqual(current.backupSnapshots);
    expect(plan.merge.seasonArchives).toEqual(stores.seasonArchives);
    expect(plan.replace.students).toEqual(stores.students);
  });

  it("يدمج النسخ والأرشيف الواردين مع الحاليين دون محو نسخة ما قبل الاستعادة", () => {
    const stores = sampleStores();
    const payload = core.createPayload(stores, { includeLocalStores: true });
    const current = {
      backupSnapshots: [{ id: "backup-before-restore", createdAt: "2026-12-27T11:00:00.000Z" }],
      seasonArchives: [{ id: "season-current", schoolYear: "2026-2027", archivedAt: "2026-12-27T11:00:00.000Z" }],
    };
    const plan = core.planRestore(payload, current);
    expect(plan.merge.backupSnapshots.map((r: any) => r.id).sort())
      .toEqual(["backup-1", "backup-before-restore"]);
    expect(plan.merge.seasonArchives.map((r: any) => r.id).sort())
      .toEqual(["season-1", "season-current"]);
  });

  it("يرفض الملفات التالفة قبل أي مسح", () => {
    const good = core.createPayload(sampleStores(), { includeLocalStores: true });
    const corrupt = (mutate: (p: any) => void) => {
      const p = JSON.parse(JSON.stringify(good));
      mutate(p);
      return p;
    };
    expect(() => core.validatePayload(null)).toThrow(/غير صالح/);
    expect(() => core.validatePayload({ stores: "x" })).toThrow(/غير صالح/);
    expect(() => core.validatePayload({ format: "other", stores: {} })).toThrow(/صيغة/);
    expect(() => core.validatePayload(corrupt((p) => { p.version = 99; }))).toThrow(/أحدث/);
    expect(() => core.validatePayload(corrupt((p) => { p.stores.students = {}; }))).toThrow(/تالف/);
    expect(() => core.validatePayload(corrupt((p) => { p.stores.students.push({ name: "بلا معرّف" }); }))).toThrow(/بلا معرّف/);
    expect(() => core.validatePayload(corrupt((p) => { p.stores.students.push({ ...p.stores.students[0] }); }))).toThrow(/مكرر/);
    expect(() => core.validatePayload({ format: "teacher-assistant-backup", version: 2, stores: {} })).toThrow(/لا يحتوي/);
  });

  it("الواجهة مربوطة بمنطق النسخ والأصول محلية دون Manus", () => {
    expect(html).toContain('src="/backup-core.js"');
    expect(html).toContain("backupCore.planRestore(payload,currentStores)");
    expect(html).toContain("collectBackupPayload('manual-export',true)");
    expect(html).toContain("teacherAssistantDb.transaction('rw'");
    expect(html).not.toContain("/manus-storage/");
    for (const asset of ["app-icon.png", "teacher-pattern.svg", "teacher-hero.svg", "amiri-regular-gradebook-pdf.ttf"]) {
      expect(existsSync(resolve(process.cwd(), "client/public/assets", asset)), asset).toBe(true);
      expect(html).toContain(`assets/${asset}`);
    }
    const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");
    expect(buildScript).toContain('"backup-core.js"');
    expect(buildScript).toContain('"public", "assets"');
    expect(buildScript).not.toContain("/manus-storage/");
  });
});
