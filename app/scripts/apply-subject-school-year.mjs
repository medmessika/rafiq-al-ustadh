import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

function replaceOnce(from, to, label) {
  const at = html.indexOf(from);
  if (at < 0) throw new Error(`Missing ${label}`);
  if (html.indexOf(from, at + from.length) >= 0) throw new Error(`Multiple ${label} matches`);
  html = `${html.slice(0, at)}${to}${html.slice(at + from.length)}`;
}

const subjectCatalog = `        const subjectCatalog={primary:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','التربية العلمية والتكنولوجية','اللغة الفرنسية','اللغة الإنجليزية','التربية الفنية','التربية الموسيقية','التربية البدنية والرياضية','اللغة الأمازيغية'],middle:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','علوم الطبيعة والحياة','العلوم الفيزيائية والتكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','الإعلام الآلي','التربية الفنية','التربية الموسيقية','التربية البدنية والرياضية','اللغة الأمازيغية'],high:['اللغة العربية وآدابها','التربية الإسلامية','التاريخ والجغرافيا','الفلسفة','الرياضيات','العلوم الفيزيائية','علوم الطبيعة والحياة','اللغة الفرنسية','اللغة الإنجليزية','اللغة الإسبانية','اللغة الألمانية','الإعلام الآلي','الاقتصاد والمناجمنت','القانون','المحاسبة والمالية','التسيير والاقتصاد','الهندسة الميكانيكية','الهندسة الكهربائية','الهندسة المدنية','التكنولوجيا','التربية البدنية والرياضية','اللغة الأمازيغية','تخصص تقني أو مهني آخر']};
        function subjectsForStage(stage){return subjectCatalog[stage]||subjectCatalog.middle;}
        const nowYear=new Date().getFullYear(), academicStart=new Date().getMonth()>=7?nowYear:nowYear-1, defaultSchoolYear=\`${'${'}academicStart}-${'${'}academicStart+1}\`;
`;

replaceOnce(
  "const defaults = { profile:{teacherName:'',schoolName:'',stage:'middle',subject:'',term:'الفصل الأول',classroomType:'standard',capacity:30}, rules:{baseScore:20,maxScore:20,absence:-2,late:-.5,notebook:-.25,behavior:-1,participation:1}, subject:{hasPractical:false,hasOral:false}, notifications:{enabled:false,classReminderMinutes:10,notesEnabled:true}, theme:'light' };",
  `${subjectCatalog}        const defaults = { profile:{teacherName:'',schoolName:'',stage:'middle',subject:'',schoolYear:defaultSchoolYear,term:'الفصل الأول',classroomType:'standard',capacity:30}, rules:{baseScore:20,maxScore:20,absence:-2,late:-.5,notebook:-.25,behavior:-1,participation:1}, subject:{hasPractical:false,hasOral:false}, notifications:{enabled:false,classReminderMinutes:10,notesEnabled:true}, theme:'light' };`,
  "settings defaults"
);

replaceOnce(
  `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label class="block text-sm font-bold mb-2">الطور</label><select class="g-input" v-model="onboardingForm.stage"><option value="middle">التعليم المتوسط</option><option value="high">التعليم الثانوي</option></select></div><div><label class="block text-sm font-bold mb-2">المادة</label><input class="g-input" v-model="onboardingForm.subject" placeholder="الرياضيات"></div></div>`,
  `<div class="grid grid-cols-1 sm:grid-cols-3 gap-4"><div><label class="block text-sm font-bold mb-2">الطور</label><select class="g-input" v-model="onboardingForm.stage"><option value="primary">التعليم الابتدائي</option><option value="middle">التعليم المتوسط</option><option value="high">التعليم الثانوي</option></select></div><div><label class="block text-sm font-bold mb-2">المادة</label><select class="g-input" v-model="onboardingForm.subject"><option value="">اختر المادة</option><option v-for="item in subjectsForStage(onboardingForm.stage)" :key="item" :value="item">{{ item }}</option></select></div><div><label class="block text-sm font-bold mb-2">الموسم الدراسي</label><input class="g-input" v-model="onboardingForm.schoolYear" placeholder="2025-2026"></div></div>`,
  "onboarding stage and subject fields"
);

replaceOnce(
  `<div class="grid grid-cols-2 gap-3"><select class="g-input" v-model="settings.profile.stage"><option value="middle">متوسط</option><option value="high">ثانوي</option></select><input class="g-input" v-model="settings.profile.subject" placeholder="المادة"></div>`,
  `<div class="grid grid-cols-1 sm:grid-cols-3 gap-3"><select class="g-input" v-model="settings.profile.stage"><option value="primary">ابتدائي</option><option value="middle">متوسط</option><option value="high">ثانوي</option></select><select class="g-input" v-model="settings.profile.subject"><option value="">اختر المادة</option><option v-for="item in subjectsForStage(settings.profile.stage)" :key="item" :value="item">{{ item }}</option></select><input class="g-input" v-model="settings.profile.schoolYear" placeholder="الموسم الدراسي: 2025-2026"></div>`,
  "profile stage and subject fields"
);

replaceOnce(
  "<b>السنة الدراسية: ${new Date().getFullYear()}/${new Date().getFullYear()-1}</b>",
  "<b>السنة الدراسية: ${escapeHtml(settings.profile.schoolYear||defaultSchoolYear)}</b>",
  "seating plan school year"
);
replaceOnce(
  "[`وثيقة حجز النقاط الخاصة بـ: ${term} السنة الدراسية : 2025-2026 الفوج التربوي : ${group.name} مادة : ${subject}`",
  "[`وثيقة حجز النقاط الخاصة بـ: ${term} السنة الدراسية : ${settings.profile.schoolYear||defaultSchoolYear} الفوج التربوي : ${group.name} مادة : ${subject}`",
  "gradebook school year"
);
replaceOnce(
  "<p style=\"text-align:center\">الأستاذ: ${settings.profile.teacherName||'-'} | ${settings.profile.term||'الفصل الدراسي'}</p>",
  "<p style=\"text-align:center\">الأستاذ: ${settings.profile.teacherName||'-'} | الموسم الدراسي: ${settings.profile.schoolYear||defaultSchoolYear} | ${settings.profile.term||'الفصل الدراسي'}</p>",
  "lesson notebook school year"
);
replaceOnce(
  "| المادة: <b>${settings.profile.subject||'-'}</b> | الفترة:",
  "| المادة: <b>${settings.profile.subject||'-'}</b> | الموسم الدراسي: <b>${settings.profile.schoolYear||defaultSchoolYear}</b> | الفترة:",
  "tracking summary school year"
);
replaceOnce(
  "backupData,restoreData};",
  "backupData,restoreData,subjectCatalog,subjectsForStage,defaultSchoolYear};",
  "Vue return exports"
);

await writeFile(indexPath, html, "utf8");
console.log("Subject catalog and school year applied");
