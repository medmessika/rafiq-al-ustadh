import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

const VOID = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

function templateErrors(source: string): string[] {
  const markup = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  const errors: string[] = [];
  const stack: string[] = [];
  const tagPattern = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  for (const match of markup.matchAll(tagPattern)) {
    const [, closing, rawName, , selfClosing] = match;
    const name = rawName.toLowerCase();
    if (VOID.has(name) || selfClosing) continue;
    if (!closing) {
      stack.push(name);
    } else if (stack[stack.length - 1] === name) {
      stack.pop();
    } else {
      errors.push(`stray/mismatched </${name}> (open: ${stack.slice(-4).join(">")})`);
      const index = stack.lastIndexOf(name);
      if (index >= 0) stack.length = index;
    }
  }
  if (stack.length) errors.push(`unclosed: ${stack.join(">")}`);
  return errors;
}

describe("1.6.50 template structure regression", () => {
  it("keeps every template tag balanced so nothing falls outside the Vue root", () => {
    // 1.6.48 shipped one extra </div> in the advanced settings section;
    // it closed #app early and every later screen/modal rendered raw.
    expect(templateErrors(html)).toEqual([]);
    expect(html).not.toContain(
      'مواسم مؤرشفة</p></article></div><div v-if="settings.seasonArchives',
    );
  });

  it("keeps the simplified settings sections and main screens in place", () => {
    for (const marker of [
      'data-settings-section="teacher"',
      'data-settings-section="appearance"',
      'data-settings-section="security"',
      'data-settings-section="calculation"',
      'data-settings-section="advanced"',
      "view==='dashboard'",
      "view==='students'",
      "view==='settings'",
      "إصدار التطبيق 1.6.111",
    ]) {
      expect(html, marker).toContain(marker);
    }
    // Navigation and modals must remain inside #app, after </main>.
    expect(html.indexOf("</main>")).toBeLessThan(
      html.indexOf('class="mobile-more-panel"'),
    );
  });
});
