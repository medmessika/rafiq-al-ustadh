import { describe,it,expect } from "vitest";
import { readFileSync,existsSync } from "node:fs";
import { resolve } from "node:path";
// @ts-ignore
import core from "../client/annual-distribution-core.js";
const html=readFileSync(resolve(process.cwd(),"client/index.html"),"utf8");
const gradle=readFileSync(resolve(process.cwd(),"android/app/build.gradle"),"utf8");
const cal=()=>core.defaultCalendar(2026);

describe("1.6.104 annual templates by stage/subject",()=>{
 it("five templates, one-page widths, signatures by stage",()=>{
  expect(Object.keys(core.TEMPLATES)).toEqual(["lab","secondary","middle","primary","language"]);
  for(const key of Object.keys(core.TEMPLATES))
   expect(core.TEMPLATES[key].columns.reduce((a:any,c:any)=>a+c.width,0)).toBe(202);
  expect(core.TEMPLATES.lab.columns.map((c:any)=>c.label)).toEqual(["أشهر","أسابيع","المجال","الدرس النظري","موضوع الوحدة","التطبيقي"]);
  expect(core.TEMPLATES.middle.columns.map((c:any)=>c.label)).toEqual(["أشهر","أسابيع","الميدان","المقطع التعلمي","الموارد المعرفية","إدماج","معالجة"]);
  expect(core.TEMPLATES.secondary.columns.map((c:any)=>c.label)).toContain("ملاحظات");
  expect(core.TEMPLATES.primary.columns.map((c:any)=>c.label)).toEqual(["أشهر","أسابيع","المقطع التعلمي","النشاط","ملاحظات"]);
  expect(core.TEMPLATES.language.columns.map((c:any)=>c.label)).toContain("المهارة / Skill");
  expect(core.signaturesFor({template:"lab"})).toEqual(["المدير","الناظر","الأستاذ"]);
  expect(core.signaturesFor({template:"middle"})).toEqual(["المدير","المفتش","الأستاذ"]);
  expect(core.signaturesFor({template:"primary"})).toEqual(["المدير","المفتش","الأستاذ"]);
  expect(core.signaturesFor({subject:"اللغة الفرنسية",stage:"middle"})).toEqual(["المدير","المفتش","الأستاذ"]);
  expect(core.signaturesFor({subject:"اللغة الفرنسية",stage:"high"})).toEqual(["المدير","الناظر","الأستاذ"]);
 });
 it("templateFor: lab only for lab subjects, legacy without stage stays lab",()=>{
  expect(core.templateFor({subject:"المعلوماتية",stage:"high"}).key).toBe("lab");
  expect(core.templateFor({subject:"العلوم الفيزيائية",stage:"high"}).key).toBe("lab");
  expect(core.templateFor({subject:"الفلسفة",stage:"high"}).key).toBe("secondary");
  expect(core.templateFor({subject:"الرياضيات",stage:"middle"}).key).toBe("middle");
  expect(core.templateFor({subject:"اللغة العربية",stage:"primary"}).key).toBe("primary");
  expect(core.templateFor({subject:"اللغة الإنجليزية",stage:"middle"}).key).toBe("language");
  expect(core.templateFor({subject:"مادة قديمة"}).key).toBe("lab");
  expect(core.templateFor({subject:"الفلسفة",stage:"التعليم الثانوي"}).key).toBe("secondary");
 });
 it("parseSheetRows detects each template from headers/synonyms",()=>{
  const cases:any={
   middle:[["أشهر","أسابيع","الميدان","المقطع التعلمي","الموارد المعرفية","إدماج","معالجة"],["سبتمبر",2,"الأنشطة العددية","المقطع 1","الجمع والطرح","",""],["",3,"","","الضرب","إدماج جزئي",""]],
   secondary:[["أشهر","أسابيع","المجال","الوحدة","الدرس","ملاحظات"],["سبتمبر",2,"الفكر","الوحدة 1","مدخل","واجب منزلي"]],
   primary:[["أشهر","أسابيع","المقطع التعلمي","النشاط","ملاحظات"],["سبتمبر",2,"المقطع 1","فهم المنطوق",""],["",5,"","أسبوع الإدماج والتقويم والمعالجة",""]],
   language:[["أشهر","أسابيع","الوحدة / Unit","الدرس / Lesson","المهارة / Skill","ملاحظات"],["سبتمبر",2,"Unit 1","Listening","Speaking",""]],
   lab:[["الأشهر","الأسابيع","المجال","الدرس النظري","موضوع الوحدة","التطبيقي"],["سبتمبر",2,"البرمجة","الخوارزميات","مدخل","تطبيق"]],
  };
  for(const [key,rows] of Object.entries(cases)){
   const parsed=core.parseSheetRows(rows);
   expect(parsed.template).toBe(key);
   expect(parsed.headerFound).toBe(true);
   expect(parsed.weeks.length).toBeGreaterThan(0);
  }
  const middle=core.parseSheetRows(cases.middle);
  expect(middle.weeks[1]).toMatchObject({domain:"الأنشطة العددية",unit:"المقطع 1",theory:"الضرب",integration:"إدماج جزئي"});
  const primary=core.parseSheetRows(cases.primary);
  expect(primary.weeks[1]).toMatchObject({type:"integration",unit:"المقطع 1"});
 });
});

describe("1.6.104 generation without theory/practical duality",()=>{
 it("secondary: lessons by sessions, notes kept, practical always empty",()=>{
  const dist=core.generateDistribution({subject:"الفلسفة",stage:"high",sessionsPerWeek:4,calendar:cal(),
   progression:{units:[{title:"الوحدة 1",domain:"المجال 1",lessons:[{title:"درس أ",notes:"واجب"},{title:"درس ب"}]}]}});
  expect(dist.template).toBe("secondary");
  expect(dist.weeks.every((w:any)=>!w.practical)).toBe(true);
  expect(dist.weeks[1]).toMatchObject({theory:"درس أ",unit:"الوحدة 1",domain:"المجال 1",notes:"واجب"});
 });
 it("middle math sample shape: segments weighted by hours, launch/integration/remediation events",()=>{
  const dist=core.generateDistribution({subject:"الرياضيات",stage:"middle",level:"الثانية متوسط",sessionsPerWeek:5,calendar:cal(),
   progression:{units:[
    {title:"المقطع 01",domain:"الأنشطة العددية",hours:"23 سا",lessons:[{title:"الجمع والطرح"},{title:"سلاسل العمليات"},{title:"القسمة"}]},
    {title:"المقطع 02",domain:"الأنشطة الهندسية",hours:"7 سا",lessons:[{title:"المثلث"}]}]}});
  expect(dist.template).toBe("middle");
  expect(dist.annualVolume).toContain("30 ساعة");
  expect(dist.weeks.every((w:any)=>!w.practical)).toBe(true);
  const seg1=dist.weeks.filter((w:any)=>w.unit==="المقطع 01").length;
  const seg2=dist.weeks.filter((w:any)=>w.unit==="المقطع 02").length;
  expect(seg1).toBeGreaterThan(seg2*2);
  expect(dist.weeks.some((w:any)=>w.integration==="وضعية انطلاق")).toBe(true);
  expect(dist.weeks.some((w:any)=>w.type==="integration"&&w.integration.includes("إدماج جزئي"))).toBe(true);
  expect(dist.weeks.some((w:any)=>w.type==="remediation")).toBe(true);
  expect(dist.weeks[10].type).toBe("exam");
 });
 it("primary: activity template, no coefficient, integration/remediation",()=>{
  const dist=core.generateDistribution({subject:"اللغة العربية",stage:"primary",sessionsPerWeek:6,coefficient:"المعامل: 02",calendar:cal(),
   progression:{units:[{title:"المقطع 1",lessons:[{title:"فهم المنطوق"},{title:"القراءة"}]},{title:"المقطع 2",lessons:[{title:"النحو"}]}]}});
  expect(dist.template).toBe("primary");
  expect(dist.coefficient).toBe("");
  expect(core.infoLine(dist)).not.toContain("المعامل");
  expect(dist.weeklyHours).toContain("حصة");
  expect(dist.weeks.some((w:any)=>w.type==="integration")).toBe(true);
  expect(dist.weeks.some((w:any)=>w.type==="remediation")).toBe(true);
 });
 it("language: unit/skill, no practical",()=>{
  const dist=core.generateDistribution({subject:"اللغة الإنجليزية",stage:"middle",sessionsPerWeek:3,calendar:cal(),
   progression:{units:[{title:"Unit 1",lessons:[{title:"Listening",activities:["Speaking"]}]}]}});
  expect(dist.template).toBe("language");
  expect(dist.weeks[1]).toMatchObject({unit:"Unit 1",theory:"Listening",skill:"Speaking",practical:""});
 });
 it("lab informatics unchanged: theory/practical and signature row exact",()=>{
  const dist=core.generateDistribution({subject:"المعلوماتية",stage:"high",sessionsPerWeek:2,calendar:cal(),
   progression:{units:[{title:"البرمجة",domain:"الخوارزميات",lessons:[{title:"درس1"},{title:"درس2"}]}]}});
  expect(dist.template).toBe("lab");
  expect(dist.weeks[1]).toMatchObject({theory:"البرمجة",unit:"درس1",practical:"تطبيق: درس1"});
  const rows=core.toSheetRows(dist);
  expect(rows[2]).toEqual(["أشهر","أسابيع","المجال","الدرس النظري","موضوع الوحدة","التطبيقي"]);
  expect(rows[rows.length-1]).toEqual(["المدير","","","الناظر","","الأستاذ"]);
 });
 it("calendar/hours defaults per template and editable storage",()=>{
  expect(core.defaultCalendarFor({stage:"middle",subject:"الرياضيات"}).sessionsPerWeek).toBe(4);
  expect(core.defaultCalendarFor({stage:"primary",subject:"اللغة العربية"}).coefficient).toBe("");
  const dist=core.generateDistribution({subject:"الرياضيات",stage:"middle",track:"2 متوسط 1",sessionsPerWeek:5,
   weeklyHours:"الحجم الساعي الأسبوعي: 5 ساعة",coefficient:"المعامل: 03",
   calendar:{...cal(),integrationWeeks:[9],remediationWeeks:[20]},
   progression:{units:[{title:"المقطع 1",domain:"العددية",lessons:[{title:"الجمع"}]}]}});
  expect(dist.calendar.integrationWeeks).toEqual([9]);
  expect(dist.weeks[8].type).toBe("integration");
  expect(dist.weeks[19].type).toBe("remediation");
  expect(core.infoLine(dist)).toContain("5 ساعة");
  expect(core.infoLine(dist)).toContain("المعامل: 03");
 });
});

describe("1.6.104 import conversion (samples structure)",()=>{
 it("physics sample: two tracks in one file stay separate, hours differ",()=>{
  const analysis={curricula:[
   {subject:"العلوم الفيزيائية",stage:"التعليم الثانوي",level:"الثالثة ثانوي",track:"علوم تجريبية",units:[
    {title:"المتابعة الزمنية لتحول كيميائي",hours:"6 سا + 3 أ.م",lessons:[{title:"التحول الكيميائي"}]},
    {title:"تطور جملة ميكانيكية",hours:"10 سا + 5 أ.م",lessons:[{title:"قوانين نيوتن"}]}]},
   {subject:"العلوم الفيزيائية",stage:"التعليم الثانوي",level:"الثالثة ثانوي",track:"رياضيات",units:[
    {title:"المتابعة الزمنية لتحول كيميائي",hours:"6 سا + 4 أ.م",lessons:[{title:"التحول الكيميائي"}]},
    {title:"تطور جملة ميكانيكية",hours:"16 سا + 5 أ.م",lessons:[{title:"قوانين نيوتن"}]}]}]};
  const dists=core.distributionsFromAnalysis(analysis,{sessionsPerWeek:5,calendar:cal()});
  expect(dists).toHaveLength(2);
  expect(dists.map((d:any)=>d.track)).toEqual(["علوم تجريبية","رياضيات"]);
  expect(dists[0].annualVolume).toContain("24 ساعة");
  expect(dists[1].annualVolume).toContain("31 ساعة");
  expect(dists.every((d:any)=>d.template==="lab"&&d.weeks.length===34)).toBe(true);
  const mech=(d:any)=>d.weeks.filter((w:any)=>w.theory.includes("ميكانيكية")).length;
  expect(mech(dists[1])).toBeGreaterThan(mech(dists[0]));
 });
 it("arabic primary sample: explicit weeks kept, integration week typed",()=>{
  const dist=core.distributionFromAnalysis({curricula:[{subject:"اللغة العربية",stage:"التعليم الابتدائي",
   level:"الرابعة ابتدائي",units:[{title:"المقطع 1",lessons:[
    {title:"فهم المنطوق والتعبير الشفوي",week:"1"},{title:"فهم المكتوب: القراءة",week:"2"},
    {title:"أسبوع الإدماج والتقويم والمعالجة",week:"5"}]}]}]},{calendar:cal()});
  expect(dist.template).toBe("primary");
  expect(dist.weeks).toHaveLength(3);
  expect(dist.weeks[2]).toMatchObject({week:5,type:"integration",unit:"المقطع 1"});
  expect(dist.coefficient).toBe("");
 });
 it("word local: table text and week lines, no server",()=>{
  const table=core.parseDistributionText(
   "أشهر\tأسابيع\tالميدان\tالمقطع التعلمي\tالموارد المعرفية\tإدماج\tمعالجة\nسبتمبر\t2\tالأنشطة العددية\tالمقطع 1\tالجمع\t\t");
  expect(table.template).toBe("middle");
  expect(table.weeks[0]).toMatchObject({week:2,theory:"الجمع",unit:"المقطع 1"});
  const lines=core.parseDistributionText("سبتمبر\nالأسبوع 2: الجمع والطرح\nالأسبوع 6: عطلة الخريف",
   {stage:"middle",subject:"الرياضيات"});
  expect(lines.weeks).toHaveLength(2);
  expect(lines.weeks[1].type).toBe("holiday");
 });
 it("real sample texts structure when present in workspace",()=>{
  const dir=resolve(process.cwd(),"../samples-distributions/txt");
  if(!existsSync(dir))return;
  const math=readFileSync(resolve(dir,"dzexams-math-2am-annual-plan.txt"),"utf8");
  const phys=readFileSync(resolve(dir,"ency-physics-3as-experimental-progression.txt"),"utf8");
  const arabic=readFileSync(resolve(dir,"ency-arabic-4ap-annual-plans.txt"),"utf8");
  expect(math).toContain("23");
  expect(math).toContain("معالجة بيداغوجية");
  expect((phys.match(/تطور ?جملة ميكانيكية/g)||[]).length).toBeGreaterThanOrEqual(2);
  expect(arabic.length).toBeGreaterThan(10000);
 });
});

describe("1.6.104 exports per template + UI wiring",()=>{
 it("sheet rows headers/signatures follow template",()=>{
  const mk=(opts:any)=>core.generateDistribution({calendar:cal(),sessionsPerWeek:3,
   progression:{units:[{title:"وحدة",domain:"مجال",lessons:[{title:"درس"}]}]},...opts});
  expect(core.toSheetRows(mk({subject:"الرياضيات",stage:"middle"}))[2])
   .toEqual(["أشهر","أسابيع","الميدان","المقطع التعلمي","الموارد المعرفية","إدماج","معالجة"]);
  expect(core.toSheetRows(mk({subject:"الرياضيات",stage:"middle"})).at(-1)).toContain("المفتش");
  expect(core.toSheetRows(mk({subject:"الفلسفة",stage:"high"}))[2]).toContain("ملاحظات");
  expect(core.toSheetRows(mk({subject:"اللغة العربية",stage:"primary"})).at(-1)).toContain("المفتش");
  expect(core.toSheetRows(mk({subject:"اللغة الفرنسية",stage:"high"}))[2]).toContain("المهارة / Skill");
 });
 it("UI: PDF/Word import with warning, dynamic columns, template exports",()=>{
  for(const token of ["importAnnualDocument","extractAnnualDocxRows","confirmImportUpload()",
   "importApiUrl('progression.analyze')","distributionsFromAnalysis","word-local",
   "استيراد PDF أو صورة","استيراد Word","annualColumns(annualDraft)","annualColumns(annualSelected)",
   "annualTemplateOptions","core.templateColumns(dist)","core.signaturesFor(dist)",
   "core.cellValue(w,c.key)","value=\"integration\"","value=\"remediation\""])
   expect(html).toContain(token);
  const pdfStart=html.indexOf("async function exportAnnualPdf()");
  const pdfSeg=html.slice(pdfStart,html.indexOf("const dailyNotebookRows",pdfStart));
  expect(pdfSeg).not.toContain("addPage");
  expect(pdfSeg).toContain("core.templateColumns(dist)");
  const pngStart=html.indexOf("async function exportAnnualPng()");
  const pngSeg=html.slice(pngStart,html.indexOf("async function exportAnnualPdf()",pngStart));
  expect(pngSeg).toContain("core.templateColumns(dist)");
  expect(pngSeg).toContain("core.signaturesFor(dist)");
 });
 it("ships as 1.6.104 / 137",()=>{
  expect(html).toContain("إصدار التطبيق 1.6.111");
  expect(gradle).toContain('versionName "1.6.111"');
  expect(gradle).toContain("versionCode 144");
 });
});
