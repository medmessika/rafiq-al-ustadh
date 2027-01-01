import fs from 'node:fs';

const target = '/home/ubuntu/teacher-assistant-web-v2/client/index.html';
let html = fs.readFileSync(target, 'utf8');
const printPattern = /function printSeatingPlans\(allGroups=false\)\{[\s\S]*?window\.setTimeout\(\(\)=>window\.print\(\),100\);\}/;
const printReplacement = "async function printSeatingPlans(allGroups=false){const targets=allGroups?groups.value.filter(group=>students.value.some(student=>student.groupId===group.id)):(seatingGroup.value?[seatingGroup.value]:[]);if(!targets.length)return notify('اختر قسمًا فيه تلاميذ أولاً.','error');const content=targets.flatMap(group=>buildSeatingPlansForGroup(group).map(plan=>seatingPrintHtml(group,plan))).join('');const suffix=allGroups?'جميع-الأقسام':String(targets[0]?.name||'القسم').replace(/[^\\p{L}\\p{N}]+/gu,'-');try{await renderPdf(content,'مخطط الجلوس',`مخطط-الجلوس-${suffix}.pdf`,true);}catch(error){console.error(error);}}";

if (!printPattern.test(html)) throw new Error('Seating print function pattern was not found');
html = html.replace(printPattern, printReplacement);

if (!html.includes('teacher_alerts_sound_v3')) throw new Error('Current notification channel was not found');
html = html.replaceAll('teacher_alerts_sound_v3', 'teacher_alerts_audio_v4');
html = html.replaceAll("sound:'default'", "sound:'teacher_alert'");
html = html.replace("name:'تنبيهات مساعد الأستاذ الصوتية'", "name:'تنبيهات مساعد الأستاذ بصوت'");
html = html.replace("description:'إشعارات الحصص والملاحظات بصوت واهتزاز'", "description:'إشعارات الحصص والملاحظات بصوت مخصّص واهتزاز'");

fs.writeFileSync(target, html);
console.log(JSON.stringify({ status: 'SEATING_AND_SOUND_FIX_APPLIED' }));
