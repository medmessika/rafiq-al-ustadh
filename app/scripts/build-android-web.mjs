import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceIndex = path.join(projectRoot, "client", "index.html");
const outputDir = path.join(projectRoot, "android-web");
const vendorDir = path.join(outputDir, "vendor");

const assets = [
  ["node_modules/@tailwindcss/browser/dist/index.global.js", "tailwind-browser.js"],
  ["node_modules/vue/dist/vue.global.prod.js", "vue.global.prod.js"],
  ["node_modules/dexie/dist/dexie.min.js", "dexie.min.js"],
	["node_modules/xlsx/dist/xlsx.full.min.js", "xlsx.full.min.js"],
	["node_modules/jszip/dist/jszip.min.js", "jszip.min.js"],
	["node_modules/html2canvas/dist/html2canvas.min.js", "html2canvas.min.js"],
  ["node_modules/jspdf/dist/jspdf.umd.min.js", "jspdf.umd.min.js"],
  ["node_modules/@fontsource/tajawal/files/tajawal-arabic-400-normal.woff2", "tajawal-arabic-400-normal.woff2"],
  ["node_modules/@fontsource/tajawal/files/tajawal-arabic-700-normal.woff2", "tajawal-arabic-700-normal.woff2"],
  ["node_modules/@fontsource/tajawal/files/tajawal-arabic-900-normal.woff2", "tajawal-arabic-900-normal.woff2"],
];

await rm(outputDir, { recursive: true, force: true });
await mkdir(vendorDir, { recursive: true });
await cp(path.join(projectRoot, "client", "i18n.js"), path.join(outputDir, "i18n.js"));
await cp(path.join(projectRoot, "client", "statistics-core.js"), path.join(outputDir, "statistics-core.js"));
await cp(path.join(projectRoot, "client", "statistics-report.js"), path.join(outputDir, "statistics-report.js"));
await cp(path.join(projectRoot, "client", "backup-core.js"), path.join(outputDir, "backup-core.js"));
await cp(path.join(projectRoot, "client", "term-core.js"), path.join(outputDir, "term-core.js"));
await cp(path.join(projectRoot, "client", "app-lock-core.js"), path.join(outputDir, "app-lock-core.js"));
await cp(path.join(projectRoot, "client", "notification-pause-core.js"), path.join(outputDir, "notification-pause-core.js"));
await cp(path.join(projectRoot, "client", "session-actions-core.js"), path.join(outputDir, "session-actions-core.js"));
await cp(path.join(projectRoot, "client", "round-two-core.js"), path.join(outputDir, "round-two-core.js"));
await cp(path.join(projectRoot, "client", "lesson-plan-core.js"), path.join(outputDir, "lesson-plan-core.js"));
await cp(path.join(projectRoot, "client", "lesson-register-core.js"), path.join(outputDir, "lesson-register-core.js"));
await cp(path.join(projectRoot, "client", "extra-documents-core.js"), path.join(outputDir, "extra-documents-core.js"));
await cp(path.join(projectRoot, "client", "silent-fixes-core.js"), path.join(outputDir, "silent-fixes-core.js"));
await cp(path.join(projectRoot, "client", "students-core.js"), path.join(outputDir, "students-core.js"));
await cp(path.join(projectRoot, "client", "seating-core.js"), path.join(outputDir, "seating-core.js"));
await cp(path.join(projectRoot, "client", "random-draw-core.js"), path.join(outputDir, "random-draw-core.js"));
await cp(path.join(projectRoot, "client", "subjects-core.js"), path.join(outputDir, "subjects-core.js"));
await cp(path.join(projectRoot, "client", "guide-core.js"), path.join(outputDir, "guide-core.js"));
await cp(path.join(projectRoot, "client", "documents-round-core.js"), path.join(outputDir, "documents-round-core.js"));
await cp(path.join(projectRoot, "client", "annual-distribution-core.js"), path.join(outputDir, "annual-distribution-core.js"));
await cp(path.join(projectRoot, "client", "public", "assets"), path.join(outputDir, "assets"), { recursive: true });

for (const [source, destination] of assets) {
  await cp(path.isAbsolute(source) ? source : path.join(projectRoot, source), path.join(vendorDir, destination));
}

let html = await readFile(sourceIndex, "utf8");
const replacements = new Map([
  ["https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4", "./vendor/tailwind-browser.js"],
  ["https://unpkg.com/vue@3/dist/vue.global.js", "./vendor/vue.global.prod.js"],
  ["https://unpkg.com/dexie@3.2.5/dist/dexie.min.js", "./vendor/dexie.min.js"],
	["https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js", "./vendor/xlsx.full.min.js"],
	["https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js", "./vendor/jszip.min.js"],
	["https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js", "./vendor/html2canvas.min.js"],
  ["https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js", "./vendor/jspdf.umd.min.js"],
  ['src="/i18n.js"', 'src="./i18n.js"'],
  ['src="/statistics-core.js"', 'src="./statistics-core.js"'],
  ['src="/statistics-report.js"', 'src="./statistics-report.js"'],
  ['src="/term-core.js"', 'src="./term-core.js"'],
  ['src="/backup-core.js"', 'src="./backup-core.js"'],
  ['src="/notification-pause-core.js"', 'src="./notification-pause-core.js"'],
  ['src="/session-actions-core.js"', 'src="./session-actions-core.js"'],
  ['src="/round-two-core.js"', 'src="./round-two-core.js"'],
  ['src="/lesson-plan-core.js"', 'src="./lesson-plan-core.js"'],
  ['src="/lesson-register-core.js"', 'src="./lesson-register-core.js"'],
  ['src="/extra-documents-core.js"', 'src="./extra-documents-core.js"'],
  ['src="/silent-fixes-core.js"', 'src="./silent-fixes-core.js"'],
  ['src="/students-core.js"', 'src="./students-core.js"'],
  ['src="/seating-core.js"', 'src="./seating-core.js"'],
  ['src="/random-draw-core.js"', 'src="./random-draw-core.js"'],
  ['src="/subjects-core.js"', 'src="./subjects-core.js"'],
  ['src="/guide-core.js"', 'src="./guide-core.js"'],
  ['src="/documents-round-core.js"', 'src="./documents-round-core.js"'],
  ['src="/annual-distribution-core.js"', 'src="./annual-distribution-core.js"'],
]);

for (const [remote, local] of replacements) {
  if (!html.includes(remote)) throw new Error(`Missing expected library URL: ${remote}`);
  html = html.replace(remote, local);
}

// وحدة قفل التطبيق لم تُدمج في index.html بعد، لذا تحويل مسارها اختياري
// حتى لا ينكسر البناء قبل الدمج؛ عند إضافة وسمها يعمل التحويل تلقائيًا
// ويمكن نقلها إلى خريطة replacements الصارمة أعلاه.
html = html.replace('src="/app-lock-core.js"', 'src="./app-lock-core.js"');

html = html.replace(
  /\s*<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Tajawal:[^"]+" rel="stylesheet">/,
  "\n  <style>@font-face{font-family:'Tajawal';src:url('./vendor/tajawal-arabic-400-normal.woff2') format('woff2');font-weight:400 600;font-style:normal;font-display:swap}@font-face{font-family:'Tajawal';src:url('./vendor/tajawal-arabic-700-normal.woff2') format('woff2');font-weight:700 800;font-style:normal;font-display:swap}@font-face{font-family:'Tajawal';src:url('./vendor/tajawal-arabic-900-normal.woff2') format('woff2');font-weight:900;font-style:normal;font-display:swap}</style>",
);

html = html.replaceAll('"/assets/', '"assets/').replaceAll("'/assets/", "'assets/");

await writeFile(path.join(outputDir, "index.html"), html, "utf8");
console.log("Android web bundle generated in android-web/");
