import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");
const from = "إصدار Android 1.2.2 · تعطيل الأزرار عند الغياب فقط";
const to = "إصدار Android 1.2.3 · تبديل الغياب بالنقر الثاني";
const start = html.indexOf(from);
if (start < 0) throw new Error("Missing Android 1.2.2 version marker");
if (html.indexOf(from, start + from.length) >= 0) throw new Error("Multiple Android 1.2.2 version markers");
html = `${html.slice(0, start)}${to}${html.slice(start + from.length)}`;
await writeFile(indexPath, html, "utf8");
console.log("Absence-toggle release marker applied");
