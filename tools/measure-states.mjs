import fs from 'node:fs';
import { spawn } from 'node:child_process';
const CHROME='/Users/liuxiaofan/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PORT=7500+Math.floor(Math.random()*120); const profile=fs.mkdtempSync('/tmp/lgs_');
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
spawn(CHROME,['--user-data-dir='+profile,`--remote-debugging-port=${PORT}`,'--no-sandbox','--disable-setuid-sandbox','--disable-gpu','--no-first-run','--window-size=1000,900','about:blank'],{stdio:'ignore',detached:true}).unref();
let ok=false;
for(let i=0;i<60;i++){await sleep(500);try{const j=await(await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();if(j.webSocketDebuggerUrl){ok=true;break}}catch{}}
if(!ok){console.error('chromium 启动失败');process.exit(1);}
const tab=await(await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const sock=new WebSocket(tab.webSocketDebuggerUrl); let id=0; const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);sock.send(JSON.stringify({id:i,method:m,params:p}))});
sock.onmessage=(e)=>{const x=JSON.parse(e.data);if(x.id&&pend.has(x.id)){pend.get(x.id)(x.result);pend.delete(x.id)}};
await new Promise(res=>{sock.onopen=res});
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1000,height:900,deviceScaleFactor:1,mobile:false});
const js=async(e)=>(await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true}))?.result?.value;
await send('Page.navigate',{url:'http://localhost:3000/login'}); await sleep(3500);

// 状态2: 点「手机密码登录」
await js(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='手机密码登录'); if(b)b.click(); return !!b})()`);
await sleep(900);
let r=await send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync('/tmp/state2_pwd.png', Buffer.from(r.data,'base64'));
const g2=await js(`(()=>{const R=e=>{if(!e)return null;const b=e.getBoundingClientRect();return{y:Math.round(b.y),h:Math.round(b.height),bot:Math.round(b.bottom)}};
 const ins=[...document.querySelectorAll('.lg-input-wrap')];
 return JSON.stringify({label:R(document.querySelector('.lg-label')),in1:R(ins[0]),in2:R(ins[1]),btn:R(document.querySelector('.lg-primary')),sw:R(document.querySelector('.lg-switch-row')),ag:R(document.querySelector('.lg-agreement'))});})()`);
console.log('状态2(密码登录):', g2);

// 状态3: 点「忘记密码」
await js(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='忘记密码'); if(b)b.click(); return !!b})()`);
await sleep(900);
r=await send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync('/tmp/state3_reset.png', Buffer.from(r.data,'base64'));
const g3=await js(`(()=>{const R=e=>{if(!e)return null;const b=e.getBoundingClientRect();return{y:Math.round(b.y),h:Math.round(b.height),bot:Math.round(b.bottom)}};
 const ins=[...document.querySelectorAll('.lg-input-wrap')];
 return JSON.stringify({label:R(document.querySelector('.lg-label')),in1:R(ins[0]),in2:R(ins[1]),in3:R(ins[2]),btn:R(document.querySelector('.lg-primary')),link:R(document.querySelector('.lg-link')),ag:R(document.querySelector('.lg-agreement'))});})()`);
console.log('状态3(改密码):', g3);
process.exit(0);
