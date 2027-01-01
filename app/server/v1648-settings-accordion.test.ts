import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const settingsStart = html.indexOf("<section v-if=\"view==='settings'\"");
const settingsEnd = html.indexOf("<section v-if=\"view==='prints'\"", settingsStart);
const settings = html.slice(settingsStart, settingsEnd);

describe("1.6.48 simplified settings tab", () => {
  it("shows six collapsible sections with teacher information open by default", () => {
    const sections = [...settings.matchAll(/data-settings-section="([^"]+)"( open)?/g)];
    expect(sections.map((match) => match[1])).toEqual([
      "teacher",
      "appearance",
      "security",
      "calculation",
      "advanced",
      "guide",
    ]);
    expect(sections[0][2]).toBe(" open");
    expect(sections.slice(1).every((match) => !match[2])).toBe(true);
    for (const title of ["بيانات الأستاذ", "المظهر واللغة", "الأمان والبيانات", "قواعد الحساب", "متقدم"]) {
      expect(settings).toContain(`>${title}</h3>`);
    }
  });

  it("keeps the existing fields and handlers inside the reorganized sections", () => {
    for (const marker of [
      'v-model="settings.profile.teacherName"',
      'v-model="settings.profile.schoolName"',
      '{{ currentStageLabel() }}',
      'v-model="settings.profile.subject"',
      'v-model="settings.profile.schoolYear"',
      'v-model="settings.profile.term"',
      '@click="saveProfile"',
      '@click="toggleTheme"',
      "data-language-slot",
      'v-model="lockForm.newPin"',
      '@click="enableAppLock"',
      '@click="settings.backupData"',
      '@change="settings.restoreData"',
      '@click="settings.startNextTerm"',
      'v-model.number="settings.rules.baseScore"',
      '@click="saveRules"',
      "data-evaluation-rules-panel",
      '@click="saveEvaluationRule"',
      '@click="activateReminderSystem"',
      'v-model.number="settings.profile.capacity"',
      "settings.profile.classroomType='lab'",
      'v-model="settings.subject.hasPractical"',
      'v-model="settings.subject.hasOral"',
      '@click="settings.archiveCurrentSeason"',
      '@click="settings.startNewSchoolYear"',
      "إصدار التطبيق 1.6.111",
    ]) {
      expect(settings, marker).toContain(marker);
    }
    expect(html).toContain("document.querySelector('[data-language-slot]')");
    expect(html).toContain("document.querySelector('[data-settings-panel=\"teacher\"]')");
  });

  it("translates the new section titles in all supported languages", () => {
    for (const title of ["المظهر واللغة", "الأمان والبيانات", "قواعد الحساب", "متقدم", "القاعة والقسم"]) {
      expect(i18n).toContain(`['${title}',`);
    }
  });
});
