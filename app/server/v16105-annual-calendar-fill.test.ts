import { describe,it,expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
// @ts-ignore
import core from "../client/annual-distribution-core.js";
const html=readFileSync(resolve(process.cwd(),"client/index.html"),"utf8");
const gradle=readFileSync(resolve(process.cwd(),"android/app/build.gradle"),"utf8");

describe("1.6.111 calendar fill for annual distribution",()=>{
 it("parses Excel calendar rows: Arabic ranges, ISO cells, Date cells, correction",()=>{
  const events=core.parseCalendarRows([
   ["عطلة الخريف","من 28 أكتوبر 2026 إلى 1 نوفمبر 2026"],
   ["اختبارات الفصل الأول","2026-12-06","2026-12-10"],
   ["فرض محروس",new Date(2026,10,15)],
   ["عطلة الشتاء","من 24 إلى 31 ديسمبر 2026"],
   ["تصحيح الاختبارات","14/05/2027"],
   ["درس عادي","2026-09-20"],
  ],{startYear:2026});
  expect(events.map((e:any)=>[e.type,e.start,e.end])).toEqual([
   ["holiday","2026-10-28","2026-11-01"],
   ["assessment","2026-11-15","2026-11-15"],
   ["exam","2026-12-06","2026-12-10"],
   ["holiday","2026-12-24","2026-12-31"],
   ["correction","2027-05-14","2027-05-14"],
  ]);
 });
 it("saved pause periods become events; فرض in name stays assessment",()=>{
  const events=core.eventsFromPausePeriods([
   {name:"عطلة الشتاء",type:"holiday",start:"2026-12-24",end:"2027-01-02"},
   {name:"اختبارات الفصل الثاني",type:"exams",start:"2027-03-07",end:"2027-03-11"},
   {name:"فرض الفصل الأول",type:"exams",start:"2026-11-15",end:"2026-11-15"},
  ]);
  expect(events.map((e:any)=>e.type)).toEqual(["assessment","holiday","exam"]);
 });
 it("events link to distribution weeks from start date, out-of-range flagged",()=>{
  const mapped=core.formFieldsFromCalendarEvents([
   {name:"عطلة الشتاء",type:"holiday",start:"2026-12-24",end:"2027-01-02"},
   {name:"اختبارات الفصل الثاني",type:"exam",start:"2027-03-07",end:"2027-03-11"},
   {name:"فرض",type:"assessment",start:"2026-11-15",end:"2026-11-15"},
   {name:"عطلة الصيف",type:"holiday",start:"2027-07-01",end:"2027-08-31"},
  ],{startDate:"2026-09-14",totalWeeks:34});
  expect(mapped.fields.winterHolidayWeeks).toEqual([15,16]);
  expect(mapped.fields.examWeeks).toEqual([26]);
  expect(mapped.fields.assessmentWeeks).toEqual([9]);
  expect(mapped.events[3].outOfRange).toBe(true);
  expect(mapped.fields.holidayWeeks).toEqual([]);
 });
 it("manual edit wins: deleted weeks do not return from saved events",()=>{
  const mapped=core.formFieldsFromCalendarEvents([
   {name:"اختبارات الفصل الثاني",type:"exam",start:"2027-03-07",end:"2027-03-11"},
  ],{startDate:"2026-09-14",totalWeeks:34});
  expect(core.filterCalendarEvents(mapped.events,{examWeeks:[26]})).toHaveLength(1);
  expect(core.filterCalendarEvents(mapped.events,{examWeeks:[]})).toHaveLength(0);
  expect(core.filterCalendarEvents(mapped.events,{examWeeks:[25]})).toHaveLength(0);
 });
 it("generated distribution carries named calendar events in their weeks",()=>{
  const fields={examWeeks:[26],winterHolidayWeeks:[15,16]};
  const events=core.filterCalendarEvents(core.formFieldsFromCalendarEvents([
   {name:"عطلة الشتاء",type:"holiday",start:"2026-12-24",end:"2027-01-02"},
   {name:"اختبارات الفصل الثاني",type:"exam",start:"2027-03-07",end:"2027-03-11"},
  ],{startDate:"2026-09-14",totalWeeks:34}).events,fields);
  const dist=core.generateDistribution({subject:"المعلوماتية",stage:"high",sessionsPerWeek:2,
   calendar:{...core.defaultCalendar(2026),startDate:"2026-09-14",autumnHolidayWeeks:[],springHolidayWeeks:[],
    examWeeks:[26],winterHolidayWeeks:[15,16],correctionWeeks:[],events},
   progression:{units:[{title:"الوحدة 1",domain:"المجال 1",lessons:[{title:"درس أ"}]}]}});
  expect(dist.weeks.find((w:any)=>w.week===15)).toMatchObject({type:"holiday",label:"عطلة الشتاء"});
  expect(dist.weeks.find((w:any)=>w.week===26)).toMatchObject({type:"exam",label:"اختبارات الفصل الثاني"});
  expect(dist.calendar.events).toHaveLength(2);
 });
 it("UI: preview before writing, saved calendar and file routes, version bumped",()=>{
  expect(html).toContain("تعبئة العطل والاختبارات والفروض من رزنامتك");
  expect(html).toContain("من رزنامتي المحفوظة في التطبيق");
  expect(html).toContain("تحميل ملف رزنامة Excel أو PDF أو صورة");
  expect(html).toContain("مراجعة أحداث الرزنامة");
  expect(html).toContain("إلغاء دون كتابة");
  expect(html).toContain("annualCalendarDraft,annualCalendarBusy,annualCalendarEventWeeks,openAnnualCalendarFromSaved,importAnnualCalendarFile,confirmAnnualCalendarFill");
  expect(html).toContain("إصدار التطبيق 1.6.111");
  expect(gradle).toContain("versionCode 144");
  expect(gradle).toContain('versionName "1.6.111"');
 });
});
