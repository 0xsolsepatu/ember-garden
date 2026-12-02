// Screenshot + play-test driver for Ember Garden (Node 22+, stdlib only).
// Drives the Playwright Chromium build over CDP: loads each ?shot= scene,
// waits for window.__shotReady, captures a JPEG, then plays the live game
// with real mouse clicks and keyboard and checks the state. Usage:
//   node tools/shoot.mjs [port]   (starts serve.ts itself on that port)
import { writeFileSync } from 'node:fs';
import { execFile, spawn } from 'node:child_process';

const PORT = Number(process.argv[2] ?? 8080);
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const SHOTS = [
  ['1-cover.jpg', '?shot=cover&seed=11'],
  ['2-planting.jpg', '?shot=planting&seed=11'],
  ['3-harvest.jpg', '?shot=harvest&seed=11'],
  ['4-winter.jpg', '?shot=winter&seed=11'],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['serve.ts', '--port', String(PORT)], {
  cwd: new URL('..', import.meta.url).pathname,
  stdio: 'ignore',
});
await sleep(1500);

async function getJson(path) {
  const res = await fetch(`http://127.0.0.1:9223${path}`);
  return res.json();
}

const chrome = execFile(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9223', '--window-size=1280,720', '--force-device-scale-factor=1',
  `http://127.0.0.1:${PORT}/index.html`,
], { stdio: 'ignore' });
chrome.on('error', (e) => { console.error('chrome launch failed', e); process.exit(1); });

let target = null;
for (let i = 0; i < 40 && !target; i += 1) {
  await sleep(500);
  try {
    const list = await getJson('/json/list');
    target = list.find((t) => t.type === 'page');
  } catch { /* not up yet */ }
}
if (!target) { console.error('no CDP target'); chrome.kill(); server.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let id = 0;
const pending = new Map();
const consoleErrors = [];
const failedRequests = [];
const requests = [];
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.exception?.description || JSON.stringify(msg.params.exceptionDetails));
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (msg.method === 'Network.loadingFailed') failedRequests.push(msg.params.errorText);
  if (msg.method === 'Network.responseReceived') {
    if (msg.params.response.status >= 400) failedRequests.push(`${msg.params.response.status} ${msg.params.response.url}`);
    requests.push(msg.params.response.url);
  }
};
function send(method, params = {}) {
  const mid = ++id;
  return new Promise((resolve, reject) => {
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

await send('Runtime.enable');
await send('Network.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

async function navigate(url) {
  await send('Page.navigate', { url });
  await sleep(1200);
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function waitForShotReady() {
  for (let i = 0; i < 30; i += 1) {
    if (await evalJs('window.__shotReady === true')) return true;
    await sleep(200);
  }
  return false;
}

// --- Screenshots ---
for (const [name, query] of SHOTS) {
  await navigate(`http://127.0.0.1:${PORT}/index.html${query}`);
  const ready = await waitForShotReady();
  // Move the mouse onto a mid-garden plot so the held tool (the watering
  // can, on the water-tool scenes) renders in hand, then capture.
  const box = await evalJs(`(() => { const r = document.getElementById('garden').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
  const mx = Math.round(box.x + (24 + 3 * (640 - 5 * 6) / 6 + 3 * 6 + ((640 - 5 * 6) / 6) / 2) * (box.w / 960));
  const my = Math.round(box.y + (30 + 1 * (84 + 10) + 42) * (box.h / 480));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx, y: my, button: 'none' });
  await sleep(500);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync(`screenshots/${name}`, Buffer.from(shot.data, 'base64'));
  const summary = await evalJs(`(() => { const s = window.__emberGarden.state; return { day: s.day, coins: s.coins, earned: s.earned, can: s.can, stages: window.__emberGarden.stageSummary(), harvest: s.harvest, pageH: document.body.scrollHeight }; })()`);
  console.log(`${name}: shotReady=${ready} state=${JSON.stringify(summary)}`);
}

// --- Live play-test with real mouse clicks + keys ---
await navigate(`http://127.0.0.1:${PORT}/index.html?seed=7`);
await sleep(800);
async function click(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
async function key(k, code) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: code ?? `Key${k.toUpperCase()}`, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: code ?? `Key${k.toUpperCase()}`, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) });
}
const stateSummary = () => evalJs(`(() => { const g = window.__emberGarden; const s = g.state; return { day: s.day, coins: s.coins, can: s.can, planted: s.planted, watered: s.watered, harvested: s.harvested, earned: s.earned, over: s.over, rank: s.rank, tilled: s.plots.flat().filter(p => p.tilled).length, crops: s.plots.flat().filter(p => p.crop).length, seeds: s.seeds, harvest: s.harvest }; })()`);

// Start screen is up: click the real Start button (its live bounding box).
const startBtn = await evalJs(`(() => { const r = document.getElementById('btn-start').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
await click(Math.round(startBtn.x), Math.round(startBtn.y));
await sleep(400);
console.log('after start:', JSON.stringify(await stateSummary()));

// Canvas geometry in the 1280x720 page: #app padding 10, topbar ~66, middle
// gap 8; garden-wrap x starts at 10+140+8=158, canvas y starts at ~10+66+8+2.
// Plot (bed 0, plot 0) centre in canvas coords: x=24+51=75, y=30+42=72.
// Page coords = canvas origin + css size scale (canvas css 960x480 = same).
// Probe the real canvas box first, then compute from it.
const box = await evalJs(`(() => { const r = document.getElementById('garden').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
console.log('canvas box:', JSON.stringify(box));
const plotPage = (bed, plot) => {
  const pw = (640 - 5 * 6) / 6;
  return {
    x: Math.round(box.x + (24 + plot * (pw + 6) + pw / 2) * (box.w / 960)),
    y: Math.round(box.y + (30 + bed * (84 + 10) + 42) * (box.h / 480)),
  };
};

// Till three plots with the hoe (tool 1), plant sunbeans (tool 2), water (tool 3).
await key('1');
const p0 = plotPage(0, 0);
const p1 = plotPage(0, 1);
const p2 = plotPage(0, 2);
await click(p0.x, p0.y); await sleep(200);
await click(p1.x, p1.y); await sleep(200);
await click(p2.x, p2.y); await sleep(200);
console.log('after tilling:', JSON.stringify(await stateSummary()));
await key('2');
await click(p0.x, p0.y); await sleep(200);
await click(p1.x, p1.y); await sleep(200);
await click(p2.x, p2.y); await sleep(200);
console.log('after planting:', JSON.stringify(await stateSummary()));
await key('3');
await click(p0.x, p0.y); await sleep(200);
await click(p1.x, p1.y); await sleep(200);
await click(p2.x, p2.y); await sleep(200);
console.log('after watering:', JSON.stringify(await stateSummary()));

// End the day twice with N: sunbeans (2 days) should be ripe.
await key('n'); await sleep(400);
await key('n'); await sleep(400);
console.log('after 2 days:', JSON.stringify(await stateSummary()));

// Harvest with tool 4, then sell via the market button.
await key('4');
await click(p0.x, p0.y); await sleep(200);
await click(p1.x, p1.y); await sleep(200);
console.log('after harvest:', JSON.stringify(await stateSummary()));
await evalJs(`document.getElementById('btn-sell').click()`);
await sleep(300);
console.log('after sell:', JSON.stringify(await stateSummary()));

console.log('console errors:', JSON.stringify(consoleErrors));
console.log('failed requests:', JSON.stringify(failedRequests));
console.log('requests made:', JSON.stringify(requests));
ws.close();
chrome.kill();
server.kill();
process.exit(0);
