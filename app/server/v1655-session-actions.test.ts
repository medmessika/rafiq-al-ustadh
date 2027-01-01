import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser scripts, register globals
import "../client/session-actions-core.js";
// @ts-expect-error plain browser script, registers a global
import "../client/backup-core.js";

const core = (globalThis as any).TeacherAssistantSessionActions;
const backup = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const buildScript = readFileSync(resolve(process.cwd(), "scripts/build-android-web.mjs"), "utf8");

describe("1.6.55 customizable session actions and pinned notes", () => {
  it("keeps defaults and existing customized scoring rules for a teacher who does not customize", () => {
    const defaults = core.normalizeActions([], { absence: -3, participation: 1.5 });
    expect(defaults.map((a: any) => a.type)).toEqual([
      "absence", "late", "notebook", "behavior", "participation", "escape",
    ]);
    expect(defaults.find((a: any) => a.type === "absence").points).toBe(-3);
    expect(defaults.find((a: any) => a.type === "participation").points).toBe(1.5);
    // Legacy logs without a points snapshot keep the old rules exactly.
    expect(core.pointsForLog({ type: "absence" }, defaults, { absence: -3 })).toBe(-3);
    expect(core.pointsForLog({ type: "absence", justified: true, points: -3 }, defaults, {})).toBe(0);
  });

  it("runs a full cycle: add, use, edit, delete, restore — old records never change", () => {
    let actions = core.normalizeActions([], {});
    actions = core.addAction(actions, { label: "واجب ممتاز", points: 0.75, icon: "✦", color: "#2563eb" });
    const custom = actions.at(-1);
    expect(custom.custom).toBe(true);
    expect(custom.label).toBe("واجب ممتاز");

    // Using it in a session snapshots its effect into the record.
    const log = { studentId: 7, type: custom.type, points: custom.points, actionLabel: custom.label };
    expect(core.scoreTotals([log], [], actions, {})).toEqual({ 7: 0.75 });

    // Editing the action afterwards does not rewrite the old record.
    actions = actions.map((a: any) => a.type === custom.type ? { ...a, label: "واجب رائع", points: 2 } : a);
    expect(core.scoreTotals([log], [], actions, {})).toEqual({ 7: 0.75 });

    // Deleting hides it from the list only; the old record keeps its effect.
    actions = core.removeAction(actions, custom.type);
    expect(actions.some((a: any) => a.type === custom.type)).toBe(false);
    expect(core.scoreTotals([log], [], actions, {})).toEqual({ 7: 0.75 });

    // Absence is essential and cannot be deleted; order can be changed.
    expect(core.removeAction(actions, "absence").some((a: any) => a.type === "absence")).toBe(true);
    const moved = core.moveAction(actions, "participation", -1);
    expect(moved.map((a: any) => a.type).indexOf("participation"))
      .toBeLessThan(actions.map((a: any) => a.type).indexOf("participation"));

    // Restoring defaults brings the original six back, old record untouched.
    const restored = core.restoreDefaultActions();
    expect(restored).toHaveLength(6);
    expect(core.scoreTotals([log], [], restored, {})).toEqual({ 7: 0.75 });
  });

  it("saves customized actions inside the backup through the settings store", () => {
    const actions = core.addAction(core.normalizeActions([], {}), { label: "مبادرة", points: 0.5, icon: "◆", color: "#0f766e" });
    const payload = backup.createPayload(
      { settings: [{ key: "sessionActions", value: actions }] },
      { includeLocalStores: true },
    );
    expect(payload.stores.settings[0].value.at(-1).label).toBe("مبادرة");
    expect(html).toContain("persistSetting('sessionActions',settings.sessionActions)");
    expect(html).toContain("settings.sessionActions=Array.isArray(row.value)?row.value:[]");
  });

  it("wires pinned-note review, editing and unpinning in live tracking", () => {
    // The pin is a real button now, in the row and in session actions.
    expect(html).toContain('@click.stop="openPinnedNote(student)"');
    expect(html).toContain('@click="openTrackingPinnedNote"');
    expect(html).toContain("مراجعة الملاحظة المثبتة");
    expect(html).toContain("function openPinnedNote(student)");
    // Saving an existing note updates it instead of creating a duplicate.
    expect(html).toContain("studentNotes.value.find(n=>String(n.id)===String(noteForm.id))");
    expect(html).toContain("if(existing) row.id=existing.id");
    // One-tap unpin that persists pinned:false on the same record.
    expect(html).toContain('@click="unpinNote">إزالة التثبيت</button>');
    expect(html).toContain("saveRecord('studentNotes',{...clone(note),pinned:false})");
    // Latest pinned note wins and id comparison survives restored string ids.
    expect(html).toContain("String(n.studentId)===String(id) && n.pinned");
  });

  it("wires the settings editor, translations and Android bundle", () => {
    expect(html).toContain('data-session-actions-panel');
    expect(html).toContain("إجراءات الحصة");
    expect(html).toContain('@click="addSessionAction"');
    expect(html).toContain('@click="deleteSessionAction(action)"');
    expect(html).toContain('@click="moveSessionAction(action.type,-1)"');
    expect(html).toContain('@click="restoreSessionActions"');
    expect(html).toContain('v-model="action.label"');
    expect(html).toContain('v-model.number="action.points"');
    expect(html).toContain('v-model="action.icon"');
    expect(html).toContain('v-model="action.color"');
    // Teacher-entered action names are never partially translated.
    expect(html).toContain(':data-i18n-ignore="action.customLabel ? \'\' : null"');
    expect(html).toContain('<script src="/session-actions-core.js"></script>');
    expect(buildScript).toContain('"session-actions-core.js"');
    for (const phrase of ["إجراءات الحصة", "مراجعة الملاحظة المثبتة", "إزالة التثبيت", "استعادة الافتراضي"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
