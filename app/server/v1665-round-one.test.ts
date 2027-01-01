import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser scripts, register globals
import "../client/backup-core.js";
// @ts-expect-error plain browser script
import "../client/notification-pause-core.js";

const backup = (globalThis as any).TeacherAssistantBackup;
const pause = (globalThis as any).TeacherAssistantNotificationPause;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const report = readFileSync(resolve(process.cwd(), "client/statistics-report.js"), "utf8");

const bigDoc = {
  id: "lesson-doc-1", fileName: "مذكرة.pdf", fingerprint: "fp-1",
  dataUrl: "data:application/pdf;base64," + "A".repeat(20000),
  extractedText: "نص ".repeat(1000),
};

describe("1.6.65 round one", () => {
  it("class names are bidi-isolated everywhere and abbreviation is correct", () => {
    expect(html).toContain("function displayClassName(name)");
    expect(html).toContain("'\\u2067'+text+'\\u2069'");
    expect(html).toContain("[/تكنولوجي/,'تك']");
    expect(html).toContain("displayClassName(g.name)");
    expect(html).toContain("displayClassName(getGroupName(");
    expect(html).toContain("displayClassName(currentTrackingGroup.shortName)");
    expect(html).not.toContain(">{{ g.name }}<");
    expect(report).toContain("function bidi(value)");
    expect(report).toContain("bidi(a.groupName)");
    // generateShortName logic extracted and run for the user's example
    const fn = html.slice(html.indexOf("function generateShortName"), html.indexOf("function gradeColor"));
    const formatLatinNumber = (v: any) => String(v ?? "");
    const generateShortName = eval(fn + "; generateShortName");
    expect(generateShortName("أولى جذع مشترك علوم وتكنولوجيا 1")).toBe("1 ج م ع تك 1");
    expect(generateShortName("1 ج م ع تك 1")).toBe("1 ج م ع تك 1");
    expect(generateShortName("1AS Science 2")).toContain("2");
  });

  it("prints tabs became clear buttons keeping original names, summary table fits", () => {
    expect(html).toContain('class="prints-list"'); // 1.6.104 Material list
    expect(html).toContain("prints-list-item");
    for (const label of ["كراس التنقيط", "دفتر النصوص", "الكراس اليومي", "ملخص التتبع"]) {
      expect(html).toContain(`label:'${label}'`);
    }
    expect(html).not.toContain('class="filter-tabs flex gap-6');
    expect(html).toContain("summary-preview-table");
    expect(html).toContain("min-width:560px");
    expect(html).toContain("overflow-x:auto");
  });

  it("period shortcuts week/month/term keep manual dates", () => {
    expect(html).toContain("applySummaryPeriodShortcut('week')");
    expect(html).toContain("applySummaryPeriodShortcut('month')");
    expect(html).toContain("applySummaryPeriodShortcut('term')");
    expect(html).toContain('v-model="summaryFrom"');
    expect(html).toContain('v-model="summaryTo"');
    expect(pause.periodShortcut("week", [], new Date(2026, 11, 28))).toEqual({ from: "2026-12-27", to: "2027-01-02" });
    expect(pause.periodShortcut("month", [], new Date(2026, 11, 28))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(pause.periodShortcut("term",
      [{ name: "اختبارات الفصل الأول", type: "exams", start: "2026-12-06", end: "2026-12-10" },
       { name: "عطلة الشتاء", type: "holiday", start: "2026-12-18", end: "2027-01-02" },
       { name: "اختبارات الفصل الثاني", type: "exams", start: "2027-03-02", end: "2027-03-08" }],
      new Date(2027, 0, 20))).toEqual({ from: "2027-01-03", to: "2027-03-08" });
    expect(pause.periodShortcut("term", [], new Date(2027, 1, 15))).toEqual({ from: "2027-01-01", to: "2027-03-31" });
    for (const phrase of ["هذا الأسبوع", "هذا الشهر", "هذا الفصل"]) expect(i18n).toContain(`"${phrase}"`);
  });

  it("library documents are stored once in export and internal snapshots, restore complete", () => {
    const snapshots = Array.from({ length: 8 }, (_, i) => ({
      id: "backup-" + i, createdAt: `2026-12-2${i}T10:00:00.000Z`,
      payload: { format: backup.FORMAT, version: 3, stores: { lessonDocuments: [bigDoc] } },
    }));
    const stores: Record<string, any[]> = {
      lessonDocuments: [bigDoc], backupSnapshots: snapshots,
      seasonArchives: [{ id: "s1", payload: { format: backup.FORMAT, version: 3, stores: { lessonDocuments: [bigDoc] } } }],
      termArchives: [], documentBlobs: [],
    };
    const exported = backup.createPayload(stores, { includeLocalStores: true });
    const exportedJson = JSON.stringify(exported);
    // content appears exactly once despite 8 snapshots + archive + live row
    expect(exportedJson.split("A".repeat(20000)).length - 1).toBe(1);
    expect(exported.stores.documentBlobs).toHaveLength(1);
    expect(exported.stores.lessonDocuments[0].dataUrl).toBeUndefined();
    expect(exported.stores.backupSnapshots[0].payload.stores.lessonDocuments[0].blobRef).toBeTruthy();

    const internal = backup.createPayload(stores, {});
    expect(JSON.stringify(internal)).not.toContain("A".repeat(20000));
    expect(internal.stores.documentBlobs).toBeUndefined();

    // restore export into empty device: library complete
    const plan = backup.planRestore(JSON.parse(exportedJson), {});
    expect(plan.replace.lessonDocuments[0].dataUrl).toBe(bigDoc.dataUrl);
    expect(plan.replace.lessonDocuments[0].extractedText).toBe(bigDoc.extractedText);
    expect(plan.merge.documentBlobs).toHaveLength(0); // live row holds the single copy

    // restore internal snapshot on same device: resolved from live documents
    const plan2 = backup.planRestore(internal, stores);
    expect(plan2.replace.lessonDocuments[0].dataUrl).toBe(bigDoc.dataUrl);

    // deleted document referenced by snapshot: content retained in documentBlobs
    const deletedStores = { ...stores, lessonDocuments: [] };
    const plan3 = backup.planRestore(
      { format: backup.FORMAT, version: 4, stores: { lessonDocuments: [] } }, deletedStores);
    // old full-content snapshots were normalized and their blob retained once
    expect(plan3.merge.documentBlobs).toHaveLength(1);
    expect(plan3.merge.documentBlobs[0].dataUrl).toBe(bigDoc.dataUrl);
    expect(plan3.merge.backupSnapshots[0].payload.stores.lessonDocuments[0].dataUrl).toBeUndefined();
  });

  it("old v2/v3 backups still restore and version bumped", () => {
    const old = { format: backup.FORMAT, version: 2, stores: { groups: [{ id: 1, name: "قسم" }], lessonDocuments: [bigDoc] } };
    const plan = backup.planRestore(old, {});
    expect(plan.replace.groups).toHaveLength(1);
    expect(plan.replace.lessonDocuments[0].dataUrl).toBe(bigDoc.dataUrl);
    expect(backup.CURRENT_VERSION).toBe(5);
    expect(html).toContain("documentBlobs:'&id,createdAt'");
    expect(html).toContain("retainDocumentBlob");
    expect(html).toContain("normalizeStoredBackupPayloads");
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
