import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

function replaceOnce(from, to, label) {
  const start = html.indexOf(from);
  if (start < 0) throw new Error(`Missing ${label}`);
  if (html.indexOf(from, start + from.length) >= 0) throw new Error(`Multiple ${label} matches`);
  html = `${html.slice(0, start)}${to}${html.slice(start + from.length)}`;
}

const catalogStart = html.indexOf("const subjectCatalog=");
const catalogEnd = html.indexOf(";\n        function subjectsForStage", catalogStart);
if (catalogStart < 0 || catalogEnd < 0) throw new Error("Subject catalog boundary not found");

const catalog = `const secondaryTracks=[
          {value:'commonLiterary',label:'جذع مشترك آداب'},
          {value:'commonScienceTech',label:'جذع مشترك علوم وتكنولوجيا'},
          {value:'literaturePhilosophy',label:'آداب وفلسفة'},
          {value:'foreignLanguages',label:'لغات أجنبية'},
          {value:'experimentalSciences',label:'علوم تجريبية'},
          {value:'mathematics',label:'رياضيات'},
          {value:'managementEconomics',label:'تسيير واقتصاد'},
          {value:'technicalMathematics',label:'تقني رياضي — هندسة ميكانيكية'},
          {value:'technicalElectricity',label:'تقني رياضي — هندسة كهربائية'},
          {value:'technicalCivil',label:'تقني رياضي — هندسة مدنية'},
          {value:'technicalProcesses',label:'تقني رياضي — هندسة الطرائق'}
        ];
        const subjectCatalog={
          primary:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','التربية العلمية والتكنولوجية','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','التربية الفنية','التربية الموسيقية','التربية البدنية والرياضية'],
          middle:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','علوم الطبيعة والحياة','العلوم الفيزيائية والتكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','الإعلام الآلي','التربية التشكيلية','التربية الموسيقية','التربية البدنية والرياضية'],
          high:{
            commonLiterary:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','التربية البدنية والرياضية'],
            commonScienceTech:['اللغة العربية وآدابها','التربية الإسلامية','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','علوم الطبيعة والحياة','اللغة الفرنسية','اللغة الإنجليزية','الإعلام الآلي','التكنولوجيا','التربية البدنية والرياضية'],
            literaturePhilosophy:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','التربية البدنية والرياضية'],
            foreignLanguages:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','اللغة الفرنسية','اللغة الإنجليزية','اللغة الإسبانية','اللغة الألمانية','اللغة الإيطالية','اللغة الأمازيغية','التربية البدنية والرياضية'],
            experimentalSciences:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','علوم الطبيعة والحياة','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية'],
            mathematics:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','علوم الطبيعة والحياة','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية'],
            managementEconomics:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','الاقتصاد والمناجمنت','القانون','المحاسبة والمالية','التسيير والاقتصاد','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية'],
            technicalMathematics:['اللغة العربية وآدابها','التربية الإسلامية','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','الهندسة الميكانيكية','التكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية'],
            technicalElectricity:['اللغة العربية وآدابها','التربية الإسلامية','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','الهندسة الكهربائية','التكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية'],
            technicalCivil:['اللغة العربية وآدابها','التربية الإسلامية','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','الهندسة المدنية','الهندسة المعمارية','الأشغال العمومية','التكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية'],
            technicalProcesses:['اللغة العربية وآدابها','التربية الإسلامية','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','هندسة الطرائق','الطاقوية','التكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','التربية البدنية والرياضية']
          }
        }`;
html = `${html.slice(0, catalogStart)}${catalog}${html.slice(catalogEnd)}`;

replaceOnce(
  "function subjectsForStage(stage){return subjectCatalog[stage]||subjectCatalog.middle;}",
  "function subjectsForStage(stage,secondaryTrack='commonScienceTech'){return stage==='high'?(subjectCatalog.high[secondaryTrack]||subjectCatalog.high.commonScienceTech):(subjectCatalog[stage]||subjectCatalog.middle);}",
  "subject filtering function"
);
replaceOnce(
  "stage:'middle',subject:'',schoolYear:defaultSchoolYear",
  "stage:'middle',secondaryTrack:'commonScienceTech',subject:'',schoolYear:defaultSchoolYear",
  "profile secondary track default"
);
replaceOnce(
  "grid grid-cols-1 sm:grid-cols-3 gap-4",
  "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
  "onboarding grid"
);
replaceOnce(
  `<div><label class="block text-sm font-bold mb-2">المادة</label><select class="g-input" v-model="onboardingForm.subject"><option value="">اختر المادة</option><option v-for="item in subjectsForStage(onboardingForm.stage)" :key="item" :value="item">{{ item }}</option></select></div>`,
  `<div v-if="onboardingForm.stage==='high'"><label class="block text-sm font-bold mb-2">المسار الدراسي</label><select class="g-input" v-model="onboardingForm.secondaryTrack"><option v-for="track in secondaryTracks" :key="track.value" :value="track.value">{{ track.label }}</option></select></div><div><label class="block text-sm font-bold mb-2">المادة</label><select class="g-input" v-model="onboardingForm.subject"><option value="">اختر المادة</option><option v-for="item in subjectsForStage(onboardingForm.stage,onboardingForm.secondaryTrack)" :key="item" :value="item">{{ item }}</option></select></div>`,
  "onboarding subject selection"
);
replaceOnce(
  `<select class="g-input" v-model="settings.profile.subject"><option value="">اختر المادة</option><option v-for="item in subjectsForStage(settings.profile.stage)" :key="item" :value="item">{{ item }}</option></select>`,
  `<select v-if="settings.profile.stage==='high'" class="g-input" v-model="settings.profile.secondaryTrack"><option v-for="track in secondaryTracks" :key="track.value" :value="track.value">{{ track.label }}</option></select><select class="g-input" v-model="settings.profile.subject"><option value="">اختر المادة</option><option v-for="item in subjectsForStage(settings.profile.stage,settings.profile.secondaryTrack)" :key="item" :value="item">{{ item }}</option></select>`,
  "profile subject selection"
);
replaceOnce(
  "backupData,restoreData,subjectCatalog,subjectsForStage,defaultSchoolYear};",
  "backupData,restoreData,subjectCatalog,secondaryTracks,subjectsForStage,defaultSchoolYear};",
  "Vue return subject helpers"
);

await writeFile(indexPath, html, "utf8");
console.log("Secondary tracks applied");
