import { readFileSync, writeFileSync } from 'node:fs';

const path = 'client/index.html';
let source = readFileSync(path, 'utf8');
const insertAt = source.indexOf('        async function exportLessonPdf(){');

if (insertAt < 0) throw new Error('Lesson PDF export function was not found.');

const addition = String.raw`        function gradebookPdfPages(){
          const activeGroups=groups.value.filter(group=>students.value.some(student=>student.groupId===group.id));
          const schoolName=escapeHtml(settings.profile.schoolName||'المؤسسة التربوية');
          const teacherName=escapeHtml(settings.profile.teacherName||'—');
          const subject=escapeHtml(settings.profile.subject||'المادة');
          const schoolYear=escapeHtml(settings.profile.schoolYear||defaultSchoolYear);
          const term=escapeHtml(settings.profile.term||'الفصل الدراسي');
          const score=value=>(value===null||value===undefined||value==='')?'—':escapeHtml(value);
          const pages=[];
          for(const group of activeGroups){
            const rows=gradebookRows(group);
            const chunks=[];
            for(let index=0;index<rows.length;index+=25)chunks.push(rows.slice(index,index+25));
            const totalPages=Math.max(1,chunks.length);
            for(let pageIndex=0;pageIndex<totalPages;pageIndex++){
              const pageRows=chunks[pageIndex]||[];
              const bodyRows=Array.from({length:25},(_,rowIndex)=>{
                const row=pageRows[rowIndex];
                if(!row)return \`<tr class="gradebook-pdf-blank"><td>\${pageIndex*25+rowIndex+1}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>\`;
                return \`<tr><td>\${pageIndex*25+rowIndex+1}</td><td class="gradebook-pdf-name">\${escapeHtml([row[1],row[2]].filter(Boolean).join(' '))}</td><td>\${score(row[4])}</td><td>\${score(row[5])}</td><td>\${score(row[6])}</td><td>\${score(row[7])}</td><td class="gradebook-pdf-average">\${score(finalGrade(students.value.find(student=>String(student.regId||'')===String(row[0]||''))||{}))}</td><td>\${escapeHtml(row[8]||'—')}</td><td class="gradebook-pdf-advice">\${escapeHtml(row[9]||'—')}</td></tr>\`;
              }).join('');
              pages.push(\`<section class="gradebook-pdf-page"><style>.gradebook-pdf-page{box-sizing:border-box;direction:rtl;width:100%;min-height:0;background:#fff;color:#102a43;font-family:'Tajawal',Arial,sans-serif;padding:18px 18px 14px;border:1px solid #d4e1eb}.gradebook-pdf-banner{display:flex;justify-content:space-between;gap:12px;align-items:stretch;background:#123a58;color:#fff;border-bottom:4px solid #55c7dd;padding:13px 15px}.gradebook-pdf-title{font-size:25px;font-weight:900;line-height:1.25;margin:0}.gradebook-pdf-subtitle{margin:5px 0 0;color:#c6edf4;font-size:13px}.gradebook-pdf-meta{min-width:200px;border-inline-start:1px solid rgba(255,255,255,.35);padding-inline-start:13px;text-align:right;font-size:12px;line-height:1.8}.gradebook-pdf-meta b{color:#d6f5f9}.gradebook-pdf-chip{display:inline-block;margin-top:8px;padding:4px 9px;border:1px solid #91dfec;color:#123a58;background:#e9fbfd;font-size:12px;font-weight:900}.gradebook-pdf-table{width:100%;border-collapse:collapse;margin-top:12px;table-layout:fixed;font-size:10px}.gradebook-pdf-table th,.gradebook-pdf-table td{border:1px solid #284d68;padding:5px 3px;text-align:center;vertical-align:middle;word-break:break-word}.gradebook-pdf-table thead tr:first-child th{background:#e7f6fa;color:#123a58;font-size:11px;font-weight:900}.gradebook-pdf-table thead tr:last-child th{background:#d5edf3;color:#123a58;font-weight:900}.gradebook-pdf-table tbody tr:nth-child(even){background:#f5f9fb}.gradebook-pdf-table th:nth-child(1),.gradebook-pdf-table td:nth-child(1){width:5%}.gradebook-pdf-table th:nth-child(2),.gradebook-pdf-table td:nth-child(2){width:22%}.gradebook-pdf-table th:nth-child(n+3):nth-child(-n+6),.gradebook-pdf-table td:nth-child(n+3):nth-child(-n+6){width:8%}.gradebook-pdf-table th:nth-child(7),.gradebook-pdf-table td:nth-child(7){width:8%}.gradebook-pdf-table th:nth-child(8),.gradebook-pdf-table td:nth-child(8){width:15%}.gradebook-pdf-table th:nth-child(9),.gradebook-pdf-table td:nth-child(9){width:18%}.gradebook-pdf-name{text-align:right!important;font-weight:800}.gradebook-pdf-average{font-weight:900;color:#0b5f73}.gradebook-pdf-advice{font-size:8.5px;line-height:1.2}.gradebook-pdf-blank td{height:19px;color:#9aadbb}.gradebook-pdf-footer{display:flex;justify-content:space-between;gap:12px;margin-top:11px;padding-top:8px;border-top:1px solid #8ca5b7;font-size:11px;color:#38536a}.gradebook-pdf-footer b{color:#123a58}</style><header class="gradebook-pdf-banner"><div><h1 class="gradebook-pdf-title">كراس التنقيط — \${subject}</h1><p class="gradebook-pdf-subtitle">سجل متابعة العلامات والتقديرات والإرشادات</p><span class="gradebook-pdf-chip">\${term}</span></div><div class="gradebook-pdf-meta"><div><b>القسم / الفوج:</b> \${escapeHtml(group.name)}</div><div><b>الأستاذ:</b> \${teacherName}</div><div><b>المؤسسة:</b> \${schoolName}</div><div><b>الموسم الدراسي:</b> \${schoolYear}</div></div></header><table class="gradebook-pdf-table"><thead><tr><th rowspan="2">م</th><th rowspan="2">اسم التلميذ</th><th colspan="4">علامات \${term}</th><th rowspan="2">المعدل</th><th rowspan="2">التقدير</th><th rowspan="2">الإرشاد</th></tr><tr><th>التقويم</th><th>التطبيقي</th><th>الفرض</th><th>الاختبار</th></tr></thead><tbody>\${bodyRows}</tbody></table><footer class="gradebook-pdf-footer"><span><b>عدد التلاميذ:</b> \${rows.length}</span><span><b>الصفحة:</b> \${pageIndex+1}/\${totalPages}</span><span><b>إمضاء الأستاذ:</b> __________________</span></footer></section>\`);
            }
          }
          return pages;
        }
        async function exportGradebookPdf(testOptions){
          const pages=gradebookPdfPages();
          if(!pages.length){notify('لا توجد أقسام تحتوي تلاميذ لتصدير كراس التنقيط.','error');return null;}
          return await renderPdfPages(pages,'كراس التنقيط',\`كراس-التنقيط-\${settings.profile.subject||'المادة'}.pdf\`,false,testOptions?.download!==false);
        }
`;

source = source.slice(0, insertAt) + addition + source.slice(insertAt);
const sectionNeedle = `</section><section v-else-if="printTab==='lessons'"`;
const pdfControl = `<div class="mt-4 p-4 rounded-2xl border soft-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h4 class="font-black">كراس التنقيط PDF</h4><p class="text-muted text-xs mt-1">تُجلب بيانات الأستاذ والمادة والقسم والتلاميذ والعلامات تلقائياً من التطبيق.</p></div><button class="g-btn g-btn-primary" @click="exportGradebookPdf">تصدير كراس التنقيط PDF</button></div>`;
if (!source.includes(sectionNeedle)) throw new Error('Gradebook print section boundary was not found.');
source = source.replace(sectionNeedle, pdfControl + sectionNeedle);
source = source.replace('printSeatingPlans,openRandomDraw', 'printSeatingPlans,exportGradebookPdf,openRandomDraw');
source = source.replace('window.__teacherAssistantPdfE2E={renderPdf,exportTrackingPdf,seatingPrintHtml,printSeatingPlans};', "window.__teacherAssistantPdfE2E={renderPdf,renderPdfPages,exportTrackingPdf,seatingPrintHtml,printSeatingPlans,gradebookPdfPages,exportGradebookPdf,isInitialized:()=>initialized.value,setGradebookPdfDataForE2E:payload=>{records.groups=payload.groups||[];records.students=payload.students||[];Object.assign(settings.profile,payload.profile||{});}};");

writeFileSync(path, source);
