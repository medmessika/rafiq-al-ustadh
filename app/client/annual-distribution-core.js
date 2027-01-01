(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.TeacherAssistantAnnualDistribution=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
/* التوزيع السنوي — منطق نقي بلا DOM.
   الافتراضيات موثقة من ملف الأستاذ الحقيقي «توزيع سنوي معلوماتية 2026-2027»:
   أسابيع 1-34 (سبتمبر-ماي)، افتتاح/تقويم تشخيصي أسبوع 1، عطلة خريف 6،
   اختبارات فصل1 أسبوع 11، عطلة شتاء 13-14، اختبارات فصل2 أسبوع 24،
   عطلة ربيع 26-27، اختبارات فصل3 أسبوع 33، تصحيح 34. لا فروض صريحة في
   الملف، لذا أسابيع الفروض فارغة افتراضيا ويضيفها الأستاذ. كلها قابلة للتعديل.
   تعميم 1.6.104 (distributions-other-subjects.md + عينات حقيقية 2026-12-31:
   رياضيات 2 متوسط مقاطع+ساعات بلا أسابيع، فيزياء 3 ثانوي شعبتان وحدات+ساعات،
   عربية 4 ابتدائي جدول أسبوعي مقاطع/أنشطة وإدماج/معالجة): قوالب أعمدة حسب
   الطور/المادة، توليد بلا ثنائية نظري/تطبيقي لغير المخبرية مع توزيع الوحدات
   بوزن ساعاتها إن وردت، وأحداث إدماج/معالجة للمتوسط والابتدائي. قالب
   المخبري هو شكل ملف المعلوماتية نفسه بلا تغيير. */
const text=v=>String(v??'').replace(/_x[0-9A-Fa-f]{4}_/g,' ').replace(/\s+/g,' ').trim();
const MONTH_NAMES={1:'جانفي',2:'فيفري',3:'مارس',4:'أفريل',5:'ماي',6:'جوان',7:'جويلية',8:'أوت',9:'سبتمبر',10:'أكتوبر',11:'نوفمبر',12:'ديسمبر'};
const MONTH_ALIASES={'جانفي':1,'يناير':1,'فيفري':2,'فبراير':2,'مارس':3,'أفريل':4,'ابريل':4,'أبريل':4,'ماي':5,'مايو':5,'جوان':6,'يونيو':6,'جويلية':7,'يوليو':7,'أوت':8,'اغسطس':8,'أغسطس':8,'سبتمبر':9,'أكتوبر':10,'اكتوبر':10,'نوفمبر':11,'ديسمبر':12};
function monthNumber(value){
 if(value===null||value===undefined||value==='')return 0;
 const s=text(value).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
 const iso=s.match(/^\d{4}-(\d{1,2})/); if(iso)return Number(iso[1]);
 for(const name of Object.keys(MONTH_ALIASES)) if(s.includes(name))return MONTH_ALIASES[name];
 const n=Number(s.replace(/[^\d]/g,'')); return n>=1&&n<=12?n:0;
}
function monthName(n){return MONTH_NAMES[Number(n)]||'';}
const EVENT_RULES=[
 ['holiday',/عطلة|عطل/],
 ['integration',/إدماج|ادماج/],
 ['remediation',/معالجة/],
 ['launch',/وضعية انطلاق|وضعية الانطلاق|انطلاقية/],
 ['correction',/تصحيح/],
 ['exam',/اختبار|امتحان/],
 ['opening',/افتتاح|تقويم تشخيصي|الدخول المدرسي|دخول مدرسي/],
 ['assessment',/فرض/],
];
function detectEventType(value){const s=text(value);for(const[type,re]of EVENT_RULES)if(re.test(s))return type;return '';}
const TYPE_LABELS={lesson:'درس',holiday:'عطلة',exam:'اختبارات',correction:'تصحيح',opening:'افتتاح',assessment:'فرض',integration:'إدماج',remediation:'معالجة بيداغوجية',launch:'وضعية انطلاق'};
function typeLabel(type){return TYPE_LABELS[type]||'درس';}
function weekNumber(value){
 const s=text(value).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
 const m=s.match(/\d+/); if(!m)return 0;
 const n=Number(m[0]); return n>=1&&n<=60?n:0;
}
function normalizeStage(value){
 const s=text(value).toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
 if(s==='primary'||/ابتدايي|ابتدائي|primaire|primary/.test(s))return 'primary';
 if(s==='middle'||/متوسط|moyen|middle/.test(s))return 'middle';
 if(s==='high'||s==='secondary'||/ثانوي|secondaire|secondary|high/.test(s))return 'high';
 return '';
}
const LANGUAGE_RE=/فرنسية|فرنسي|إنجليزية|انجليزية|إسبانية|اسبانية|ألمانية|المانية|إيطالية|ايطالية|أمازيغية|امازيغية|français|english|español|deutsch|italiano/i;
const LAB_RE=/معلوماتية|إعلام آلي|اعلام الي|فيزيائية|طبيعة والحياة|علوم طبيعية|هندسة|تكنولوجيا|مخبر/i;
function isLanguageSubject(subject){return LANGUAGE_RE.test(text(subject));}
function isLabSubject(subject){return LAB_RE.test(text(subject));}
const col=(key,label,width,excelW,merge)=>({key,label,width,excelW,merge:!!merge});
const TEMPLATES={
 lab:{key:'lab',label:'ثانوي مخبري — نظري/تطبيقي',stage:'high',
  signatures:['المدير','الناظر','الأستاذ'],
  columns:[col('month','أشهر',16,14,true),col('week','أسابيع',13,10),col('domain','المجال',34,26,true),
   col('theory','الدرس النظري',50,38),col('unit','موضوع الوحدة',42,30),col('practical','التطبيقي',47,38)]},
 secondary:{key:'secondary',label:'ثانوي غير مخبري — درس/ملاحظات',stage:'high',
  signatures:['المدير','الناظر','الأستاذ'],
  columns:[col('month','أشهر',16,14,true),col('week','أسابيع',13,10),col('domain','المجال',36,26,true),
   col('unit','الوحدة',36,28,true),col('theory','الدرس',58,44),col('notes','ملاحظات',43,32)]},
 middle:{key:'middle',label:'متوسط — ميدان/مقطع/موارد/إدماج/معالجة',stage:'middle',
  signatures:['المدير','المفتش','الأستاذ'],
  columns:[col('month','أشهر',15,13,true),col('week','أسابيع',12,10),col('domain','الميدان',30,24,true),
   col('unit','المقطع التعلمي',32,26,true),col('theory','الموارد المعرفية',53,42),
   col('integration','إدماج',29,24),col('remediation','معالجة',31,24)]},
 primary:{key:'primary',label:'ابتدائي — مقطع/نشاط',stage:'primary',
  signatures:['المدير','المفتش','الأستاذ'],
  columns:[col('month','أشهر',18,14,true),col('week','أسابيع',14,10),
   col('unit','المقطع التعلمي',50,36,true),col('theory','النشاط',78,56),col('notes','ملاحظات',42,32)]},
 language:{key:'language',label:'لغات — وحدة/مهارة',stage:'high',
  signatures:['المدير','الناظر','الأستاذ'],
  columns:[col('month','أشهر',16,14,true),col('week','أسابيع',13,10),
   col('unit','الوحدة / Unit',42,32,true),col('theory','الدرس / Lesson',58,44),
   col('skill','المهارة / Skill',38,30),col('notes','ملاحظات',35,26)]},
};
const TEMPLATE_OPTIONS=Object.values(TEMPLATES).map(t=>({key:t.key,label:t.label,stage:t.stage}));
function templateFor(input){
 const opts=typeof input==='string'?{template:input}:(input||{});
 const stage=normalizeStage(opts.stage);
 let key=text(opts.template);
 if(!TEMPLATES[key]){
  if(isLanguageSubject(opts.subject))key='language';
  else if(stage==='primary')key='primary';
  else if(stage==='middle')key='middle';
  else if(stage==='high')key=(opts.hasPractical||isLabSubject(opts.subject))?'lab':'secondary';
  else key='lab';
 }
 const base=TEMPLATES[key];
 const signatures=key==='language'&&(stage==='middle'||stage==='primary')
  ?['المدير','المفتش','الأستاذ']:base.signatures.slice();
 return {...base,stage:stage||base.stage,signatures,columns:base.columns.map(c=>({...c}))};
}
function templateColumns(distribution){
 const d=distribution||{};
 return templateFor({template:d.template,stage:d.stage,subject:d.subject,hasPractical:d.hasPractical}).columns;
}
function signaturesFor(distribution){
 const d=distribution||{};
 return templateFor({template:d.template,stage:d.stage,subject:d.subject,hasPractical:d.hasPractical}).signatures;
}
function cellValue(week,key){
 const w=week||{};
 if(key==='month')return w.monthName||'';
 if(key==='week')return String(w.week??'');
 if(key==='theory'){
  if(['lesson','integration','remediation','launch'].includes(w.type))return text(w.theory)||text(w.label);
  return text(w.label)||typeLabel(w.type);
 }
 if(key==='integration')return text(w.integration)||(w.type==='integration'?text(w.label)||'إدماج':'');
 if(key==='remediation')return text(w.remediation)||(w.type==='remediation'?text(w.label)||'معالجة بيداغوجية':'');
 return text(w[key]);
}
function parseHours(value){
 if(typeof value==='number')return value>0&&value<=400?value:0;
 const s=text(value).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/,/g,'.');
 if(!s)return 0;
 const nums=[...s.matchAll(/\d+(?:\.\d+)?/g)].map(m=>Number(m[0])).filter(n=>n>0&&n<=400);
 if(!nums.length)return 0;
 if(/سا|ساعة|أ\.?\s*م|أعمال مخبرية|حصة/.test(s))return nums.reduce((a,b)=>a+b,0);
 return nums[0];
}
const HEADER_SYNONYMS={
 month:/شهر|أشهر|اشهر/,week:/أسابيع|اسابيع|أسبوع(?!ي)|اسبوع(?!ي)|semaine|week/i,
 domain:/مجال|ميدان/,theory:/نظري|موارد|هيكلة|نشاط|الدرس|درس|lesson|resources|activité/i,
 unit:/موضوع|مقطع|وحدة|وحده|محور|unit|sequence|séquence/i,practical:/تطبيقي|تطبيق|أعمال مخبرية/,
 notes:/ملاحظات|notes|observations/i,integration:/إدماج|ادماج|intégration/i,
 remediation:/معالجة|remédiation/i,skill:/مهارة|skill|compétence/i,
};
function detectTemplateFromHeaders(headerRow){
 const joined=(headerRow||[]).join(' ');
 if(HEADER_SYNONYMS.skill.test(joined))return 'language';
 if(HEADER_SYNONYMS.integration.test(joined)||HEADER_SYNONYMS.remediation.test(joined)||/ميدان|موارد/.test(joined))return 'middle';
 if(/نشاط/.test(joined))return 'primary';
 if(HEADER_SYNONYMS.practical.test(joined))return 'lab';
 return 'secondary';
}
function parseSheetRows(rows){
 const grid=(Array.isArray(rows)?rows:[]).map(r=>(Array.isArray(r)?r:[]).map(text));
 let headerIndex=-1,cols=null,template='';
 for(let i=0;i<Math.min(grid.length,15);i++){
  const row=grid[i],joined=row.join(' ');
  if(!HEADER_SYNONYMS.week.test(joined))continue;
  if(!/مجال|ميدان|نظري|تطبيقي|موضوع|موارد|مقطع|نشاط|مهارة|وحدة|unit|skill/i.test(joined))continue;
  const find=(re,fallback)=>{const idx=row.findIndex(c=>re.test(c));return idx>=0?idx:fallback;};
  cols={month:find(HEADER_SYNONYMS.month,-1),week:find(HEADER_SYNONYMS.week,1),
   domain:find(HEADER_SYNONYMS.domain,-1),theory:find(HEADER_SYNONYMS.theory,-1),
   unit:find(HEADER_SYNONYMS.unit,-1),practical:find(HEADER_SYNONYMS.practical,-1),
   notes:find(HEADER_SYNONYMS.notes,-1),integration:find(HEADER_SYNONYMS.integration,-1),
   remediation:find(HEADER_SYNONYMS.remediation,-1),skill:find(HEADER_SYNONYMS.skill,-1)};
  if(cols.theory>=0&&cols.theory===cols.unit)cols.theory=-1;
  template=detectTemplateFromHeaders(row);
  headerIndex=i;break;
 }
 if(!cols){cols={month:0,week:1,domain:2,theory:3,unit:4,practical:5,notes:-1,integration:-1,remediation:-1,skill:-1};template='lab';}
 const metaRows=grid.slice(0,headerIndex>=0?headerIndex:0);
 const metaText=metaRows.map(r=>r.filter(Boolean).join(' ')).join(' ');
 const pick=re=>{const m=metaText.match(re);return m?text(m[0]):'';};
 const meta={title:text(metaRows[0]?.find(Boolean)||''),
  weeklyHours:pick(/الحجم الساعي الأسبوعي.*?(?=المعامل|$)/),coefficient:pick(/المعامل\s*[:：]?\s*\d+/),
  annualVolume:pick(/الحجم الساعي السنوي[^)]*\)?/)};
 const cell=(row,key)=>cols[key]>=0?text(row[cols[key]]):'';
 const blankWeek=(week,month)=>({week,month,monthName:monthName(month),type:'lesson',label:'',
  domain:'',theory:'',unit:'',practical:'',notes:'',integration:'',remediation:'',skill:''});
 const weeks=[];let last={...blankWeek(0,0),event:null};
 for(let i=headerIndex+1;i<grid.length;i++){
  const row=grid[i];if(!row.some(Boolean))continue;
  const week=weekNumber(row[cols.week]);if(!week)continue;
  const month=monthNumber(cell(row,'month'))||last.month;
  const domain=cell(row,'domain');
  const fields={theory:cell(row,'theory'),unit:cell(row,'unit'),practical:cell(row,'practical'),
   notes:cell(row,'notes'),integration:cell(row,'integration'),remediation:cell(row,'remediation'),skill:cell(row,'skill')};
  const joined=[domain,...Object.values(fields)].join(' ');
  if(!joined.trim()&&last.event){
   weeks.push({...blankWeek(week,month),type:last.event.type,label:last.event.label,
    domain:last.domain,unit:last.unit,
    integration:last.event.type==='integration'?last.event.label:'',
    remediation:last.event.type==='remediation'?last.event.label:''});
   last.month=month;continue;
  }
  const eventType=detectEventType(joined);
  const shortEventPhrase=fields.theory&&['integration','remediation','launch'].includes(detectEventType(fields.theory))&&fields.theory.length<=48;
  if(eventType&&((!fields.unit&&!fields.practical&&!fields.integration&&!fields.remediation&&!fields.skill)||shortEventPhrase)){
   const label=[fields.theory,fields.integration,fields.remediation,fields.unit,fields.practical,domain].find(c=>detectEventType(c))||typeLabel(eventType);
   const eventDomain=domain&&!detectEventType(domain)?domain:last.domain;
   const eventUnit=fields.unit&&!detectEventType(fields.unit)?fields.unit:last.unit;
   weeks.push({...blankWeek(week,month),type:eventType,label,domain:eventDomain,
    unit:['integration','remediation','launch'].includes(eventType)?eventUnit:'',
    integration:eventType==='integration'?label:fields.integration,
    remediation:eventType==='remediation'?label:fields.remediation});
   last={...blankWeek(week,month),domain:eventDomain,unit:eventUnit,event:{type:eventType,label}};
   continue;
  }
  const finalDomain=domain||last.domain;
  const finalUnit=fields.unit||last.unit;
  let theory=fields.theory;
  if(!theory&&!fields.integration&&!fields.remediation)theory=last.theory;
  const item={...blankWeek(week,month),domain:finalDomain,theory,unit:finalUnit,
   practical:fields.practical,notes:fields.notes,integration:fields.integration,
   remediation:fields.remediation,skill:fields.skill};
  weeks.push(item);
  last={...item,event:null};
 }
 weeks.sort((a,b)=>a.week-b.week);
 return {weeks,meta,headerFound:headerIndex>=0,template,stage:TEMPLATES[template].stage,
  events:weeks.filter(w=>w.type!=='lesson').length};
}
function defaultCalendar(startYear,opts){
 const o=(startYear&&typeof startYear==='object')?startYear:(opts||{});
 const y=Number(typeof startYear==='number'||typeof startYear==='string'?startYear:o.startYear)||new Date().getFullYear();
 return {startDate:`${y}-09-14`,totalWeeks:34,
  openingWeeks:[1],autumnHolidayWeeks:[6],winterHolidayWeeks:[13,14],springHolidayWeeks:[26,27],
  examWeeks:[11,24,33],correctionWeeks:[34],assessmentWeeks:[],holidayWeeks:[],events:[],
  integrationWeeks:[],remediationWeeks:[],launchWeeks:[]};
}
function defaultCalendarFor(input){
 const opts=input||{};
 const tpl=templateFor(opts);
 const sessions={lab:2,secondary:3,middle:4,primary:5,language:3}[tpl.key]||2;
 return {template:tpl.key,stage:tpl.stage,calendar:defaultCalendar(opts.startYear,opts),
  sessionsPerWeek:sessions,
  weeklyHours:tpl.key==='primary'?`الحجم الساعي الأسبوعي: ${sessions} حصة`:`الحجم الساعي الأسبوعي: ${sessions} ساعة`,
  coefficient:''};
}
function parseWeekList(value){
 if(Array.isArray(value))return value.map(Number).filter(n=>n>=1&&n<=60);
 return text(value).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).split(/[^\d]+/).map(Number).filter(n=>n>=1&&n<=60);
}
function calendarEvents(calendar){
 const cal=Object.assign(defaultCalendar(),calendar||{});
 const map=new Map();
 const add=(list,type,label)=>parseWeekList(list).forEach(w=>{if(!map.has(w))map.set(w,{type,label});});
 for(const ev of (Array.isArray(cal.events)?cal.events:[]))
  add(ev.weeks,TYPE_LABELS[ev.type]?ev.type:'holiday',text(ev.label)||text(ev.name)||typeLabel(ev.type));
 add(cal.openingWeeks,'opening','افتتاح / تقويم تشخيصي');
 add(cal.autumnHolidayWeeks,'holiday','عطلة الخريف');
 add(cal.winterHolidayWeeks,'holiday','عطلة الشتاء');
 add(cal.springHolidayWeeks,'holiday','عطلة الربيع');
 add(cal.examWeeks,'exam','اختبارات فصلية');
 add(cal.correctionWeeks,'correction','تصحيح الاختبارات');
 add(cal.assessmentWeeks,'assessment','فرض');
 add(cal.holidayWeeks,'holiday','عطلة');
 add(cal.integrationWeeks,'integration','إدماج');
 add(cal.remediationWeeks,'remediation','معالجة بيداغوجية');
 add(cal.launchWeeks,'launch','وضعية انطلاق');
 return map;
}

/* --- رزنامة الأستاذ المحملة سابقا (1.6.105) ---
   أحداث مؤرخة (عطل/اختبارات/فروض/تصحيح/افتتاح) من ملف Excel محلي
   أو من فترات محفوظة في التطبيق أو من تحليل PDF/صورة، تربط بأسابيع
   التوزيع انطلاقا من تاريخ الدخول. لا كتابة هنا: النتيجة معاينة
   يراجعها الأستاذ ويؤكدها، والتعديل اليدوي بعده يبقى هو الحكم. */
const FR_MONTHS={janvier:1,'février':2,fevrier:2,mars:3,avril:4,mai:5,juin:6,juillet:7,'août':8,aout:8,septembre:9,octobre:10,novembre:11,'décembre':12,decembre:12};
const ALL_MONTH_ALIASES={...MONTH_ALIASES,...FR_MONTHS};
function isoDate(y,m,d){
 const date=new Date(y,m-1,d);
 if(date.getFullYear()!==y||date.getMonth()!==m-1||date.getDate()!==d)return '';
 return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
function parseCalendarDate(value,fallbackYears){
 if(value&&typeof value.getTime==='function'&&!Number.isNaN(value.getTime()))
  return isoDate(value.getFullYear(),value.getMonth()+1,value.getDate());
 if(typeof value==='number'&&value>=30000&&value<=80000){ /* Excel serial */
  const d=new Date(Date.UTC(1899,11,30)+Math.round(value)*86400000);
  return isoDate(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate());
 }
 const s=text(value).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).toLowerCase();
 if(!s)return '';
 let m=s.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
 if(m)return isoDate(Number(m[1]),Number(m[2]),Number(m[3]));
 m=s.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
 if(m)return isoDate(Number(m[3]),Number(m[2]),Number(m[1]));
 const names=Object.keys(ALL_MONTH_ALIASES).sort((a,b)=>b.length-a.length).join('|');
 m=s.match(new RegExp(`(\\d{1,2})\\s+(${names})(?:\\s+(\\d{4}))?`));
 if(m){
  const month=ALL_MONTH_ALIASES[m[2]];
  let year=m[3]?Number(m[3]):0;
  if(!year){const years=(fallbackYears||[]).filter(Boolean);
   if(!years.length)return '';
   year=years.length>1?(month>=9?years[0]:years[years.length-1]):years[0];}
  return isoDate(year,month,Number(m[1]));
 }
 return '';
}
function parseCalendarRange(value,fallbackYears){
 const s=text(value);
 const dates=[];
 const re=/\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{1,2}\s+(?:جانفي|يناير|فيفري|فبراير|مارس|أفريل|ابريل|أبريل|ماي|مايو|جوان|يونيو|جويلية|يوليو|أوت|اغسطس|أغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)(?:\s+\d{4})?/gi;
 let m;while((m=re.exec(s))!==null){const d=parseCalendarDate(m[0],fallbackYears);if(d)dates.push(d);}
 /* «من 06 إلى 10 ديسمبر 2026»: يوم أول بلا شهر يتبع التاريخ الكامل */
 if(dates.length===1){
  const monthAt=s.search(/\d{1,2}\s+(?:جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر)/);
  const head=monthAt>0?s.slice(0,monthAt):'';
  const bare=(head.match(/\d{1,2}/g)||[]).map(Number).filter(d=>d>=1&&d<=31);
  if(bare.length){const full=dates[0].split('-').map(Number);
   const first=isoDate(full[0],full[1],bare[0]);if(first)dates.push(first);}
 }
 if(!dates.length)return null;
 dates.sort();
 return {start:dates[0],end:dates[dates.length-1]};
}
function calendarEventType(name,type){
 const t=text(type).toLowerCase();
 if(t==='exams')return 'exam';
 if(TYPE_LABELS[t]&&t!=='lesson')return t;
 return detectEventType(name)||'';
}
function normalizeCalendarEvent(ev){
 if(!ev||typeof ev!=='object')return null;
 const name=text(ev.name||ev.label);
 const type=calendarEventType(name,ev.type);
 const start=parseCalendarDate(ev.start)||text(ev.start);
 const end=parseCalendarDate(ev.end)||start;
 if(!type||!/^\d{4}-\d{2}-\d{2}$/.test(start))return null;
 return {name:name||typeLabel(type),type,start,end:end<start?start:end};
}
function parseCalendarRows(rows,opts){
 const o=opts||{};
 const years=o.fallbackYears||(o.startYear?[Number(o.startYear),Number(o.startYear)+1]:[]);
 const events=[];const seen=new Set();
 for(const row of (Array.isArray(rows)?rows:[])){
  const cells=(Array.isArray(row)?row:[row]);
  const joined=cells.map(c=>text(c)).filter(Boolean).join(' ');
  const type=detectEventType(joined);
  if(!type||type==='integration'||type==='remediation'||type==='launch')continue;
  let range=null;
  for(const cell of cells){
   if(typeof cell==='number'||(cell&&typeof cell.getTime==='function')){
    const d=parseCalendarDate(cell,years);
    if(d){range=range?{start:range.start< d?range.start:d,end:range.end>d?range.end:d}:{start:d,end:d};}
    continue;
   }
   const r=parseCalendarRange(cell,years);
   if(r){range=range?{start:range.start<r.start?range.start:r.start,end:range.end>r.end?range.end:r.end}:r;}
  }
  if(!range)continue;
  const nameCell=cells.map(c=>text(c)).filter(c=>c&&detectEventType(c)===type)
   .sort((a,b)=>a.length-b.length)[0];
  const ev=normalizeCalendarEvent({name:nameCell||typeLabel(type),type,...range});
  if(!ev)continue;
  const key=`${ev.type}|${ev.start}|${ev.end}|${ev.name}`;
  if(seen.has(key))continue;seen.add(key);events.push(ev);
 }
 return events.sort((a,b)=>a.start.localeCompare(b.start));
}
function eventsFromPausePeriods(periods){
 return (Array.isArray(periods)?periods:[]).map(p=>normalizeCalendarEvent({
  name:p.name,type:detectEventType(p.name)||p.type,start:p.start,end:p.end})).filter(Boolean)
  .sort((a,b)=>a.start.localeCompare(b.start));
}
function weeksForEvent(ev,startDate,totalWeeks){
 const base=new Date(`${text(startDate)||defaultCalendar().startDate}T00:00:00`);
 const start=new Date(`${ev.start}T00:00:00`),end=new Date(`${ev.end}T00:00:00`);
 if([base,start,end].some(d=>Number.isNaN(d.getTime())))return [];
 const total=Math.max(1,Math.min(60,Number(totalWeeks)||34));
 const lengthDays=Math.round((end-start)/86400000)+1;
 const weeks=[];
 for(let w=1;w<=total;w++){
  const weekStart=base.getTime()+(w-1)*7*86400000;
  const weekEnd=weekStart+6*86400000;
  const overlap=Math.round((Math.min(end.getTime(),weekEnd)-Math.max(start.getTime(),weekStart))/86400000)+1;
  if(overlap>=3||(lengthDays<=2&&overlap>=1))weeks.push(w);
 }
 return weeks;
}
function holidayField(ev){
 const name=ev.name;
 if(/خريف/.test(name))return 'autumnHolidayWeeks';
 if(/شتاء/.test(name))return 'winterHolidayWeeks';
 if(/ربيع/.test(name))return 'springHolidayWeeks';
 const month=Number(ev.start.slice(5,7));
 if(month===10||month===11)return 'autumnHolidayWeeks';
 if(month===12||month===1)return 'winterHolidayWeeks';
 if(month===3||month===4)return 'springHolidayWeeks';
 return 'holidayWeeks';
}
const CALENDAR_FIELDS=['openingWeeks','autumnHolidayWeeks','winterHolidayWeeks','springHolidayWeeks',
 'holidayWeeks','examWeeks','assessmentWeeks','correctionWeeks'];
function formFieldsFromCalendarEvents(events,opts){
 const o=opts||{};
 const fields={};CALENDAR_FIELDS.forEach(f=>fields[f]=[]);
 const detailed=(Array.isArray(events)?events:[]).map(raw=>{
  const ev=normalizeCalendarEvent(raw);if(!ev)return null;
  const weeks=weeksForEvent(ev,o.startDate,o.totalWeeks);
  const field=ev.type==='holiday'?holidayField(ev)
   :{opening:'openingWeeks',exam:'examWeeks',assessment:'assessmentWeeks',correction:'correctionWeeks'}[ev.type]||'';
  if(field)weeks.forEach(w=>{if(!fields[field].includes(w))fields[field].push(w);});
  return {...ev,weeks,field,outOfRange:!weeks.length};
 }).filter(Boolean);
 CALENDAR_FIELDS.forEach(f=>fields[f].sort((a,b)=>a-b));
 return {fields,events:detailed};
}
/* التعديل اليدوي بعد التعبئة هو الحكم: حدث حذفت أسابيعه من الحقل
   لا يعود من قائمة الأحداث المحفوظة عند التوليد. */
function filterCalendarEvents(events,fields){
 const f=fields||{};
 return (Array.isArray(events)?events:[]).map(ev=>{
  const allowed=new Set(parseWeekList(f[ev.field]||[]));
  const weeks=parseWeekList(ev.weeks).filter(w=>allowed.has(w));
  return weeks.length?{type:ev.type,label:ev.name||ev.label,weeks}:null;
 }).filter(Boolean);
}

function flattenProgression(progression){
 const units=[];let lastDomain='';
 for(const unit of (progression?.units||[])){
  const domain=text(unit.domain)||lastDomain; if(domain)lastDomain=domain;
  const theory=text(unit.title);
  const lessons=(unit.lessons||[]).map(lesson=>{
   const topic=text(lesson.title||lesson.topic);if(!topic)return null;
   return {domain:text(lesson.domain)||domain,theory:theory||topic,unit:topic,
    unitTitle:theory,lessonTitle:topic,
    practical:text(lesson.practical||lesson.applied)||`تطبيق: ${topic}`,
    notes:text(lesson.notes),skill:text(lesson.skill)||(Array.isArray(lesson.activities)?lesson.activities.map(text).filter(Boolean).join('، '):''),
    integration:text(lesson.integration),remediation:text(lesson.remediation),
    hours:parseHours(lesson.hours),week:weekNumber(lesson.week)||weekNumber(unit.week)};
  }).filter(Boolean);
  const hours=parseHours(unit.hours)||lessons.reduce((a,l)=>a+(l.hours||0),0);
  if(lessons.length)units.push({domain,theory,hours,lessons});
  else if(theory)units.push({domain,theory,hours,lessons:[{domain,theory,unit:theory,unitTitle:theory,lessonTitle:theory,practical:`تطبيق: ${theory}`,notes:text(unit.notes),skill:'',integration:'',remediation:'',hours:0,week:weekNumber(unit.week)}]});
 }
 return units;
}
function monthOfWeek(startDate,week){
 const base=new Date(`${text(startDate)||defaultCalendar().startDate}T00:00:00`);
 if(Number.isNaN(base.getTime()))return 0;
 const d=new Date(base.getTime()+(week-1)*7*86400000);
 return d.getMonth()+1;
}
function allocateUnits(units,teachingCount){
 const alloc=units.map(()=>0);
 if(!units.length||!teachingCount)return alloc;
 const weights=units.map(u=>u.hours>0?u.hours:Math.max(1,u.lessons.length));
 if(units.length<=teachingCount){
  const totalWeight=weights.reduce((a,b)=>a+b,0)||1;
  let assigned=0;const remainders=[];
  units.forEach((u,i)=>{const exact=teachingCount*weights[i]/totalWeight;alloc[i]=Math.max(1,Math.floor(exact));assigned+=alloc[i];remainders.push([exact-Math.floor(exact),i]);});
  remainders.sort((a,b)=>b[0]-a[0]);let ri=0;
  while(assigned<teachingCount){alloc[remainders[ri%remainders.length][1]]++;assigned++;ri++;}
  while(assigned>teachingCount){const i=alloc.indexOf(Math.max(...alloc));if(alloc[i]<=1)break;alloc[i]--;assigned--;}
 }else units.forEach((u,i)=>{alloc[i]=i<teachingCount?1:0;});
 return alloc;
}
function generateDistribution(options){
 const opts=options||{};
 const progression=opts.progression||{};
 const subject=text(opts.subject||progression.subject);
 const stage=normalizeStage(opts.stage||progression.stage);
 const tpl=templateFor({template:opts.template,stage,subject,hasPractical:opts.hasPractical});
 const units=Array.isArray(opts.lessons)
  ? opts.lessons.map(l=>({domain:text(l.domain),theory:text(l.theory||l.unit),hours:parseHours(l.hours),
     lessons:[{domain:text(l.domain),theory:text(l.theory||l.unit),unit:text(l.unit||l.theory),
      unitTitle:text(l.theory||l.unit),lessonTitle:text(l.unit||l.theory),
      practical:text(l.practical)||`تطبيق: ${text(l.unit||l.theory)}`,notes:text(l.notes),
      skill:text(l.skill),integration:text(l.integration),remediation:text(l.remediation),hours:parseHours(l.hours),week:0}]}))
  : flattenProgression(progression);
 const calendar=Object.assign(defaultCalendar(opts.startYear),opts.calendar||{});
 const sessions=Math.max(1,Math.min(10,Number(opts.sessionsPerWeek)||defaultCalendarFor({template:tpl.key,stage,subject}).sessionsPerWeek));
 const events=calendarEvents(calendar);
 const total=Math.max(1,Math.min(60,Number(calendar.totalWeeks)||34));
 const teaching=[];for(let w=1;w<=total;w++)if(!events.has(w))teaching.push(w);
 const alloc=allocateUnits(units,teaching.length);
 const planned=new Map();let pos=0,lastDomain='',remainingLessons=0;
 const unitSpans=[];
 units.forEach((unit,ui)=>{
  const span=alloc[ui];if(unit.domain)lastDomain=unit.domain;
  const spanWeeks=teaching.slice(pos,pos+span);pos+=span;
  if(!span){remainingLessons+=unit.lessons.length;return;}
  unitSpans.push({unit,weeks:spanWeeks});
  if(tpl.key==='lab'){
   spanWeeks.forEach((week,j)=>{
    const li=Math.min(unit.lessons.length-1,Math.floor(j*unit.lessons.length/span));
    const lesson=unit.lessons[li];
    const repeat=j>0&&li===Math.min(unit.lessons.length-1,Math.floor((j-1)*unit.lessons.length/span));
    planned.set(week,{domain:lesson.domain||lastDomain,theory:lesson.theory,
     unit:repeat?`${lesson.unit} (تتمة)`:lesson.unit,
     practical:sessions>1?lesson.practical:'',notes:lesson.notes||'',skill:'',integration:'',remediation:''});
   });
   return;
  }
  const slots=span*sessions;
  const byWeek=new Map(spanWeeks.map(w=>[w,[]]));
  if(unit.lessons.length<=slots){
   unit.lessons.forEach((lesson,i)=>{
    const slot=unit.lessons.length===1?0:Math.floor(i*slots/unit.lessons.length);
    byWeek.get(spanWeeks[Math.min(span-1,Math.floor(slot/sessions))]).push(lesson);
   });
  }else{
   unit.lessons.slice(0,slots).forEach((lesson,i)=>{
    byWeek.get(spanWeeks[Math.floor(i/sessions)]).push(lesson);
   });
   remainingLessons+=unit.lessons.length-slots;
  }
  spanWeeks.forEach(week=>{
   const lessons=byWeek.get(week);
   const first=lessons[0]||unit.lessons[unit.lessons.length-1]||{};
   planned.set(week,{domain:first.domain||unit.domain||lastDomain,
    theory:lessons.map(l=>l.lessonTitle).filter(Boolean).join(' + '),
    unit:unit.theory||first.unitTitle||'',practical:'',
    notes:[...new Set(lessons.map(l=>l.notes).filter(Boolean))].join('، '),
    skill:[...new Set(lessons.map(l=>l.skill).filter(Boolean))].join('، '),
    integration:[...new Set(lessons.map(l=>l.integration).filter(Boolean))].join('، '),
    remediation:[...new Set(lessons.map(l=>l.remediation).filter(Boolean))].join('، ')});
  });
 });
 const weeks=[];
 for(let week=1;week<=total;week++){
  const month=monthOfWeek(calendar.startDate,week);
  const event=events.get(week);
  if(event){weeks.push({week,month,monthName:monthName(month),type:event.type,label:event.label,
   domain:'',theory:'',unit:'',practical:'',notes:'',
   integration:event.type==='integration'?event.label:'',
   remediation:event.type==='remediation'?event.label:'',skill:''});continue;}
  const item=planned.get(week)||{domain:lastDomain,theory:'',unit:'',practical:'',notes:'',skill:'',integration:'',remediation:''};
  weeks.push({week,month,monthName:monthName(month),type:'lesson',label:'',...item});
 }
 let inherited='';for(const w of weeks){if(w.domain)inherited=w.domain;else w.domain=inherited;}
 const autoEvents=['middle','primary'].includes(tpl.key)&&opts.autoIntegration!==false;
 if(autoEvents){
  const byNumber=new Map(weeks.map(w=>[w.week,w]));
  unitSpans.forEach(({weeks:spanWeeks},idx)=>{
   const first=byNumber.get(spanWeeks[0]);
   if(first&&first.type==='lesson'&&!first.integration)first.integration='وضعية انطلاق';
   const lastWeek=byNumber.get(spanWeeks[spanWeeks.length-1]);
   if(lastWeek&&spanWeeks.length>=2&&idx<unitSpans.length-1&&lastWeek.type==='lesson'){
    lastWeek.type='integration';lastWeek.label='إدماج جزئي';
    lastWeek.integration=lastWeek.integration&&lastWeek.integration!=='وضعية انطلاق'
     ?`${lastWeek.integration} · إدماج جزئي`:'إدماج جزئي';
   }
  });
  parseWeekList(calendar.examWeeks).forEach(examWeek=>{
   for(let w=examWeek-1;w>=1;w--){
    const item=byNumber.get(w);
    if(!item||['holiday','exam','correction','opening'].includes(item.type))continue;
    if(item.type==='lesson'){item.type='remediation';item.label='معالجة بيداغوجية';}
    if(!item.remediation)item.remediation='معالجة بيداغوجية';
    break;
   }
  });
 }
 const hoursSum=units.reduce((a,u)=>a+(u.hours||0),0);
 const annualSessions=(total-[...events.values()].filter(e=>['holiday','exam','correction'].includes(e.type)).length)*sessions;
 return normalizeDistribution({id:opts.id||'',subject,stage:tpl.stage,template:tpl.key,
  hasPractical:tpl.key==='lab',level:text(opts.level||progression.level),
  track:text(opts.track||progression.track),schoolYear:text(opts.schoolYear||progression.schoolYear),
  sessionsPerWeek:sessions,
  weeklyHours:text(opts.weeklyHours)||(tpl.key==='primary'
   ?`الحجم الساعي الأسبوعي: ${sessions} حصة`:`الحجم الساعي الأسبوعي: ${sessions} ساعة`),
  coefficient:tpl.key==='primary'?'':text(opts.coefficient),
  annualVolume:text(opts.annualVolume)||(hoursSum>0
   ?`الحجم الساعي السنوي ${Math.round(hoursSum*10)/10} ساعة`:`الحجم الساعي السنوي ${annualSessions} حصة`),
  source:text(opts.source)||'generated',calendar,weeks,remainingLessons});
}
function normalizeWeek(w,index){
 const week=weekNumber(w?.week)||index+1;
 const month=monthNumber(w?.month)||0;
 const type=TYPE_LABELS[w?.type]?w.type:(detectEventType([w?.label,w?.theory,w?.unit,w?.practical,w?.integration,w?.remediation].join(' '))||'lesson');
 return {week,month,monthName:monthName(month)||text(w?.monthName),type,
  label:text(w?.label),domain:text(w?.domain),theory:text(w?.theory),unit:text(w?.unit),
  practical:text(w?.practical),notes:text(w?.notes),integration:text(w?.integration),
  remediation:text(w?.remediation),skill:text(w?.skill)};
}
function normalizeDistribution(dist){
 if(!dist||typeof dist!=='object')return null;
 const weeks=(Array.isArray(dist.weeks)?dist.weeks:[]).map(normalizeWeek).sort((a,b)=>a.week-b.week);
 const tpl=templateFor({template:dist.template,stage:dist.stage,subject:dist.subject,hasPractical:dist.hasPractical});
 return {id:text(dist.id)||`annual-${text(dist.subject)}-${text(dist.level)}-${text(dist.track)}-${text(dist.schoolYear)}`,
  subject:text(dist.subject),stage:tpl.stage,template:tpl.key,hasPractical:tpl.key==='lab',
  level:text(dist.level),track:text(dist.track),schoolYear:text(dist.schoolYear),
  sessionsPerWeek:Math.max(1,Number(dist.sessionsPerWeek)||1),title:text(dist.title),
  weeklyHours:text(dist.weeklyHours),coefficient:tpl.key==='primary'?'':text(dist.coefficient),
  annualVolume:text(dist.annualVolume),source:text(dist.source)||'imported',
  calendar:dist.calendar&&typeof dist.calendar==='object'?dist.calendar:defaultCalendar(),
  weeks,remainingLessons:Number(dist.remainingLessons)||0,
  createdAt:text(dist.createdAt),updatedAt:text(dist.updatedAt)};
}
function normalizeDistributions(value){
 return (Array.isArray(value)?value:[]).map(normalizeDistribution).filter(d=>d&&d.weeks.length);
}
function sameDistribution(a,b){
 return text(a?.subject)===text(b?.subject)&&text(a?.level)===text(b?.level)&&
  text(a?.track)===text(b?.track)&&text(a?.schoolYear)===text(b?.schoolYear);
}
function upsertDistribution(list,dist){
 const item=normalizeDistribution(dist);if(!item)return normalizeDistributions(list);
 const rest=normalizeDistributions(list).filter(d=>!sameDistribution(d,item));
 return [item,...rest];
}
function updateWeek(dist,weekNumberValue,patch){
 const item=normalizeDistribution(dist);if(!item)return null;
 item.weeks=item.weeks.map(w=>w.week===Number(weekNumberValue)?normalizeWeek(Object.assign({},w,patch||{}),w.week-1):w);
 return item;
}
function sessionsPerWeekFromTimetable(slots,groupId){
 const list=Array.isArray(slots)?slots:[];
 if(groupId)return list.filter(s=>String(s.groupId)===String(groupId)).length;
 const counts=new Map();
 for(const s of list){if(!s.groupId)continue;counts.set(String(s.groupId),(counts.get(String(s.groupId))||0)+1);}
 return counts.size?Math.max(...counts.values()):0;
}
const normMatch=v=>text(v).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[ً-ٰٟ]/g,'').toLowerCase();
function lessonMatches(recordedTopic,planned){
 const a=normMatch(recordedTopic),b=normMatch(planned);
 return !!a&&!!b&&(a===b||a.includes(b)||b.includes(a));
}
function monthlyFromAnnual(distribution,recordedLessons,month,groupId){
 const dist=normalizeDistribution(distribution);if(!dist)return [];
 const m=monthNumber(month);if(!m)return [];
 const recorded=(Array.isArray(recordedLessons)?recordedLessons:[])
  .filter(l=>monthNumber(text(l.dateISO).slice(0,7))===m&&(!groupId||String(l.groupId)===String(groupId)));
 const used=new Set();const rows=[];
 for(const w of dist.weeks.filter(w=>w.month===m)){
  if(!['lesson','integration','remediation','launch'].includes(w.type)){
   rows.push({date:'',week:w.week,groupId:groupId||'',domain:w.domain,unit:w.unit||'',lesson:w.label||typeLabel(w.type),
    planned:w.label||typeLabel(w.type),executed:'',source:`سنوي · ${typeLabel(w.type)}`});
   continue;
  }
  const done=recorded.filter(l=>!used.has(l)&&(
   lessonMatches(l.topic||l.title,w.theory)||lessonMatches(l.topic||l.title,w.practical)||lessonMatches(l.topic||l.title,w.unit)));
  done.forEach(l=>used.add(l));
  const planned=[w.theory,w.practical,w.integration,w.remediation].filter(Boolean).join(' + ');
  const executed=done.map(l=>text(l.topic||l.title)).filter(Boolean).join(' + ');
  rows.push({date:done[0]?text(done[0].dateISO):'',week:w.week,groupId:groupId||'',
   domain:w.domain,unit:w.unit,lesson:w.theory||w.practical||w.label||'—',planned,executed,
   source:executed?'سنوي · منفذ':'سنوي · مخطط'});
 }
 for(const l of recorded.filter(l=>!used.has(l))){
  rows.push({date:text(l.dateISO),week:0,groupId:l.groupId,domain:text(l.domain),unit:text(l.unit),
   lesson:text(l.topic||l.title),planned:'',executed:text(l.topic||l.title),source:'مسجل'});
 }
 return rows;
}
function pickDistribution(list,subject){
 const items=normalizeDistributions(list);if(!items.length)return null;
 const wanted=normMatch(subject);
 return items.find(d=>wanted&&normMatch(d.subject)===wanted)||items[0];
}
function distributionFromAnalysis(analysis,opts){
 const o=opts||{};
 const curriculum=Array.isArray(analysis?.curricula)?analysis.curricula[Number(o.index)||0]:analysis;
 if(!curriculum||!Array.isArray(curriculum.units))return null;
 const subject=text(o.subject||curriculum.subject);
 const stage=normalizeStage(o.stage||curriculum.stage);
 const tpl=templateFor({template:o.template,stage,subject,hasPractical:o.hasPractical});
 const calendar=Object.assign(defaultCalendar(o.startYear),o.calendar||{});
 const units=flattenProgression(curriculum);
 const explicit=new Map();
 units.forEach(unit=>unit.lessons.forEach(lesson=>{
  if(!lesson.week)return;
  const prev=explicit.get(lesson.week);
  const title=tpl.key==='lab'?lesson.theory:lesson.lessonTitle;
  if(prev){if(title&&!prev.theory.includes(title))prev.theory=[prev.theory,title].filter(Boolean).join(' + ');return;}
  const eventType=detectEventType(lesson.lessonTitle);
  explicit.set(lesson.week,{week:lesson.week,domain:lesson.domain||unit.domain,
   theory:tpl.key==='lab'?lesson.theory:lesson.lessonTitle,
   unit:tpl.key==='lab'?lesson.unit:(unit.theory||lesson.unitTitle),
   practical:tpl.key==='lab'&&lesson.practical!==`تطبيق: ${lesson.lessonTitle}`?lesson.practical:'',
   notes:lesson.notes||'',skill:lesson.skill||'',
   integration:eventType==='integration'?lesson.lessonTitle:(lesson.integration||''),
   remediation:eventType==='remediation'?lesson.lessonTitle:(lesson.remediation||''),
   type:eventType&&lesson.lessonTitle.length<=48?eventType:'lesson',
   label:eventType&&lesson.lessonTitle.length<=48?lesson.lessonTitle:''});
 }));
 const sessions=Math.max(1,Math.min(10,Number(o.sessionsPerWeek)||defaultCalendarFor({template:tpl.key,stage,subject}).sessionsPerWeek));
 if(explicit.size>=3){
  const weeks=[...explicit.values()].sort((a,b)=>a.week-b.week).map(w=>{
   const month=monthOfWeek(calendar.startDate,w.week);
   return {...w,month,monthName:monthName(month)};
  });
  let inherited='';for(const w of weeks){if(w.domain)inherited=w.domain;else w.domain=inherited;}
  return normalizeDistribution({subject,stage:tpl.stage,template:tpl.key,hasPractical:tpl.key==='lab',
   level:text(o.level||curriculum.level),track:text(o.track||curriculum.track),
   schoolYear:text(o.schoolYear||curriculum.schoolYear),sessionsPerWeek:sessions,
   weeklyHours:text(o.weeklyHours),coefficient:tpl.key==='primary'?'':text(o.coefficient),
   annualVolume:text(o.annualVolume),source:text(o.source)||'pdf-import',calendar,weeks,remainingLessons:0});
 }
 return generateDistribution({...o,progression:curriculum,subject,stage:tpl.stage,template:tpl.key,
  level:text(o.level||curriculum.level),track:text(o.track||curriculum.track),
  schoolYear:text(o.schoolYear||curriculum.schoolYear),sessionsPerWeek:sessions,
  source:text(o.source)||'pdf-import'});
}
function distributionsFromAnalysis(analysis,opts){
 const o=opts||{};
 const curricula=Array.isArray(analysis?.curricula)?analysis.curricula:[];
 return curricula.map((curriculum,index)=>distributionFromAnalysis(analysis,
  {...o,index,track:text(curriculum.track)||(curricula.length>1?`مسار ${index+1}`:'')}))
  .filter(Boolean);
}
function parseDistributionText(value,opts){
 const o=opts||{};
 const lines=String(value||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 const rows=lines.map(l=>l.split(/\t|\|/).map(text));
 if(rows.some(r=>r.length>=3)){
  const parsed=parseSheetRows(rows);
  if(parsed.headerFound&&parsed.weeks.length)return {...parsed,source:'word-local'};
 }
 const weeks=[];let month=0;
 for(const line of lines){
  const monthOnly=monthNumber(line);
  if(monthOnly&&line.length<=24&&!/\d{1,2}\s*[:\-–]/.test(line.replace(/[٠-٩]/g,''))){month=monthOnly;continue;}
  const m=line.match(/(?:الأسبوع|الاسبوع|أسبوع|اسبوع|semaine|week)\s*(\d{1,2})\s*[:\-–.]?\s*(.*)$/i)
   ||line.match(/^(\d{1,2})\s*[\-–:.]\s+(.+)$/);
  if(!m)continue;
  const week=weekNumber(m[1]);if(!week)continue;
  const title=text(m[2]);const eventType=detectEventType(title);
  const isEvent=eventType&&title.length<=64;
  weeks.push({week,month,monthName:monthName(month),type:isEvent?eventType:'lesson',
   label:isEvent?title:'',domain:text(o.domain),theory:isEvent?'':title,unit:text(o.unit),
   practical:'',notes:'',integration:eventType==='integration'?title:'',
   remediation:eventType==='remediation'?title:'',skill:''});
 }
 weeks.sort((a,b)=>a.week-b.week);
 const tpl=templateFor(o);
 return {weeks,meta:{},headerFound:false,template:tpl.key,stage:tpl.stage,
  events:weeks.filter(w=>w.type!=='lesson').length,source:'word-local'};
}
function infoLine(distribution,meta){
 const dist=normalizeDistribution(distribution);if(!dist)return '';
 const m=meta||{};
 return [dist.weeklyHours||(dist.sessionsPerWeek?`الحجم الساعي الأسبوعي: ${dist.sessionsPerWeek} ساعة`:''),
  dist.template==='primary'?'':(dist.coefficient||text(m.coefficient)),dist.annualVolume].filter(Boolean).join('    ');
}
function toSheetRows(distribution,meta){
 const dist=normalizeDistribution(distribution);if(!dist)return [];
 const m=meta||{};
 const columns=templateColumns(dist);
 const rows=[
  [dist.title||`التوزيع السنوي لمادة ${dist.subject||text(m.subject)||''} ${dist.level||''} ${dist.track||''} موسم ${dist.schoolYear||text(m.schoolYear)||''}`.replace(/\s+/g,' ').trim()],
  [infoLine(dist,m)],
  columns.map(c=>c.label),
 ];
 const lastByKey={};
 for(const w of dist.weeks){
  rows.push(columns.map(c=>{
   const value=cellValue(w,c.key);
   if(c.merge){const shown=value===lastByKey[c.key]?'':value;lastByKey[c.key]=value;return shown;}
   return c.key==='week'?w.week:value;
  }));
 }
 const signatures=signaturesFor(dist);
 const signRow=columns.map(()=>'');
 if(dist.template==='lab'){signRow[0]='المدير';signRow[3]='الناظر';signRow[5]='الأستاذ';}
 else signatures.forEach((name,i)=>{
  const idx=signatures.length===1?0:Math.round(i*(columns.length-1)/(signatures.length-1));
  signRow[idx]=name;
 });
 rows.push(signRow);
 return rows;
}
return{MONTH_NAMES,monthNumber,monthName,detectEventType,typeLabel,parseSheetRows,
 TEMPLATES,TEMPLATE_OPTIONS,normalizeStage,isLanguageSubject,isLabSubject,templateFor,
 templateColumns,signaturesFor,cellValue,parseHours,detectTemplateFromHeaders,
 defaultCalendar,defaultCalendarFor,parseWeekList,flattenProgression,generateDistribution,
 normalizeDistribution,normalizeDistributions,upsertDistribution,updateWeek,
 sessionsPerWeekFromTimetable,monthlyFromAnnual,pickDistribution,toSheetRows,infoLine,
 distributionFromAnalysis,distributionsFromAnalysis,parseDistributionText,
 parseCalendarDate,parseCalendarRange,parseCalendarRows,eventsFromPausePeriods,
 weeksForEvent,formFieldsFromCalendarEvents,filterCalendarEvents,CALENDAR_FIELDS};
});
