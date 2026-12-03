import fs from 'node:fs';
import { spawn } from 'node:child_process';
const CHROME='/Users/liuxiaofan/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const PORT=7600+Math.floor(Math.random()*120); const profile=fs.mkdtempSync('/tmp/lge_');
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
spawn(CHROME,['--user-data-dir='+profile,`--remote-debugging-port=${PORT}`,'--no-sandbox','--disable-setuid-sandbox','--disable-gpu','--no-first-run','--window-size=1000,900','about:blank'],{stdio:'ignore',detached:true}).unref();
let ok=false;
for(let i=0;i<60;i++){await sleep(500);try{const j=await(await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();if(j.webSocketDebuggerUrl){ok=true;break}}catch{}}
if(!ok){console.error('chromium fail');process.exit(1);}
const tab=await(await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const sock=new WebSocket(tab.webSocketDebuggerUrl); let id=0; const pend=new Map();
const send=(m,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);sock.send(JSON.stringify({id:i,method:m,params:p}))});
sock.onmessage=(e)=>{const x=JSON.parse(e.data);if(x.id&&pend.has(x.id)){pend.get(x.id)(x.result);pend.delete(x.id)}};
await new Promise(res=>{sock.onopen=res});
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1000,height:900,deviceScaleFactor:1,mobile:false});
const js=async(e)=>(await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true}))?.result?.value;
await send('Page.navigate',{url:'http://localhost:3000/login'}); await sleep(3500);

const click=(t)=>js(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(t)});if(b){b.click();return true}return false})()`);
const txt=()=>js(`document.body.innerText.replace(/\\n+/g,' | ').slice(0,300)`);
let pass=0, fail=0;
const T=(name,cond)=>{ if(cond){pass++;console.log('  ✓',name)} else {fail++;console.log('  ✗',name)} };

console.log('状态1 初始渲染:');
T('标题存在', await js(`!!document.querySelector('.lg-title')`));
T('手机号登录标签', await js(`document.querySelector('.lg-label')?.textContent==='手机号登录'`));
T('验证码框 + 获取验证码按钮', await js(`document.querySelectorAll('.lg-input-wrap').length===2 && !!document.querySelector('.lg-code-btn')`));
T('协议区存在', await js(`!!document.querySelector('.lg-agreement')`));
T('切换入口「手机密码登录」存在', await js(`!!document.querySelector('.lg-switch-link')`));

console.log('切换到状态2(密码登录):');
await click('手机密码登录'); await sleep(800);
T('标签变为「手机密码登录」', await js(`document.querySelector('.lg-label')?.textContent==='手机密码登录'`));
T('出现密码框(带眼睛图标)', await js(`!!document.querySelector('.lg-eye-btn')`));
T('底部有「忘记密码」', await js(`[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='忘记密码')`));

console.log('切到状态3(更改密码):');
await click('忘记密码'); await sleep(800);
T('标签变为「更改密码」', await js(`document.querySelector('.lg-label')?.textContent==='更改密码'`));
T('三个输入框', await js(`document.querySelectorAll('.lg-input-wrap').length===3`));
T('有「返回登录」', await js(`!!document.querySelector('.lg-link')`));
T('无协议区(设计稿要求)', await js(`!document.querySelector('.lg-agreement')`));

console.log('返回状态1:');
await click('返回登录'); await sleep(800);
T('回到「手机密码登录」', await js(`document.querySelector('.lg-label')?.textContent==='手机密码登录'`));
T('协议区恢复', await js(`!!document.querySelector('.lg-agreement')`));

console.log('\n完整注册+设置密码流程:');
await send('Page.navigate',{url:'http://localhost:3000/login'}); await sleep(3000);
const phone='13900'+String(Date.now()).slice(-6);
await js(`(()=>{const i=document.querySelector('.lg-input-wrap input');const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,${JSON.stringify(phone)});i.dispatchEvent(new Event('input',{bubbles:true}));return i.value})()`);
await sleep(300);
await click('获取验证码'); await sleep(1200);
const code=await js(`document.querySelector('.lg-code-hint')?.textContent.match(/(\\d{6})$/)?.[1]||''`);
T('获取到验证码 '+code, !!code);
if(code){
  await js(`(()=>{const i=document.querySelectorAll('.lg-input-wrap input')[1];const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,${JSON.stringify(code)});i.dispatchEvent(new Event('input',{bubbles:true}));return i.value})()`);
  await sleep(300);
  await click('登录/注册'); await sleep(2500);
  const url=await js(`location.pathname`);
  T('登录成功跳首页 ('+url+')', url==='/');
  const hasModal=await js(`!!document.querySelector('.pw-modal')`);
  T('弹出「设置登录密码」弹窗', hasModal);
}
console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(0);
