import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");
const from = `<h3 class="font-black text-xl mt-1">تصميم وتطوير التطبيق</h3><p class="font-bold mt-2">الأستاذ مسيكة محمد</p>`;
const to = `<h3 class="font-black text-xl mt-1">تصميم وتطوير التطبيق</h3><p class="text-xs font-bold mt-1" style="color:var(--accent)">إصدار Android 1.1.0 · يتضمن إدارة العطلة</p><p class="font-bold mt-2">الأستاذ مسيكة محمد</p>`;
const index = html.indexOf(from);
if (index < 0) throw new Error("Missing designer card version marker insertion point");
if (html.indexOf(from, index + from.length) >= 0) throw new Error("Multiple designer card version marker insertion points");
html = `${html.slice(0, index)}${to}${html.slice(index + from.length)}`;
await writeFile(indexPath, html, "utf8");
console.log("Android release marker applied to settings card");
