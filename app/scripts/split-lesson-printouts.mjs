import { readFile, writeFile } from 'node:fs/promises';

const path = 'client/index.html';
let source = await readFile(path, 'utf8');

source = source.replace(
  "const printTabs = [{key:'gradebook',label:'كراس التنقيط'},{key:'lessons',label:'دفتر النصوص والكراس اليومي'},{key:'summary',label:'ملخص التتبع'}];",
  "const printTabs = [{key:'gradebook',label:'كراس التنقيط'},{key:'lessons',label:'دفتر النصوص'},{key:'daily',label:'الكراس اليومي'},{key:'summary',label:'ملخص التتبع'}];",
);
source = source.replace(
  '<button class="g-btn g-btn-secondary" @click="exportLessonPdf" :disabled="!filteredLessons.length">PDF</button>',
  '<button class="g-btn g-btn-secondary" @click="exportTextbookPdf" :disabled="!filteredLessons.length">PDF دفتر النصوص</button>',
);

const summaryNeedle = '<section v-else class="g-card p-5 md:p-7 space-y-6"><div><h3 class="font-black text-xl">ملخص التتبع</h3></div>';
const dailySection = `<section v-else-if="printTab==='daily'" class="g-card p-5 md:p-7 space-y-6"><div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4"><div><p class="text-muted text-sm">سجل الدروس المتتابع</p><h3 class="font-black text-xl mt-1">الكراس اليومي</h3><p class="text-muted text-sm mt-2 leading-7">تُجمع دروس جميع الأقسام في مطبوعة واحدة متتابعة، وتُطبع على ورق A4 أفقي من دون فصل كل قسم في صفحة مستقلة.</p></div><button class="g-btn g-btn-primary w-full sm:w-auto" @click="exportDailyNotebookPdf" :disabled="!filteredLessons.length">تصدير الكراس اليومي PDF</button></div><div class="rounded-2xl p-4" style="background:var(--accent-soft);color:var(--accent)"><b>{{ filteredLessons.length }}</b> درساً محفوظاً سيظهر بالترتيب الزمني، مع بيان القسم داخل كل صف.</div><div v-if="filteredLessons.length" class="table-wrap max-h-80 overflow-auto"><table><thead><tr><th>القسم</th><th>التاريخ</th><th>التوقيت</th><th>الدرس</th></tr></thead><tbody><tr v-for="lesson in filteredLessons.slice(0,20)" :key="lesson.id"><td>{{ getGroupName(lesson.groupId) }}</td><td>{{ formatDate(lesson.dateISO) }}</td><td dir="ltr">{{ lesson.timeSlot||'—' }}</td><td>{{ lesson.topic || (lesson.holiday ? 'عطلة أو غياب' : 'درس') }}</td></tr></tbody></table></div><div v-else class="empty-state">لا توجد دروس محفوظة لتصديرها.</div></section>${summaryNeedle}`;
if (!source.includes(summaryNeedle)) throw new Error('Summary print section marker not found');
source = source.replace(summaryNeedle, dailySection);

const start = source.indexOf('        async function exportLessonPdf(download=true){');
const end = source.indexOf('\n        function trackingPdfDirectData', start);
if (start < 0 || end < 0) throw new Error('Lesson PDF function boundaries not found');
const current = source.slice(start, end);
const textbook = current
  .replace('async function exportLessonPdf(download=true)', 'async function exportTextbookPdf(download=true)')
  .replaceAll('دفتر النصوص والكراس اليومي', 'دفتر النصوص')
  .replaceAll('دفتر-النصوص-والكراس-اليومي.pdf', 'دفتر-النصوص.pdf')
  .replaceAll('exportLessonPdf(false)', 'exportTextbookPdf(false)');

const daily = `
        async function exportDailyNotebookPdf(download=true){
          const lessons=sortLessonsChronologically(filteredLessons.value);
          if(!lessons.length){notify('لا توجد دروس مسجلة لتصدير الكراس اليومي.','error');return null;}
          const area=document.getElementById('pdf-render-area');
          if(!area)return null;
          const originalStyle=area.getAttribute('style')||'';
          try{
            const {jsPDF}=window.jspdf;
            const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
            const pageWidth=297,pageHeight=210,pageMargin=6,printableWidth=pageWidth-pageMargin*2,printableHeight=pageHeight-pageMargin*2;
            const rowsPerPage=8;
            area.style.cssText="position:fixed;left:-10000px;top:0;box-sizing:border-box;width:1123px;height:794px;min-height:794px;padding:0;overflow:hidden;background:#fff;color:#1f2937;direction:rtl;font-family:'Tajawal',Arial,sans-serif;z-index:100;pointer-events:none;";
            const pages=[];
            for(let index=0;index<lessons.length;index+=rowsPerPage)pages.push(lessons.slice(index,index+rowsPerPage));
            for(let pageIndex=0;pageIndex<pages.length;pageIndex++){
              const pageLessons=pages[pageIndex];
              const rows=pageLessons.map(lesson=>{const groupName=getGroupName(lesson.groupId);return \`<tr class="daily-print-row"><td class="daily-print-group">\${escapeHtml(groupName)}</td><td class="daily-print-date"><span dir="rtl">\${formatDate(lesson.dateISO)}</span></td><td class="daily-print-time" dir="ltr">\${escapeHtml(lesson.timeSlot||'—')}</td><td class="daily-print-topic">\${lesson.holiday?'<b>عطلة أو غياب</b>':\`<p class="daily-print-unit"><b>الوحدة:</b> \${escapeHtml(lesson.unit||'—')}</p><p class="daily-print-topic-title"><b>الموضوع:</b> \${escapeHtml(lesson.topic||'—')}</p><div class="daily-print-items">\${lessonItemsPdfList(lesson.items)}</div>\`}</td><td class="daily-print-signature"></td></tr>\`}).join('');
              const branding=schoolBrandingPrintHtml();
              const html=\`<section class="daily-print-page"><style>.daily-print-page{box-sizing:border-box;width:1123px;height:794px;padding:18px 20px 15px;border:1.5px solid #505050;background:#fff;color:#202020;direction:rtl;font-family:'Tajawal',Arial,sans-serif}.daily-print-header{border-bottom:2px solid #373737;padding:0 2px 8px}.daily-print-brand{margin-bottom:3px}.daily-print-brand>div{min-height:36px!important;margin:0!important;padding:0 2px 3px!important;border-bottom:1px solid #777!important}.daily-print-brand img{width:34px!important;height:34px!important}.daily-print-title{font-size:22px;line-height:1.2;text-align:center;font-weight:900;color:#191919;margin:0}.daily-print-meta{display:flex;justify-content:center;gap:4px 18px;flex-wrap:wrap;margin-top:5px;font-size:11px;color:#303030}.daily-print-meta b{font-weight:900}.daily-print-page-label{text-align:center;margin-top:4px;font-size:10px;color:#666}.daily-print-table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:8px;border:1.5px solid #343434;color:#151515}.daily-print-table th{background:#f1f1f1;border:1px solid #444;padding:6px 4px;font-size:12px;line-height:1.2;font-weight:900;text-align:center;color:#161616}.daily-print-table td{border:1px solid #555;padding:5px 7px;font-size:11px;line-height:1.35;vertical-align:middle;word-break:break-word;height:76px}.daily-print-table th:nth-child(1),.daily-print-table td:nth-child(1){width:13%;text-align:center}.daily-print-table th:nth-child(2),.daily-print-table td:nth-child(2){width:11%;text-align:center}.daily-print-table th:nth-child(3),.daily-print-table td:nth-child(3){width:12%;text-align:center}.daily-print-table th:nth-child(4),.daily-print-table td:nth-child(4){width:52%;text-align:right}.daily-print-table th:nth-child(5),.daily-print-table td:nth-child(5){width:12%;text-align:center}.daily-print-group{font-weight:900;color:#155e75}.daily-print-date,.daily-print-time{font-weight:800;white-space:pre-line}.daily-print-time{direction:ltr;unicode-bidi:plaintext}.daily-print-topic-title{font-size:12px;line-height:1.25;margin:1px 0 2px}.daily-print-unit{margin:0 0 2px;color:#294f4d;font-size:11px;line-height:1.2}.daily-print-items{margin-top:2px;font-size:10px;line-height:1.25}.daily-print-items ul{margin:2px 0 0!important;padding:0 15px 0 0!important}.daily-print-items li{margin:0!important}.daily-print-signature{background:repeating-linear-gradient(to bottom,transparent 0,transparent 24px,#e5e5e5 25px,transparent 26px)}.daily-print-footer{margin-top:5px;text-align:center;font-size:9px;color:#666}</style><header class="daily-print-header">\${branding?\`<div class="daily-print-brand">\${branding}</div>\`:''}<h1 class="daily-print-title">الكراس اليومي</h1><div class="daily-print-meta"><span><b>الأستاذ:</b> \${escapeHtml(settings.profile.teacherName||'-')}</span><span><b>المادة:</b> \${escapeHtml(settings.profile.subject||'المادة')}</span><span><b>الموسم الدراسي:</b> \${escapeHtml(settings.profile.schoolYear||defaultSchoolYear)}</span><span><b>الفصل:</b> \${escapeHtml(settings.profile.term||'الفصل الدراسي')}</span></div><div class="daily-print-page-label">الصفحة \${pageIndex+1}/\${pages.length} · الدروس مرتبة زمنياً ومتتابعة حسب الأقسام</div></header><table class="daily-print-table"><thead><tr><th>القسم</th><th>التاريخ</th><th>التوقيت</th><th>الموضوع أو العمل المطلوب إنجازه</th><th>التوقيع</th></tr></thead><tbody>\${rows}</tbody></table><div class="daily-print-footer">تُترك خانة التوقيع فارغة للاعتماد.</div></section>\`;
              area.innerHTML=html;
              const canvas=await capturePdfArea(area);
              if(pageIndex)pdf.addPage();
              pdf.addImage(canvas.toDataURL('image/png'),'PNG',pageMargin,pageMargin,printableWidth,printableHeight,\`daily-\${pageIndex}\`,'FAST');
            }
            const filename='الكراس-اليومي.pdf';
            const pdfData=pdf.output('datauristring');
            const nativeSaved=download?await capacitor.saveGeneratedFile(filename,pdfData):false;
            if(!nativeSaved&&download)pdf.save(filename);
            if(download)notify(nativeSaved?'تم تنزيل الكراس اليومي وحفظه في مجلد المستندات.':'تم تنزيل الكراس اليومي PDF.','success');
            return {filename,pdfData,nativeSaved,pageCount:pages.length,landscape:true};
          }catch(error){console.error(error);notify('تعذر إنشاء ملف الكراس اليومي PDF.','error');return null;}
          finally{area.innerHTML='';if(originalStyle)area.setAttribute('style',originalStyle);else area.removeAttribute('style');}
        }
        async function exportLessonPdf(download=true){return exportTextbookPdf(download);}
`;
source = source.slice(0, start) + textbook + daily + source.slice(end);

source = source.replace(
  "window.__teacherAssistantLessonPdfE2E={isInitialized:()=>initialized.value,lessonItemsList,lessonItemsPdfList,sortLessonsChronologically,paginateLessonsForPrint,exportLessonPdf,",
  "window.__teacherAssistantLessonPdfE2E={isInitialized:()=>initialized.value,lessonItemsList,lessonItemsPdfList,sortLessonsChronologically,paginateLessonsForPrint,exportLessonPdf,exportTextbookPdf,exportDailyNotebookPdf,",
);
source = source.replace(
  "saveLesson,exportLessonPdf,exportTrackingPdf,openHolidayReset",
  "saveLesson,exportLessonPdf,exportTextbookPdf,exportDailyNotebookPdf,exportTrackingPdf,openHolidayReset",
);
await writeFile(path, source, 'utf8');
console.log('Separated textbook and daily notebook printouts.');
