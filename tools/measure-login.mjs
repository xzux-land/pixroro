/**
 * 登录页几何测量（CDP 驱动真实 Chromium）
 *
 * 用法: node tools/measure-login.mjs [width] [height] [--shot out.png]
 * 打印各元素的 getBoundingClientRect，用于与 Figma 设计稿逐项比对。
 */
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const CHROME = '/Users/liuxiaofan/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const W = Number(process.argv[2]) || 1000;
const H = Number(process.argv[3]) || 900;
const shotIdx = process.argv.indexOf('--shot');
const SHOT = shotIdx >= 0 ? process.argv[shotIdx + 1] : null;

const PORT = 7300 + Math.floor(Math.random() * 150);
const profile = fs.mkdtempSync('/tmp/lgm_');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

spawn(CHROME, [
  '--user-data-dir=' + profile,
  `--remote-debugging-port=${PORT}`,
  '--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu',
  '--no-first-run', `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore', detached: true }).unref();

let ok = false;
for (let i = 0; i < 60; i++) {
  await sleep(500);
  try {
    const j = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    if (j.webSocketDebuggerUrl) { ok = true; break; }
  } catch {}
}
if (!ok) { console.error('Chromium 启动失败'); process.exit(1); }

const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const sock = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0;
const pend = new Map();
const send = (m, p = {}) => new Promise((res) => {
  const i = ++id;
  pend.set(i, res);
  sock.send(JSON.stringify({ id: i, method: m, params: p }));
});
sock.onmessage = (e) => {
  const x = JSON.parse(e.data);
  if (x.id && pend.has(x.id)) { pend.get(x.id)(x.result); pend.delete(x.id); }
};
await new Promise((res) => { sock.onopen = res; });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

const js = async (expr) =>
  (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }))?.result?.value;

const MEASURE = `(() => {
  const R = (e) => { if(!e) return null; const b = e.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height),
             cx: Math.round(b.x + b.width/2), bottom: Math.round(b.bottom), right: Math.round(b.right) }; };
  const q = (s) => document.querySelector(s);
  const qa = (s) => Array.from(document.querySelectorAll(s));
  const out = { vw: innerWidth, vh: innerHeight };
  const page = q('.login-page');
  if (page) out.page = R(page);
  const bg = q('.login-bg');
  if (bg) out.bg = R(bg);
  const card = q('.login-card');
  if (card) out.card = R(card);
  const form = q('.login-form');
  if (form) out.form = R(form);
  out.title = R(q('.lg-title'));
  out.label = R(q('.lg-label'));
  const ins = qa('.lg-input-wrap');
  out.inputs = ins.map(R);
  out.codeBtn = R(q('.lg-code-btn'));
  out.primary = R(q('.lg-primary'));
  out.switchRow = R(q('.lg-switch-row'));
  out.switchLinks = qa('.lg-switch-link').map(R);
  out.link = R(q('.lg-link'));
  out.agreement = R(q('.lg-agreement'));
  out.notice = R(q('.lg-notice'));
  out.agreementText = R(q('.lg-agreement-text'));
  out.agreementLinks = qa('.lg-agreement-item').map(R);
  // 计算元素间实际间距
  const gap = (a, b) => (a && b) ? b.y - a.bottom : null;
  out.gaps = {
    titleToLabel: gap(out.title, out.label),
    labelToInput1: gap(out.label, out.inputs[0]),
    input1ToInput2: gap(out.inputs[0], out.inputs[1]),
    input2ToPrimary: gap(out.inputs[1], out.primary),
    primaryToSwitch: gap(out.primary, out.switchRow),
    switchToAgreement: gap(out.switchRow, out.agreement),
    noticeToLinks: gap(out.notice, out.agreementText),
  };
  // 字号
  const fs = (s) => { const e = q(s); return e ? getComputedStyle(e).fontSize + '/' + getComputedStyle(e).fontWeight : null; };
  out.font = { title: fs('.lg-title'), label: fs('.lg-label'), input: fs('.lg-input'), primary: fs('.lg-primary'),
               codeBtn: fs('.lg-code-btn'), notice: fs('.lg-notice'), agreement: fs('.lg-agreement-text'), switch: fs('.lg-switch-link') };
  return JSON.stringify(out, null, 1);
})()`;

await send('Page.navigate', { url: 'http://localhost:3000/login' });
await sleep(3500);

console.log(`视口 ${W}x${H}`);
console.log(await js(MEASURE));

if (SHOT) {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(SHOT, Buffer.from(r.data, 'base64'));
  console.log('\n截图已保存:', SHOT);
}
process.exit(0);
