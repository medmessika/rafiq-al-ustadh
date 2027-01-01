import { mkdir, writeFile } from "node:fs/promises";

const origin = "https://3000-i8padhf6213hvdjsmva0s-5b0af677.us1.manus.computer/";
const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const target = targets.find((item) => item.type === "page" && item.url.startsWith(origin));

if (!target) throw new Error("لم يتم العثور على صفحة التطبيق المفتوحة في المتصفح.");

const socket = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let nextId = 1;

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  const resolve = pending.get(message.id);
  if (resolve) {
    pending.delete(message.id);
    resolve(message);
  }
});

function command(method, params = {}) {
  const id = nextId++;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, (response) => response.error ? reject(new Error(response.error.message)) : resolve(response.result));
  });
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function evaluate(expression) {
  const result = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  return result.result.value;
}

async function capture(name) {
  const screenshot = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await mkdir("/home/ubuntu/teacher-assistant-web-v2/verification", { recursive: true });
  await writeFile(`/home/ubuntu/teacher-assistant-web-v2/verification/${name}.png`, Buffer.from(screenshot.data, "base64"));
}

async function checkViewport(width, height) {
  await command("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
  await sleep(200);
  return evaluate(`(() => {
    const nav = document.querySelector('.bottom-nav');
    const main = document.querySelector('.main-content');
    const rect = nav?.getBoundingClientRect();
    return {
      viewport: [innerWidth, innerHeight],
      navDisplay: nav ? getComputedStyle(nav).display : null,
      navButtons: nav ? [...nav.querySelectorAll('button')].map(button => button.textContent.trim()) : [],
      navBottom: rect ? Math.round(rect.bottom) : null,
      navHeight: rect ? Math.round(rect.height) : null,
      contentPaddingBottom: main ? getComputedStyle(main).paddingBottom : null,
      bodyOverflowX: getComputedStyle(document.body).overflowX
    };
  })()`);
}

await command("Page.reload", { ignoreCache: true });
await sleep(800);
const phone375 = await checkViewport(375, 812);
await capture("phone-375-dashboard");
await evaluate(`(() => [...document.querySelectorAll('.bottom-nav button')].find(button => button.textContent.includes('المزيد'))?.click())()`);
await sleep(100);
const phoneMenu = await evaluate(`(() => ({ panelVisible: Boolean(document.querySelector('.mobile-more-panel')), items: [...document.querySelectorAll('.mobile-more-panel button')].map(button => button.textContent.trim()) }))()`);
await capture("phone-375-more-menu");
await evaluate(`(() => [...document.querySelectorAll('.mobile-more-panel button')].find(button => button.textContent.includes('القرعة'))?.click())()`);
await sleep(100);
const randomTransition = await evaluate(`(() => ({ modalTitle: document.querySelector('.g-modal h3')?.textContent.trim(), menuVisible: Boolean(document.querySelector('.mobile-more-panel')) }))()`);
await evaluate(`(() => document.querySelector('.g-modal button')?.click())()`);
await sleep(100);
await evaluate(`(() => [...document.querySelectorAll('.mobile-utility-bar button')].find(button => button.textContent.includes('كل المهام'))?.click())()`);
await sleep(100);
await evaluate(`(() => [...document.querySelectorAll('.mobile-more-panel button')].find(button => button.textContent.includes('الإعدادات'))?.click())()`);
await sleep(100);
const settingsTransition = await evaluate(`(() => ({ heading: document.querySelector('h1')?.textContent.trim(), panelVisible: Boolean(document.querySelector('.mobile-more-panel')) }))()`);
await capture("phone-375-settings");
const utilityNavigation = await evaluate(`(() => ({ buttons: [...document.querySelectorAll('.mobile-utility-bar button')].map(button => button.textContent.trim()) }))()`);
await evaluate(`(() => [...document.querySelectorAll('.mobile-utility-bar button')].find(button => button.textContent.includes('الرئيسية'))?.click())()`);
await sleep(100);
const homeTransition = await evaluate(`(() => ({ heading: document.querySelector('h1')?.textContent.trim(), utilityVisible: Boolean(document.querySelector('.mobile-utility-bar')) }))()`);
await capture("phone-375-return-home");
await evaluate(`(() => [...document.querySelectorAll('.mobile-utility-bar button')].find(button => button.textContent.includes('التنقيط'))?.click())()`);
await sleep(100);
const gradesTransition = await evaluate(`(() => ({ heading: document.querySelector('h1')?.textContent.trim(), utilityButtons: [...document.querySelectorAll('.mobile-utility-bar button')].map(button => button.textContent.trim()) }))()`);
await capture("phone-375-grades");
const phone414 = await checkViewport(414, 896);
const tablet1024 = await checkViewport(1024, 768);
await capture("tablet-1024-settings");
await command("Emulation.clearDeviceMetricsOverride");
socket.close();

console.log(JSON.stringify({ phone375, phoneMenu, randomTransition, settingsTransition, utilityNavigation, homeTransition, gradesTransition, phone414, tablet1024 }, null, 2));
