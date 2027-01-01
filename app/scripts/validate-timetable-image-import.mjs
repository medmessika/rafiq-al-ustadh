import fs from "node:fs/promises";

const sourcePath = "/home/ubuntu/upload/received_864668019634818.jpeg";
const bytes = await fs.readFile(sourcePath);
const dataUrl = `data:image/jpeg;base64,${bytes.toString("base64")}`;
const response = await fetch("http://localhost:3000/api/trpc/timetable.analyze", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    json: {
      fileName: "received_864668019634818.jpeg",
      mimeType: "image/jpeg",
      dataUrl,
    },
  }),
});
const payload = await response.json().catch(() => null);
if (!response.ok) throw new Error(payload?.error?.json?.message || `HTTP ${response.status}`);
const analysis = payload?.result?.data?.json || payload?.result?.data;
if (!analysis?.slots?.length) throw new Error("لم يرجع التحليل حصصاً قابلة للمراجعة.");
console.log(JSON.stringify({
  status: "TIMETABLE_IMAGE_LIVE_VALIDATION_OK",
  slotCount: analysis.slots.length,
  days: [...new Set(analysis.slots.map(slot => slot.day))],
  slots: analysis.slots,
}, null, 2));
