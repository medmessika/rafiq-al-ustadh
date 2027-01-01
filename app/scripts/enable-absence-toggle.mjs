import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

const startMarker = "        async function addAction(student,type) {";
const endMarker = "        async function justifyLatestAbsence(student) {";
const start = html.indexOf(startMarker);
const end = html.indexOf(endMarker, start);
if (start < 0 || end < 0) throw new Error("Missing tracking action boundary");

const toggledAddAction = `        async function addAction(student,type) { const currentAbsence=behaviorLogs.value.find(x=>x.studentId===student.id&&x.type==='absence'&&x.dateISO===trackingDate.value&&!x.justified); if(type==='absence'&&currentAbsence){ const removed=await removeRecord('behaviorLogs',currentAbsence.id); if(removed) notify(\`تم إلغاء غياب ${'${'}student.name} في هذه الحصة وأعيد تفعيل الأزرار.\`,'success'); return; } if(type!=='absence'&&isStudentAbsentForTracking(student)) return notify('التلميذ مسجل غائباً في هذه الحصة؛ لا يمكن تنفيذ عملية أخرى.','error'); const ok=await saveRecord('behaviorLogs',{studentId:student.id,groupId:student.groupId,type,dateISO:trackingDate.value}); if(ok) notify(\`${'${'}actionMeta.find(x=>x.type===type)?.label} مسجل لـ ${'${'}student.name}.\`,'success'); }
`;
html = `${html.slice(0, start)}${toggledAddAction}${html.slice(end)}`;
await writeFile(indexPath, html, "utf8");
console.log("Absence toggle applied");
