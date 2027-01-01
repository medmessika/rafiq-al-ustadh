import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(projectRoot, "client", "index.html");
let html = await readFile(indexPath, "utf8");

function replaceOnce(source, from, to, label) {
  const first = source.indexOf(from);
  if (first < 0) throw new Error(`Missing ${label}`);
  if (source.indexOf(from, first + from.length) >= 0) throw new Error(`Multiple matches for ${label}`);
  return `${source.slice(0, first)}${to}${source.slice(first + from.length)}`;
}

html = replaceOnce(html, "function exportGradebook(){", "async function exportGradebook(){", "gradebook function signature");
html = replaceOnce(
  html,
  "            XLSX.writeFile(wb, 'كراس-التنقيط-الوزاري.xlsx');\n            notify('تم تصدير كراس التنقيط وفق القالب الوزاري بنجاح.','success');",
  "            const gradebookData = XLSX.write(wb,{bookType:'xlsx',type:'base64'});\n            const nativeSaved = await capacitor.shareGenerated('كراس التنقيط الوزاري','كراس-التنقيط-الوزاري.xlsx',`data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${gradebookData}`);\n            if(!nativeSaved) XLSX.writeFile(wb, 'كراس-التنقيط-الوزاري.xlsx');\n            notify(nativeSaved?'تم حفظ كراس التنقيط ومشاركته من الهاتف.':'تم تصدير كراس التنقيط وفق القالب الوزاري بنجاح.','success');",
  "gradebook native export",
);
html = replaceOnce(
  html,
  "const pdfData=pdf.output('datauristring');pdf.save(filename);await capacitor.shareGenerated(title,filename,pdfData);notify('تم إنشاء ملف PDF.','success');",
  "const pdfData=pdf.output('datauristring');const nativeSaved=await capacitor.shareGenerated(title,filename,pdfData);if(!nativeSaved) pdf.save(filename);notify(nativeSaved?'تم حفظ ملف PDF وفتح المشاركة من الهاتف.':'تم إنشاء ملف PDF.','success');",
  "generic PDF native export",
);
html = replaceOnce(
  html,
  "            const pdfData = pdf.output('datauristring');\n            pdf.save('كراس-النصوص.pdf');\n            await capacitor.shareGenerated('كراس النصوص', 'كراس-النصوص.pdf', pdfData);\n            notify('تم إنشاء ملف PDF للأقسام بشكل منفصل.','success');",
  "            const pdfData = pdf.output('datauristring');\n            const nativeSaved = await capacitor.shareGenerated('كراس النصوص', 'كراس-النصوص.pdf', pdfData);\n            if(!nativeSaved) pdf.save('كراس-النصوص.pdf');\n            notify(nativeSaved?'تم حفظ كراس النصوص وفتح المشاركة من الهاتف.':'تم إنشاء ملف PDF للأقسام بشكل منفصل.','success');",
  "lesson PDF native export",
);
html = replaceOnce(
  html,
  "            const pdfData = pdf.output('datauristring');\n            pdf.save('ملخص-التتبع-'+gName+'.pdf');\n            await capacitor.shareGenerated('ملخص التتبع', 'ملخص-التتبع-'+gName+'.pdf', pdfData);\n            notify('تم تصدير ملخص التتبع بتنسيق A4 أنيق ومضبوط.','success');",
  "            const pdfData = pdf.output('datauristring');\n            const trackingName = 'ملخص-التتبع-'+gName+'.pdf';\n            const nativeSaved = await capacitor.shareGenerated('ملخص التتبع', trackingName, pdfData);\n            if(!nativeSaved) pdf.save(trackingName);\n            notify(nativeSaved?'تم حفظ ملخص التتبع وفتح المشاركة من الهاتف.':'تم تصدير ملخص التتبع بتنسيق A4 أنيق ومضبوط.','success');",
  "tracking PDF native export",
);
html = replaceOnce(
  html,
  "async function sendTestNotification(){ if(!settings.notifications.enabled){await activateReminderSystem();if(!settings.notifications.enabled)return;} const sent=browserNotify('تنبيه تجريبي','هذا تذكير من مساعد الأستاذ.','teacher-assistant-test'); notify(sent?'تم إرسال التنبيه التجريبي.':'سيظهر التنبيه التجريبي محليًا عند تشغيل نسخة Android.','success'); }",
  "async function sendTestNotification(){ if(!settings.notifications.enabled){await activateReminderSystem();if(!settings.notifications.enabled)return;} const nativeSent=await capacitor.scheduleNotification({id:990001,title:'تنبيه تجريبي',body:'هذا تذكير من مساعد الأستاذ.',channelId:'teacher_reminders',schedule:{at:new Date(Date.now()+2000),allowWhileIdle:true}}); const sent=browserNotify('تنبيه تجريبي','هذا تذكير من مساعد الأستاذ.','teacher-assistant-test'); notify(nativeSent?'سيظهر التنبيه التجريبي على الهاتف خلال ثوانٍ.':(sent?'تم إرسال التنبيه التجريبي.':'سيظهر التنبيه التجريبي محليًا عند تشغيل نسخة Android.'),'success'); }",
  "native test notification",
);
html = replaceOnce(
  html,
  "async function scheduleTimetableNotifications(silent=false){ if(!settings.notifications.enabled && !silent) return notify('فعّل الإشعارات أولًا.','info'); let scheduled=0; const minutes=Number(settings.notifications.classReminderMinutes)||10; for(const row of timetable.value){const when=nextDateFor(row.day,row.start,minutes); const success=await capacitor.scheduleNotification({id:100000+(Number(row.id)||scheduled),title:'حصة قريبة',body:`بعد ${minutes} دقائق: ${getGroupName(row.groupId)} في ${row.room||'القاعة'}`,schedule:{at:when,allowWhileIdle:true}});if(success)scheduled++;}if(!silent)notify(scheduled?`تم تحديث ${scheduled} تنبيهًا في نسخة Android.`:'تذكيرات الموقع مفعّلة الآن، وستُجدول محليًا عند تحويله إلى Android.',scheduled?'success':'info'); }",
  "async function scheduleTimetableNotifications(silent=false){ if(!settings.notifications.enabled && !silent) return notify('فعّل الإشعارات أولًا.','info'); let scheduled=0; const minutes=Number(settings.notifications.classReminderMinutes)||10; const native=await capacitor.isNative(); if(native){await capacitor.ensureNotificationChannel();await capacitor.clearScheduledNotifications();} for(const row of timetable.value){const when=nextDateFor(row.day,row.start,minutes);const schedule=native?{on:{weekday:when.getDay()+1,hour:when.getHours(),minute:when.getMinutes()},repeats:true,allowWhileIdle:true}:{at:when,allowWhileIdle:true};const success=await capacitor.scheduleNotification({id:100000+(Number(row.id)||scheduled),title:'حصة قريبة',body:`بعد ${minutes} دقائق: ${getGroupName(row.groupId)} في ${row.room||'القاعة'}`,channelId:'teacher_reminders',schedule});if(success)scheduled++;}if(native&&settings.notifications.notesEnabled){for(const note of studentNotes.value.filter(n=>n.reminderAt&&new Date(n.reminderAt).getTime()>Date.now())){const student=students.value.find(s=>s.id===note.studentId);const success=await capacitor.scheduleNotification({id:200000+(Number(note.id)||scheduled),title:'تذكير بملاحظة',body:`${student?.name||'تلميذ'}: ${note.text}`,channelId:'teacher_reminders',schedule:{at:new Date(note.reminderAt),allowWhileIdle:true}});if(success)scheduled++;}}if(!silent)notify(scheduled?`تم تحديث ${scheduled} تنبيهًا محليًا على الهاتف.`:'تذكيرات الموقع مفعّلة الآن، وستُجدول محليًا عند تحويله إلى Android.',scheduled?'success':'info'); }",
  "recurring native reminders",
);

const bridgeStart = html.indexOf("        const capacitor={");
const bridgeEnd = html.indexOf("        onMounted(async()=>", bridgeStart);
if (bridgeStart < 0 || bridgeEnd < 0) throw new Error("Missing Capacitor bridge boundaries");
const nativeBridge = `        const capacitor={
          isNative(){return !!window.Capacitor?.isNativePlatform?.();},
          async call(plugin,method,args){try{const target=window.Capacitor?.Plugins?.[plugin];if(target&&typeof target[method]==='function')return await target[method](args);return null;}catch(error){console.warn(\`Capacitor \${plugin}.\${method}\`,error);return null;}},
          async preferencesSet(key,value){return this.call('Preferences','set',{key,value:JSON.stringify(value)});},
          async preferencesGet(key){const result=await this.call('Preferences','get',{key});try{return result?.value ? JSON.parse(result.value) : null;}catch{return result?.value||null;}},
          async requestNotificationPermissions(){const current=await this.call('LocalNotifications','checkPermissions',{});return current?.display==='granted'?current:await this.call('LocalNotifications','requestPermissions',{});},
          async ensureNotificationChannel(){return this.call('LocalNotifications','createChannel',{id:'teacher_reminders',name:'تذكيرات مساعد الأستاذ',description:'تذكيرات الحصص والملاحظات',importance:5,visibility:1,sound:'default',vibration:true,lights:true,lightColor:'#0F766E'});},
          async clearScheduledNotifications(){const pending=await this.call('LocalNotifications','getPending',{});if(pending?.notifications?.length)await this.call('LocalNotifications','cancel',{notifications:pending.notifications.map(n=>({id:n.id}))});},
          async scheduleNotification(notification){return !!(await this.call('LocalNotifications','schedule',{notifications:[notification]}));},
          async shareGenerated(title,filename,dataUri){if(!this.isNative())return false;try{const base64=dataUri?.split(',')[1];if(!base64)return false;const saved=await this.call('Filesystem','writeFile',{path:filename,data:base64,directory:'CACHE',recursive:true});const uri=saved?.uri||((await this.call('Filesystem','getUri',{path:filename,directory:'CACHE'}))?.uri);if(!uri)return false;const shared=await this.call('Share','share',{title,files:[uri],url:uri,dialogTitle:title});return shared!==null;}catch(error){console.warn('Capacitor export',error);return false;}},
          async writeBackup(content){const data='data:application/json;base64,'+btoa(unescape(encodeURIComponent(content)));return this.shareGenerated('النسخة الاحتياطية',\`teacher-assistant-backup-\${todayISO()}.json\`,data);}
        };
`;
html = `${html.slice(0, bridgeStart)}${nativeBridge}${html.slice(bridgeEnd)}`;

await writeFile(indexPath, html, "utf8");
console.log("Android native bridge applied to client/index.html");
