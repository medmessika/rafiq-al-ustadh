import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

function replaceOnce(from, to, label) {
  const start = html.indexOf(from);
  if (start < 0) throw new Error(`Missing ${label}`);
  if (html.indexOf(from, start + from.length) >= 0) throw new Error(`Multiple matches for ${label}`);
  html = `${html.slice(0, start)}${to}${html.slice(start + from.length)}`;
}

const trackingActions = `<button v-for="action in actionMeta" :key="action.type" class="action-btn" :class="{'opacity-40 cursor-not-allowed':isStudentAbsentForTracking(student)&&action.type!=='absence'}" :disabled="isStudentAbsentForTracking(student)&&action.type!=='absence'" @click="addAction(student, action.type)" :title="isStudentAbsentForTracking(student)&&action.type!=='absence'?'التلميذ مسجل غائباً في هذه الحصة':action.label"><span>{{ action.icon }}</span><small>{{ action.label }}</small></button><button class="action-btn" :class="{'opacity-40 cursor-not-allowed':isStudentAbsentForTracking(student)}" :disabled="isStudentAbsentForTracking(student)" @click="openNoteModal(student)" title="إضافة ملاحظة"><span>✎</span><small>ملاحظة</small></button><button v-if="latestUnjustifiedAbsence(student)" class="action-btn" style="background:#ecfdf5;color:#047857;border-color:#a7f3d0" @click.stop="justifyLatestAbsence(student)" title="تبرير آخر غياب سابق"><span>✓</span><small>تبرير الغياب</small></button><p v-if="isStudentAbsentForTracking(student)" class="w-full text-xs font-bold" style="color:var(--danger)">هذا التلميذ مسجل غائباً في الحصة؛ أُوقفت بقية العمليات.</p>`;
replaceOnce(
  `<button v-for="action in actionMeta" :key="action.type" class="action-btn" @click="addAction(student, action.type)" :title="action.label"><span>{{ action.icon }}</span><small>{{ action.label }}</small></button><button class="action-btn" @click="openNoteModal(student)" title="إضافة ملاحظة"><span>✎</span><small>ملاحظة</small></button>`,
  trackingActions,
  "tracking action buttons",
);

replaceOnce(
  `function eventCount(studentId,type,from=null,to=null) { return behaviorLogs.value.filter(x=>x.studentId===studentId && x.type===type && (!from || x.dateISO>=from) && (!to || x.dateISO<=to)).length; }`,
  `function eventCount(studentId,type,from=null,to=null) { return behaviorLogs.value.filter(x=>x.studentId===studentId && x.type===type && !x.justified && (!from || x.dateISO>=from) && (!to || x.dateISO<=to)).length; }
        function isStudentAbsentForTracking(student) { return behaviorLogs.value.some(x=>x.studentId===student.id && x.type==='absence' && x.dateISO===trackingDate.value && !x.justified); }
        function latestUnjustifiedAbsence(student) { return behaviorLogs.value.filter(x=>x.studentId===student.id && x.type==='absence' && !x.justified && x.dateISO<trackingDate.value).sort((a,b)=>b.dateISO.localeCompare(a.dateISO))[0] || null; }`,
  "event counting and absence helpers",
);

replaceOnce(
  `function openNoteModal(student) { Object.assign(noteForm,{studentId:student.id,studentName:student.name,type:'ملاحظة عامة',text:'',points:0,pinned:false,reminderAt:''}); activeModal.value='note'; }`,
  `function openNoteModal(student) { if(isStudentAbsentForTracking(student)) return notify('لا يمكن إضافة ملاحظة أو نقطة لتلميذ غائب في هذه الحصة.','error'); Object.assign(noteForm,{studentId:student.id,studentName:student.name,type:'ملاحظة عامة',text:'',points:0,pinned:false,reminderAt:''}); activeModal.value='note'; }`,
  "note guard",
);

replaceOnce(
  `async function addAction(student,type) { const ok=await saveRecord('behaviorLogs',{studentId:student.id,groupId:student.groupId,type,dateISO:trackingDate.value}); if(ok) notify(\`${'${'}actionMeta.find(x=>x.type===type)?.label} مسجل لـ ${'${'}student.name}.\`,'success'); }`,
  `async function addAction(student,type) { const sameLessonLogs=behaviorLogs.value.filter(x=>x.studentId===student.id && x.dateISO===trackingDate.value && !x.justified); const absence=sameLessonLogs.find(x=>x.type==='absence'); if(type==='absence'){ if(absence){ const removed=await removeRecord('behaviorLogs',absence.id); if(removed) notify(\`تم إلغاء غياب ${'${'}student.name} في هذه الحصة.\`,'success'); return; } for(const log of sameLessonLogs) await deleteRow('behaviorLogs',log.id); await reload(); const ok=await saveRecord('behaviorLogs',{studentId:student.id,groupId:student.groupId,type:'absence',dateISO:trackingDate.value,justified:false}); if(ok) notify(\`تم تسجيل غياب ${'${'}student.name} وإيقاف العمليات الأخرى.\`,'success'); return; } if(absence) return notify('التلميذ مسجل غائباً في هذه الحصة؛ لا يمكن تنفيذ عملية أخرى.','error'); if(sameLessonLogs.some(x=>x.type===type)) return notify('هذه العملية مسجلة مسبقاً في الحصة.','error'); const ok=await saveRecord('behaviorLogs',{studentId:student.id,groupId:student.groupId,type,dateISO:trackingDate.value}); if(ok) notify(\`${'${'}actionMeta.find(x=>x.type===type)?.label} مسجل لـ ${'${'}student.name}.\`,'success'); }
        async function justifyLatestAbsence(student) { const absence=latestUnjustifiedAbsence(student); if(!absence) return notify('لا يوجد غياب سابق غير مبرر لهذا التلميذ.','error'); if(!confirm(\`تأكيد تبرير غياب ${'${'}student.name} بتاريخ ${'${'}formatDate(absence.dateISO)}؟\`)) return; const saved=await saveRecord('behaviorLogs',{...absence,justified:true,justifiedAt:new Date().toISOString(),justifiedInDate:trackingDate.value}); if(saved) notify(\`تم تبرير غياب ${'${'}student.name} وإزالة أثره من النقاط والسجل.\`,'success'); }`,
  "tracking action function",
);

replaceOnce(
  `logs.filter(x=>x.type==='absence').length`,
  `logs.filter(x=>x.type==='absence'&&!x.justified).length`,
  "absence report count",
);
replaceOnce(
  `behaviorLogs.value.filter(x=>x.type==='absence').length`,
  `behaviorLogs.value.filter(x=>x.type==='absence'&&!x.justified).length`,
  "absence dashboard count",
);
replaceOnce(
  `studentGrade,continuousGrade,finalGrade,eventCount,studentPinnedNote`,
  `studentGrade,continuousGrade,finalGrade,eventCount,isStudentAbsentForTracking,latestUnjustifiedAbsence,studentPinnedNote`,
  "Vue absence helper bindings",
);
replaceOnce(
  `openNoteModal,saveNote,addAction,closeModal`,
  `openNoteModal,saveNote,addAction,justifyLatestAbsence,closeModal`,
  "Vue absence action binding",
);

await writeFile(indexPath, html, "utf8");
console.log("Tracking absence rules applied");
