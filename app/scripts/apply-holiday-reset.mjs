import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

function replaceOnce(source, from, to, label) {
  const first = source.indexOf(from);
  if (first < 0) throw new Error(`Missing ${label}`);
  if (source.indexOf(from, first + from.length) >= 0) throw new Error(`Multiple matches for ${label}`);
  return `${source.slice(0, first)}${to}${source.slice(first + from.length)}`;
}

const holidaySettingsCard = `<section class="g-card p-5 md:p-6 space-y-4" style="border:1px solid rgba(225,92,74,.34)"><div><p class="text-sm font-bold" style="color:#b94333">إدارة العطلة</p><h3 class="font-black text-xl mt-1">إعادة ضبط البيانات التعليمية</h3><p class="text-muted text-sm mt-2">يُنشئ التطبيق نسخة احتياطية أولاً، ثم يحذف الأقسام والتلاميذ والتنقيط والتتبع والجدول والملاحظات. تبقى بيانات الأستاذ وإعدادات التطبيق كما هي.</p></div><button class="g-btn w-full sm:w-auto" style="background:#b94333;color:white" @click="openHolidayReset">بدء العطلة وتصفير البيانات التعليمية</button></section>`;

html = replaceOnce(
  html,
  `</div></section>
        <section v-if="view==='settings'" class="g-card p-5 md:p-6 mt-6">`,
  `</div>${holidaySettingsCard}</section>
        <section v-if="view==='settings'" class="g-card p-5 md:p-6 mt-6">`,
  "settings insertion point",
);

const resetModal = `    <div v-if="activeModal==='holidayReset'" class="g-modal g-card w-full max-w-md p-6 text-right"><div class="flex items-center justify-between gap-4 mb-5"><div><p class="text-sm font-bold" style="color:#b94333">إجراء لا يمكن التراجع عنه</p><h3 class="font-black text-xl mt-1">تأكيد تصفير بيانات العطلة</h3></div><button class="text-2xl text-muted" @click="closeModal">×</button></div><div class="rounded-2xl p-4 text-sm leading-7" style="background:#fff7f5;border:1px solid rgba(225,92,74,.22)"><p class="font-bold">سيتم حفظ نسخة احتياطية قبل الحذف.</p><p class="mt-1">سيحذف التطبيق الأقسام والتلاميذ والتتبع والتنقيط والدروس والجدول والملاحظات فقط، ولن يحذف بيانات الأستاذ أو الإعدادات.</p></div><label class="block text-sm font-bold mt-5">اكتب كلمة <span style="color:#b94333">تصفير</span> للتأكيد<input class="g-input mt-2" v-model="resetConfirmation" autocomplete="off" placeholder="تصفير"></label><div class="flex flex-col-reverse sm:flex-row gap-2 mt-6"><button class="g-btn g-btn-ghost flex-1" @click="closeModal">إلغاء</button><button class="g-btn flex-1" style="background:#b94333;color:white" :disabled="resetConfirmation.trim()!=='تصفير'" @click="performHolidayReset">إنشاء نسخة ثم تصفير</button></div></div>
`;
html = replaceOnce(html, `    <div v-if="activeModal==='random'"`, `${resetModal}    <div v-if="activeModal==='random'"`, "reset modal insertion point");
html = replaceOnce(html, `        const activeModal = ref(null);`, `        const activeModal = ref(null);
        const resetConfirmation = ref('');`, "reset confirmation state");
html = replaceOnce(
  html,
  `        async function backupData(){try{const payload={version:1,exportedAt:new Date().toISOString(),stores:{}};for(const store of storeNames)payload.stores[store]=await getAll(store);const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=\`teacher-assistant-backup-\${todayISO()}.json\`;a.click();URL.revokeObjectURL(url);await capacitor.writeBackup(JSON.stringify(payload));notify('تم تنزيل النسخة الاحتياطية.','success');}catch{notify('تعذر إنشاء النسخة الاحتياطية.','error');}}`,
  `        async function backupData(){try{const payload={version:1,exportedAt:new Date().toISOString(),stores:{}};for(const store of storeNames)payload.stores[store]=await getAll(store);const content=JSON.stringify(payload,null,2);const nativeSaved=await capacitor.writeBackup(content);if(!nativeSaved){const blob=new Blob([content],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=\`teacher-assistant-backup-\${todayISO()}.json\`;a.click();URL.revokeObjectURL(url);}notify(nativeSaved?'تم حفظ النسخة الاحتياطية وفتح المشاركة.':'تم تنزيل النسخة الاحتياطية.','success');return true;}catch(error){console.error(error);notify('تعذر إنشاء النسخة الاحتياطية.','error');return false;}}`,
  "backup function",
);
const resetFunctions = `        function openHolidayReset(){resetConfirmation.value='';activeModal.value='holidayReset';}
        async function performHolidayReset(){if(resetConfirmation.value.trim()!=='تصفير')return notify('اكتب كلمة تصفير لتأكيد الحذف.','error');const backupDone=await backupData();if(!backupDone)return notify('لم تُنشأ النسخة الاحتياطية، لذلك لم تُحذف البيانات.','error');try{const academicStores=['groups','students','behaviorLogs','lessons','timetable','studentNotes'];for(const store of academicStores)await clearStore(store);gradebookTemplate=null;records.groups=[];records.students=[];records.behaviorLogs=[];records.lessons=[];records.timetable=[];records.studentNotes=[];trackingGroupId.value=0;selectedStudentsGroupId.value=0;gradesGroupId.value=0;seatingGroupId.value=0;summaryGroupId.value=0;resetConfirmation.value='';activeModal.value=null;view.value='dashboard';await reload();notify('تم تصفير البيانات التعليمية بنجاح. احتفظ بالنسخة الاحتياطية في مكان آمن.','success');}catch(error){console.error(error);notify('حدث خطأ أثناء تصفير البيانات؛ لم تُحذف بيانات إضافية.','error');}}
`;
html = replaceOnce(html, `        async function backupData(){`, `${resetFunctions}        async function backupData(){`, "reset functions insertion point");
html = replaceOnce(
  html,
  `scheduleTimetableNotifications,refreshSeats,printSeatingPlans,openRandomDraw,drawStudent,importGradebookTemplate,exportGradebook,saveLesson,exportLessonPdf,exportTrackingPdf,backupData,restoreData`,
  `scheduleTimetableNotifications,refreshSeats,printSeatingPlans,openRandomDraw,drawStudent,importGradebookTemplate,exportGradebook,saveLesson,exportLessonPdf,exportTrackingPdf,openHolidayReset,performHolidayReset,resetConfirmation,backupData,restoreData`,
  "Vue return bindings",
);

await writeFile(indexPath, html, "utf8");
console.log("Holiday reset interface applied to client/index.html");
