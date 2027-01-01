import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");
const count = (text: string, needle: string) => text.split(needle).length - 1;

describe("1.6.61 feedback: missing-marks list only (user was on 1.6.58)", () => {
  it("un-sticks single-student grading while the missing list is open so names are not covered", () => {
    // Root cause on the phone: .mobile-grade-entry is position:sticky with
    // z-index 12, so the missing-marks list scrolled underneath it and the
    // student names were hidden behind the grading card.
    expect(html).toContain(".mobile-grade-entry{position:sticky;top:.5rem;z-index:12");
    expect(html).toContain(
      ".mobile-grade-entry.missing-marks-open{position:relative;top:auto;z-index:auto}",
    );
    expect(html).toContain(":class=\"{'missing-marks-open':missingMarksOpen}\"");
    // The list stays below single-student grading, behind its counted button,
    // with clear readable names on an opaque elevated row.
    const card = html.indexOf("تنقيط تلميذ واحد");
    const missing = html.indexOf("العلامات الناقصة أسفل تنقيط تلميذ واحد");
    expect(missing).toBeGreaterThan(card);
    expect(html).toContain("@click=\"toggleMissingMarks($event)\"");
    expect(html).toContain("missingMarksList.totalStudents");
    expect(html).toContain("missingMarksList.totalMissing");
    expect(html).toContain(".missing-marks-card { overflow-anchor: none; position: relative; z-index: 1; }");
    expect(html).toContain(".missing-marks-student { display: block; width: 100%; min-width: 0; text-align: start; color: var(--text-primary); background: var(--bg-elevated); }");
    expect(html).toContain(".missing-marks-name { display: block; font-weight: 800; line-height: 1.7; overflow-wrap: anywhere; }");
    expect(html).toContain('class="missing-marks-student rounded-xl border soft-divider p-3" @click="openMissingStudent(student)"><span class="missing-marks-name">{{ student.name }}</span>');
    // Smooth motion from 1.6.59 is preserved.
    expect(html).toContain("max-height: 62vh; overflow-y: auto; overscroll-behavior: contain");
    expect(html).toContain("function toggleMissingMarks(event)");
  });

  it("keeps the 1.6.59 archived-term delete and merged backup untouched", () => {
    // The user was testing 1.6.58; both features already shipped in 1.6.59
    // and must remain exactly as they were, only verified here.
    expect(html).toContain('@click="settings.deleteTermArchive(archive)">حذف</button>');
    const del = html.slice(
      html.indexOf("async function deleteTermArchive"),
      html.indexOf("async function restoreTermArchive"),
    );
    expect(del).toContain("نهائيًا؟");
    expect(del).toContain("لن يؤثر الحذف على الفصل الحالي");
    expect(del.indexOf("confirm(")).toBeLessThan(del.indexOf("deleteRow("));
    expect(del.indexOf("createLocalBackup('before-term-archive-delete')")).toBeLessThan(
      del.indexOf("deleteRow('termArchives',archive.id)"),
    );
    expect(count(html, "data-backup-archive")).toBe(1);
    expect(count(html, "النسخ الاحتياطي والمواسم الدراسية")).toBe(1);
    expect(html).not.toContain(">النسخ الاحتياطي</h3>");
    expect(html).not.toContain("صدّر نسخة JSON من بياناتك");
    expect(count(html, "تنزيل نسخة خارجية")).toBe(1);
    expect(count(html, "استيراد نسخة خارجية")).toBe(1);
    expect(count(html, ">استعادة آخر نسخة</button>")).toBe(1);
    const security = html.indexOf('data-settings-section="security"');
    const calculation = html.indexOf('data-settings-section="calculation"');
    for (const kept of [
      "settings.backupCloud.reminderEnabled",
      "settings.backupData",
      "settings.restoreData",
      "settings.restoreLatestBackup",
      "أرشيف الفصول السابقة",
      "نهاية الموسم",
    ]) {
      const at = html.indexOf(kept, security);
      expect(at, kept).toBeGreaterThan(security);
      expect(at, kept).toBeLessThan(calculation);
    }
  });

  it("bumps version to 1.6.65 / 96", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
  });
});
