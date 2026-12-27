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
  console.log(fails ? fails + ' Test(s) fehlgeschlagen' : 'alle Tests ok');
  process.exitCode = fails ? 1 : 0;
})();
