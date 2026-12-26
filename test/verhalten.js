// Vergleicht das Verhalten zweier Editor-Dateien in Edge (headless), ohne Zusatzpakete (Node >= 22).
//   node test/verhalten.js original/Quiz_Editor.html Quiz_Editor.html
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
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

async function run(file) {
  const b = await browser(), obs = [];
  const work = path.join(os.tmpdir(), 'quiztest-seite'); fs.mkdirSync(work, { recursive: true });
  const js = async expr => {
    const r = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(expr + ' -> ' + r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  const load = async f => { await b.send('Page.navigate', { url: pathToFileURL(f).href }); await sleep(1500); };
  const click = async (sel, wait = 400) => { await js(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(wait); };
  const key = async (k, code, vk, mod = 0, wait = 500) => {
    const p = { key: k, code, windowsVirtualKeyCode: vk, modifiers: mod };
    await b.send('Input.dispatchKeyEvent', { type: 'keyDown', ...p, text: !mod && k.length === 1 ? k : k === 'Enter' ? '\r' : undefined });
    await b.send('Input.dispatchKeyEvent', { type: 'keyUp', ...p }); await sleep(wait);
  };
  const space = () => key(' ', 'Space', 32, 0, 900), esc = () => key('Escape', 'Escape', 27, 0, 900);
  const see = async (name, extra = 'null') => {
    const state = await js(`({text:document.body.innerText, focus:(document.activeElement.id||document.activeElement.className),
      cells:[...document.querySelectorAll('.grid-cell')].map(c=>c.className+'|'+c.getAttribute('aria-label')),
      teams:[...document.querySelectorAll('#teams .team')].map(t=>t.style.display+'|'+t.innerText),
      store:Object.keys(localStorage).sort().map(k=>k.startsWith('quizeditor')?'editor-backup':/^x2?-/.test(k)?'x '+Object.entries(JSON.parse(localStorage[k])).map(([a,v])=>a.startsWith('cell-')?a+' '+v[0]+' '+v[1]:v[0]+' '+a+' '+v[1]).sort():k+'='+localStorage[k]), extra:(${extra})})`);
    obs.push({ name, state });
  };

  // ---------- Editor ----------
  const editor = path.join(work, 'editor.html'); fs.copyFileSync(file, editor);
  await load(editor);
  await see('editor-anleitung');
  await click('#help button'); await see('editor-start');
  const dataJs = `JSON.stringify({t:data.title,c:data.cats,r:data.rows,tie:data.tie,x:data.x})`;
  for (const s of ['#addRow', '#addCol', '#undo', '#redo']) { await click(s); await see('editor' + s, dataJs); }
  await js(`swapRow(0,1); moveCol(0,1); $('title').value='Testquiz'; $('title').onchange({target:$('title')})`); await see('editor-verschoben', dataJs);
  await click('#undo'); await click('#undo'); await click('#undo'); await click('#undo'); await click('#undo');
  await js(`openCell(1,1)`); await sleep(800); await see('editor-fragefenster');
  await js(`eds[0].ed.innerHTML='<p>Neue Frage 30 Sekunden</p>'; eds[1].ed.innerHTML='<p>Antwort</p>'; $('fAll').checked=true`);
  await click('#ok'); await see('editor-uebernommen', dataJs);
  await click('#undo');
  await click('#tiebtn'); await see('editor-stichfrage');
  await js(`const f=document.querySelector('#tq form'); f.elements.q.value='Wie viel?'; f.elements.a.value='42'; f.requestSubmit()`);
  await click('#xbtn'); await see('editor-ueberraschungen');
  await js(`document.querySelector('#xd form').requestSubmit()`); await sleep(300);
  await see('editor-export', `({gespeichert:JSON.parse(editorHTML().match(/id="data">([\\s\\S]*?)<\\/script>/)[1]).title,
    raster:new DOMParser().parseFromString(quizHTML(),'text/html').querySelector('.grid').innerText})`);
  await click('#preview', 2000); await see('editor-vorschau'); await click('#pvClose');
  await click('#finish', 1500); await see('editor-fertig');

  // ---------- Spiel (Demo-Quiz mit eigener Stichfrage) ----------
  await load(editor); await js(`localStorage.clear()`); await load(editor);
  const game = path.join(work, 'spiel.html');
  fs.writeFileSync(game, await js(`data.tie={q:'Wie viel?',a:'42'}; quizHTML()`));
  await js(`localStorage.clear(); dirty=false`);
  await load(game); await see('menue');
  await click('#submit', 1200); await see('ueberraschungs-intro');
  await click('#x-intro'); await see('brett');
  await js(`document.querySelector('#cell-0-0').focus()`);
  for (const [k, vk] of [['ArrowRight', 39], ['ArrowDown', 40], ['ArrowLeft', 37], ['ArrowUp', 38]]) { await key(k, k, vk); await see('pfeil-' + k); }
  await click('#qm-open', 800);
  const qm = `document.getElementById('qm-frame').contentDocument.getElementById('root').innerText`;
  await see('quizmaster', qm);
  const n = await js(`document.querySelectorAll('.grid-row-questions .grid-cell').length`);
  for (let i = 0; i < n; i++) {
    const cell = `document.querySelectorAll('.grid-row-questions .grid-cell')[${i}]`;
    if (await js(`${cell}.querySelector('.cell').classList.contains('inert')`)) continue;
    await js(`(document.getElementById('dbl-msg')||{remove(){}}).remove()`);
    await js(`${cell}.click()`); await sleep(1100);
    for (let g = 0; g < 2 && await js(`!!document.getElementById('x-gate')`); g++) { await see(`feld${i}-tafel${g}`); await space(); }
    await see(`feld${i}-frage`, qm);
    await space(); await sleep(400); await see(`feld${i}-loesung`, `[...document.querySelectorAll('#question-modal audio')].map(a=>a.playbackRate)`);
    if (i % 3 !== 2) { await js(`document.querySelectorAll('#teams .team')[${i % 3}].querySelector('.${i % 5 === 0 ? 'minus' : 'plus'}').click()`); await sleep(200); }
    await esc(); await see(`feld${i}-zu`, qm);
    if (i === 6) {
      await load(game); await see('neu-geladen'); await click('#submit', 1200); await see('wiederhergestellt');
      await click('#qm-open', 800);
    }
  }
  const inQm = async sel => { await js(`document.getElementById('qm-frame').contentDocument.querySelector('${sel}').click()`); await sleep(800); };
  await inQm('[data-a=undo]'); await see('punkte-zurueck', qm);
  await inQm('[data-a=xshow]'); await see('ueberraschungen-zeigen'); await click('#x-intro');
  await js(`const t=document.querySelectorAll('#teams .points'); t[0].textContent='500'; t[1].textContent='500'; t[2].textContent='100'`); await sleep(800);
  await inQm('[data-a=tie]'); await see('stichfrage', qm);
  await inQm('[data-a=tclose]');
  await inQm('[data-a=win]'); await sleep(7000); await see('siegerehrung'); await click('#x-win button');
  await js(`document.getElementById('qm-frame').remove()`);
  await key('2', 'Digit2', 50); await see('spieler2-markiert');
  await key('ArrowUp', 'ArrowUp', 38); await see('spieler2-plus'); await esc();
  await click('.menu-picker', 900); await see('menue-im-spiel');
  await click('#submit', 900); await see('weiterspielen');
  await click('.menu-picker', 900); await click('#re-init', 1500); await see('neu-gestartet');
  await click('#x-intro'); await click('#rnd-btn', 9000); await see('zufall');
  await click('.menu-picker', 900);
  await js(`document.querySelector('#team-chooser').value='more'; window.prompt=()=>'12'`); await click('#submit', 900); await see('zwoelf-spieler');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 600, deviceScaleFactor: 1, mobile: false }); await sleep(900); await see('klein');
  await js(`document.querySelector('.grid-row-questions .grid-cell:not(.inert)').click()`); await sleep(1100); await see('klein-frage');

  const requests = [...b.requests].sort(), errors = b.errors;
  await b.close();
  return { obs, requests, errors };
}

if (require.main !== module) module.exports = { browser }; else (async () => {
  const [a, z] = process.argv.slice(2);
  if (!z) return console.log('node test/verhalten.js <alt.html> <neu.html>');
  const alt = await run(a), neu = await run(z);
  const out = path.join(os.tmpdir(), 'quiztest-unterschiede');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
  let diff = 0;
  for (let i = 0; i < Math.max(alt.obs.length, neu.obs.length); i++) {
    const x = alt.obs[i], y = neu.obs[i];
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    diff++;
    const name = (x || y).name;
    console.log('ANDERS', name, !x || !y ? '(Schritt fehlt)' : '');
    fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ alt: x?.state, neu: y?.state }, null, 1));
  }
  console.log(`${neu.obs.length} Schritte verglichen, ${diff} Unterschiede`);
  console.log('Fehler alt:', [...new Set(alt.errors)], '\nFehler neu:', [...new Set(neu.errors)]);
  console.log('Netzwerk alt:', alt.requests, '\nNetzwerk neu:', neu.requests);
  if (diff) console.log('Details:', out);
  process.exitCode = diff || JSON.stringify(alt.errors) !== JSON.stringify(neu.errors) ? 1 : 0;
})();
