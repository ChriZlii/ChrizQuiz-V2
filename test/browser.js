// Edge (headless) über das DevTools-Protokoll steuern, ohne Zusatzpakete (Node >= 22)
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// gleicher Zufall, keine Animationen, Quizmaster-Fenster als iframe
const INIT = `
let s=1; Math.random=()=>(s=(s*16807)%2147483647)/2147483647;
window.open=(u,n)=>{ if(n!=='quizmaster') return {closed:false};
  let f=document.getElementById('qm-frame');
  if(!f){f=document.createElement('iframe');f.id='qm-frame';f.style.cssText='position:fixed;left:-3000px;width:1000px;height:750px';document.body.appendChild(f)}
  return f.contentWindow};
addEventListener('DOMContentLoaded',()=>{const c=document.createElement('style');
  c.textContent='*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}#qm-timer,.x-conf{visibility:hidden!important}';
  document.head.appendChild(c)});
`;

async function browser() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiztest-'));
  const proc = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run',
    '--host-resolver-rules=MAP * ~NOTFOUND', '--hide-scrollbars', '--mute-audio', '--disable-gpu', '--allow-file-access-from-files', 'about:blank']);
  const portFile = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const open = new Map(), requests = new Set(), errors = [];
  const send = (method, params = {}) => new Promise((ok, no) => { open.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const p = open.get(m.id); open.delete(m.id); return m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true });
    if (m.method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(m.params.request.url)) requests.add(m.params.request.url);
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
  };
  for (const d of ['Page', 'Runtime', 'Network']) await send(d + '.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  return { send, requests, errors, close: async () => { ws.close(); proc.kill(); await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} } };
}

module.exports = { browser, sleep };
