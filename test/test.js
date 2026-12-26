// node test/test.js   (baut dist/editor.html und prüft Editor und Player)
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const { pathToFileURL } = require('url');
const { browser, sleep } = require('./browser.js');
const { build } = require('../build.js');

/* Ordner-Zugriff im Speicher: der echte Ordnerdialog lässt sich nicht fernsteuern */
const FAKE_DIR = `window.fakeDir = () => {
  const files = new Map(), dirs = new Map();
  const missing = () => { throw new DOMException('fehlt', 'NotFoundError') };
  return {
    files, dirs,
    async getFileHandle(n, o) {
      if (!files.has(n)) { if (!o?.create) missing(); files.set(n, new Blob([])) }
      return { getFile: async () => files.get(n),
        createWritable: async () => { let c; return { write: async x => c = x, close: async () => files.set(n, new Blob([c])) } } };
    },
    async getDirectoryHandle(n, o) { if (!dirs.has(n)) { if (!o?.create) missing(); dirs.set(n, fakeDir()) } return dirs.get(n) },
    async *keys() { yield* [...files.keys(), ...dirs.keys()] },
    async removeEntry(n) { files.delete(n) || dirs.delete(n) || missing() },
  };
};
window.dump = async (d, p = '') => {
  let out = [];
  for (const [n, f] of d.files) out.push([p + n, await new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result.split(',')[1] || ''); x.readAsDataURL(f) })]);
  for (const [n, s] of d.dirs) out = out.concat(await dump(s, p + n + '/'));
  return out;
};`;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpMIQAAAABJRU5ErkJggg==';

(async () => {
  const editor = build(), work = fs.mkdtempSync(path.join(os.tmpdir(), 'quizt-'));
  const b = await browser();
  const js = async expr => {
    const r = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const load = async file => { await b.send('Page.navigate', { url: pathToFileURL(file).href }); await sleep(1200); };
  const fresh = async () => {
    await load(editor);
    await js(`document.getElementById('help')?.close(); (async()=>{for(const x of await backups()) await backupDelete(x.data.id); localStorage.clear(); dirty=false})()`);
    await load(editor); await js(`document.getElementById('help')?.close()`);
    await js(FAKE_DIR);
  };
  const write = (name, content) => { const f = path.join(work, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); return f; };
  const startGame = async file => { await load(file); await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`); };
  const openCell = async id => { await js(`document.getElementById('${id}').click()`); await sleep(1100); };
  /* ein kleines Quiz mit Bild in Feld 0/0 */
  const sample = `MEDIA.clear(); data=emptyQuiz(5,5); data.title='Test <1>'; data.rows[0].cells[0]={q:toModel('<p>Team 1</p><p>val = -val; value="Reset"</p><img src="${PNG}">'),a:'<p>Antwort</p>'}; changed()`;

  let fails = 0;
  const test = async (name, fn) => {
    try { b.errors.length = 0; await fresh(); await fn(); assert.deepStrictEqual(b.errors, [], 'Skriptfehler'); console.log('ok     ', name); }
    catch (e) { fails++; console.log('FEHLER ', name, '-', e.message.split('\n').slice(0, 3).join(' ')); }
  };

  await test('Medien stehen im Quiz als Verweis, nicht als Daten', async () => {
    await js(sample);
    assert.match(await js('data.rows[0].cells[0].q'), /src="media\/[0-9a-f]{16}-\d+\.png"/);
    await js(`openCell(0,0); document.getElementById('ok').click()`);
    assert.match(await js('data.rows[0].cells[0].q'), /src="media\//);
  });

  await test('eine Datei: speichern und wieder öffnen ergibt dasselbe Quiz', async () => {
    await js(sample);
    assert.strictEqual(await js(`const before=snap(), h=fileHTML(data); MEDIA.clear(); JSON.stringify(parseFile(h))===JSON.stringify(checkQuiz(JSON.parse(before))) && MEDIA.size`), 1);
  });

  await test('eine Datei: Quiz läuft, Bild lädt, Texte bleiben, nichts geht ins Netz', async () => {
    await js(sample);
    const file = write('einzeln/quiz.html', await js('fileHTML(data)'));
    b.requests.clear();
    await startGame(file); await openCell('cell-0-0');
    assert.strictEqual(await js('document.title'), 'Test <1>');
    assert.match(await js(`document.querySelector('#question-modal .answer').innerHTML`), /<p>Team 1<\/p><p>val = -val; value="Reset"<\/p>/);
    assert.strictEqual(await js(`document.querySelector('#question-modal img').naturalWidth`), 1);
    assert.deepStrictEqual([...b.requests], []);
  });

  await test('Ordner: schreiben, lesen, unbenutzte Medien löschen, Quiz läuft', async () => {
    await js(sample);
    const files = await js(`(async()=>{window.d=fakeDir(); await writeFolder(d,data); return (await dump(d))})()`);
    assert.deepStrictEqual(files.map(f => f[0].replace(/media\/.+/, 'media/*')).sort(), ['media/*', 'player.js', 'quiz.js', 'start.html']);
    assert.strictEqual(await js(`(async()=>{const a=snap(); MEDIA.clear(); const q=await readFolder(d); return JSON.stringify(q)===JSON.stringify(checkQuiz(JSON.parse(a))) && MEDIA.size})()`), 1);
    for (const [n, c] of files) write('ordner/' + n, Buffer.from(c, 'base64'));
    assert.strictEqual(await js(`(async()=>{data.rows[0].cells[0].q='<p>ohne Bild</p>'; await writeFolder(d,data); return d.dirs.get('media').files.size})()`), 0);
    await startGame(path.join(work, 'ordner/start.html')); await openCell('cell-0-0');
    assert.strictEqual(await js(`document.querySelector('#question-modal img').naturalWidth`), 1);
    assert.strictEqual(await js(`!!document.getElementById('hint')`), false);
  });

  await test('Ordner mit fremdem Inhalt bekommt einen Unterordner', async () => {
    assert.deepStrictEqual(await js(`(async()=>{const d=fakeDir(); await d.getFileHandle('wichtig.txt',{create:true}); const s=await quizFolder(d,'Mein_Quiz'); return [s!==d,[...d.dirs.keys()]]})()`), [true, ['Mein_Quiz']]);
  });

  await test('Speichern, Zweitfenster-Schutz und Sicherung', async () => {
    await js(`window.platte=null; window.showSaveFilePicker=async()=>({getFile:async()=>new Blob([platte]),createWritable:async()=>({write:async x=>platte=x,close:async()=>{}})})`);
    await js(sample);
    await js(`window.p=save(false); setTimeout(()=>document.querySelector('#choose button[value=file]').click(),100); p`);
    assert.deepStrictEqual(await js(`[dirty, parseFile(platte).title, (await backups()).length]`.replace('[', '(async()=>[') + ')()'), [false, 'Test <1>', 0]);
  });

  await test('Sicherung mit großen Medien wird nach Neuladen angeboten', async () => {
    await js(`data.rows[0].cells[0].q=toModel('<audio src="data:audio/wav;base64,'+'A'.repeat(8e6)+'"></audio>'); data.title='groß'; changed()`);
    await sleep(800);
    await js('dirty=false'); await load(editor); await sleep(800);
    assert.deepStrictEqual(await js(`[data.title, [...MEDIA.values()].some(u=>u.length>8e6)]`), ['groß', true]);
  });

  await test('fremde Skripte werden beim Öffnen entfernt, unbekanntes Format abgelehnt', async () => {
    await js(sample);
    const r = await js(`data.rows[0].cells[0].q='<img src="x" onerror="alert(1)"><script>alert(2)<\\/script><a href="java\\tscript:alert(3)">l</a><p style="color:red">ok</p>';
      parseFile(fileHTML(data)).rows[0].cells[0].q`);
    assert.strictEqual(r, '<img src="x"><a>l</a><p style="color:red">ok</p>');
    assert.match(await js(`try{checkQuiz({format:99});'angenommen'}catch(e){e.message}`), /Format/);
  });

  await test('feste Überraschungen: nur platzierte, bleiben nach Neuladen', async () => {
    await js(`data.x={steal:500,robin:300,rest:false}; data.rows[0].cells[0].x='dbl'; data.rows[0].cells[1].x='dbl'`);
    const file = write('fest/quiz.html', await js('fileHTML(data)'));
    const where = () => js(`[...document.querySelectorAll('.grid-cell[data-x]')].map(c=>c.id+' '+c.getAttribute('data-x')+(c.hasAttribute('data-xused')?' benutzt':''))`);
    await startGame(file);
    assert.deepStrictEqual(await where(), ['cell-0-0 dbl', 'cell-0-1 dbl']);
    await openCell('cell-0-0');
    assert.match(await js(`document.getElementById('x-gate').innerText`), /Doppelte Punkte/);
    await js(`document.querySelector('#teams .plus').click()`); await sleep(300);
    await startGame(file);
    assert.deepStrictEqual(await where(), ['cell-0-0 dbl benutzt', 'cell-0-1 dbl']);
    assert.strictEqual(await js(`document.querySelector('#teams .points').textContent`), '200');
  });

  await test('Rest wird zufällig verteilt, Vorschau zeigt das Spiel', async () => {
    await js(`data.rows[1].cells[1].x='steal'; document.getElementById('preview').click()`); await sleep(1500);
    await js(`(()=>{const d=document.querySelector('#pv iframe').contentDocument; d.getElementById('submit').click()})()`); await sleep(1200);
    const v = await js(`[...document.querySelector('#pv iframe').contentDocument.querySelectorAll('.grid-cell[data-x]')].map(c=>c.id+' '+c.getAttribute('data-x'))`);
    assert.deepStrictEqual(v.map(x => x.split(' ')[1]).sort(), ['dbl', 'duel', 'robin', 'steal']);
    assert(v.includes('cell-1-1 steal'), v.join());
  });

  await test('Speichern: fehlende Medien bleiben, leere Dateien werden neu geschrieben', async () => {
    await js(sample);
    assert.deepStrictEqual(await js(`(async()=>{const d=fakeDir(); await writeFolder(d,data); const m=d.dirs.get('media'), n=[...m.files.keys()][0];
      m.files.set(n,new Blob([])); await writeFolder(d,data); const repaired=m.files.get(n).size>0;
      MEDIA.clear(); await writeFolder(d,data); return [repaired, m.files.has(n)]})()`), [true, true]);
  });

  await test('"Neues Quiz" während des Speicherns: altes Ziel wird nicht übernommen', async () => {
    await js(sample);
    await js(`let release; const gate=new Promise(r=>release=r);
      target={kind:'file',handle:{getFile:async()=>new Blob(['']),createWritable:async()=>({write:async()=>{},close:()=>gate})}};
      (async()=>{const p=save(false); await new Promise(r=>setTimeout(r,100)); dirty=false; $('newQuiz').click(); release(); await p})()`);
    assert.deepStrictEqual(await js('[target, data.title]'), [null, '']);
  });

  await test('manipulierte Quizdatei führt keinen Code aus', async () => {
    await js(sample);
    assert.strictEqual(await js(`const e=document.createElement('div'); e.innerHTML=clean_html('<noscript><!--</noscript><img src=x onerror=alert(1)>--></noscript>'); e.querySelectorAll('[onerror]').length`), 0);
    const n = '0123456789abcdef-1.png';
    const file = write('boese/quiz.html', await js(`data.rows[0].cells[0].q='<img src="media/${n}">'; MEDIA.set('${n}','data:,"><b id=boese>x</b>'); fileHTML(data)`));
    await startGame(file);
    assert.strictEqual(await js(`!!document.getElementById('boese')`), false);
  });

  await b.close();
  fs.rmSync(work, { recursive: true, force: true });
  console.log(fails ? fails + ' Test(s) fehlgeschlagen' : 'alle Tests ok');
  process.exitCode = fails ? 1 : 0;
})();
