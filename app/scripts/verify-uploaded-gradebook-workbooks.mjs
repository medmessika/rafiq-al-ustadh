import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
const files = [
  '/home/ubuntu/upload/مسيكة-محمد-الفصل-الأول.xlsx',
  '/home/ubuntu/upload/مسيكة-محمد-الفصل-الثاني.xlsx',
];
const port = 9245;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForJson(url) {
  for (let attempt = 0; attempt < 50; attempt++) {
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
      const item = pending.get(payload.id);
      pending.delete(payload.id);
      payload.error ? item.reject(new Error(payload.error.message)) : item.resolve(payload.result);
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

function sheetStudents(workbook) {
  const groups = [];
  const students = [];
  workbook.SheetNames.forEach((sheetName, sheetIndex) => {
    const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '' });
    const headerRow = matrix.findIndex(row => String(row[0] || '').trim().toLowerCase() === 'matricule');
    if (headerRow < 0) return;
    const groupId = 5000 + sheetIndex;
    groups.push({ id: groupId, name: `قسم اختبار ${sheetName}`, shortName: sheetName });
    matrix.slice(headerRow + 2).forEach((row, rowIndex) => {
      if (!String(row[0] || '').trim()) return;
      students.push({
        id: groupId * 100 + rowIndex,
        groupId,
        regId: String(row[0]),
        name: `${row[1] || ''} ${row[2] || ''}`.trim(),
        practicalScore: row[5] === '' ? null : Number(row[5]),
        testScore: row[6] === '' ? null : Number(row[6]),
        examScore: row[7] === '' ? null : Number(row[7]),
      });
    });
  });
  return { groups, students };
}

const chrome = spawn('chromium', ['--headless', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
try {
  await waitForJson(`http://127.0.0.1:${port}/json/version`);
  const pageResponse = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('http://localhost:3000/?gradebookE2e=1')}`, { method: 'PUT' });
  if (!pageResponse.ok) throw new Error('Unable to open gradebook test page');
  const target = await pageResponse.json();
  const cdp = await createCdp(target.webSocketDebuggerUrl);
  await cdp.send('Runtime.enable');
  for (let attempt = 0; attempt < 60; attempt++) {
    const check = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantGradebookE2E?.isInitialized?.())', returnByValue: true });
    if (check.result?.value) break;
    await delay(250);
  }
  for (const file of files) {
    const workbook = XLSX.readFile(file);
    const data = sheetStudents(workbook);
    const base64 = (await readFile(file)).toString('base64');
    const expression = `(async()=>{const api=window.__teacherAssistantGradebookE2E;api.clearSheetMapping();api.setGradebookDataForE2E(${JSON.stringify(data)});const raw=Uint8Array.from(atob(${JSON.stringify(base64)}),c=>c.charCodeAt(0));const wb=XLSX.read(raw,{type:'array'});const linked=api.autoMapGradebookSheets(wb);let matched=0,filled=0,annotated=0,checked=0,scoreReady=0;for(const group of ${JSON.stringify(data.groups)}){const sheet=wb.Sheets[api.getSheetMapping(group.id)];if(!sheet)continue;const range=XLSX.utils.decode_range(sheet['!ref']);let header=-1;for(let row=range.s.r;row<=range.e.r;row++){if(String(sheet[XLSX.utils.encode_cell({r:row,c:0})]?.v||'').trim()==='matricule'){header=row;break;}}if(header>=0)for(let item=header+2;item<=range.e.r;item++){const test=sheet[XLSX.utils.encode_cell({r:item,c:6})]?.v,exam=sheet[XLSX.utils.encode_cell({r:item,c:7})]?.v;if(String(sheet[XLSX.utils.encode_cell({r:item,c:0})]?.v||'').trim()&&test!==''&&test!==undefined&&exam!==''&&exam!==undefined)scoreReady++;}const external=api.mergeImportedGradebookSheet(sheet,group);const all=api.fillApplicationGradebookSheet(sheet,group);matched+=all.matched;filled+=all.filled;annotated+=external.annotated;for(let item=header+2;item<=range.e.r;item++){const id=String(sheet[XLSX.utils.encode_cell({r:item,c:0})]?.v||'').trim();if(id&&sheet[XLSX.utils.encode_cell({r:item,c:4})]?.v!==undefined&&sheet[XLSX.utils.encode_cell({r:item,c:8})]?.v&&sheet[XLSX.utils.encode_cell({r:item,c:9})]?.v)checked++;}}return {linked,groups:${data.groups.length},students:${data.students.length},matched,filled,annotated,scoreReady,checked};})()`;
    const result = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Workbook verification failed');
    const summary = result.result?.value || {};
    const success = summary.groups > 0 && summary.linked === summary.groups && summary.matched === summary.students && summary.filled === summary.students && summary.annotated === summary.scoreReady && summary.checked === summary.students;
    console.log(JSON.stringify({ file, status: success ? 'UPLOADED_GRADEBOOK_OK' : 'UPLOADED_GRADEBOOK_FAILED', ...summary }));
    if (!success) process.exitCode = 1;
  }
  cdp.close();
} finally {
  chrome.kill('SIGTERM');
}
