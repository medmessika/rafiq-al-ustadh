import { readFileSync, writeFileSync } from 'node:fs';

const path = 'client/index.html';
let source = readFileSync(path, 'utf8');
const start = source.indexOf('        async function exportGradebook(){');
const end = source.indexOf('\n        async function saveLesson', start);

if (start < 0 || end < 0) {
  throw new Error('Gradebook export function boundaries were not found.');
}

const replacement = `        function fillApplicationGradebookSheet(ws,group){
          if(!ws||!ws['!ref'])return {matched:0,filled:0};
          const range=XLSX.utils.decode_range(ws['!ref']);
          let headerRow=-1;
          for(let row=range.s.r;row<=range.e.r;row++){
            const firstCell=ws[XLSX.utils.encode_cell({r:row,c:0})]?.v;
            if(normalizeGradebookText(firstCell)==='matricule'){headerRow=row;break;}
          }
          if(headerRow<0)return {matched:0,filled:0};
          const byRegistration=new Map(),byName=new Map();
          for(let row=headerRow+1;row<=range.e.r;row++){
            const registration=normalizeGradebookText(ws[XLSX.utils.encode_cell({r:row,c:0})]?.v);
            const familyName=normalizeGradebookText(ws[XLSX.utils.encode_cell({r:row,c:1})]?.v);
            const givenName=normalizeGradebookText(ws[XLSX.utils.encode_cell({r:row,c:2})]?.v);
            if(registration)byRegistration.set(registration,row);
            const name=normalizeGradebookText(\
              [familyName,givenName].filter(Boolean).join(' ')\
            );
            if(name)byName.set(name,row);
          }
          let matched=0,filled=0;
          for(const student of students.value.filter(item=>item.groupId===group.id)){
            const registration=normalizeGradebookText(student.regId);
            const row=(registration&&byRegistration.has(registration))?byRegistration.get(registration):byName.get(gradebookStudentKey(student));
            if(row===undefined)continue;
            matched++;
            const continuous=continuousGrade(student);
            const practical=(student.practicalScore!==null&&student.practicalScore!==undefined&&student.practicalScore!=='')?Number(student.practicalScore):null;
            const testScore=(student.testScore!==null&&student.testScore!==undefined&&student.testScore!=='')?Number(student.testScore):0;
            const examScore=(student.examScore!==null&&student.examScore!==undefined&&student.examScore!=='')?Number(student.examScore):0;
            const average=practical!==null&&!isNaN(practical)?Math.round(((continuous+practical+testScore+(examScore*2))/5)*10)/10:Math.round(((continuous+testScore+(examScore*2))/4)*10)/10;
            const [obs,cons]=getObservationAndCounsel(average);
            setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:4}),continuous,'n');
            setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:5}),practical!==null&&!isNaN(practical)?practical:'','n');
            setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:6}),testScore,'n');
            setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:7}),examScore,'n');
            setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:8}),obs,'s');
            setGradebookCell(ws,XLSX.utils.encode_cell({r:row,c:9}),cons,'s');
            filled++;
          }
          return {matched,filled};
        }
        async function exportGradebook(mode='all'){
          const externalOnly=mode==='external';
          try {
            if(externalOnly&&!gradebookTemplate)return notify('ارفع قالب كراس التنقيط الذي يحتوي العلامات الخارجية أولاً.','error');
            const sheetNameFor=group=>sheetMapping[group.id]||group.shortName||generateShortName(group.name)||'الفوج';
            if(externalOnly){
              const missing=groups.value.filter(group=>!gradebookTemplate.Sheets[sheetNameFor(group)]);
              if(missing.length)return notify('اربط كل قسم بورقة موجودة في قالب Excel قبل تعبئة التقويم فقط: '+missing.map(group=>group.name).join('، ')+'.','error');
            }
            const wb=gradebookTemplate||XLSX.utils.book_new();
            let importedMatches=0,updatedRows=0;
            for(const group of groups.value){
              const sheetName=sheetNameFor(group);
              const existingSheet=gradebookTemplate&&wb.Sheets[sheetName];
              if(existingSheet){
                const result=externalOnly?mergeImportedGradebookSheet(existingSheet,group):fillApplicationGradebookSheet(existingSheet,group);
                importedMatches+=result.matched;
                updatedRows+=externalOnly?result.annotated:result.filled;
                continue;
              }
              const schoolName=settings.profile.schoolName||'المؤسسة التربوية';
              const term=settings.profile.term||'الفصل الثالث';
              const subject=settings.profile.subject||'المادة';
              const headerRows=[
                ['الجمهورية الجزائرية الديمقراطية الشعبية',null,null,null,null,null,null,null,null,null],
                ['وزارة التربية الوطنية',null,null,null,null,null,null,null,null,null],
                ['مديرية التربية لولاية الجلفة',null,null,null,null,null,null,null,null,null],
                [schoolName,null,null,null,null,null,null,null,null,null],
                [\`وثيقة حجز النقاط الخاصة بـ: \${term} السنة الدراسية : \${settings.profile.schoolYear||defaultSchoolYear} الفوج التربوي : \${group.name} مادة : \${subject}\`,null,null,null,null,null,null,null,null,null],
                [group.id||3111001,20253,'09',17043001,null,null,null,null,null,null],
                ['matricule','nom','prenom','date_n','01','02','03','09','obs','cons'],
                ['رقم التعريف','اللقب','الاسم','تاريخ الميلاد','التقييم المستمر /20','أعمال تطبيقية أو تعبير شفوي /20','معدل الفروض /20','الاختبار /20','التقديرات','الارشادات']
              ];
              const ws=XLSX.utils.aoa_to_sheet([...headerRows,...gradebookRows(group)]);
              XLSX.utils.book_append_sheet(wb,ws,sheetName.slice(0,31));
              updatedRows+=students.value.filter(student=>student.groupId===group.id).length;
            }
            const gradebookData=XLSX.write(wb,{bookType:'xlsx',type:'base64'});
            const filename=externalOnly?'كراس-التنقيط-تقويم-وتقديرات.xlsx':'كراس-التنقيط-كامل.xlsx';
            const nativeSaved=await capacitor.shareGenerated('كراس التنقيط الوزاري',filename,\`data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,\${gradebookData}\`);
            if(!nativeSaved)XLSX.writeFile(wb,filename);
            const message=externalOnly?\`تمت تعبئة التقويم والتقديرات والملاحظات فقط، مع حفظ العلامات الخارجية لـ \${importedMatches} تلميذاً.\`:\`تمت تعبئة جميع خانات التنقيط من بيانات التطبيق لـ \${updatedRows} تلميذاً.\`;
            notify(nativeSaved?\`تم حفظ كراس التنقيط ومشاركته من الهاتف. \${message}\`:message,'success');
          }catch(error){
            console.error(error);
            notify('تعذر تصدير كراس التنقيط.','error');
          }
        }`;

source = source.slice(0, start) + replacement + source.slice(end);

const oldButton = '<button class="g-btn g-btn-primary" @click="exportGradebook">تصدير كراس التنقيط</button>';
const newButtons = '<div class="grid sm:grid-cols-2 gap-3 pt-2"><button class="g-btn g-btn-secondary min-h-16 text-right flex-col items-stretch" @click="exportGradebook(\'external\')"><b>تعبئة التقويم والتقديرات فقط</b><small class="font-normal text-xs opacity-80">يحافظ على الفروض والاختبار والتطبيقي الموجودة في الملف.</small></button><button class="g-btn g-btn-primary min-h-16 text-right flex-col items-stretch" @click="exportGradebook(\'all\')"><b>تعبئة جميع خانات التنقيط</b><small class="font-normal text-xs opacity-90">يستخدم العلامات المُدخلة داخل التطبيق.</small></button></div>';

if (!source.includes(oldButton)) {
  throw new Error('Gradebook export button was not found.');
}
source = source.replace(oldButton, newButtons);
source = source.replace('mergeImportedGradebookSheet,isInitialized:', 'mergeImportedGradebookSheet,fillApplicationGradebookSheet,isInitialized:');

writeFileSync(path, source);
