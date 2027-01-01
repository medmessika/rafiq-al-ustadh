import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

const start = html.indexOf("const subjectCatalog=");
const end = html.indexOf(";\n        function subjectsForStage", start);
if (start < 0 || end < 0) throw new Error("Subject catalog boundary not found");

const catalog = `const subjectCatalog={
          primary:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','التربية العلمية والتكنولوجية','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','التربية الفنية','التربية الموسيقية','التربية البدنية والرياضية'],
          middle:['اللغة العربية','التربية الإسلامية','التربية المدنية','التاريخ والجغرافيا','الرياضيات','علوم الطبيعة والحياة','العلوم الفيزيائية والتكنولوجيا','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','الإعلام الآلي','التربية التشكيلية','التربية الموسيقية','التربية البدنية والرياضية'],
          high:['اللغة العربية وآدابها','التربية الإسلامية','الفلسفة','التاريخ والجغرافيا','الرياضيات','العلوم الفيزيائية','علوم الطبيعة والحياة','اللغة الفرنسية','اللغة الإنجليزية','اللغة الإسبانية','اللغة الألمانية','اللغة الأمازيغية','الإعلام الآلي','الاقتصاد والمناجمنت','القانون','المحاسبة والمالية','التسيير والاقتصاد','الهندسة الميكانيكية','الهندسة الكهربائية','الهندسة المدنية','الهندسة المعمارية','هندسة الطرائق','الطاقوية','الأشغال العمومية','التكنولوجيا','علوم وتقنيات النشاطات البدنية والرياضية','التربية البدنية والرياضية']
        }`;

html = `${html.slice(0, start)}${catalog}${html.slice(end)}`;
await writeFile(indexPath, html, "utf8");
console.log("Expanded Algerian subject catalog applied");
