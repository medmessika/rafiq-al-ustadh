import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");
const from = "إصدار Android 1.2.0 · نسخة مستقلة لا تستبدل النسخ القديمة";
const to = "إصدار Android 1.2.1 · يتضمن قواعد الغياب والتبرير";
const start = html.indexOf(from);
if (start < 0) throw new Error("Missing Android 1.2.0 version marker");
if (html.indexOf(from, start + from.length) >= 0) throw new Error("Multiple Android 1.2.0 version markers");
html = `${html.slice(0, start)}${to}${html.slice(start + from.length)}`;
await writeFile(indexPath, html, "utf8");
console.log("Tracking release marker applied");
