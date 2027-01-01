import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser core loaded for its global
await import("../client/subjects-core.js");

const subjects = (globalThis as any).TeacherAssistantSubjects;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");

describe("stages round A: one fixed stage per teacher (1.6.101)", () => {
  it("active subject stage is the source of truth, profile is only a fallback", () => {
    const state = subjects.migrationState("high", "المعلوماتية", null, "t");
    expect(subjects.activeStage(state, "middle")).toBe("high");
    expect(subjects.userStage(state, "primary")).toBe("high");
    expect(subjects.activeStage(null, "ابتدائي")).toBe("primary");
    expect(subjects.activeStage(null, "")).toBe("middle");
    expect(html).toContain("function currentStage()");
    expect(html).toContain("core.activeStage(settings.subjectProfiles,settings.profile.stage)");
    expect(html).not.toContain("evaluationProfile(settings.profile.stage)");
    expect(html).not.toContain("subjectsForStage(settings.profile.stage)");
  });

  it("refuses adding a subject from another stage, same-stage still works", () => {
    let state = subjects.migrationState("high", "المعلوماتية", null, "t");
    const bad = subjects.addProfile(state, "middle", "اللغة العربية", false);
    expect(bad.error).toBe("stage-mismatch");
    expect(bad.state.profiles).toHaveLength(1);
    state = subjects.addProfile(state, "ثانوي", "الرياضيات", false).state;
    expect(state.profiles).toHaveLength(2);
    expect(state.profiles[1].stage).toBe("high");
  });

  it("stage is chosen at onboarding and fixed in settings", () => {
    expect(html).toContain('v-model="onboardingForm.stage"');
    expect(html).not.toContain('v-model="settings.profile.stage"');
    expect(html).toContain("{{ currentStageLabel() }}");
  });

  it("class display name groundwork keeps entered name isolated per stage", () => {
    expect(subjects.classDisplayName("3 متوسط 2", "middle")).toBe("\u20673 متوسط 2\u2069");
    expect(subjects.classDisplayName("5 ابتدائي أ", "primary")).toBe("\u20675 ابتدائي أ\u2069");
    expect(subjects.classDisplayName("", "high")).toBe("");
  });
});
