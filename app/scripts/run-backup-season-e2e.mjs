import { spawn } from 'node:child_process';

const port = 9252;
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
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const item = pending.get(message.id);
    pending.delete(message.id);
    message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result);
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

const chrome = spawn('chromium', ['--headless', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
try {
  await waitForJson(`http://127.0.0.1:${port}/json/version`);
  const opened = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('http://localhost:3000/?backupE2e=1')}`, { method: 'PUT' });
  if (!opened.ok) throw new Error('Unable to open backup test page');
  const target = await opened.json();
  const cdp = await createCdp(target.webSocketDebuggerUrl);
  await cdp.send('Runtime.enable');
  for (let attempt = 0; attempt < 60; attempt++) {
    const ready = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantBackupE2E?.isInitialized?.())', returnByValue: true });
    if (ready.result?.value) break;
    await delay(250);
  }
  const outcome = await cdp.send('Runtime.evaluate', {
    expression: `(async()=>{const api=window.__teacherAssistantBackupE2E;if(!api?.isInitialized?.())throw new Error('Backup API unavailable');await api.cleanup();await api.seed();const snapshot=await api.createSnapshot();await api.createArchive();const archive=api.latestArchive();const snapshotOk=api.snapshotCount()===1&&snapshot?.payload?.stores?.students?.[0]?.name==='تلميذ النسخ التلقائي';const archiveOk=api.archiveCount()===1&&archive?.schoolYear&&archive?.studentCount===1&&archive?.payload?.stores?.groups?.[0]?.name==='قسم اختبار الأرشيف';await api.cleanup();return {status:snapshotOk&&archiveOk?'BACKUP_SEASON_E2E_OK':'BACKUP_SEASON_E2E_FAILED',snapshotOk,archiveOk};})()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (outcome.exceptionDetails) throw new Error(outcome.exceptionDetails.text || 'Backup E2E failed');
  const result = outcome.result?.value || {};
  console.log(JSON.stringify(result));
  if (result.status !== 'BACKUP_SEASON_E2E_OK') process.exitCode = 1;
  cdp.close();
} finally {
  chrome.kill('SIGTERM');
}
