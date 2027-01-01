import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const port = 9232;
const output = '/home/ubuntu/teacher-assistant-web-v2/.tmp-tracking-gradebook-layout.pdf';
const chrome = spawn('chromium', ['--headless', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForJson(url) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch {}
    await delay(250);
  }
  throw new Error('Chromium debugging endpoint did not start');
}

function createCdp(socketUrl) {
  const socket = new WebSocket(socketUrl);
  let counter = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const payload = JSON.parse(event.data);
    if (payload.id && pending.has(payload.id)) {
      const { resolve, reject } = pending.get(payload.id);
      pending.delete(payload.id);
      payload.error ? reject(new Error(payload.error.message)) : resolve(payload.result);
    }
  });
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve({
      send(method, params = {}) {
        const id = ++counter;
        socket.send(JSON.stringify({ id, method, params }));
        return new Promise((resolveResult, rejectResult) => pending.set(id, { resolve: resolveResult, reject: rejectResult }));
      },
      close() { socket.close(); },
    }));
    socket.addEventListener('error', () => reject(new Error('CDP WebSocket connection failed')));
  });
}

try {
  await waitForJson(`http://127.0.0.1:${port}/json/version`);
  const targetResponse = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('http://localhost:3000/?pdfE2e=1')}`, { method: 'PUT' });
  if (!targetResponse.ok) throw new Error('Could not open test page in Chromium');
  const target = await targetResponse.json();
  const cdp = await createCdp(target.webSocketDebuggerUrl);
  await cdp.send('Runtime.enable');
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const result = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantPdfE2E)', returnByValue: true });
    if (result.result?.value) break;
    await delay(250);
  }
  const ready = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantPdfE2E)', returnByValue: true });
  if (!ready.result?.value) throw new Error('Tracking PDF API was not available');
  const expression = `(async()=>{const api=window.__teacherAssistantPdfE2E;api.setTrackingPdfDataForE2E({summaryFrom:'2026-09-01',summaryTo:'2026-09-30',profile:{teacherName:'الأستاذ مسيكة محمد',schoolName:'ثانوية الاختبار',subject:'المعلوماتية',schoolYear:'2026-2027',term:'الفصل الأول'},groups:[{id:901,name:'1 ج م ع 1'}],students:[{id:11,groupId:901,name:'أحمد بن صالح'},{id:12,groupId:901,name:'فاطمة بوعلام'},{id:13,groupId:901,name:'محمد قادري'},{id:14,groupId:901,name:'سارة بن عمر'}],behaviorLogs:[{studentId:11,dateISO:'2026-09-10',type:'absence',justified:false},{studentId:12,dateISO:'2026-09-11',type:'late'},{studentId:12,dateISO:'2026-09-11',type:'participation'},{studentId:13,dateISO:'2026-09-12',type:'behavior'},{studentId:14,dateISO:'2026-09-13',type:'notebook'}],studentNotes:[{studentId:13,dateTime:'2026-09-12T10:00:00',text:'يحتاج إلى متابعة'},{studentId:14,dateTime:'2026-09-13T10:00:00',text:'مشاركة جيدة'}]});const exported=await api.exportTrackingPdf(901,false);window.__trackingPdfData=exported.pdfData;return {pageCount:exported.pageCount,direct:exported.direct,length:exported.pdfData.length};})()`;
  const exported = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exported.exceptionDetails) throw new Error(exported.exceptionDetails.text || 'Tracking PDF export failed');
  const length = Number(exported.result?.value?.length || 0);
  if (!length) throw new Error('Tracking PDF data was unavailable');
  let dataUri = '';
  for (let start = 0; start < length; start += 50000) {
    const part = await cdp.send('Runtime.evaluate', { expression: `window.__trackingPdfData.slice(${start},${start + 50000})`, returnByValue: true });
    dataUri += part.result?.value || '';
  }
  const buffer = Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64');
  if (buffer.subarray(0, 4).toString() !== '%PDF') throw new Error('Extracted file is not a PDF');
  await writeFile(output, buffer);
  console.log(JSON.stringify({ status: 'TRACKING_PDF_EXTRACTED', output, bytes: buffer.length, ...exported.result?.value }));
  cdp.close();
} finally {
  chrome.kill('SIGTERM');
}
