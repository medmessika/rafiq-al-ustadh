import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain browser script
import "../client/extra-documents-core.js";
const core = (globalThis as any).TeacherAssistantExtraDocuments;
const html = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const i18n = readFileSync(resolve(process.cwd(), "client/i18n.js"), "utf8");
const gradle = readFileSync(resolve(process.cwd(), "android/app/build.gradle"), "utf8");

const data = {
  profile: {
    teacherName: "أستاذ تجريبي", schoolName: "ثانوية تجريبية", wilaya: "البيض",
    rank: "أستاذ تعليم ثانوي", inspectorName: "مفتش تجريبي", stage: "high",
    subject: "المعلوماتية", schoolYear: "2026-2027",
  },
  groups: [{ id: 1, name: "أولى جذع مشترك علوم وتكنولوجيا 1", shortName: "1 ج م ع تك 1", level: "الأولى ثانوي" }],
  timetable: [{ day: "sunday", start: "08:00", end: "09:00", groupId: 1, room: "قاعة 3" }],
  pausePeriods: [
    { id: 1, name: "عطلة الخريف", type: "holiday", start: "2026-10-28", end: "2026-11-01" },
    { id: 2, name: "اختبارات الفصل الأول", type: "exams", start: "2026-12-06", end: "2026-12-10" },
    { id: 3, name: "اختبارات الفصل الثاني", type: "exams", start: "2027-03-02", end: "2027-03-08" },
  ],
  extraDocuments: {
    councils: [{ id: "c1", term: "الفصل الأول", classes: "1 ج م ع تك 1", date: "2026-12-20", notes: "" }],
    religious: [{ name: "عيد الفطر", hijri: "1 شوال", gregorian: "2027-03-20" }],
  },
};

describe("1.6.70 extra aesthetic documents", () => {
  it("exposes the five documents and subject/year identity embedded offline", () => {
    expect(core.DOCUMENTS.map((d: any) => d.label)).toEqual([
      "واجهة دفتر الأستاذ", "استعمال الزمن الأسبوعي", "رزنامة التقويم البيداغوجي",
      "العطل المدرسية والمناسبات", "صفحة كراس يومي فارغة",
    ]);
    const id = core.identityFor("المعلوماتية", "2026-2027", true);
    expect(id.name).toBe("informatics");
    expect(id.deep).toBe("#0b2a5b");
    expect(core.identityFor("الرياضيات", "2026-2027", true).name).toBe("math");
    expect(core.identityFor("المعلوماتية", "2026-2027", false).mono).toBe(true);
    const cover = core.buildDocument("cover", data, { color: true });
    expect(cover.html).toContain("<svg");
    expect(cover.html).not.toContain("http");
  });

  it("auto-fills cover, timetable, assessment and holidays from app data", () => {
    const cover = core.buildDocument("cover", data, {}).html;
    for (const v of ["الجمهورية الجزائرية الديمقراطية الشعبية", "مديرية التربية لولاية", "البيض",
      "أستاذ تعليم ثانوي", "مفتش تجريبي", "الدفتر اليومي للأستاذ", "مادة \u2067المعلوماتية\u2069", "2026-2027"]) {
      expect(cover).toContain(v);
    }
    const timetable = core.buildDocument("timetable", data, {});
    expect(timetable.landscape).toBe(true);
    expect(timetable.html).toContain("1 ج م ع تك 1");
    expect(timetable.html).toContain("قاعة 3");
    const assessment = core.buildDocument("assessment", data, {}).html;
    expect(assessment).toContain("من 6 ديسمبر 2026 إلى 10 ديسمبر 2026");
    expect(assessment).toContain("مجالس الأقسام");
    expect(assessment).toContain("20 ديسمبر 2026"); // تاريخ مجلس يدوي محفوظ يظهر مطبوعًا
    expect(assessment).toContain("المراقبة المستمرة");
    const holidays = core.buildDocument("holidays", data, {}).html;
    expect(holidays).toContain("من 28 أكتوبر 2026 إلى 1 نوفمبر 2026");
    expect(holidays).toContain("ذكرى اندلاع الثورة التحريرية");
    expect(holidays).toContain("1 شوال");
    expect(holidays).toContain("20 مارس 2027");
    const blank = core.buildDocument("dailyBlank", data, {});
    expect(blank.landscape).toBe(true);
    for (const h of ["التاريخ", "التوقيت", "المستوى", "المجال", "الوحدة", "سير الحصة", "الملاحظات"]) {
      expect(blank.html).toContain(h);
    }
  });

  it("normalizes manual councils/religious dates and tolerates old backups without them", () => {
    const old = core.normalizeExtraDocuments(undefined);
    expect(old.councils).toEqual([]);
    expect(old.religious).toHaveLength(5);
    const norm = core.normalizeExtraDocuments(data.extraDocuments);
    expect(norm.councils[0]).toMatchObject({ term: "الفصل الأول", date: "2026-12-20" });
    expect(norm.religious.find((r: any) => r.name === "عيد الفطر").gregorian).toBe("2027-03-20");
    // إعدادات قديمة بلا حقول جديدة لا تنكسر: التطبيع عند التحميل والحقول في النسخ الاحتياطي
    expect(html).toContain("extraDocuments:{councils:[],religious:[]}");
    expect(html).toContain("ensureExtraDocuments();");
    expect(html).toContain("persistSetting('extraDocuments',settings.extraDocuments)");
  });

  it("wires the extra button beside the four originals with council entry and translations", () => {
    expect(html).toContain("{key:'extra',label:'وثائق إضافية',desc:"); // 1.6.104 line icon
    for (const label of ["كراس التنقيط", "دفتر النصوص", "الكراس اليومي", "ملخص التتبع"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("printTab==='extra'");
    expect(html).toContain("exportExtraDocument(doc.key)");
    expect(html).toContain("saveCouncil");
    expect(html).toContain('v-model="settings.profile.wilaya"');
    expect(html).toContain('v-model="settings.profile.rank"');
    expect(html).toContain('v-model="settings.profile.inspectorName"');
    expect(html).toContain("/extra-documents-core.js");
    expect(i18n).toContain('"وثائق إضافية", "Extra documents"');
    expect(i18n).toContain('"رزنامة التقويم البيداغوجي"');
  });

  it("bumps version to 1.6.70 / 103", () => {
    expect(gradle).toContain("versionCode 144");
    expect(gradle).toContain('versionName "1.6.111"');
    expect(html).toContain("إصدار التطبيق 1.6.111");
  });
});
