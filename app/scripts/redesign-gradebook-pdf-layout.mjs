import { readFileSync, writeFileSync } from 'node:fs';

const path = 'client/index.html';
let source = readFileSync(path, 'utf8');
const start = source.indexOf('        function gradebookPdfPages(){');
const end = source.indexOf('\n        async function exportGradebookPdf', start);

if (start < 0 || end < 0) throw new Error('Gradebook PDF function boundaries were not found.');

let replacement = String.raw`        function gradebookPdfPages(){
          const activeGroups=groups.value.filter(group=>students.value.some(student=>student.groupId===group.id));
          const schoolName=escapeHtml(settings.profile.schoolName||'المؤسسة التربوية');
          const teacherName=escapeHtml(settings.profile.teacherName||'—');
          const subject=escapeHtml(settings.profile.subject||'المادة');
          const schoolYear=escapeHtml(settings.profile.schoolYear||defaultSchoolYear);
          const term=escapeHtml(settings.profile.term||'الفصل الدراسي');
          const displayScore=value=>(value===null||value===undefined||value==='')?'—':escapeHtml(value);
          const compactAdvice=value=>escapeHtml(String(value||'—').replace('واصل الاجتهاد و المثابرة','واصل الاجتهاد').replace('نتائج مقبولة بامكانك تحسينها','يمكنك التحسن').replace('ينقصك الحرص و التركيز','زد الحرص والتركيز').replace('احذر التهاون','تجنب التهاون'));
          const pages=[];
          for(const group of activeGroups){
            const rows=gradebookRows(group);
            const density=rows.length>40?'ultra':rows.length>34?'dense':'standard';
            const bodyRows=rows.map((row,rowIndex)=>{
              const student=students.value.find(item=>String(item.regId||'')===String(row[0]||''));
              const average=student?finalGrade(student):'—';
              return @@<tr><td>__EXPR__{rowIndex+1}</td><td class="gradebook-pdf-name">__EXPR__{escapeHtml([row[1],row[2]].filter(Boolean).join(' '))}</td><td>__EXPR__{displayScore(row[4])}</td><td>__EXPR__{displayScore(row[5])}</td><td>__EXPR__{displayScore(row[6])}</td><td>__EXPR__{displayScore(row[7])}</td><td class="gradebook-pdf-average">__EXPR__{displayScore(average)}</td><td class="gradebook-pdf-rating">__EXPR__{escapeHtml(row[8]||'—')}</td><td class="gradebook-pdf-advice">__EXPR__{compactAdvice(row[9])}</td></tr>@@;
            }).join('');
            pages.push(@@<section class="gradebook-pdf-page __EXPR__{density}"><style>.gradebook-pdf-page{box-sizing:border-box;direction:rtl;width:100%;min-height:0;background:#fff;color:#14334d;font-family:'Tajawal',Arial,sans-serif;padding:10px 11px 8px;border:1px solid #cbdbe6}.gradebook-pdf-banner{display:grid;grid-template-columns:minmax(0,1fr) 228px;gap:14px;align-items:center;background:#103a5a;color:#fff;border-bottom:3px solid #52c5dc;padding:10px 13px}.gradebook-pdf-title{font-size:21px;font-weight:900;line-height:1.25;margin:0}.gradebook-pdf-subtitle{margin:3px 0 0;color:#c8edf4;font-size:11px}.gradebook-pdf-chip{display:inline-block;margin-top:6px;padding:3px 8px;background:#eefbfd;color:#113c59;border:1px solid #9ce3ed;font-size:10px;font-weight:900}.gradebook-pdf-meta{border-inline-start:1px solid rgba(255,255,255,.4);padding-inline-start:12px;font-size:10.5px;line-height:1.6}.gradebook-pdf-meta b{color:#d6f7fa}.gradebook-pdf-table{width:100%;border-collapse:collapse;margin-top:8px;table-layout:fixed;font-size:10px}.gradebook-pdf-table th,.gradebook-pdf-table td{border:1px solid #527287;padding:3px 3px;text-align:center;vertical-align:middle;line-height:1.25}.gradebook-pdf-table thead tr:first-child th{background:#d8eff4;color:#123a58;font-size:11px;font-weight:900;padding:5px 3px}.gradebook-pdf-table thead tr:last-child th{background:#eef8fa;color:#123a58;font-size:9px;font-weight:900;padding:4px 2px}.gradebook-pdf-table tbody tr:nth-child(even){background:#f7fbfc}.gradebook-pdf-table col.col-no{width:5%}.gradebook-pdf-table col.col-name{width:25%}.gradebook-pdf-table col.col-score{width:8%}.gradebook-pdf-table col.col-average{width:8%}.gradebook-pdf-table col.col-rating{width:13%}.gradebook-pdf-table col.col-advice{width:17%}.gradebook-pdf-name{text-align:right!important;font-weight:800;font-size:10.5px}.gradebook-pdf-average{font-weight:900;color:#0c6275}.gradebook-pdf-rating{font-weight:800}.gradebook-pdf-advice{text-align:right!important;font-size:8.7px;white-space:normal}.gradebook-pdf-footer{display:flex;justify-content:space-between;gap:10px;margin-top:7px;padding-top:5px;border-top:1px solid #9ab1c1;font-size:9px;color:#39566b}.gradebook-pdf-footer b{color:#123a58}.gradebook-pdf-page.dense .gradebook-pdf-table{font-size:8.8px}.gradebook-pdf-page.dense .gradebook-pdf-table th,.gradebook-pdf-page.dense .gradebook-pdf-table td{padding:2px 2px}.gradebook-pdf-page.dense .gradebook-pdf-name{font-size:9.2px}.gradebook-pdf-page.dense .gradebook-pdf-advice{font-size:7.8px}.gradebook-pdf-page.ultra .gradebook-pdf-banner{padding:7px 10px}.gradebook-pdf-page.ultra .gradebook-pdf-title{font-size:18px}.gradebook-pdf-page.ultra .gradebook-pdf-table{font-size:7.7px}.gradebook-pdf-page.ultra .gradebook-pdf-table th,.gradebook-pdf-page.ultra .gradebook-pdf-table td{padding:1px}.gradebook-pdf-page.ultra .gradebook-pdf-name{font-size:8px}.gradebook-pdf-page.ultra .gradebook-pdf-advice{font-size:6.8px}</style><header class="gradebook-pdf-banner"><div><h1 class="gradebook-pdf-title">كراس التنقيط — __EXPR__{subject}</h1><p class="gradebook-pdf-subtitle">سجل العلامات والتقديرات والإرشادات</p><span class="gradebook-pdf-chip">__EXPR__{term}</span></div><div class="gradebook-pdf-meta"><div><b>القسم / الفوج:</b> __EXPR__{escapeHtml(group.name)}</div><div><b>الأستاذ:</b> __EXPR__{teacherName}</div><div><b>المؤسسة:</b> __EXPR__{schoolName}</div><div><b>الموسم الدراسي:</b> __EXPR__{schoolYear}</div></div></header><table class="gradebook-pdf-table"><colgroup><col class="col-no"><col class="col-name"><col class="col-score"><col class="col-score"><col class="col-score"><col class="col-score"><col class="col-average"><col class="col-rating"><col class="col-advice"></colgroup><thead><tr><th rowspan="2">م</th><th rowspan="2">اسم التلميذ</th><th colspan="4">علامات __EXPR__{term}</th><th rowspan="2">المعدل</th><th rowspan="2">التقدير</th><th rowspan="2">الإرشاد</th></tr><tr><th>التقويم</th><th>التطبيقي</th><th>الفرض</th><th>الاختبار</th></tr></thead><tbody>__EXPR__{bodyRows}</tbody></table><footer class="gradebook-pdf-footer"><span><b>عدد التلاميذ:</b> __EXPR__{rows.length}</span><span><b>الصفحة:</b> 1/1</span><span><b>إمضاء الأستاذ:</b> __________________</span></footer></section>@@);
          }
          return pages;
        }`;

replacement = replacement.replaceAll('@@', '`').replaceAll('__EXPR__', '${');
source = source.slice(0, start) + replacement + source.slice(end);
writeFileSync(path, source);
