import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("1.6.50 duplicate top bar removal", () => {
  it("removes the greeting/title/theme header and the home/tasks utility bar", () => {
    // The user circled this bar in settings and said it is useless:
    // greeting, duplicated page title, theme toggle, home/tasks buttons.
    expect(html).not.toContain("mobile-utility-bar");
    expect(html).not.toContain("{{ currentGreeting }}");
    expect(html).not.toContain("{{ pageTitle }}");
    expect(html).not.toContain("⌂ الرئيسية");
    expect(html).not.toContain("☰ المهام");
  });

  it("keeps bottom navigation, per-screen titles and settings sections", () => {
    expect(html).toContain('class="bottom-nav"');
    expect(html).toContain('aria-label="التنقل الرئيسي"');
    expect(html).toContain('@click="toggleMobileMenu"');
    expect(html).toContain("mobile-more-panel");
    // Each non-dashboard screen keeps its own clear title.
    for (const title of [
      "الإحصاءات والمتابعة",
      "دليل التلاميذ",
      "حصة اليوم",
      "المذكرات والدروس",
      "جدول التوقيت",
      "مخطط التفويج والجلوس",
      "المطبوعات", // 1.6.104 Material list title
      "الإعدادات",
    ]) {
      expect(html, title).toContain(title);
    }
    // Appearance/language controls remain inside settings.
    for (const marker of [
      'data-settings-section="teacher"',
      'data-settings-section="appearance"',
      'data-settings-section="security"',
      'data-settings-section="calculation"',
      'data-settings-section="advanced"',
      "الوضع الليلي",
      "إصدار التطبيق 1.6.111",
    ]) {
      expect(html, marker).toContain(marker);
    }
  });
});
