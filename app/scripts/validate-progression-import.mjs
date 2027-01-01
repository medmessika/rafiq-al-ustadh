import { readFile, stat } from "node:fs/promises";

const filePath = "/home/ubuntu/upload/Prog-inform-1AS-avril2014.pdf";
const target = process.env.PROGRESSION_API_URL || "http://localhost:3000/api/trpc/progression.analyze";
const info = await stat(filePath);

if (info.size > 12 * 1024 * 1024) {
  throw new Error("ملف التحقق أكبر من حد الرفع البالغ 12 ميغابايت.");
}

const bytes = await readFile(filePath);
const response = await fetch(target, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    json: {
      fileName: "Prog-inform-1AS-avril2014.pdf",
      mimeType: "application/pdf",
      dataUrl: `data:application/pdf;base64,${bytes.toString("base64")}`,
    },
  }),
});

const payload = await response.json();
if (!response.ok) {
  throw new Error(payload?.error?.json?.message || `فشل التحليل برمز ${response.status}`);
}

const result = payload?.result?.data?.json || payload?.result?.data;
const curricula = result?.curricula || [];
console.log(JSON.stringify({
  sourceSummary: result?.sourceSummary || "",
  curriculaCount: curricula.length,
  curricula: curricula.map(item => ({
    subject: item.subject,
    level: item.level,
    track: item.track,
    units: item.units?.length || 0,
    lessons: item.units?.reduce((total, unit) => total + (unit.lessons?.length || 0), 0) || 0,
  })),
}, null, 2));
