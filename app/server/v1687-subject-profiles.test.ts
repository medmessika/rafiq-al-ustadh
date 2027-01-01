import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser core loaded for its global
await import("../client/subjects-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/backup-core.js");

const subjects = (globalThis as any).TeacherAssistantSubjects;
const backup = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../client/i18n.js", import.meta.url), "utf8");
const buildScript = readFileSync(new URL("../scripts/build-android-web.mjs", import.meta.url), "utf8");

describe("all-subjects round A: profiles and safe migration (1.6.101)", () => {
  it("migrates the single subject to a default active profile with its components", () => {
    const state = subjects.migrationState("high", "الإعلام الآلي", { hasPractical: true, hasOral: false }, "2026-12-30T00:00:00Z");
    expect(state.profiles).toHaveLength(1);
    expect(state.profiles[0].name).toBe("المعلوماتية");
    expect(state.profiles[0].hasPractical).toBe(true);
    expect(state.activeKey).toBe(state.profiles[0].key);
    expect(subjects.needsMigration(state, "المعلوماتية")).toBe(false);
    expect(subjects.needsMigration(null, "المعلوماتية")).toBe(true);
    expect(subjects.needsMigration(null, "")).toBe(false);
  });

  it("defaults practical for lab subjects and oral for literary ones, editable per profile", () => {
    expect(subjects.defaultComponents("العلوم الفيزيائية")).toEqual({ hasPractical: true, hasOral: false });
    expect(subjects.defaultComponents("اللغة العربية وآدابها")).toEqual({ hasPractical: false, hasOral: true });
    expect(subjects.defaultComponents("الرياضيات")).toEqual({ hasPractical: false, hasOral: false });
  });

  it("adds gestion subjects for the same class and refuses duplicates and deleting the last", () => {
    let state = subjects.migrationState("high", "التسيير المحاسبي والمالي", null, "t");
    state = subjects.addProfile(state, "high", "الاقتصاد والمناجمنت", false).state;
    state = subjects.addProfile(state, "high", "القانون", false).state;
    expect(state.profiles.map((p: any) => p.name)).toEqual(["التسيير المحاسبي والمالي", "الاقتصاد والمناجمنت", "القانون"]);
    expect(subjects.addProfile(state, "high", "القانون", false).error).toBe("exists");
    const custom = subjects.addProfile(state, "high", "مادة خاصة", true);
    expect(custom.profile.custom).toBe(true);
    const single = subjects.migrationState("middle", "اللغة العربية", null, "t");
    expect(subjects.removeProfile(single, single.activeKey).error).toBe("last");
    const removed = subjects.removeProfile(state, state.activeKey);
    expect(removed.state.profiles).toHaveLength(2);
    expect(removed.state.activeKey).toBe(removed.state.profiles[0].key);
  });

  it("matches a timetable session subject and infers classes from the timetable", () => {
    let state = subjects.migrationState("middle", "اللغة العربية", null, "t");
    state = subjects.addProfile(state, "middle", "التربية الإسلامية", false).state;
    expect(subjects.profileForSessionSubject(state, "التربيه الاسلاميه")?.name).toBe("التربية الإسلامية");
    expect(subjects.profileForSessionSubject(state, "")).toBeNull();
    expect(subjects.profileForSessionSubject(state, "الرياضيات")).toBeNull();
    const slots = [
      { groupId: 1, subject: "اللغة العربية" },
      { groupId: 1, subject: "التربية الإسلامية" },
      { groupId: 2, subject: "التربية الإسلامية" },
      { groupId: 3, subject: "" },
    ];
    const islamic = state.profiles[1];
    expect(subjects.classIdsForProfile(state, islamic, slots)).toEqual(["1", "2"]);
  });

  it("migrates student marks under the subject key idempotently, legacy mirror intact", () => {
    const student = { id: 7, name: "تلميذ", continuousScore: 12, practicalScore: 0, testScore: null, examScore: 15 };
    const key = subjects.subjectKey("high", "المعلوماتية");
    const once = subjects.migrateStudentMarks(student, key);
    expect(once.changed).toBe(true);
    expect(once.student.marks[key]).toEqual({ continuous: 12, practical: 0, oral: null, test: null, exam: 15 });
    expect(once.student.examScore).toBe(15);
    const twice = subjects.migrateStudentMarks(once.student, key);
    expect(twice.changed).toBe(false);
    expect(subjects.marksFor(once.student, key).exam).toBe(15);
    // Round B: another subject never shows the default subject's marks.
    expect(subjects.marksFor(once.student, "high|اخرى", key).continuous).toBeNull();
    expect(subjects.marksFor(once.student, key, key).continuous).toBe(12);
  });

  it("backup v5 carries profiles and still restores v2-v4 payloads", () => {
    expect(backup.CURRENT_VERSION ?? 5).toBe(5);
    const stores: Record<string, unknown[]> = {};
    for (const store of backup.STORE_NAMES) stores[store] = [];
    stores.settings = [{ key: "subjectProfiles", value: { profiles: [{ name: "القانون", stage: "high" }], activeKey: "high|القانون" } }];
    const payload = backup.createPayload(stores, { reason: "manual", includeLocalStores: true, schoolYear: "2026-2027" });
    expect(payload.version).toBe(5);
    expect(JSON.stringify(payload)).toContain("subjectProfiles");
    for (const version of [2, 3, 4]) {
      const old = { ...payload, version };
      expect(backup.summarizePayload(old).version).toBe(version);
    }
    expect(() => backup.summarizePayload({ ...payload, version: 6 })).toThrow();
  });

  it("wires switcher, folded settings, migration backup and auto-switch without reactive computed assignment", () => {
    expect(html).toContain("data-subject-profiles");
    expect(html).toContain("المادة النشطة");
    expect(html).toContain("موادي ({{ subjectProfilesList.length }})");
    expect(html).toContain("async function migrateSubjectProfilesOnce()");
    expect(html).toContain("createLocalBackup('before-subjects-migration',true)");
    expect(html).toContain("async function autoSwitchSubjectFromCurrentSession()");
    expect(html).toContain("profileForSessionSubject");
    expect(html).toContain("subjectProfilesList,activeSubjectProfile,newSubjectName,customSubjectName,setActiveSubject");
    expect(html).not.toMatch(/const subjectProfilesList = computed\([^)]*settings\.[a-zA-Z]+ *=[^=]/);
    expect(buildScript).toContain("subjects-core.js");
    expect(i18n).toContain("Active subject");
    expect(i18n).toContain("Matière active");
    expect(i18n).toContain("Asignatura activa");
    expect(i18n).toContain("Aktives Fach");
    expect(i18n).toContain("Materia attiva");
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
