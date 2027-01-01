import { spawn } from 'node:child_process';

const port = 9253;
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
  const opened = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('http://localhost:3000/?trackingE2e=1&navigationE2e=1')}`, { method: 'PUT' });
  if (!opened.ok) throw new Error('Unable to open tracking test page');
  const target = await opened.json();
  const cdp = await createCdp(target.webSocketDebuggerUrl);
  await cdp.send('Runtime.enable');
  for (let attempt = 0; attempt < 60; attempt++) {
    const ready = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__teacherAssistantTrackingE2E?.isInitialized?.())', returnByValue: true });
    if (ready.result?.value) break;
    await delay(250);
  }
  const outcome = await cdp.send('Runtime.evaluate', {
    expression: `(async()=>{const api=window.__teacherAssistantTrackingE2E,nav=window.__teacherAssistantNavigationE2E;if(!api?.isInitialized?.()||!nav?.isInitialized?.())throw new Error('Tracking or navigation API unavailable');const group={id:9910,name:'قسم اختبار التسجيل الواحد',shortName:'اخت'},student={id:9911,groupId:9910,name:'تلميذ اختبار',regId:'9911'},dateISO='2031-10-15';api.setTrackingDataForE2E({groups:[group],students:[student],groupId:group.id,dateISO});await new Promise(resolve=>setTimeout(resolve,80));const trigger=document.querySelector('.action-row > div');trigger?.click();await new Promise(resolve=>setTimeout(resolve,80));const selectedId=api.selectedStudentId(),modalOpened=api.modal()==='trackingActions'&&api.activeStudentId()===student.id;api.close();const modalClosed=api.modal()===null&&api.activeStudentId()===null;await api.add(student,'late');const lateOnce=api.count(student.id,'late',dateISO)===1;await api.add(student,'late');const lateCancelled=api.count(student.id,'late',dateISO)===0;await api.add(student,'notebook');const notebookOnce=api.count(student.id,'notebook',dateISO)===1;await api.add(student,'notebook');const notebookCancelled=api.count(student.id,'notebook',dateISO)===0;await api.cleanup(group.id);nav.setView('tracking');const backToDashboard=nav.back()==='dashboard'&&nav.getView()==='dashboard';nav.setMobileMenu(true);const closesMenu=nav.back()==='menu'&&!nav.getMobileMenu();nav.setModal('note');const closesModal=nav.back()==='modal'&&nav.getModal()===null;const asksBeforeExit=nav.back()==='confirm-exit',exitsOnSecondBack=nav.back()==='exit'&&nav.getExitRequests()===1;const shortSamples=[nav.shortName('أولى ثانوي علوم'),nav.shortName('ثانية ثانوي آداب وفلسفة'),nav.shortName('أولى جذع مشترك علوم 1'),nav.shortName('أولى جذع مشترك آداب 1')],shortNames=shortSamples[0]==='1 ع'&&shortSamples[1]==='2 آ ف'&&shortSamples[2]==='1 ج م ع 1'&&shortSamples[3]==='1 ج م آ 1';const firstImported=await nav.resolveImportedGroup('أولى جذع مشترك علوم 1'),secondImported=await nav.resolveImportedGroup('أولى جذع مشترك علوم 2'),reusedFirst=await nav.resolveImportedGroup('أولى جذع مشترك علوم 1'),importShortensAndReuses=firstImported?.name==='1 ج م ع 1'&&secondImported?.name==='1 ج م ع 2'&&firstImported?.id!==secondImported?.id&&reusedFirst?.id===firstImported?.id;if(firstImported?.id)await nav.removeImportedGroup(firstImported.id);if(secondImported?.id)await nav.removeImportedGroup(secondImported.id);const passed=modalOpened&&modalClosed&&lateOnce&&lateCancelled&&notebookOnce&&notebookCancelled&&backToDashboard&&closesMenu&&closesModal&&asksBeforeExit&&exitsOnSecondBack&&shortNames&&importShortensAndReuses;return {status:passed?'TRACKING_SINGLE_ACTION_E2E_OK':'TRACKING_SINGLE_ACTION_E2E_FAILED',triggerFound:!!trigger,selectedId,modalOpened,modalClosed,lateOnce,lateCancelled,notebookOnce,notebookCancelled,backToDashboard,closesMenu,closesModal,asksBeforeExit,exitsOnSecondBack,shortNames,shortSamples,importShortensAndReuses};})()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (outcome.exceptionDetails) throw new Error(outcome.exceptionDetails.exception?.description || outcome.exceptionDetails.text || 'Tracking E2E failed');
  const result = outcome.result?.value || {};
  console.log(JSON.stringify(result));
  if (result.status !== 'TRACKING_SINGLE_ACTION_E2E_OK') process.exitCode = 1;
  cdp.close();
} finally {
  chrome.kill('SIGTERM');
}
