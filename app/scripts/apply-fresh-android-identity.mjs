import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");
const oldMarker = "إصدار Android 1.1.0 · يتضمن إدارة العطلة";
const newMarker = "إصدار Android 1.2.0 · نسخة مستقلة لا تستبدل النسخ القديمة";
const markerIndex = html.indexOf(oldMarker);
if (markerIndex < 0) throw new Error("Missing Android 1.1.0 marker");
if (html.indexOf(oldMarker, markerIndex + oldMarker.length) >= 0) throw new Error("Multiple Android 1.1.0 markers");
html = `${html.slice(0, markerIndex)}${newMarker}${html.slice(markerIndex + oldMarker.length)}`;
await writeFile(indexPath, html, "utf8");
console.log("Fresh Android identity marker applied");
