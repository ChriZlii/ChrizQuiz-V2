// node test/test.js                 alle Tests, parallel (vor einem Push)
// node test/test.js Auswahl Timer   nur Tests, deren Name eines der Wörter enthält
// Baut vorher dist/editor.html.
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

const woerter = process.argv.slice(2).map(w => w.toLowerCase()), teil = process.env.TEIL?.split('/').map(Number);

// ohne Auswahl: einmal bauen, dann in mehreren Prozessen mit je eigenem Browser testen
function parallel(n) {
  build();
  let fehler = 0;
  Promise.all(Array.from({ length: n }, (_, i) => new Promise(fertig => {
    const p = require('child_process').spawn(process.execPath, [__filename], { env: { ...process.env, TEIL: i + '/' + n } });
    for (const s of [p.stdout, p.stderr]) require('readline').createInterface({ input: s }).on('line', z => console.log(z));
    p.on('close', code => { if (code) fehler++; fertig(); });
  }))).then(() => { console.log(fehler ? 'Tests fehlgeschlagen' : 'alle Tests ok'); process.exitCode = fehler ? 1 : 0; });
}

(async () => {
  if (!woerter.length && !teil) return parallel(+process.env.TEILE || 4);
  const editor = teil ? path.join(__dirname, '../dist/editor.html') : build(), work = fs.mkdtempSync(path.join(os.tmpdir(), 'quizt-'));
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

  let fails = 0, nr = 0, gelaufen = 0;
  const test = async (name, fn) => {
    const i = nr++;
    if (teil ? i % teil[1] !== teil[0] : !woerter.some(w => name.toLowerCase().includes(w))) return;
    gelaufen++;
    try { b.errors.length = 0; await fresh(); await fn(); assert.deepStrictEqual(b.errors, [], 'Skriptfehler '+b.errors.join(' / ')); console.log('ok     ', name); }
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

  await test('Ordner ohne media-Unterordner lässt sich trotzdem öffnen', async () => {
    assert.strictEqual(await js(`(async()=>{window.alert=()=>{}; const d=fakeDir(); await writeFolder(d,data); d.dirs.delete('media');
      data.rows[0].cells[0].q='<img src="media/0123456789abcdef-1.png">'; const h=await d.getFileHandle('quiz.js'), w=await h.createWritable(); await w.write('window.QUIZ='+JSON.stringify(data)+';'); await w.close();
      return (await readFolder(d)).rows.length})()`), 5);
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

  /* Tastendruck wie vom Benutzer */
  const key = async (k, vk, code = k) => { for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }); await sleep(600); };
  /* ein kleines 3x2-Quiz ohne Überraschungen als Spieldatei */
  const plain = async name => write(name, await js(`data=emptyQuiz(3,2); data.title='Spieltest'; data.cats=['Erde','Luft','Feuer']; data.x={steal:500,robin:300,rest:false};
    data.rows.forEach((r,i)=>r.cells.forEach((c,j)=>{c.q='<p>Frage '+i+j+'</p>';c.a='<p>Antwort '+i+j+'</p>'})); fileHTML(data)`));
  const state = () => js(`({open:!!modal.is_open, title:modal.is_open?document.getElementById('question-title').textContent:'',
    answer:modal.is_open&&getComputedStyle(document.querySelector('#question-modal .question')).display!=='none',
    teams:[...document.querySelectorAll('#teams .team')].filter(t=>t.style.display!=='none').map(t=>t.querySelector('.points').textContent),
    done:[...document.querySelectorAll('.grid-cell.inert')].map(c=>c.id), focus:document.activeElement.id})`);

  await test('Spiel: Frage, Lösung, Punkte, Schließen, Neuladen, Neu starten', async () => {
    const file = await plain('spiel/a.html');
    await startGame(file); await openCell('cell-0-1');
    let s = await state();
    assert.deepStrictEqual([s.open, s.answer, s.title.replace(/\s+/g, ' ')], [true, false, 'Luft für 100']);
    await key(' ', 32, 'Space'); assert.strictEqual((await state()).answer, true);
    await js(`document.querySelectorAll('#teams .plus')[0].click(); document.querySelectorAll('#teams .minus')[1].click()`); await sleep(300);
    await key('Escape', 27); s = await state();
    assert.deepStrictEqual([s.open, s.teams, s.done], [false, ['100', '-50', '0'], ['cell-0-1']]);
    await load(file); await sleep(300);
    assert.strictEqual(await js(`document.getElementById('submit').value`), 'Weiterspielen');
    await js(`document.getElementById('submit').click()`); await sleep(900); s = await state();
    assert.deepStrictEqual([s.teams, s.done], [['100', '-50', '0'], ['cell-0-1']]);
    await js(`document.querySelector('.menu-picker').click()`); await sleep(700);
    await js(`document.getElementById('re-init').click()`); await sleep(900); s = await state();
    assert.deepStrictEqual([s.teams, s.done], [['0', '0', '0'], []]);
  });

  await test('Spiel: alle Texte und Meldungen auf Deutsch', async () => {
    await load(await plain('spiel/de.html'));
    await js(`window.said=[]; window.alert=m=>said.push(m); window.confirm=m=>{said.push(m);return false}; window.prompt=m=>{said.push(m);return '12'};
      const c=document.getElementById('team-chooser'); c.value='more'; document.getElementById('submit').click()`); await sleep(900);
    await js(`document.getElementById('x-intro')?.click()`); await openCell('cell-0-1'); await key(' ', 32, 'Space');
    await js(`document.querySelector('#teams .points').textContent='x'; document.querySelector('#teams .plus').click()`);
    await key('a', 65, 'KeyA');
    await js(`document.getElementById('re-init').click()`);
    const texts = await js(`[...said, ...[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')),
      document.getElementById('question-title').textContent, document.getElementById('options').textContent, document.getElementById('teams').textContent]`);
    const english = texts.join(' | ').match(/\b(for|No|Press|Select|menu option|Enter|screen|Answered|Close|prompt|Reveal|answer|Add|Subtract|points|Game|Board|Menu|teams?|the|you|is (on|off)|Error)\b/g);
    assert.strictEqual(english, null, texts.join(' | '));
  });

  await test('Spiel: Bedienung nur mit der Tastatur', async () => {
    await startGame(await plain('spiel/b.html'));
    await js(`document.getElementById('cell-0-0').focus()`);
    await key('ArrowRight', 39); await key('ArrowDown', 40);
    assert.strictEqual((await state()).focus, 'cell-1-1');
    await key('Enter', 13); assert.strictEqual((await state()).open, true);
    await key('Escape', 27);
    await key('2', 50, 'Digit2'); await key('ArrowUp', 38);
    assert.deepStrictEqual((await state()).teams, ['0', '100', '0']);
  });

  /* Spielabend: Überraschungen, Timer, Stichfrage, Siegerehrung, Quizmaster-Fenster */
  const party = async (extra = '') => {
    await fresh();
    const file = write('spiel/party.html', await js(`data=emptyQuiz(5,3); data.title='Party'; data.cats=['A','B','C','D','E']; data.x={steal:500,robin:300,rest:false};
      data.rows.forEach((r,i)=>r.cells.forEach((c,j)=>{c.q='<p>Frage '+i+j+'</p>';c.a='<p>Antwort '+i+j+'</p>'}));
      ['steal','robin','duel','dbl'].forEach((k,j)=>data.rows[0].cells[j].x=k);
      data.rows[1].cells[0].ann=true; data.rows[1].cells[0].q='<p>Schnell, 2 Sekunden</p>'; data.rows[1].cells[1].q='<p>9 Sekunden</p>'; ${extra} fileHTML(data)`));
    await load(file); await js('localStorage.clear()'); await startGame(file);
    await js(`document.getElementById('qm-open').click()`); await sleep(500);
  };
  const QM = `document.getElementById('qm-frame').contentDocument`;
  const qm = async sel => { await js(`${QM}.querySelector('${sel}').click()`); await sleep(500); };
  const points = async () => (await state()).teams;
  const setPoints = list => js(`${JSON.stringify(list)}.forEach((v,i)=>document.querySelectorAll('#teams .points')[i].textContent=v)`);
  const gateText = () => js(`document.getElementById('x-gate')?.textContent || ''`);
  const closeGate = async () => { await key(' ', 32, 'Space'); await sleep(300); };
  const timer = () => js(`document.getElementById('qm-timer').textContent`);

  await test('Überraschungen: Robin Hood, Klauen, Doppelte Punkte, Duell', async () => {
    await party(); await setPoints([900, 0, 100]);
    await openCell('cell-0-1'); assert.match(await gateText(), /Robin Hood.*Spieler 1 gibt Spieler 2 300 Punkte/);
    assert.deepStrictEqual(await points(), ['600', '300', '100']);
    await closeGate(); assert.strictEqual(await gateText(), ''); await key('Escape', 27);
    await openCell('cell-0-0'); assert.match(await gateText(), /500 Punkte klauen/); await closeGate(); await sleep(400);
    await qm('[data-a=steal][data-i="1"]'); await qm('[data-a=steal][data-i="0"]');
    assert.deepStrictEqual(await points(), ['100', '800', '100']);
    await key('Escape', 27); await openCell('cell-0-3'); assert.match(await gateText(), /Doppelte Punkte/); await closeGate();
    await js(`document.querySelector('#teams .plus').click()`); assert.strictEqual((await points())[0], '300');
    await key('Escape', 27); await openCell('cell-0-2'); assert.match(await gateText(), /Duell/);
  });

  await test('Timer: Tafel vor der Frage, Ablauf, Stoppen mit T', async () => {
    await party();
    await openCell('cell-1-0'); assert.match(await gateText(), /Du hast 2 Sekunden Zeit/); await sleep(1300); assert.strictEqual((await timer()).trim(), '2'); /* steht, solange die Tafel da ist; ▶ ist ein Symbol */
    await closeGate(); await sleep(2600); assert.strictEqual(await timer(), 'Zeit um!');
    await key('Escape', 27); await openCell('cell-1-1'); await key('t', 84, 'KeyT'); const stopped = await timer(); await sleep(1500); assert.strictEqual(await timer(), stopped);
  });

  await test('Quizmaster-Fenster: Lösung sehen, aufdecken, Punkte geben', async () => {
    await party(); await openCell('cell-2-0'); await sleep(400);
    assert.match(await js(`${QM}.getElementById('now').textContent`), /A für 300.*Frage 20.*Antwort 20/);
    await qm('[data-a=reveal]'); assert.strictEqual((await state()).answer, true);
    await qm('.teams [data-a=plus][data-i="2"]'); assert.deepStrictEqual(await points(), ['0', '0', '300']);
    await qm('[data-a=close]'); assert.strictEqual((await state()).open, false);
  });

  await test('Doppelte Punkte: Anzahl aus dem Quiz, Schalter im Quizmaster-Fenster bleibt nach Neuladen', async () => {
    await party('data.dbl=2;');
    const inert = (...ids) => js(`document.querySelectorAll('.grid-row-questions .grid-cell').forEach(c=>c.classList.toggle('inert', !${JSON.stringify(ids)}.includes(c.id)))`);
    const panel = async () => { await sleep(500); return js(`${QM}.getElementById('dbl').textContent`); };
    const doubled = async () => /DOPPELT/.test((await state()).title);
    await inert('cell-2-0', 'cell-2-1', 'cell-2-2');
    assert.match(await panel(), /Beginnen nach 1 weiteren Frage\./);
    await openCell('cell-2-0'); assert.strictEqual(await doubled(), false); await key('Escape', 27);
    await inert('cell-2-0', 'cell-2-1'); assert.match(await panel(), /Gelten jetzt/);
    await openCell('cell-2-0'); assert.strictEqual(await doubled(), true); await key('Escape', 27);
    await qm('[data-a=dbloff]'); assert.match(await panel(), /Abgeschaltet/);
    await openCell('cell-2-0'); assert.strictEqual(await doubled(), false);
    await qm('[data-a=dblon]'); assert.strictEqual(await doubled(), true); assert.match(await panel(), /Diese Frage zählt doppelt/);
    await qm('.teams [data-a=plus][data-i="0"]'); assert.strictEqual((await points())[0], '600');
    await key('Escape', 27); await qm('[data-a=dbloff]');
    await load(path.join(work, 'spiel/party.html')); await js(`document.getElementById('submit').click()`); await sleep(900);
    await openCell('cell-2-1'); assert.strictEqual(await doubled(), false); /* die Automatik würde hier verdoppeln */
  });

  await test('Doppelte Punkte: Anzahl wird im Editor eingestellt und mitgespeichert', async () => {
    await fresh();
    const r = await js(`(()=>{const i=document.getElementById('dblN'), set=v=>{i.value=v; i.onchange({target:i}); return parseFile(fileHTML(data)).dbl ?? 'auto'};
      const a=[set('4'), set('0'), set('')]; dirty=false; return a})()`);
    assert.deepStrictEqual(r, [4, 0, 'auto']);
  });

  await test('Übertragung: Punktänderung erscheint groß am Team, Frage öffnet sich aus dem Feld', async () => {
    await party(); await setPoints([900, 0, 100]);
    const deltas = () => js(`[...document.querySelectorAll('.delta')].map(d=>d.textContent)`);
    const anims = () => js(`document.getElementById('question-modal').getAnimations().length`);
    await openCell('cell-0-1'); assert.deepStrictEqual(await deltas(), ['-300', '+300']); await closeGate(); await key('Escape', 27); await sleep(2500);
    assert.deepStrictEqual(await deltas(), []);
    assert.strictEqual(await js(`document.getElementById('cell-2-0').click(); document.getElementById('question-modal').getAnimations().length`), 1);
    await sleep(900); assert.strictEqual(await anims(), 0);
    const r = await js(`(()=>{const t=document.querySelectorAll('#teams .team')[1]; t.querySelector('.plus').click(); t.querySelector('.plus').click();
      const d=document.querySelector('.delta'), a=d.getBoundingClientRect(), b=t.getBoundingClientRect();
      return [document.querySelectorAll('.delta').length, d.textContent, Math.abs(a.x+a.width/2-b.x-b.width/2)<b.width/2, a.bottom<=b.bottom, parseFloat(getComputedStyle(d).fontSize)>=32]})()`);
    assert.deepStrictEqual(r, [1, '+300', true, true, true]);
  });

  await test('Quizmaster: Design des Quiz, Bühne mit festen Plätzen, Punktwerte auf den Knöpfen', async () => {
    await party("data.theme='hell';");
    assert.deepStrictEqual(await js(`[${QM}.documentElement.dataset.theme, ${QM}.defaultView.getComputedStyle(${QM}.body).color]`), ['hell', 'rgb(23, 26, 46)']);
    const knoepfe = () => js(`[...${QM}.querySelector('.team .pm').children].map(e=>e.textContent)`);
    const feld = () => js(`!!${QM}.querySelector('#mid table')`);
    const platz = a => js(`(r=>[r.x,r.y,r.width,r.height].join())(${QM}.querySelector('[data-a=${a}]').getBoundingClientRect())`);
    assert.deepStrictEqual(await knoepfe(), ['+100', '−100']);
    assert.strictEqual(await js(`${QM}.querySelector('td span') && ${QM}.defaultView.getComputedStyle(${QM}.querySelector('td span')).webkitLineClamp`), '2');
    const zurueck = await platz('undo');
    await openCell('cell-2-0'); await sleep(400);
    assert.deepStrictEqual(await knoepfe(), ['+300', '−150']);
    assert.strictEqual(await feld(), false);
    assert.strictEqual(await platz('undo'), zurueck);
    assert.strictEqual(await js(`(()=>{const d=${QM}; return d.querySelector('#mid #haupt [data-a=reveal]').getBoundingClientRect().top>=d.getElementById('now').getBoundingClientRect().bottom})()`), true);
    /* Spielleiste oben, Teams über den Hauptknöpfen, nur die Bühne scrollt, auch über das Neuzeichnen hinweg */
    assert.deepStrictEqual(await js(`(()=>{const d=${QM}, w=d.defaultView, $=q=>d.querySelector(q), r=q=>$(q).getBoundingClientRect(), m=$('#mid'); m.insertAdjacentHTML('beforeend','<div id="hoch" style="height:3000px"></div>'); m.scrollTop=1e5;
      return [m.scrollTop>0, r('#top #dbl').top<20, !!$('#top #ansicht [data-a=zu]'), r('.teams').bottom<=r('#bar').top, r('.teams').top>=r('#mid').bottom, r('#bar').bottom<=w.innerHeight, d.documentElement.scrollHeight<=w.innerHeight,
        !!$('#mid #haupt [data-a=close]'), w.getComputedStyle($('.teams')).gridTemplateColumns.split(' ').length]})()`),
      [true, true, true, true, true, true, true, true, 5]);
    const oben = () => js(`${QM}.getElementById('mid').scrollTop`);
    await js(`{const m=${QM}.getElementById('mid'); m.scrollTop=50}`);
    await qm('.teams [data-a=plus][data-i="0"]'); assert.strictEqual(await oben(), 50);
    await key('Escape', 27); await sleep(500); assert.strictEqual(await oben(), 0); assert.strictEqual(await feld(), true);
    await js(`${QM}.getElementById('mid').scrollTop=50`); await openCell('cell-2-1'); await sleep(400); assert.strictEqual(await oben(), 0);
  });

  await test('Quizmaster: Rahmen zeigt die aufgedeckte Lösung, Einblendungen werden gemeldet', async () => {
    await party();
    await js(`document.getElementById('x-intro')?.click(); document.getElementById('qm-open').click()`); await sleep(500);
    const stand = () => js(`(n=>n&&[n.className,n.querySelector('.stand').textContent])(${QM}.getElementById('now'))`);
    const ein = () => js(`${QM}.querySelector('#mid #ein')?.textContent || ''`);
    assert.strictEqual(await ein(), '');
    await qm('[data-a=xshow]'); assert.match(await ein(), /Überraschungs-Tafel/);
    await qm('#ein button'); assert.deepStrictEqual([await ein(), await js(`!!document.getElementById('x-intro')`)], ['', false]);
    /* Wegklicken darf die Einblendung mit Sperre nie mitnehmen */
    await js(`document.body.insertAdjacentHTML('beforeend','<div id="x-gate" class="x-msg"><div><div>t</div></div></div>'); SHOW.action('msgzu')`);
    assert.strictEqual(await js(`!!document.getElementById('x-gate')`), true);
    await js(`document.getElementById('x-gate').remove()`);
    await openCell('cell-2-0'); await sleep(400);
    assert.match((await stand()).join(), /^,.*noch verdeckt/);
    await qm('[data-a=reveal]'); assert.match((await stand()).join(), /^auf,.*wird im Spielfenster gezeigt/);
  });

  await test('Quizmaster: bei 10 Teams ganzes Feld sichtbar, Doppelklick wirkt einmal', async () => {
    await party();
    await js('localStorage.clear()'); await load(path.join(work, 'spiel/party.html'));
    await js(`{const c=document.getElementById('team-chooser'); c.value='10'; c.dispatchEvent(new Event('change',{bubbles:true}))}`);
    await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`); await js(`document.getElementById('qm-open').click(); document.getElementById('qm-frame').style.cssText='position:fixed;left:-3000px;width:960px;height:1000px'`); await sleep(500);
    assert.deepStrictEqual(await js(`(()=>{const d=${QM}, m=d.getElementById('mid'); return [d.querySelectorAll('.team').length, !!m.querySelector('table'), m.scrollHeight<=m.clientHeight]})()`), [10, true, true]);
    const klick = n => js(`{const d=${QM}; d.querySelector('#haupt button').dispatchEvent(new d.defaultView.MouseEvent('click',{bubbles:true,detail:${n}}))}`).then(() => sleep(500));
    await openCell('cell-2-0'); await sleep(400);
    await klick(2); assert.strictEqual((await state()).answer, false);
    await klick(1); assert.strictEqual((await state()).answer, true);
  });

  await test('Quizmaster: Ton der offenen Frage starten, stoppen, zurücksetzen', async () => {
    const wav = `(()=>{const n=24000,b=new Uint8Array(44+n),v=new DataView(b.buffer),t=(o,s)=>[...s].forEach((c,i)=>b[o+i]=c.charCodeAt(0));
      t(0,'RIFF');v.setUint32(4,36+n,true);t(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);t(36,'data');v.setUint32(40,n,true);b.fill(128,44);
      return 'data:audio/wav;base64,'+btoa(String.fromCharCode(...b))})()`;
    await party(`data.rows[2].cells[0].q='<p>Hör zu</p><audio controls src="'+${wav}+'"></audio>'; data.rows[2].cells[0].a='<audio controls src="'+${wav}+'"></audio>';`);
    const knoepfe = () => js(`[...${QM}.querySelectorAll('[data-a=media]')].map(e=>e.textContent.trim())`);
    const icon = () => js(`${QM}.querySelector('[data-a=media] svg').innerHTML`);
    const spielt = () => js(`[...document.querySelectorAll('#question-modal audio')].map(a=>!a.paused)`);
    await openCell('cell-2-0'); await sleep(400);
    assert.deepStrictEqual(await knoepfe(), ['Ton (Frage)']);
    const start = await icon();
    assert.strictEqual(await js(`${QM}.querySelectorAll('#now audio').length`), 0);
    await js(`document.getElementById('qm-frame').frage=${QM}.getElementById('now')`);
    await key('Shift', 16); await qm('[data-a=media]');
    assert.strictEqual((await spielt()).filter(Boolean).length, 1);
    assert.deepStrictEqual(await knoepfe(), ['Ton (Frage)']);
    assert.notStrictEqual(await icon(), start);
    await qm('[data-a=media]'); assert.deepStrictEqual(await spielt(), [false, false]);
    await qm('[data-a=rewind]'); assert.strictEqual(await js(`document.querySelector('#question-modal audio').currentTime`), 0);
    assert.ok(await js(`document.getElementById('qm-frame').frage===${QM}.getElementById('now')`), 'Frage neu aufgebaut');
    await qm('[data-a=reveal]'); assert.deepStrictEqual(await knoepfe(), ['Ton (Frage)', 'Ton (Lösung)']);
  });

  await test('Quizmaster: dreifache Punkte, Zeit läuft auch mit Cursor im Feld', async () => {
    await party('data.dbl=15;'); await openCell('cell-0-3'); await sleep(400);
    assert.deepStrictEqual(await js(`[...${QM}.querySelector('.team .pm').children].map(e=>e.textContent)`), ['+300', '−100']);
    await key(' ', 32, 'Space'); await key('Escape', 27); await openCell('cell-1-1'); await sleep(400);
    const zeit = () => js(`${QM}.getElementById('tm').textContent`);
    await js(`document.getElementById('qm-frame').frage=${QM}.getElementById('now')`);
    if ((await js(`${QM}.getElementById('tgo').textContent`)).includes('starten')) await qm('[data-a=tstart]');
    assert.ok(await js(`document.getElementById('qm-frame').frage===${QM}.getElementById('now')`), 'Frage neu aufgebaut');
    await js(`${QM}.querySelector('.points').focus()`);
    const vorher = await zeit(); await sleep(2100); assert.notStrictEqual(await zeit(), vorher);
  });

  await test('Leeres Feld öffnet nichts, Frage liegt nie hinter der Überraschungs-Tafel', async () => {
    await party("data.rows[2].cells[1]={q:'',a:''};");
    await openCell('cell-2-1'); assert.strictEqual((await state()).open, false);
    await qm('[data-a=xshow]'); assert.strictEqual(await js(`!!document.getElementById('x-intro')`), true);
    await openCell('cell-2-0');
    assert.deepStrictEqual([(await state()).open, await js(`!!document.getElementById('x-intro')`)], [true, false]);
  });

  await test('Neuladen vor der Punktvergabe: Überraschung und doppelte Punkte bleiben', async () => {
    await party('data.dbl=15; data.x.rest=true; data.rows[0].cells.forEach((c,j)=>{if(j!==3)delete c.x});');
    const werte = () => js('SHOW.state().values');
    const belegung = () => js(`[...document.querySelectorAll('.grid-row-questions .grid-cell')].map(c=>c.getAttribute('data-x')||'')`);
    const vorher = await belegung();
    const neuLaden = async () => { await load(path.join(work, 'spiel/party.html')); await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`); };
    await openCell('cell-0-3'); assert.deepStrictEqual(await werte(), [300, 100]);
    await neuLaden(); assert.deepStrictEqual(await belegung(), vorher);
    assert.strictEqual(await js(`document.getElementById('cell-0-3').hasAttribute('data-xused')`), true);
    await openCell('cell-0-3'); assert.deepStrictEqual(await werte(), [300, 100]);
    await key(' ', 32, 'Space'); await key('Escape', 27);
    await openCell('cell-2-0'); await key(' ', 32, 'Space'); await sleep(400); assert.deepStrictEqual(await werte(), [600, 300]);
    await neuLaden(); await openCell('cell-2-0'); assert.deepStrictEqual(await werte(), [600, 300]);
  });

  await test('Bild aufdecken: nur wenn eingestellt, stufenweise mit W und im Quizmaster, scharf nach der Lösung', async () => {
    const bild = `<p>Wer ist das?</p><img src="${PNG}">`;
    await party(`data.rows[2].cells[0]={q:${JSON.stringify(bild)},a:'<p>x</p>',art:'bild'}; data.rows[2].cells[1]={q:${JSON.stringify(bild)},a:'<p>y</p>'};`);
    const filter = () => js(`getComputedStyle(document.querySelector('#question-modal .answer img')).filter`);
    const radius = async () => parseFloat((await filter()).replace('blur(', '')) || 0;
    await openCell('cell-2-1'); assert.strictEqual(await filter(), 'none'); await key('Escape', 27);
    await openCell('cell-2-0'); const start = await radius(); assert.ok(start > 0);
    assert.strictEqual(await js(`getComputedStyle(${QM}.querySelector('#now .two img')).filter`), 'none');
    await key('w', 87, 'KeyW'); const zwei = await radius(); assert.ok(zwei < start && zwei > 0);
    await qm('[data-a=schaerfer]'); assert.ok(await radius() < zwei);
    await qm('[data-a=unschaerfer]'); assert.strictEqual(await radius(), zwei);
    await load(path.join(work, 'spiel/party.html')); await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`);
    await openCell('cell-2-0'); assert.strictEqual(await radius(), zwei);
    await js(`document.querySelectorAll('#teams .minus')[0].click()`); await sleep(300); await key('w', 87, 'KeyW'); assert.ok(await radius() < zwei);
    await key(' ', 32, 'Space'); assert.strictEqual(await filter(), 'none');
    await key('Escape', 27); await openCell('cell-2-0'); assert.strictEqual(await filter(), 'none');
  });

  await test('Bild aufdecken: im Editor je Frage eingestellt und mitgespeichert', async () => {
    await js(`data=emptyQuiz(2,2); changed(); render(); openCell(0,0); document.getElementById('fArt').value='bild'; eds[0].set('<p>ohne Bild</p>'); eds[1].set('x'); closeCell(true)`);
    assert.deepStrictEqual(await js(`[data.rows[0].cells[0].art, checkQuiz(JSON.parse(JSON.stringify(data))).rows[0].cells[0].art, data.rows[0].cells[1].art||'']`), ['bild', 'bild', '']);
    assert.match(await js(`hints().map(h=>h.text).join('|')`), /Bild zum Aufdecken fehlt/);
    await js(`openCell(0,0)`); assert.strictEqual(await js(`document.getElementById('fArt').value`), 'bild');
    await js(`closeCell(false); openCell(0,1)`); assert.strictEqual(await js(`document.getElementById('fArt').value`), '');
  });

  await test('Hinweisfrage: anfangs keiner, einzeln mit W, Wert sinkt, falsch kostet die Hälfte, kein Timer aus Hinweisen', async () => {
    await party(`data.rows[2].cells[0]={q:'<p>Wer bin ich?</p>',a:'<p>x</p>',art:'hinweise',h:['eins','zwei','90 Minuten','<b>vier']};`);
    const sichtbar = () => js(`document.querySelectorAll('#question-modal .answer .hints li:not([hidden])').length`);
    const werte = () => js('SHOW.state().values');
    await openCell('cell-2-0'); assert.strictEqual(await sichtbar(), 0); assert.deepStrictEqual(await werte(), [300, 150]);
    assert.ok(!await js('SHOW.state().timer'));
    await key('w', 87, 'KeyW'); assert.strictEqual(await sichtbar(), 1); assert.deepStrictEqual(await werte(), [300, 150]);
    await qm('[data-a=schaerfer]'); assert.deepStrictEqual(await werte(), [225, 113]);
    await qm('[data-a=schaerfer]'); await key('w', 87, 'KeyW'); assert.deepStrictEqual(await werte(), [75, 38]);
    await qm('[data-a=unschaerfer]'); assert.strictEqual(await sichtbar(), 3);
    await key(' ', 32, 'Space'); assert.strictEqual(await sichtbar(), 4); assert.deepStrictEqual(await werte(), [150, 75]);
    await key('Escape', 27); await openCell('cell-2-0'); assert.strictEqual(await sichtbar(), 0); assert.deepStrictEqual(await werte(), [300, 150]);
  });

  await test('Hinweisfrage: im Editor eingegeben und mitgespeichert', async () => {
    await js(`data=emptyQuiz(2,2); changed(); render(); openCell(0,0); document.getElementById('fArt').value='hinweise'; document.getElementById('fArt').onchange(); eds[0].set('<p>Wer?</p>'); eds[1].set('x'); document.querySelectorAll('.fH').forEach((e,i)=>e.value=i<3?'H'+i:''); closeCell(true)`);
    assert.deepStrictEqual(await js(`checkQuiz(JSON.parse(JSON.stringify(data))).rows[0].cells[0].h`), ['H0', 'H1', 'H2', '']);
    assert.match(await js(`hints().map(h=>h.text).join('|')`), /Hinweis fehlt/);
    await js(`openCell(0,0)`); assert.strictEqual(await js(`document.querySelectorAll('.fH')[2].value`), 'H2');
    await js(`closeCell(false); openCell(0,1)`); assert.strictEqual(await js(`document.querySelectorAll('.fH')[2].value`), '');
  });

  await test('Auswahlfrage: 50:50 je Team einmal, richtige Antwort grün, kein Timer aus Antworten', async () => {
    await party(`data.rows[2].cells[0]={q:'<p>Wie lange?</p>',a:'<p>x</p>',art:'mc',o:['30 Minuten','b','c','d'],r:1}; data.rows[2].cells[1]={q:'<p>y</p>',a:'<p>y</p>',art:'mc',o:['a','b','c','d'],r:0};`);
    const weg = () => js(`[...document.querySelectorAll('#question-modal .answer .wahl li.weg')].length`);
    const knopf = i => js(`document.querySelectorAll('#teams .fifty')[${i}].click()`);
    await openCell('cell-2-0'); assert.ok(!await js('SHOW.state().timer')); assert.strictEqual(await weg(), 0);
    await knopf(0); assert.strictEqual(await weg(), 2);
    assert.strictEqual(await js(`document.querySelectorAll('#question-modal .answer .wahl li[data-r].weg').length`), 0);
    await knopf(1); assert.strictEqual(await js(`SHOW.state().teams[1].fifty`), false);
    await key(' ', 32, 'Space'); assert.strictEqual(await js(`document.querySelector('#question-modal .answer .wahl li.richtig').textContent`), 'b');
    await key('Escape', 27);
    await load(path.join(work, 'spiel/party.html')); await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`);
    await openCell('cell-2-1'); await knopf(0); assert.strictEqual(await weg(), 0);
    await js(`document.getElementById('qm-open').click()`); await sleep(500); await qm('[data-a=fifty][data-i="1"]'); assert.strictEqual(await weg(), 2);
  });

  await test('Auswahlfrage: im Editor eingegeben und mitgespeichert', async () => {
    await js(`data=emptyQuiz(2,2); changed(); render(); openCell(0,0); document.getElementById('fArt').value='mc'; document.getElementById('fArt').onchange(); eds[0].set('<p>?</p>'); eds[1].set('x'); document.querySelectorAll('.fO').forEach((e,i)=>e.value=i<3?'A'+i:''); document.querySelectorAll('[name=fR]')[2].checked=true; closeCell(true)`);
    assert.deepStrictEqual(await js(`(c=>[c.o,c.r])(checkQuiz(JSON.parse(JSON.stringify(data))).rows[0].cells[0])`), [['A0', 'A1', 'A2', ''], 2]);
    assert.match(await js(`hints().map(h=>h.text).join('|')`), /Antwortmöglichkeit fehlt/);
    await js(`openCell(0,0)`); assert.strictEqual(await js(`document.querySelector('[name=fR]:checked').value`), '2');
  });

  await test('Rückblick: gespielte Fragen mit Lösung und Teams, aus Quizmaster und Siegerehrung', async () => {
    await party(); await openCell('cell-2-0'); await js(`document.querySelectorAll('#teams .minus')[1].click()`); await js(`document.querySelectorAll('#teams .plus')[0].click()`); await sleep(300); await key(' ', 32, 'Space'); await key('Escape', 27);
    const text = () => js(`document.getElementById('x-rueck')?.innerText || ''`);
    await qm('[data-a=recap]'); const t = await text();
    assert.match(t, /A für 300[\s\S]*Frage 20[\s\S]*Antwort 20[\s\S]*✗ Spieler 2 −150[\s\S]*✓ Spieler 1 \+300/);
    await qm('[data-a=recap]'); assert.strictEqual(await text(), '');
    await qm('[data-a=win]'); await js(`document.querySelectorAll('#x-win button')[1].click()`); assert.match(await text(), /Antwort 20/);
  });

  await test('Finale: im Editor angelegt, geheime Einsätze, Frage, Lösung, richtig und falsch', async () => {
    await js(`data=emptyQuiz(2,2); changed(); render(); document.getElementById('finbtn').click(); const e=document.querySelector('#fq form').elements; e.k.value='Sterne'; e.q.value='Nächster Stern?'; e.a.value='Sonne'; document.querySelector('#fq form').requestSubmit()`);
    assert.deepStrictEqual(await js(`checkQuiz(JSON.parse(JSON.stringify(data))).fin`), { k: 'Sterne', q: 'Nächster Stern?', a: 'Sonne' });
    await party("data.fin={k:'Sterne',q:'Nächster Stern?',a:'Sonne'};"); await setPoints([500, 300, 0]); await sleep(300);
    const tafel = () => js(`document.getElementById('x-fin')?.innerText || ''`);
    const setze = (i, v) => js(`{const d=${QM}, e=d.querySelector('[data-f=bet][data-i="${i}"]'); e.value='${v}'; e.dispatchEvent(new d.defaultView.Event('input',{bubbles:true}))}`);
    await qm('[data-a=fin]'); assert.match(await tafel(), /Sterne[\s\S]*Einsätze/);
    await setze(0, 200); await setze(1, 400); await qm('[data-a=fnext]'); assert.doesNotMatch(await tafel(), /Stern\?/);
    await setze(1, 300); await qm('[data-a=fnext]'); assert.match(await tafel(), /Nächster Stern\?/); assert.doesNotMatch(await tafel(), /Sonne|200/);
    await qm('[data-a=fnext]'); assert.match(await tafel(), /Lösung: Sonne/);
    await qm('[data-a=fyes][data-i="0"]'); await qm('[data-a=fyes][data-i="1"]'); await qm('[data-a=fno][data-i="1"]'); await qm('[data-a=fno][data-i="2"]');
    assert.deepStrictEqual(await points(), ['700', '0', '0']);
    await qm('[data-a=fclose]'); assert.strictEqual(await tafel(), '');
  });

  await test('Statistik: Verlauf, Bilanz, stärkste Kategorie, aus Quizmaster und Siegerehrung', async () => {
    await party(); await openCell('cell-2-0'); await js(`document.querySelectorAll('#teams .minus')[1].click()`); await js(`document.querySelectorAll('#teams .plus')[0].click()`); await sleep(300); await key(' ', 32, 'Space'); await key('Escape', 27);
    const zeilen = () => js(`[...document.querySelectorAll('#x-stat tr')].slice(1).map(r=>[...r.cells].map(c=>c.textContent).join('|'))`);
    await qm('[data-a=stats]');
    assert.deepStrictEqual((await zeilen()).slice(0, 2), ['Spieler 1|300|1|0|0|A (+300)', 'Spieler 2|-150|0|1|0|–']);
    assert.strictEqual(await js(`document.querySelectorAll('#x-stat polyline').length`), 3);
    await qm('[data-a=recap]'); assert.strictEqual(await js(`document.querySelectorAll('.x-panel').length + (document.getElementById('x-stat') ? 10 : 0)`), 1);
    await qm('[data-a=recap]'); await qm('[data-a=win]'); await js(`document.querySelectorAll('#x-win button')[2].click()`); assert.strictEqual((await zeilen()).length, 3);
    // nur eine Ansicht sichtbar: Siegerehrung, Rückblick und Statistik teilen sich die Reiter
    const sicht = () => js(`[...document.querySelectorAll('#x-win,#x-rueck,#x-stat')].filter(e=>getComputedStyle(e).visibility!=='hidden').map(e=>e.id).join()`);
    const reiter = (id, i) => js(`document.querySelectorAll('#${id} .x-nav button')[${i}].click()`);
    assert.strictEqual(await sicht(), 'x-stat');
    await reiter('x-stat', 1); assert.strictEqual(await sicht(), 'x-rueck');
    await reiter('x-rueck', 0); assert.strictEqual(await sicht(), 'x-win');
    await qm('[data-a=stats]'); await qm('[data-a=win]'); assert.strictEqual(await sicht(), 'x-win');
    await reiter('x-win', 2); await reiter('x-stat', 3); assert.strictEqual(await sicht(), '');
    // das Quizmaster-Fenster zeigt, was im Spiel zu sehen ist, und kann es schließen
    const an = () => js(`[...${QM}.querySelectorAll('#ansicht button.on')].map(b=>b.dataset.a).join()`);
    const zu = () => js(`${QM}.querySelector('[data-a=zu]').disabled`);
    await sleep(300); assert.strictEqual(await an(), ''); assert.strictEqual(await zu(), true);
    await qm('[data-a=win]'); assert.strictEqual(await an(), 'win');
    await qm('[data-a=recap]'); assert.strictEqual(await an(), 'recap');
    await qm('[data-a=zu]'); assert.strictEqual(await sicht(), ''); assert.strictEqual(await an(), '');
    await qm('[data-a=xshow]'); assert.strictEqual(await an(), 'xshow'); await qm('[data-a=zu]'); assert.strictEqual(await an(), '');
  });

  await test('Quizmaster-Sperren: sinnlose Knöpfe sind gesperrt', async () => {
    await party(`data.dbl=0; data.fin={k:'K',q:'F?',a:'A'};`);
    const zu = sel => js(`${QM}.querySelector('${sel}').disabled`);
    const alle = async (sels, soll) => { for (const s of sels) assert.strictEqual(await zu(s), soll, s); };
    const P = '.teams [data-a=plus][data-i="0"]', M = '.teams [data-a=minus][data-i="0"]';
    await alle([P, M, '[data-a=undo]', '[data-a=stats]', '[data-a=recap]', '[data-a=dblauto]'], true);
    await alle(['[data-a=win]', '[data-a=fin]', '[data-a=roll]', '[data-a=xshow]'], false);
    await openCell('cell-1-1'); await sleep(400);
    await alle([P, M, '[data-a=treset]', '[data-a=close]'], false);
    await alle(['[data-a=win]', '[data-a=fin]'], true);
    assert.strictEqual(await js(`${QM}.querySelectorAll('td[data-a=cell]').length`), 0);
    await qm('[data-a=tstart]'); await qm('[data-a=treset]'); assert.strictEqual(await zu('[data-a=treset]'), true);
    await qm(P); await alle(['[data-a=undo]'], false);
    await alle(['[data-a=stats]', '[data-a=recap]', '[data-a=win]'], true); // nicht während einer Frage
    await qm('[data-a=close]'); assert.strictEqual(await zu(P), true);
    await alle(['[data-a=stats]', '[data-a=recap]', '[data-a=win]'], false);
    await qm('[data-a=stats]'); await alle(['[data-a=roll]', '[data-a=fin]'], true); // hinter der Ansicht wäre die Frage unsichtbar
    assert.strictEqual(await js(`${QM}.querySelectorAll('td[data-a=cell]').length`), 0);
    await qm('[data-a=zu]');
    assert.ok(await js(`${QM}.querySelectorAll('td[data-a=cell]').length`) > 0);
    await qm('[data-a=xon]'); assert.strictEqual(await zu('[data-a=xshow]'), true);
    await qm('[data-a=fin]'); await alle([P, '[data-a=roll]'], true);
    await qm('[data-a=fclose]'); await setPoints([200, 200, 100]); await sleep(500);
    await qm('[data-a=tie]'); await alle([P, '[data-a=fin]', '[data-a=roll]'], true);
  });

  await test('Quizmaster: Schalter, Leiste, Spielende als Gruppe, Zurück nennt die Punkte', async () => {
    await party(`data.dbl=2; data.fin={k:'K',q:'F?',a:'A'};`);
    const q = sel => js(`${QM}.querySelector('${sel}').textContent`);
    const alle = sel => js(`[...${QM}.querySelectorAll('${sel}')].map(b=>b.dataset.a).join()`);
    const schalter = () => js(`${QM}.querySelector('[data-a=xon]').getAttribute('aria-checked')`);
    assert.strictEqual(await alle('#dbl .seg button'), 'dblauto,dblon,dbloff');
    assert.strictEqual(await alle('#ende button'), 'win,recap,stats,fin');
    assert.strictEqual(await schalter(), 'true'); await qm('[data-a=xon]'); assert.strictEqual(await schalter(), 'false');
    await openCell('cell-2-0'); await sleep(400);
    await qm('.teams [data-a=plus][data-i="0"]'); assert.match(await q('[data-a=undo]'), /Spieler 1 \+300/);
    await qm('.teams [data-a=minus][data-i="1"]'); assert.match(await q('[data-a=undo]'), /Spieler 2 −150/);
    await qm('[data-a=undo]'); assert.match(await q('[data-a=undo]'), /Spieler 1 \+300/);
    await qm('[data-a=undo]'); assert.strictEqual((await q('[data-a=undo]')).trim(), 'Punkte zurück'); /* ↶ ist ein Symbol */
  });

  await test('Quizmaster: Tasten wählen das Team, geben Punkte und nehmen sie zurück', async () => {
    await party();
    const taste = key => js(`(()=>{const d=${QM};d.body.dispatchEvent(new d.defaultView.KeyboardEvent('keydown',{key:'${key}',bubbles:true}))})()`).then(() => sleep(200));
    const punkte = () => js(`[...${QM}.querySelectorAll('.teams .points')].map(e=>+e.textContent).join()`);
    const gewaehlt = () => js(`[...${QM}.querySelectorAll('.team')].findIndex(t=>t.classList.contains('sel'))`);
    await taste('2'); assert.strictEqual(await gewaehlt(), 1);
    await taste('ArrowUp'); assert.strictEqual(await punkte(), '0,0,0'); // ohne Frage gesperrt
    await openCell('cell-2-0'); await sleep(400);
    await taste('2'); await taste('ArrowUp'); assert.strictEqual(await punkte(), '0,300,0');
    assert.strictEqual(await gewaehlt(), 1); // wie im Spielfenster: das Team bleibt gewählt
    await taste('3'); await taste('ArrowDown'); assert.strictEqual(await punkte(), '0,300,-150');
    await taste('z'); assert.strictEqual(await punkte(), '0,300,0');
    await taste('1'); await taste('Escape'); assert.strictEqual(await gewaehlt(), -1);
    assert.ok(await js(`!!${QM}.getElementById('now')`)); // erst die Auswahl aufheben, dann die Frage
    await taste('Escape'); assert.ok(await js(`!${QM}.getElementById('now')`));
  });

  await test('Quizmaster: Sternfelder nennen die Überraschung, ausgelöste und abgeschaltete nicht', async () => {
    await party(); await sleep(500);
    const namen = () => js(`[...${QM}.querySelectorAll('td em')].map(e=>e.textContent).join()`);
    assert.strictEqual(await namen(), '★ Klauen,★ Robin Hood,★ Duell,★ Doppelt'); // die festen aus party()
    assert.match(await js(`${QM}.querySelector('td[title]').title`), /klauen/);
    await openCell('cell-0-2'); await sleep(600); await qm('[data-a=close]'); assert.strictEqual(await namen(), '★ Klauen,★ Robin Hood,★ Doppelt');
    await qm('[data-a=xon]'); assert.strictEqual(await namen(), '');
  });

  await test('Stichfrage und Siegerehrung', async () => {
    await party(); await openCell('cell-2-0'); await key(' ', 32, 'Space'); await key('Escape', 27);
    await setPoints([200, 200, 100]); await sleep(500);
    await qm('[data-a=tie]');
    await js(`[1600,100].forEach((v,i)=>{const d=${QM}, e=d.querySelectorAll('[data-f=guess]')[i]; e.value=v; e.dispatchEvent(new d.defaultView.Event('input',{bubbles:true}))})`);
    await qm('[data-a=tsolve]');
    assert.match(await js(`document.getElementById('x-tie').textContent`), /Lösung: 1665.*Spieler 1: 1600.*Spieler 2: 100/);
    await qm('[data-a=tclose]'); await qm('[data-a=win]'); await sleep(5500);
    const text = await js(`document.getElementById('x-win').textContent`);
    assert.match(text, /3\. Platz: Spieler 3 \(100\).*2\. Platz: Spieler 2 \(200\).*1\. Platz: Spieler 1 \(200\)/);
  });

  /* Fehler aus dem Audit; jeder Fall beginnt mit leerem Spielstand */
  let auditFile;
  const freshGame = async n => {
    auditFile ||= await plain('spiel/audit.html');
    await load(auditFile); await js('localStorage.clear()'); await load(auditFile);
    if (n) await js(`document.getElementById('team-chooser').value='${n}'`);
    await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`);
  };
  const resume = async () => { await load(auditFile); await js(`document.getElementById('submit').click()`); await sleep(900); };
  const toMenu = async () => { await js(`document.querySelector('.menu-picker').click()`); await sleep(700); };

  const zurueck = async () => { await js(`SHOW.action('undo')`); await sleep(400); };
  await test('Punkte zurück: auch nach Pfeiltasten und Neuladen, nicht über "Neu starten" hinweg', async () => {
    await freshGame(); await openCell('cell-1-0');
    await key('1', 49, 'Digit1'); await key('ArrowUp', 38);
    const stand = async () => (await state()).teams;
    assert.deepStrictEqual(await stand(), ['200', '0', '0']);
    await zurueck(); assert.deepStrictEqual(await stand(), ['0', '0', '0']);
    await key('ArrowUp', 38); await resume(); await zurueck();
    assert.deepStrictEqual(await stand(), ['0', '0', '0']);
    await openCell('cell-1-1'); await js(`document.querySelectorAll('#teams .plus')[0].click()`); await sleep(300); await key('Escape', 27);
    await toMenu(); await js(`window.confirm=()=>true; document.getElementById('re-init').click()`); await sleep(900);
    await js(`document.querySelectorAll('#teams .points')[0].textContent='50'`); await zurueck();
    assert.deepStrictEqual(await stand(), ['50', '0', '0']);
  });

  await test('Teamnamen im Startmenü: ins Spiel, nach Neuladen vorbelegt, Zifferntasten tippen nur', async () => {
    const menu = () => js(`[...document.querySelectorAll('#team-names input')].filter(i=>i.offsetParent).map(i=>i.value)`);
    const names = () => js(`[...document.querySelectorAll('#teams .team')].filter(t=>t.style.display!=='none').map(t=>t.querySelector('.name').textContent)`);
    const start = async () => { await js(`document.getElementById('submit').click()`); await sleep(900); await js(`document.getElementById('x-intro')?.click()`); };
    await freshGame(); await js('localStorage.clear()'); await load(auditFile);
    assert.deepStrictEqual(await menu(), ['', '', '']);
    await js(`{const c=document.getElementById('team-chooser'); c.value='2'; c.dispatchEvent(new Event('change',{bubbles:true}))}
      document.querySelector('#team-names input').value=' Anna '`);
    await start(); assert.deepStrictEqual(await names(), ['Anna', 'Spieler 2']);
    await resume(); assert.deepStrictEqual(await names(), ['Anna', 'Spieler 2']);
    await js(`document.querySelectorAll('#teams .name')[1].textContent='Ben'`); await toMenu();
    assert.deepStrictEqual(await menu(), ['Anna', 'Ben']);
    await js(`document.querySelector('#team-names input').focus()`); await key('1', 49, 'Digit1'); await key('ArrowUp', 38);
    assert.deepStrictEqual((await state()).teams, ['0', '0']);
    await js(`document.querySelector('#team-names input').value='Clara'`); await start();
    assert.deepStrictEqual(await names(), ['Clara', 'Ben']);
    await toMenu(); await js(`document.getElementById('re-init').click()`); await sleep(900);
    assert.deepStrictEqual(await names(), ['Spieler 1', 'Spieler 2']);
  });

  await test('Neu starten direkt nach dem Neuladen verteilt die Überraschungen neu', async () => {
    await freshGame(); await js(`localStorage.setItem('x-'+window.QKEY, JSON.stringify({'cell-0-0':['dbl',true]}))`);
    await load(auditFile); await js(`window.confirm=()=>true; document.getElementById('re-init').click()`); await sleep(900);
    assert.strictEqual(await js(`document.querySelectorAll('[data-xused]').length`), 0);
  });

  await test('Überraschung "keine": hier wird auch zufällig nichts versteckt', async () => {
    await freshGame(); await toMenu();
    await js(`window.XCFG={rest:true}; localStorage.removeItem('x-'+window.QKEY); document.querySelectorAll('.grid-row-questions .grid-cell').forEach(c=>c.setAttribute('data-fix','none')); document.getElementById('submit').click()`); await sleep(900);
    assert.strictEqual(await js(`document.querySelectorAll('[data-x]').length`), 0);
  });

  await test('Audit 1: aufgedeckte Frage bleibt nach Neuladen benutzt', async () => {
    await freshGame(); await openCell('cell-0-0'); await key(' ', 32, 'Space'); await key('Escape', 27); await resume();
    assert.deepStrictEqual((await state()).done, ['cell-0-0']);
  });

  await test('Audit 2: Punktekorrektur am Brett sperrt keine Frage', async () => {
    await freshGame(); await openCell('cell-0-1'); await key('Escape', 27);
    await js(`document.querySelector('#teams .plus').click()`); await sleep(200);
    const s = await state(); assert.deepStrictEqual([s.done, s.teams], [[], ['100', '0', '0']]);
  });

  await test('Audit 3: Teamwechsel per Zifferntaste', async () => {
    await freshGame(); await key('1', 49, 'Digit1'); await key('2', 50, 'Digit2'); await key('ArrowUp', 38);
    assert.deepStrictEqual((await state()).teams, ['0', '100', '0']);
  });

  await test('Audit 4: Leertaste im Teamnamen deckt nichts auf', async () => {
    await freshGame(); await openCell('cell-0-0'); await js(`document.querySelector('#teams .name').focus()`); await key(' ', 32, 'Space');
    assert.strictEqual((await state()).answer, false);
  });

  await test('Audit 5: weniger Teams bleiben nach Neuladen weniger', async () => {
    await freshGame(5); await toMenu(); await js(`document.getElementById('team-chooser').value='3'; document.getElementById('submit').click()`); await sleep(900);
    await js(`document.querySelector('#teams .plus').click()`); await sleep(300);
    await resume(); assert.strictEqual((await state()).teams.length, 3);
  });

  await test('Audit 6: Neu starten entfernt doppelte Punkte', async () => {
    await freshGame(); await js(`document.querySelectorAll('.grid-row-questions .grid-cell').forEach((c,i)=>i<4&&c.classList.add('inert'))`);
    await openCell('cell-1-2'); assert.strictEqual(await js(`document.querySelectorAll('[data-double]').length`), 1);
    await key('Escape', 27); await toMenu(); await js(`document.getElementById('re-init').click()`); await sleep(900);
    assert.strictEqual(await js(`document.querySelectorAll('[data-double]').length`), 0);
  });

  await test('Audit 8: Abbrechen bei "Andere Anzahl" bleibt im Menü', async () => {
    await load(await plain('spiel/more.html'));
    const r = await js(`(()=>{let n=0; window.prompt=()=>{if(++n>3) throw new Error('Endlosschleife'); return null};
      document.getElementById('team-chooser').value='more'; game.init(); return [n, document.getElementById('options').style.display]})()`);
    assert.deepStrictEqual(r, [1, 'flex']);
  });

  await test('Audit 7: Punktwerte im Editor sind immer ganze Zahlen', async () => {
    await fresh();
    const r = await js(`(()=>{data=emptyQuiz(2,2); render(); window.alert=()=>{};
      const set=(i,v)=>{const p=document.querySelectorAll('#grid .pts')[i]; p.value=v; p.onchange(); return p.value};
      const a=set(0,'1.000'), b=set(1,''), c=set(1,'abc');
      const q=checkQuiz({...data, rows:data.rows.map(r=>({...r,points:'2 500'}))});
      return [a,b,c,data.rows[0].points,data.rows[1].points,q.rows[0].points]})()`);
    assert.deepStrictEqual(r, ['1000', '200', '200', '1000', '200', '2500']);
  });

  await test('Audit 9: Klick auf ein Feld direkt nach dem Tippen öffnet es', async () => {
    await fresh();
    await js(`data=emptyQuiz(2,2); render(); dirty=false; document.querySelectorAll('dialog').forEach(d=>d.close())`);
    const click = async sel => { const [x, y] = await js(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect(); return [r.x+8,r.y+8]})()`);
      for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(300); };
    for (const field of ['#grid .cat', '#title', '#grid .pts']) {
      await click(field); await b.send('Input.insertText', { text: '7' }); await click('#grid .cell');
      assert.strictEqual(await js(`document.getElementById('modal').style.display`), 'flex', field);
      await js(`$('modal').style.display='none'`);
    }
    assert.strictEqual(await js(`data.title.includes('7') && data.cats[0]==='7'`), true);
    await js('dirty=false');
  });

  await test('Editor: Hinweise zählen leere Felder, fehlende Antworten und große Medien', async () => {
    await fresh();
    const check = () => js(`(()=>{const b=document.getElementById('check'); return b.hidden?'':b.textContent})()`);
    await js(`document.querySelectorAll('dialog').forEach(d=>d.close()); data=emptyQuiz(2,2); data.cats=['Erde','Luft']; render()`);
    assert.strictEqual(await check(), '⚠ 4 Hinweise');
    await js(`data.rows.forEach(r=>r.cells.forEach(c=>{c.q='<p>F</p>'; c.a='<p>A</p>'})); render()`);
    assert.strictEqual(await check(), '');
    await js(`MEDIA.set('gross.mp4','data:video/mp4;base64,'+'A'.repeat(14e6)); data.rows[0].cells[1].a=''; data.rows[1].cells[0].q='<video src="media/gross.mp4"></video>'; render()`);
    assert.strictEqual(await check(), '⚠ 2 Hinweise');
    const list = await js(`document.getElementById('check').click(); [...document.querySelectorAll('#hints li')].map(e=>e.textContent)`);
    assert.deepStrictEqual(list, ['Luft für 100: Antwort fehlt', 'Erde für 200: Datei sehr groß (11 MB)']);
    await js(`document.querySelector('#hints li button').click()`); await sleep(300);
    assert.strictEqual(await js(`document.getElementById('mtitle').textContent`), 'Luft für 100');
    await js(`document.getElementById('modal').style.display='none'; MEDIA.delete('gross.mp4'); dirty=false`);
  });

  await test('Editor: Vorschau eines einzelnen Feldes mit dem noch nicht übernommenen Text', async () => {
    await fresh();
    await js(`document.querySelectorAll('dialog').forEach(d=>d.close()); data=emptyQuiz(2,2); data.cats=['Erde','Luft']; render(); openCell(1,1); eds[0].set('<p>Neue Frage</p>'); eds[1].set('<p>Neue Antwort</p>')`);
    const pv = () => js(`(()=>{const d=document.querySelector('#pv iframe').contentDocument, m=d.getElementById('question-modal');
      return [getComputedStyle(m).display, d.getElementById('question-title').textContent, m.querySelector('.question').textContent, !!d.getElementById('dbl-msg')]})()`);
    for (const round of [1, 2]) {
      await js(`document.getElementById('pvCell').click()`); await sleep(2500);
      const [display, title, text, banner] = await pv();
      assert.deepStrictEqual([display, title.replace(/\s+/g, ' '), banner], ['flex', 'Luft für 200', false], 'Durchlauf ' + round);
      assert.match(text, /Neue (Frage|Antwort)/);
      await js(`document.getElementById('pvClose').click()`);
    }
    assert.deepStrictEqual(await js(`[document.getElementById('modal').style.display, data.rows[1].cells[1].q]`), ['flex', '']);
    await js(`document.getElementById('modal').style.display='none'; dirty=false`);
  });

  /* Layout je Design messen statt Bilder zu vergleichen */
  const MESSEN = `(()=>{
    const rgb=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number), lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
    const ratio=(el,bg=el)=>{const a=lum(rgb(getComputedStyle(el).color)),b=lum(rgb(getComputedStyle(bg).backgroundColor));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
    const q=s=>[...document.querySelectorAll(s)], inside=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
    const visible=q('.grid-cell, #teams .team, .menu-picker').filter(e=>e.style.display!=='none');
    return {outside:visible.filter(e=>!inside(e)).length, clipped:q('.cell-inner').filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).length,
      catPx:Math.min(...q('.cat-cell').map(e=>parseFloat(getComputedStyle(e).fontSize))), pointPx:Math.min(...q('.grid-row-questions .cell-inner').map(e=>parseFloat(getComputedStyle(e).fontSize))),
      contrast:Math.min(ratio(q('.grid-row-questions .cell-inner')[0],q('.grid-row-questions .grid-cell')[0]), ratio(q('.cat-cell')[0]), ratio(q('.team .points')[0],q('.team')[0]), ratio(q('.team .name')[0],q('.team')[0]))}
  })()`;
  const size = async (width, height) => { await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); };

  for (const theme of ['dunkel', 'hell', 'neon']) for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    await test(`Layout ${theme} ${w}x${h}: alles sichtbar, lesbar, Kontrast`, async () => {
      await size(w, h);
      const file = write(`layout/${theme}.html`, await js(`data.theme='${theme}'; data.cats[0]='Eine wirklich sehr lange Kategorie über Geschichte und Erdkunde'; fileHTML(data)`));
      await startGame(file); await sleep(400);
      assert.strictEqual(await js('document.documentElement.dataset.theme'), theme);
      const m = await js(MESSEN);
      assert(m.outside === 0 && m.clipped === 0 && m.catPx >= 14 && m.pointPx >= h * 0.05 && m.contrast >= 4.5, JSON.stringify(m));
      await js(`document.querySelector('.menu-picker').click()`); await sleep(700);
      const menu = await js(`(()=>{const r=document.querySelector('#options .modal').getBoundingClientRect(); return [r.left-(innerWidth-r.right), r.top-(innerHeight-r.bottom)]})()`);
      assert(menu.every(d => Math.abs(d) <= 2), 'Startmenü nicht mittig: ' + menu);
      await js(`document.getElementById('submit').click()`); await sleep(900);
      await openCell('cell-0-1');
      const shown = `['.answer','.question'].map(s=>document.querySelector('#question-modal '+s).getBoundingClientRect().height>0)`;
      assert.deepStrictEqual(await js(shown), [true, false], 'Frage nicht sichtbar');
      await key(' ', 32, 'Space');
      assert.deepStrictEqual(await js(shown), [true, true], 'Lösung nicht sichtbar');
      const f = await js(`(()=>{const i=document.querySelector('#question-modal .modal-inner'), t=document.getElementById('teams').getBoundingClientRect();
        return {fits:i.scrollHeight<=i.clientHeight+1, above:i.getBoundingClientRect().bottom<=t.top, px:parseFloat(getComputedStyle(i).fontSize)}})()`);
      assert(f.fits && f.above && f.px >= 24, JSON.stringify(f));
    });
  }
  await size(1280, 800);

  await test('Design wird im Editor gewählt und mitgespeichert', async () => {
    await js(`{const t=document.getElementById('theme'); t.value='neon'; t.onchange({target:t})}`);
    assert.strictEqual(await js('parseFile(fileHTML(data)).theme'), 'neon');
    assert.strictEqual(await js(`document.getElementById('newQuiz').click(); data.theme`), 'neon');
    await js('dirty=false');
  });

  await b.close();
  fs.rmSync(work, { recursive: true, force: true });
  console.log(fails ? fails + ' Test(s) fehlgeschlagen' : gelaufen + ' Test(s) ok');
  process.exitCode = fails || !gelaufen ? 1 : 0;
})();
