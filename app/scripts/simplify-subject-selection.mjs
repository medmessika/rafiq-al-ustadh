import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

const catalogStart = html.indexOf("const secondaryTracks=");
const catalogEnd = html.indexOf(";\n        const defaults", catalogStart);
if (catalogStart < 0 || catalogEnd < 0) throw new Error("Subject catalog boundary not found");

const catalog = `const subjectCatalog={
          primary:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','التربية العلمية والتكنولوجية','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','التربية الفنية','التربية الموسيقية','التربية البدنية والرياضية'],
          middle:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','علوم الطبيعة والحياة','العلوم الفيزيائية والتكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','الإعلام الآلي','التربية التشكيلية','التربية الموسيقية','التربية البدنية والرياضية'],
          high:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','علوم الطبيعة والحياة','اللغة الفرنسية','اللغة الإنجليزية','اللغة الإسبانية','اللغة الألمانية','اللغة الإيطالية','اللغة الأمازيغية','الإعلام الآلي','الاقتصاد والمناجمنت','القانون','المحاسبة والمالية','التسيير والاقتصاد','الهندسة الميكانيكية','الهندسة الكهربائية','الهندسة المدنية','الهندسة المعمارية','هندسة الطرائق','الطاقوية','الأشغال العمومية','التكنولوجيا','التربية البدنية والرياضية']
        };
        function subjectsForStage(stage){return subjectCatalog[stage]||subjectCatalog.middle;}`;
html = `${html.slice(0, catalogStart)}${catalog}${html.slice(catalogEnd)}`;

const replacements = [
  ["stage:'middle',secondaryTrack:'commonScienceTech',subject:'',schoolYear:defaultSchoolYear", "stage:'middle',subject:'',schoolYear:defaultSchoolYear"],
  ["grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4", "grid grid-cols-1 sm:grid-cols-3 gap-4"],
  ["subjectsForStage(onboardingForm.stage,onboardingForm.secondaryTrack)", "subjectsForStage(onboardingForm.stage)"],
  ["subjectsForStage(settings.profile.stage,settings.profile.secondaryTrack)", "subjectsForStage(settings.profile.stage)"],
  ["backupData,restoreData,subjectCatalog,secondaryTracks,subjectsForStage,defaultSchoolYear};", "backupData,restoreData,subjectCatalog,subjectsForStage,defaultSchoolYear};"],
];
for (const [from, to] of replacements) {
  if (!html.includes(from)) throw new Error(`Missing replacement source: ${from}`);
  html = html.replace(from, to);
}

html = html.replace(
  /<div v-if="onboardingForm\.stage==='high'">.*?<\/div><div><label class="block text-sm font-bold mb-2">المادة<\/label>/,
  '<div><label class="block text-sm font-bold mb-2">المادة</label>',
);
html = html.replace(
  /<select v-if="settings\.profile\.stage==='high'".*?<\/select>/,
  "",
);
if (html.includes("secondaryTrack")) throw new Error("Secondary track field remains after simplification");

await writeFile(indexPath, html, "utf8");
console.log("Direct subject selection applied");
