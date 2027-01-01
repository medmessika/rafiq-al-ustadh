import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser core loaded for its global
await import("../client/subjects-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/lesson-register-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/extra-documents-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/lesson-plan-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/random-draw-core.js");
// @ts-expect-error plain browser core loaded for its global
await import("../client/backup-core.js");

const subjects = (globalThis as any).TeacherAssistantSubjects;
const register = (globalThis as any).TeacherAssistantLessonRegister;
const extra = (globalThis as any).TeacherAssistantExtraDocuments;
const plans = (globalThis as any).TeacherAssistantLessonPlans;
const draw = (globalThis as any).TeacherAssistantRandomDraw;
const backup = (globalThis as any).TeacherAssistantBackup;
const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const i18n = readFileSync(new URL("../client/i18n.js", import.meta.url), "utf8");
const gradle = readFileSync(new URL("../android/app/build.gradle", import.meta.url), "utf8");

let state = subjects.migrationState("high", "المعلوماتية", null, "t");
state = subjects.addProfile(state, "high", "الرياضيات", false).state;
const [info, math] = state.profiles;

const lessons = [
  { id: 1, groupId: 1, dateISO: "2026-09-06", timeSlot: "08:00 - 09:00", domain: "مجال", unit: "وحدة أ", topic: "درس قديم بلا وسم", items: "عنصر", sessionType: "theory" },
  { id: 2, groupId: 1, dateISO: "2026-09-07", timeSlot: "08:00 - 09:00", domain: "مجال", unit: "وحدة ب", topic: "درس معلوماتية", items: "عنصر", sessionType: "theory", subjectKey: info.key, subjectName: info.name },
  { id: 3, groupId: 1, dateISO: "2026-09-08", timeSlot: "10:00 - 11:00", domain: "تحليل", unit: "الدوال", topic: "درس رياضيات", items: "عنصر", sessionType: "theory", subjectKey: math.key, subjectName: math.name },
  { id: 4, groupId: 2, dateISO: "2026-09-08", timeSlot: "13:30 - 14:30", domain: "تحليل", unit: "الدوال", topic: "رياضيات قسم آخر", items: "", sessionType: "theory", subjectKey: math.key, subjectName: math.name },
];

describe("all-subjects round D: prints, timetable, library (1.6.101)", () => {
  it("tags new lesson records with the active subject; untagged old ones stay default", () => {
    const tagged = subjects.tagRecord({ id: 9, topic: "جديد" }, math);
    expect(tagged.subjectKey).toBe(math.key);
    expect(tagged.subjectName).toBe("الرياضيات");
    expect(subjects.recordsForSubject(lessons, info.key, info.key).map((l: any) => l.id)).toEqual([1, 2]);
    expect(subjects.recordsForSubject(lessons, math.key, info.key).map((l: any) => l.id)).toEqual([3, 4]);
    expect(register.lessonsForSubject(lessons, math.key, info.key)).toHaveLength(2);
    // Wiring: save tags active, copy keeps its own, editing untagged keeps default.
    expect(html).toContain("subjectKey,subjectName})){Object.assign(lessonForm");
    expect(html).toContain("(editing?subjectProfilesList.value[0]:activeSubjectProfile.value)");
    expect(html).toContain("subjectKey:lesson.subjectKey||'',subjectName:lesson.subjectName||''");
  });

  it("copying a lesson to another class preserves its subject", () => {
    const draft = register.copyLessonDraft(lessons[2], 2, []);
    expect(draft.groupId).toBe(2);
    expect(draft.subjectKey).toBe(math.key);
    expect(draft.subjectName).toBe("الرياضيات");
    const oldDraft = register.copyLessonDraft(lessons[0], 2, []);
    expect(oldDraft.subjectKey).toBe(""); // untagged stays untagged = default
  });

  it("progress and next lesson are per subject and class, progression matched to active", () => {
    const progression = {
      id: 5, subject: "الرياضيات", level: "ثانية ثانوي",
      units: [{ domain: "تحليل", title: "الدوال", lessons: [
        { title: "درس رياضيات", elements: ["عنصر"] },
        { title: "النهايات", elements: [] },
      ] }],
    };
    const mathProgress = register.groupProgress(progression, lessons, 1,
      { subjectKey: math.key, defaultKey: info.key });
    expect(mathProgress.doneCount).toBe(1);
    expect(mathProgress.next.topic).toBe("النهايات");
    // Same class, informatics records must not advance the math progression.
    const infoProgress = register.groupProgress(progression, lessons, 1,
      { subjectKey: info.key, defaultKey: info.key });
    expect(infoProgress.doneCount).toBe(0);
    expect(html).toContain("records.progressions.filter(item=>progressionMatchesActiveSubject(item))");
    expect(html).toContain("{subjectKey:activeSubjectKey(),defaultKey:defaultSubjectKey()}");
  });

  it("text notebook: active subject only, 4 columns, title and filename carry the subject", () => {
    const rows = register.lessonsForSubject(lessons, math.key, info.key)
      .filter((l: any) => l.groupId === 1)
      .map((l: any) => register.textbookRowHtml(l, (d: string) => d)).join("");
    expect(rows).toContain("درس رياضيات");
    expect(rows).not.toContain("درس معلوماتية");
    expect((rows.match(/<td/g) || [])).toHaveLength(4); // date, time, topic, signature
    expect(html).toContain("دفتر النصوص${currentStage()==='primary'?' — التعليم الابتدائي':''} — مادة");
    expect(html).toContain("subjectFilePart(activeSubjectProfile.value?.name");
    // Approved shape untouched: full A4 page, no coloring.
    expect(html).toContain("width:794px;height:1123px");
    expect(html).toContain(".lesson-print-table th{background:#f1f1f1");
  });

  it("daily notebook: active subject only, chronological, 7 columns landscape, subject title", () => {
    const mine = register.lessonsForSubject(lessons, math.key, info.key);
    const rows = register.dailyRows(mine, [{ id: 1, name: "قسم 1" }, { id: 2, name: "قسم 2" }]);
    expect(rows.map((r: any) => r.id)).toEqual([3, 4]); // chronological
    expect(rows[0].subjectName).toBe("الرياضيات");
    const page = register.dailyPageHtml(rows,
      { teacherName: "أستاذ", subject: "الرياضيات", schoolYear: "2026-2027" }, (d: string) => d);
    expect(page).toContain("الكراس اليومي — مادة");
    expect(page).toContain("رياضيات");
    expect((page.match(/<th>/g) || [])).toHaveLength(7);
    expect(page).toContain("width:1123px;height:794px"); // A4 landscape, full page
    expect(page).not.toContain("درس معلوماتية");
  });

  it("extra documents: identity, title and filename follow the active subject", () => {
    const data = {
      profile: { subject: "الرياضيات", schoolYear: "2026-2027", teacherName: "أستاذ", stage: "high" },
      defaultSubject: "المعلوماتية",
      groups: [{ id: 1, name: "قسم 1" }],
      timetable: [], pausePeriods: [], extraDocuments: { councils: [], religious: [] },
    };
    for (const kind of ["assessment", "holidays", "dailyBlank"]) {
      const built = extra.buildDocument(kind, data, {});
      expect(built.html).toContain("مادة الرياضيات");
      expect(built.identity).toBe("math");
    }
    const cover = extra.buildDocument("cover", data, {}).html;
    expect(cover).toContain("مادة");
    expect(cover).toContain("الرياضيات");
    // profile.subject is the active-subject mirror; export passes it explicitly.
    expect(html).toContain("profile:{...settings.profile,stage:currentStage(),subject:activeSubjectProfile.value?.name||settings.profile.subject}");
    expect(html).toContain("defaultSubject:defaultSubjectName()");
    expect(subjects.subjectFilePart("اللغة العربية وآدابها")).toBe("اللغة-العربية-وآدابها");
  });

  it("timetable printout labels every session subject B&W-safely and keeps 09:00-10:00 blank", () => {
    const data = {
      profile: { subject: "الرياضيات", schoolYear: "2026-2027", teacherName: "أستاذ" },
      defaultSubject: "المعلوماتية",
      groups: [{ id: 1, name: "أولى علوم 1", shortName: "1 ع 1" }],
      timetable: [
        { day: "sunday", start: "08:00", end: "09:00", groupId: 1, subject: "الرياضيات", room: "قاعة 2" },
        { day: "sunday", start: "09:00", end: "10:00", groupId: 1, subject: "الرياضيات", room: "قاعة سرية" },
        { day: "monday", start: "10:00", end: "11:00", groupId: 1, subject: "", room: "" },
        { day: "tuesday", start: "13:30", end: "14:30", groupId: 1, subject: "اللغة العربية وآدابها", room: "" },
      ],
      pausePeriods: [], extraDocuments: { councils: [], religious: [] },
    };
    const tt = extra.buildDocument("timetable", data, { color: false }).html;
    expect(tt).toContain("09:00 - 10:00"); // column always present
    expect(tt).not.toContain("قاعة سرية"); // and always blank
    expect(tt).toContain('data-subject-label="رياضيات"');
    expect(tt).toContain('data-subject-label="معلوماتية"'); // untagged = default subject
    expect(tt).toContain('data-subject-label="عربية"');
    expect((tt.match(/data-subject-label/g) || [])).toHaveLength(3); // 09:00 session not printed
    // Distinction is text + border/pattern, never color alone.
    expect(tt).toMatch(/border:1\.5px (solid|dashed|dotted)/);
    expect(extra.subjectShortLabel("التربية الإسلامية")).toBe("إسلامية");
    expect(subjects.subjectShortLabel("اللغة العربية وآدابها")).toBe("عربية");
    expect(extra.subjectPattern("الرياضيات")).not.toBe(extra.subjectPattern("المعلوماتية"));
  });

  it("library and progressions filter to the active subject, show-all toggle, search still works", () => {
    const cards = [
      { id: 1, title: "الخوارزميات", subject: "الإعلام الآلي", lessonNumber: "1" },
      { id: 2, title: "الدوال", subject: "الرياضيات", lessonNumber: "1" },
      { id: 3, title: "بطاقة قديمة", subject: "", lessonNumber: "2" },
    ];
    const infoCards = plans.filterLibrary(cards, [],
      { subjectName: "المعلوماتية", defaultSubjectName: "المعلوماتية" });
    expect(infoCards.map((c: any) => c.id).sort()).toEqual([1, 3]); // alias + untagged=default
    const mathCards = plans.filterLibrary(cards, [],
      { subjectName: "الرياضيات", defaultSubjectName: "المعلوماتية" });
    expect(mathCards.map((c: any) => c.id)).toEqual([2]);
    const all = plans.filterLibrary(cards, [],
      { subjectName: "الرياضيات", defaultSubjectName: "المعلوماتية", showAllSubjects: true });
    expect(all).toHaveLength(3);
    const searched = plans.filterLibrary(cards, [],
      { subjectName: "الرياضيات", defaultSubjectName: "المعلوماتية", search: "الدوال" });
    expect(searched.map((c: any) => c.id)).toEqual([2]);
    expect(subjects.filterBySubjectName(
      [{ subject: "الرياضيات" }, { subject: "" }, { subject: "المعلوماتية" }], math, info, false))
      .toHaveLength(1);
    expect(subjects.filterBySubjectName([{ subject: "الرياضيات" }], math, info, true)).toHaveLength(1);
    expect(html).toContain("lessonLibraryShowAllSubjects");
    expect(html).toContain("progressionShowAllSubjects");
    expect(html).toContain("إظهار كل المواد");
    expect(html).toContain("visibleProgressions");
    // Import defaults to the active subject (library + progression draft + new card).
    expect(html).toContain("{subject:activeSubjectProfile.value?.name||settings.profile.subject||''");
    expect(html).toContain("if(!String(item.subject||'').trim())item.subject=activeSubjectProfile.value?.name");
    expect(html).toContain("lessonPlanForm.subject=activeSubjectProfile.value?.name");
  });

  it("session form picks the subject from teacher profiles, free text preserved", () => {
    expect(html).toContain("onSlotSubjectChoice($event.target.value)");
    expect(html).toContain("onExceptionSubjectChoice($event.target.value)");
    expect(html).toContain('value="__custom__">مادة أخرى (نص حر)');
    expect(html).toContain("مادتي الافتراضية");
    expect(html).toContain('v-for="profile in subjectProfilesList" :key="profile.key" :value="profile.name"');
    // A saved free-text subject reopens as custom, not silently dropped.
    expect(html).toContain("slotSubjectCustom.value=Boolean(slotForm.subject&&!subjectProfilesList.value.some");
  });

  it("seating and random draw still run on active-subject marks and participation", () => {
    // Balance by results uses finalGrade/studentGrade = active subject (round B/C).
    expect(html).toContain("gradeOf:st=>balanceGrade(st)");
    expect(html).toContain("studentGrade(student,key||activeSubjectKey())");
    const logs = [
      { studentId: 7, type: "participation", subjectKey: math.key },
      { studentId: 7, type: "participation" }, // untagged = default
      { studentId: 8, type: "participation", subjectKey: math.key },
    ];
    expect(draw.participationCounts(logs, math.key, info.key)).toEqual({ "7": 1, "8": 1 });
    expect(draw.participationCounts(logs, info.key, info.key)).toEqual({ "7": 1 });
    expect(html).toContain("participationCounts(behaviorLogs.value,activeSubjectKey(),defaultSubjectKey())");
  });

  it("backup carries lesson subject tags and restores old untagged backups", () => {
    const stores: Record<string, any[]> = {};
    for (const store of backup.STORE_NAMES) stores[store] = [];
    stores.lessons = lessons;
    stores.lessonPlans = [{ id: 1, title: "بطاقة", subject: "الرياضيات" }];
    stores.progressions = [{ id: 1, subject: "الرياضيات", units: [] }];
    const payload = backup.createPayload(stores, { reason: "manual", includeLocalStores: true });
    const empty: Record<string, any[]> = {};
    for (const store of backup.STORE_NAMES) empty[store] = [];
    const plan = backup.planRestore(JSON.parse(JSON.stringify(payload)), empty);
    expect(plan.replace.lessons.some((l: any) => l.subjectKey === math.key)).toBe(true);
    expect(plan.replace.lessons.some((l: any) => !l.subjectKey)).toBe(true); // old untagged kept
    for (const version of [2, 3, 4, 5]) {
      expect(backup.summarizePayload({ ...payload, version }).version).toBe(version);
    }
  });

  it("wires UI, translations x5 and version 1.6.101", () => {
    expect(html).toContain("إصدار التطبيق 1.6.111");
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    for (const phrase of ["Show all subjects", "Afficher toutes les matières",
      "Mostrar todas las asignaturas", "Alle Fächer anzeigen", "Mostra tutte le materie",
      "Another subject (free text)", "My default subject"]) {
      expect(i18n).toContain(phrase);
    }
    expect(html).not.toMatch(/computed\(\(\)=>\{[^}]*settings\.[a-zA-Z]+=/);
  });
});
