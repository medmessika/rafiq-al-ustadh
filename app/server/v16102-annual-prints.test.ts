import { describe,it,expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
// @ts-ignore
import core from "../client/annual-distribution-core.js";
const html=readFileSync(resolve(process.cwd(),"client/index.html"),"utf8");
const gradle=readFileSync(resolve(process.cwd(),"android/app/build.gradle"),"utf8");
const buildScript=readFileSync(resolve(process.cwd(),"scripts/build-android-web.mjs"),"utf8");

const sheetRows=[
 ["التوزيع السنوي للمعلوماتية"],
 ["الأشهر","الأسابيع","المجال","الدرس النظري","موضوع الوحدة","التطبيقي"],
 ["سبتمبر",1,"","افتتاح / تقويم تشخيصي","",""],
 ["",2,"البرمجة","الخوارزميات","مدخل","تطبيق الخوارزميات"],
 ["",3,"","","","تطبيق المتغيرات"],
 ["أكتوبر",6,"","عطلة الخريف","",""],
 ["نوفمبر",11,"","اختبارات الفصل الأول","",""],
 ["ديسمبر",13,"","عطلة الشتاء","",""],
 ["جانفي",15,"الويب","HTML","صفحات الويب","تطبيق HTML"],
];

describe("1.6.104 annual distribution core",()=>{
 it("parses Excel rows with merged-cell inheritance and events",()=>{
  const parsed=core.parseSheetRows(sheetRows);
  expect(parsed.headerFound).toBe(true);
  expect(parsed.weeks).toHaveLength(7);
  expect(parsed.weeks[0].type).toBe("opening");
  expect(parsed.weeks[1]).toMatchObject({week:2,month:9,domain:"البرمجة",theory:"الخوارزميات"});
  // merged month/domain/theory/unit inherited, practical is its own
  expect(parsed.weeks[2]).toMatchObject({week:3,month:9,domain:"البرمجة",theory:"الخوارزميات",practical:"تطبيق المتغيرات"});
  expect(parsed.weeks[3].type).toBe("holiday");
  expect(parsed.weeks[4].type).toBe("exam");
  expect(parsed.weeks[5].type).toBe("holiday");
  expect(parsed.events).toBe(4);
 });
 it("documented defaults from the teacher file, فروض empty",()=>{
  const cal=core.defaultCalendar(2026);
  expect(cal.totalWeeks).toBe(34);
  expect(cal.autumnHolidayWeeks).toEqual([6]);
  expect(cal.winterHolidayWeeks).toEqual([13,14]);
  expect(cal.springHolidayWeeks).toEqual([26,27]);
  expect(cal.examWeeks).toEqual([11,24,33]);
  expect(cal.correctionWeeks).toEqual([34]);
  expect(cal.assessmentWeeks).toEqual([]);
 });
 it("generates from progression lessons + editable calendar + sessions/week",()=>{
  const progression={subject:"المعلوماتية",level:"أولى ثانوي",track:"علوم",units:[
   {title:"البرمجة",domain:"الخوارزميات",lessons:[{title:"درس1"},{title:"درس2"},{title:"درس3"},{title:"درس4"}]}]};
  const dist=core.generateDistribution({progression,subject:"المعلوماتية",level:"أولى ثانوي",track:"علوم",schoolYear:"2026-2027",sessionsPerWeek:2,calendar:{...core.defaultCalendar(2026),assessmentWeeks:[3]}});
  expect(dist.weeks).toHaveLength(34);
  expect(dist.weeks[0].type).toBe("opening");
  expect(dist.weeks[1]).toMatchObject({type:"lesson",theory:"البرمجة",unit:"درس1",practical:"تطبيق: درس1",domain:"الخوارزميات"});
  expect(dist.weeks[2].type).toBe("assessment");
  expect(dist.weeks[3].theory).toBe("البرمجة");
  expect(dist.weeks[3].unit).not.toBe(dist.weeks[3].theory);
  expect(dist.weeks.filter((w:any)=>w.type==="lesson").every((w:any)=>!w.practical.includes("+"))).toBe(true);
  // الوحدة الواحدة موزعة على كل الأسابيع الدراسية لا مضغوطة في أولها
  expect(dist.weeks[31].type).toBe("lesson");
  expect(dist.weeks[31].theory).toBe("البرمجة");
  expect(dist.weeks[5].type).toBe("holiday");
  expect(dist.weeks[10].type).toBe("exam");
  expect(dist.weeks[33].type).toBe("correction");
 });
 it("sessions per week from timetable",()=>{
  const slots=[{groupId:1},{groupId:1},{groupId:2}];
  expect(core.sessionsPerWeekFromTimetable(slots,1)).toBe(2);
  expect(core.sessionsPerWeekFromTimetable(slots)).toBe(2);
  expect(core.sessionsPerWeekFromTimetable([])).toBe(0);
 });
 it("monthly derives planned/executed from annual + recorded lessons",()=>{
  const dist=core.normalizeDistribution({subject:"المعلوماتية",weeks:core.parseSheetRows(sheetRows).weeks});
  const rows=core.monthlyFromAnnual(dist,[{dateISO:"2026-09-21",groupId:1,topic:"الخوارزميات"}],9,1);
  expect(rows.length).toBeGreaterThan(0);
  const done=rows.find((r:any)=>r.executed);
  expect(done.executed).toContain("الخوارزميات");
  expect(done.source).toContain("منفذ");
  expect(rows.some((r:any)=>r.source.includes("مخطط")||r.source.includes("افتتاح"))).toBe(true);
 });
 it("upsert replaces same subject/level/track/year; week edit applies",()=>{
  const dist=core.normalizeDistribution({subject:"المعلوماتية",level:"أولى",track:"علوم",schoolYear:"2026-2027",weeks:core.parseSheetRows(sheetRows).weeks});
  let list=core.upsertDistribution([],dist);
  list=core.upsertDistribution(list,{...dist,weeks:dist.weeks.slice(0,2)});
  expect(list).toHaveLength(1);
  expect(list[0].weeks).toHaveLength(2);
  const edited=core.updateWeek(dist,2,{theory:"درس معدل",type:"lesson"});
  expect(edited.weeks.find((w:any)=>w.week===2).theory).toBe("درس معدل");
 });
 it("sheet rows keep user columns and signatures",()=>{
  const dist=core.normalizeDistribution({subject:"المعلوماتية",level:"أولى",track:"علوم",schoolYear:"2026-2027",weeks:core.parseSheetRows(sheetRows).weeks});
  const rows=core.toSheetRows(dist,{teacherName:"الأستاذ"});
  expect(rows[2]).toEqual(["أشهر","أسابيع","المجال","الدرس النظري","موضوع الوحدة","التطبيقي"]);
  expect(rows[rows.length-2][3]).not.toBe("");
  expect(rows.flat()).not.toContain("—");
  expect(rows[rows.length-1]).toContain("المدير");
  expect(rows[rows.length-1]).toContain("الناظر");
  expect(rows[rows.length-1]).toContain("الأستاذ");
 });
});

describe("1.6.104 prints Material list + annual UI wiring",()=>{
 it("printTab starts empty (list), back button, desc + line icons",()=>{
  expect(html).toContain("const printTab = ref('');");
  expect(html).toContain('class="prints-list"');
  expect(html).toContain("رجوع إلى المطبوعات");
  expect(html).toContain("desc:'علامات الأقسام وتصديرها'");
  expect(html).toContain('<svg viewBox="0 0 24 24"><path :d="tab.icon"/></svg>');
  expect(html).not.toContain("print-doc-btn");
 });
 it("primary shows تسجيل حصة instead of دفتر نصوص; annual entry present",()=>{
  expect(html).toContain("currentStage()==='primary'?{key:'record',label:'تسجيل حصة'");
  expect(html).toContain("{key:'annual',label:'التوزيع السنوي'");
 });
 it("annual UI: import preview, generate, edit, exports, settings persistence",()=>{
  for(const token of ["importAnnualDistribution","chooseAnnualSheet","prepareAnnualGeneration","generateAnnualDistribution","saveAnnualDraft","editAnnualWeek","exportAnnualExcel","exportAnnualPng","exportAnnualPdf","annualDistributions:[],","persistSetting('annualDistributions'","معاينة أوراق الملف","مراجعة قبل الحفظ","تحميل صورة PNG","/annual-distribution-core.js"])
   expect(html).toContain(token);
  expect(buildScript).toContain("annual-distribution-core.js");
 });
 it("monthly prefers annual distribution with planned/executed",()=>{
  expect(html).toContain("monthlyFromAnnual(dist,filteredLessons.value,monthlyMonth.value,monthlyGroupId.value)");
  expect(html).toContain("<th>المخطط</th><th>المنفذ</th>");
  expect(html).toContain("{key:'planned',label:'المخطط'");
 });
 it("ships as 1.6.104 / 135",()=>{
  expect(html).toContain("إصدار التطبيق 1.6.111");
  expect(gradle).toContain('versionName "1.6.111"');
  expect(gradle).toContain("versionCode 144");
 });
});

describe("annual one-page + real file shape",()=>{
 it("blank continuation weeks inherit holiday; domain set on event row carries forward; meta parsed",()=>{
  const parsed=core.parseSheetRows([
   ["التوزيع السنوي لمادة المعلوماتية للسنة الأولى ثانوي جذع مشترك علوم موسم 2026-2027"],
   ["الحجم الساعي الأسبوعي: ساعتان","","","المعامل: 02","الحجم الساعي السنوي 50 حصة 25 نظري + 25 تطبيقي)"],
   ["أشهر","أسابيع","المجال","الدرس النظري","موضوع الوحدة","التطبيقي"],
   ["سبتمبر",1,"بيئة التعامل مع الحاسوب","الافتتاح","نظرة عن البرنامج","تقويم تشخيص"],
   ["ديسمبر",13,"مدخل إلى البرمجة","عطلة الشتاء","",""],
   ["",14,"","","",""],
   ["جانفي",15,"","المخطط الانسيابي","الشرط","رسم مخطط"],
   ["مارس",26,"","عطلة الربيع","",""],["أفريل",27,"","","",""],
  ]);
  expect(parsed.meta.coefficient).toContain("02");
  expect(parsed.meta.annualVolume).toContain("50");
  expect(parsed.weeks.find((w:any)=>w.week===14).type).toBe("holiday");
  expect(parsed.weeks.find((w:any)=>w.week===15).domain).toBe("مدخل إلى البرمجة");
  expect(parsed.weeks.find((w:any)=>w.week===27).type).toBe("holiday");
  expect(parsed.weeks.find((w:any)=>w.week===1)).toMatchObject({theory:"الافتتاح",unit:"نظرة عن البرنامج"});
 });
 it("eight units spread over all teaching weeks, theory differs from unit topic, one practical",()=>{
  const progression={units:Array.from({length:8},(_,i)=>({title:"وحدة"+(i+1),domain:"مجال"+Math.ceil((i+1)/2),lessons:[{title:"موضوع أ"+i},{title:"موضوع ب"+i}]}))};
  const dist=core.generateDistribution({progression,sessionsPerWeek:2,coefficient:"المعامل: 02",calendar:core.defaultCalendar(2026)});
  const lessons=dist.weeks.filter((w:any)=>w.type==="lesson");
  expect(lessons[lessons.length-1].week).toBe(32);
  expect(new Set(lessons.map((w:any)=>w.theory)).size).toBe(8);
  expect(lessons.every((w:any)=>w.theory!==w.unit&&w.domain&&!w.practical.includes("+"))).toBe(true);
  expect(core.infoLine(dist)).toContain("المعامل: 02");
  expect(core.infoLine(dist)).toContain("50 حصة");
 });
 it("pdf is one page black and white with merged month/domain and adjacent signatures",()=>{
  const start=html.indexOf("async function exportAnnualPdf()");
  const seg=html.slice(start,html.indexOf("const dailyNotebookRows",start));
  expect(seg).not.toContain("addPage");
  expect(seg).not.toContain("rowsPerPage");
  expect(seg).toContain("core.templateColumns(dist)");
  expect(seg).toContain("merge:c.merge");
  expect(seg).toContain("core.signaturesFor(dist)");
  expect(seg).toContain("emptyText:''");
  expect(seg).toContain("setFillColor(229,229,229)");
  expect(seg).not.toContain("216,239,244");
 });
});
