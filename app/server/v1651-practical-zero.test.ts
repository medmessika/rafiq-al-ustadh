import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser script, registers a global
import "../client/statistics-core.js";

const core = (globalThis as any).TeacherAssistantStatistics;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("1.6.51 practical/oral component automatic zero", () => {
  it("fills 0 only for students without a mark when practical or oral is chosen", () => {
    const students = [
      { id: 1, practicalScore: null },
      { id: 2, practicalScore: undefined },
      { id: 3, practicalScore: "" },
      { id: 4, practicalScore: 0 },
      { id: 5, practicalScore: 12.5 },
    ];
    for (const subject of [{ hasPractical: true }, { hasOral: true }, { hasPractical: true, hasOral: true }]) {
      const result = core.applyEnabledPracticalZero(students, subject);
      expect(result.students.map((s: any) => s.practicalScore)).toEqual([0, 0, 0, 0, 12.5]);
      expect(result.changedIds).toEqual([1, 2, 3]);
    }
    // Originals are not mutated; persistence writes the changed copies.
    expect(students[0].practicalScore).toBeNull();
  });

  it("does nothing while the component is off, and re-enabling never resets existing marks", () => {
    const students = [
      { id: 1, practicalScore: null },
      { id: 2, practicalScore: 9 },
    ];
    const off = core.applyEnabledPracticalZero(students, { hasPractical: false, hasOral: false });
    expect(off.changedIds).toEqual([]);
    expect(off.students[0].practicalScore).toBeNull();

    const on = core.applyEnabledPracticalZero(students, { hasPractical: true });
    const offAgain = core.applyEnabledPracticalZero(on.students, { hasPractical: false, hasOral: false });
    const onAgain = core.applyEnabledPracticalZero(offAgain.students, { hasOral: true });
    expect(onAgain.students.map((s: any) => s.practicalScore)).toEqual([0, 9]);
    expect(onAgain.changedIds).toEqual([]);
  });

  it("keeps the digitalization rule: an empty file cell is not zero during matching", () => {
    // The automatic zero comes only from the teacher choosing the
    // component in settings, never from an empty import cell.
    expect(core.parseGradeCell("")).toMatchObject({ value: null, status: "empty" });
    expect(core.parseGradeCell(0)).toMatchObject({ value: 0, status: "ok" });
    const plan = core.planUpdate(
      [{
        name: "تلميذ نموذجي", regId: "1000000000000001", groupName: "قسم 1",
        continuous: 10, practical: null, test: 10, exam: 10,
        statuses: { continuous: "ok", practical: "empty", test: "ok", exam: "ok" },
      }],
      [{ id: 1, name: "تلميذ نموذجي", regId: "1000000000000001", groupId: 1, groupName: "قسم 1", continuousScore: 10, practicalScore: 7, testScore: 10, examScore: 10 }],
      [{ id: 1, name: "قسم 1" }],
    );
    expect(plan.summary.skippedEmpty).toBe(1);
    expect(plan.pending).toEqual([]);
  });

  it("wires activation, persistence, new/imported students and version in the UI", () => {
    // Both checkboxes save immediately and fill missing marks in the DB.
    expect(html).toContain('v-model="settings.subject.hasPractical" @change="saveSubjectComponents"');
    expect(html).toContain('v-model="settings.subject.hasOral" @change="saveSubjectComponents"');
    expect(html).toContain("await persistSetting('subject',settings.subject)");
    expect(html).toContain("await putRow('students',student)");
    expect(html).toContain("scheduleAutoBackup('practical-component-zero')");
    // Save-profile also persists the component choice and applies the zero.
    expect(html).toContain("await applyPracticalZeroToStudents();savedTerm.value=newTerm");
    // New manual student and imported new students get the zero;
    // existing imported students keep their marks (merge branch untouched).
    expect(html).toContain("practicalScore:activeSubjectProfile.value?.hasPractical?0:null");
    expect(html).toContain("await addRow('students',withPracticalZero(clone(item.row)))");
    // Clearing the practical box while enabled returns to the automatic 0.
    expect(html).toContain("component==='practical'&&normalized.value===null&&profile?.hasPractical");
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
