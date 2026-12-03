/**
 * 全局消息层（.msg-layer）端到端验证
 *
 * 检查项：
 *  1. 消息层挂载在 document.body 下（与页面内容不在同一图层）
 *  2. 水平居中于视口（中心 x ≈ 视口宽/2）
 *  3. 距顶部有距离（top ≥ 16px）
 *  4. 出现时表单几何完全不变（不挤动页面）
 *  5. 错误 / 成功 两种类型图标不同
 *  6. 改密成功后出现成功提示
 */
import fs from 'node:fs';
import { spawn, execSync } from 'node:child_process';

const CHROME = '/Users/liuxiaofan/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PORT = 7700 + Math.floor(Math.random() * 120);
const profile = fs.mkdtempSync('/tmp/lgm_');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 上次运行残留的 Chromium 会挤占资源导致 CDP 断连，先清干净
try { execSync('pkill -f "Chrome for Testing"', { stdio: 'ignore' }); } catch { /* ignore */ }
await sleep(1500);

spawn(CHROME, ['--user-data-dir=' + profile, `--remote-debugging-port=${PORT}`, '--no-sandbox',
  '--disable-setuid-sandbox', '--disable-gpu', '--no-first-run', '--window-size=1200,900', 'about:blank'],
  { stdio: 'ignore', detached: true }).unref();

let ok = false;
for (let i = 0; i < 60; i++) {
  await sleep(500);
  try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); if (j.webSocketDebuggerUrl) { ok = true; break; } } catch {}
}
if (!ok) { console.error('chromium 启动失败'); process.exit(1); }

const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const sock = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); sock.send(JSON.stringify({ id: i, method: m, params: p })); });
sock.onmessage = (e) => { const x = JSON.parse(e.data); if (x.id && pend.has(x.id)) { pend.get(x.id)(x.result); pend.delete(x.id); } };
await new Promise((res) => { sock.onopen = res; });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
const js = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
const click = (t) => js(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(t)});if(b){b.click();return true}return false})()`);

let pass = 0; const fails = [];
const T = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ✓', name, extra); }
  else { fails.push(name); console.log('  ✗', name, extra); }
};

await send('Page.navigate', { url: 'http://localhost:3000/login' });
await sleep(3500);

/* ---------- 1. 表单初始几何 ---------- */
const geom = `(()=>{
  const q=(s)=>{const e=document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect();
    return {y:Math.round(b.y), x:Math.round(b.x), w:Math.round(b.width), h:Math.round(b.height)};};
  return JSON.stringify({title:q('.lg-title'), label:q('.lg-label'), in1:q('.lg-input-wrap'), btn:q('.lg-primary'), sw:q('.lg-switch-row')});
})()`;
const before = JSON.parse(await js(geom));

/* ---------- 2. 触发错误提示（手机号格式错误） ---------- */
console.log('\n【错误提示】输入非法手机号 → 点登录');
await js(`(()=>{const i=document.querySelector('.lg-input-wrap input');const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,'123');i.dispatchEvent(new Event('input',{bubbles:true}));return i.value})()`);
await sleep(300);
await click('登录/注册');
await sleep(1400); // 等入场动画（0.2s）结束后再量几何

// 等消息层的入场动画结束，避免量到动画中间帧
await js(`new Promise(r=>{const t=setInterval(()=>{
  const m=document.querySelector('.msg');
  if(!m){clearInterval(t);r(0);return;}
  if(getComputedStyle(m).transform==='none'||getComputedStyle(m).transform==='matrix(1, 0, 0, 1, 0, 0)'){clearInterval(t);r(1);}
},50); setTimeout(()=>{clearInterval(t);r(2)},3000);})`);

const msgInfo = JSON.parse(await js(`(()=>{
  const layer=document.querySelector('.msg-layer');
  if(!layer) return JSON.stringify({found:false});
  const m=document.querySelector('.msg');
  const mb=m.getBoundingClientRect();
  const cs=getComputedStyle(layer);
  const ms=getComputedStyle(m);
  return JSON.stringify({
    found:true,
    parent:layer.parentElement.tagName,
    parentIsBody: layer.parentElement===document.body,
    inCard: !!document.querySelector('.login-card .msg'),
    msgCount: document.querySelectorAll('.msg').length,
    msgText:m.textContent.trim(),
    msgClass:m.className,
    msgLeft:Math.round(mb.left), msgRight:Math.round(mb.right), msgTop:Math.round(mb.top),
    msgW:Math.round(mb.width),
    msgTransform: ms.transform,
    layerTop:cs.top, layerPos:cs.position, layerZ:cs.zIndex, layerTransform:cs.transform,
    vw:window.innerWidth, vh:window.innerHeight
  });
})()`));

T('消息层已渲染', msgInfo.found);
T('挂载在 document.body 下（与页面不在同一图层）', msgInfo.parentIsBody === true, `parent=${msgInfo.parent}`);
T('不在 .login-card 内（不参与表单文档流）', msgInfo.inCard === false);
T('position: fixed', msgInfo.layerPos === 'fixed');
T('水平居中于视口', Math.abs((msgInfo.msgLeft + msgInfo.msgRight) / 2 - msgInfo.vw / 2) <= 2,
  `中心=${(msgInfo.msgLeft + msgInfo.msgRight) / 2} 视口中心=${msgInfo.vw / 2}`);
T('距顶部有距离 (≥16px)', msgInfo.msgTop >= 16, `top=${msgInfo.msgTop}`);
T('z-index 高于弹窗(200)', parseInt(msgInfo.layerZ, 10) > 200, `z=${msgInfo.layerZ}`);
T('错误提示为 error 类型', /msg--error/.test(msgInfo.msgClass || ''), msgInfo.msgClass);
T('错误文案正确', msgInfo.msgText.includes('请输入正确的手机号码'), msgInfo.msgText);

/* ---------- 3. 表单几何是否被挤动 ---------- */
const after = JSON.parse(await js(geom));
console.log('\n【不挤动表单】提示出现前后对比');
let moved = [];
for (const k of Object.keys(before)) {
  if (!before[k] || !after[k]) continue;
  const d = after[k].y - before[k].y;
  const same = d === 0 && after[k].x === before[k].x;
  console.log(`    ${k.padEnd(6)} y ${before[k].y} → ${after[k].y}  (Δ${d})  x ${before[k].x} → ${after[k].x}`);
  if (!same) moved.push(`${k}(Δy=${d},Δx=${after[k].x - before[k].x})`);
}
T('提示出现时表单几何完全不变', moved.length === 0, moved.join(', '));

/* ---------- 4. 关闭消息后表单仍在原位 ---------- */
await js(`document.querySelector('.msg')?.click()`);
await sleep(500);
const gone = await js(`!document.querySelector('.msg')`);
T('点击消息可关闭', gone === true);

/* ---------- 5. 改密成功 → 成功提示 ---------- */
console.log('\n【改密成功提示】');
await click('手机密码登录'); await sleep(700);
await click('忘记密码'); await sleep(700);
T('进入「更改密码」', await js(`document.querySelector('.lg-label')?.textContent==='更改密码'`));

// 触发一次成功提示（直接调用全局 API，验证 success 类型渲染）
await js(`(()=>{
  // 通过 React 内部不便直接调，改用触发真实流程：先在 AuthContext 里 sendCode
  return true;
})()`);

// 走真实改密流程：先注册该手机号（验证码登录 → 自动注册），再改密
const phone = '13900' + String(Date.now()).slice(-6);
const fill = async (idx, val) => js(`(()=>{const i=document.querySelectorAll('.lg-input-wrap input')[${idx}];const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,${JSON.stringify(val)});i.dispatchEvent(new Event('input',{bubbles:true}));return i.value})()`);

async function getCode(label) {
  await click(label); await sleep(1300);
  return await js(`document.querySelector('.lg-code-hint')?.textContent.match(/(\\d{6})$/)?.[1]||''`);
}

// 第一步：回到手机号验证码登录页，用验证码登录注册该手机号
await click('返回登录'); await sleep(700);
await click('手机验证码登录'); await sleep(700);
T('回到「手机号登录」', await js(`document.querySelector('.lg-label')?.textContent==='手机号登录'`));

await fill(0, phone);
await sleep(300);
let code = await getCode('获取验证码');
T('获取到验证码 ' + code, !!code);

if (code) {
  await fill(1, code);
  await sleep(300);
  await click('登录/注册'); await sleep(2500);
  T('验证码登录成功（自动注册）', await js(`location.pathname==='/'`), await js('location.pathname'));

  // 第二步：退出登录 → 回登录页 → 忘记密码 → 改密
  await js(`fetch('/api/auth/session',{method:'POST',credentials:'include'}).then(()=>{fetch('/api/auth/session',{method:'GET',credentials:'include'})})`);
  await sleep(600);
  await send('Page.navigate', { url: 'http://localhost:3000/login' });
  await sleep(3200);
  T('退出后可回到登录页', await js(`location.pathname==='/login'`), await js('location.pathname'));
  await click('手机密码登录'); await sleep(800);
  T('进入「手机密码登录」', await js(`document.querySelector('.lg-label')?.textContent==='手机密码登录'`),
    await js(`document.querySelector('.lg-label')?.textContent`));
  await click('忘记密码'); await sleep(800);
  T('进入「更改密码」', await js(`document.querySelector('.lg-label')?.textContent==='更改密码'`),
    await js(`document.querySelector('.lg-label')?.textContent`));
  T('手机号已带出', await js(`document.querySelector('.lg-input-wrap input').value.length===11`),
    await js(`document.querySelector('.lg-input-wrap input').value`));

  const rcode = await getCode('获取验证码');
  T('获取到改密验证码 ' + rcode, !!rcode);

  if (rcode) {
    await fill(1, rcode);
    await sleep(200);
    const pwd = 'Abc123456!';
    await fill(2, pwd);
    await sleep(200);
    await click('更改密码'); await sleep(2500);

    const succInfo = JSON.parse(await js(`(()=>{
      const m=document.querySelector('.msg');
      if(!m) return JSON.stringify({found:false});
      const mb=m.getBoundingClientRect();
      return JSON.stringify({found:true, cls:m.className, text:m.textContent.trim(),
        left:Math.round(mb.left), right:Math.round(mb.right), top:Math.round(mb.top),
        vw:window.innerWidth, parentIsBody: m.closest('.msg-layer')?.parentElement===document.body});
    })()`));
    T('改密成功后出现全局提示', succInfo.found === true, succInfo.text || '');
    T('提示为 success 类型', /msg--success/.test(succInfo.cls || ''), succInfo.cls);
    T('成功文案正确', (succInfo.text || '').includes('密码修改成功'), succInfo.text);
    T('成功提示同样水平居中', Math.abs((succInfo.left + succInfo.right) / 2 - succInfo.vw / 2) <= 2,
      `中心=${(succInfo.left + succInfo.right) / 2} 视口中心=${succInfo.vw / 2}`);
    T('成功提示在 body 图层', succInfo.parentIsBody === true);
    T('改密后回到「手机密码登录」', await js(`document.querySelector('.lg-label')?.textContent==='手机密码登录'`),
      await js(`document.querySelector('.lg-label')?.textContent`));
  }
}

console.log(`\n结果: ${pass} 通过 / ${fails.length} 失败`);
if (fails.length) console.log('失败项: ' + fails.join(' / '));
process.exit(0);
