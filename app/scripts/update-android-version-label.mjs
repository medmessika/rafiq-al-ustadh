import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

const replacements = [
  ["مساعد الأستاذ الحديث 1.2.3 | Teacher Assistant", "مساعد الأستاذ الحديث 1.2.4 | Teacher Assistant"],
  ["إصدار Android 1.2.3 · تبديل الغياب بالنقر الثاني", "إصدار Android 1.2.4 · قائمة مواد التدريس المباشرة"],
];
for (const [from, to] of replacements) {
  if (!html.includes(from)) throw new Error(`Missing version marker: ${from}`);
  html = html.replace(from, to);
}

await writeFile(indexPath, html, "utf8");
console.log("Android version labels updated");
