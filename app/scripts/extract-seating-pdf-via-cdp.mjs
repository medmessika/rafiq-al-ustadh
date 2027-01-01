import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const port = 9229;
const output = '/home/ubuntu/teacher-assistant-web-v2/.tmp-seating-final-export.pdf';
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
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantPdfE2E)', returnByValue: true });
    ready = Boolean(result.result?.value);
    if (ready) break;
    await delay(250);
  }
  if (!ready) throw new Error('Application PDF export API was not available');
  const expression = `(async()=>{const api=window.__teacherAssistantPdfE2E;const group={id:77,name:'الأولى ثانوي علوم'};const names=['أحمد بن سالم','مريم قادري','يوسف بوعلام','سارة زروقي','أنيس شريف','ريم مسعودي','إياد بن علي','ليلى عماري','كريم شراقة','هبة بوشارب','سليم حمدان','نور اليقين'];const plan={label:'الفوج 1',students:names.map((name,index)=>({id:index+1,name})),maleCount:6,femaleCount:6,overflow:[],desks:names.map(name=>[{name}])};const secondPlan={...plan,label:'الفوج 2',students:names.slice(0,8).map((name,index)=>({id:index+21,name})),maleCount:4,femaleCount:4,desks:names.slice(0,8).map(name=>[{name}])};const pages=[api.seatingPrintHtml(group,plan),api.seatingPrintHtml(group,secondPlan)];const exported=await api.printSeatingPlans(false,{targets:[group],pages,suffix:'مراجعة',download:false});window.__seatingFinalData=exported.pdfData;return {filename:exported.filename,length:exported.pdfData.length,pageCount:exported.pageCount};})()`;
  const exported = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exported.exceptionDetails) throw new Error(exported.exceptionDetails.text || 'Final seating PDF export failed');
  const length = Number(exported.result?.value?.length || 0);
  if (!length) throw new Error('Final seating PDF data was unavailable');
  let dataUri = '';
  for (let start = 0; start < length; start += 50000) {
    const part = await cdp.send('Runtime.evaluate', { expression: `window.__seatingFinalData.slice(${start},${start + 50000})`, returnByValue: true });
    dataUri += part.result?.value || '';
  }
  if (!/^data:application\/pdf[^,]*;base64,/.test(dataUri)) throw new Error('Final seating PDF data was unavailable');
  const buffer = Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64');
  if (buffer.subarray(0, 4).toString() !== '%PDF') throw new Error('Extracted file is not a PDF');
  await writeFile(output, buffer);
  console.log(JSON.stringify({ status: 'SEATING_FINAL_PDF_EXTRACTED', output, bytes: buffer.length }));
  cdp.close();
} finally {
  chrome.kill('SIGTERM');
}
