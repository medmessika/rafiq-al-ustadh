import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const port = 9230;
const output = '/home/ubuntu/teacher-assistant-web-v2/.tmp-gradebook-pdf-export.pdf';
const chrome = spawn('chromium', ['--headless', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForJson(url) {
  for (let attempt = 0; attempt < 40; attempt++) {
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
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantPdfE2E)', returnByValue: true });
    if (result.result?.value) break;
    await delay(250);
  }
  const ready = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantPdfE2E)', returnByValue: true });
  if (!ready.result?.value) throw new Error('Gradebook PDF API was not available');
  const expression = `(async()=>{const api=window.__teacherAssistantPdfE2E;const names=['بن سالم أحمد','قاسي سارة','محمود علي','خالد كريم'];api.setGradebookPdfDataForE2E({profile:{teacherName:'الأستاذ مسيكة محمد',schoolName:'متوسطة الاختبار',subject:'الإعلام الآلي',schoolYear:'2026-2027',term:'الفصل الثالث'},groups:[{id:901,name:'الثالثة متوسط أ',shortName:'3م أ'}],students:Array.from({length:44},(_,index)=>({id:index+1,groupId:901,regId:String(index+1).padStart(3,'0'),name:names[index]||'تلميذ الاختبار '+(index+1),practicalScore:13+(index%6),testScore:12+(index%6),examScore:14+(index%5)}))});const exported=await api.exportGradebookPdf({download:false});window.__gradebookPdfData=exported.pdfData;return {pageCount:exported.pageCount,length:exported.pdfData.length};})()`;
  const exported = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exported.exceptionDetails) throw new Error(exported.exceptionDetails.text || 'Gradebook PDF export failed');
  const length = Number(exported.result?.value?.length || 0);
  if (!length) throw new Error('Gradebook PDF data was unavailable');
  let dataUri = '';
  for (let start = 0; start < length; start += 50000) {
    const part = await cdp.send('Runtime.evaluate', { expression: `window.__gradebookPdfData.slice(${start},${start + 50000})`, returnByValue: true });
    dataUri += part.result?.value || '';
  }
  const buffer = Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64');
  if (buffer.subarray(0, 4).toString() !== '%PDF') throw new Error('Extracted file is not a PDF');
  await writeFile(output, buffer);
  console.log(JSON.stringify({ status: 'GRADEBOOK_PDF_EXTRACTED', output, bytes: buffer.length, pageCount: exported.result?.value?.pageCount }));
  cdp.close();
} finally {
  chrome.kill('SIGTERM');
}
