import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("النسخ الاحتياطي التلقائي وأرشيف المواسم", () => {
  it("ينشئ مخازن محلية مستقلة للنسخ والأرشيف", () => {
    expect(html).toContain("const backupStoreNames = backupCore.REPLACE_STORES");
    expect(html).toContain("const storeNames = backupCore.STORE_NAMES");
    expect(html).toContain("backupSnapshots:'&id,createdAt,schoolYear'");
    expect(html).toContain("seasonArchives:'&id,schoolYear,archivedAt'");
    expect(html).toContain("teacherAssistantDb.version(2).stores");
  });

  it("يحتفظ بعدد محدود من النسخ التلقائية ويؤجل الحفظ بعد التغيير", () => {
    expect(html).toContain("async function createLocalBackup(reason='auto',force=false)");
    expect(html).toContain("while(snapshots.length>8)");
    expect(html).toContain("function scheduleAutoBackup(reason)");
    expect(html).toContain("scheduleAutoBackup(`record:${store}`)");
    expect(html).toContain("scheduleAutoBackup(`setting:${key}`)");
  });

  it("يحفظ الحالة الحالية قبل أي استعادة ويتيح تصدير واستيراد JSON", () => {
    expect(html).toContain("async function restoreLatestBackup()");
    expect(html).toContain("await createLocalBackup('before-local-restore')");
    expect(html).toContain("await createLocalBackup('before-file-restore')");
    expect(html).toContain("async function backupData()");
    expect(html).toContain("async function restoreData(event)");
  });

  it("يؤرشف الموسم قبل بدء موسم جديد ويحتفظ بخيار الاستعادة", () => {
    expect(html).toContain("async function archiveCurrentSeason()");
    expect(html).toContain("async function startNewSchoolYear()");
    expect(html).toContain("async function restoreSeasonArchive(archive)");
    expect(html).toContain("schoolYear:nextSchoolYearLabel(settings.profile.schoolYear)");
    expect(html).toContain("archiveCurrentSeason,startNewSchoolYear,restoreSeasonArchive");
  });

  it("يعرض واجهة واضحة للنسخ والأرشيف من الإعدادات", () => {
    expect(html).toContain("النسخ الاحتياطي والمواسم الدراسية");
    expect(html).toContain("استعادة آخر نسخة");
    expect(html).toContain("تنزيل نسخة خارجية");
    expect(html).toContain("بدء موسم جديد");
    expect(html).toContain("الأرشيف الموسمي");
    expect(html).toContain("function arrangeSettingsPage(){");
    expect(html).toContain("requestAnimationFrame(arrangeSettingsPage)");
  });
});
