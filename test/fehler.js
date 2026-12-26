// Regressions- und Funktionstests:  node test/fehler.js [editor.html]
const assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os');
const { pathToFileURL } = require('url');
const { browser } = require('./verhalten.js');

(async () => {
  const b = await browser();
  const js = async expr => {
    const r = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description);
    return r.result.value;
  };
  let fails = 0;
  const test = async (name, fn) => {
    try {
      await b.send('Page.navigate', { url: pathToFileURL(path.resolve(process.argv[2] || 'Quiz_Editor.html')).href });
      await new Promise(r => setTimeout(r, 1500));
      await js(`localStorage.clear()`);
      await fn();
      console.log('ok     ', name);
    } catch (e) { fails++; console.log('FEHLER ', name, '-', e.message.split('\n')[0]); }
  };

  await test('zu große Sicherung lässt keinen alten Stand liegen', async () => {
    await js(`act(()=>data.title='alt')`);
    assert(await js(`!!localStorage.getItem(KEY)`), 'kleine Änderung wurde nicht gesichert');
    await js(`act(()=>data.rows[0].cells[0].q='x'.repeat(6e6))`);
    assert.strictEqual(await js(`localStorage.getItem(KEY)`), null, 'alte Sicherung liegt noch da');
    assert.match(await js(`$('status').textContent`), /Sicherung/, 'keine Warnung');
    await js(`act(()=>data.rows[0].cells[0].q='klein')`);
    assert(await js(`!!localStorage.getItem(KEY)`), 'Sicherung läuft danach nicht wieder');
    assert.strictEqual(await js(`$('status').textContent`), 'nicht gespeichert');
    await js(`dirty=false`);
  });

  await test('Export lässt Titel und Fragetexte unverändert', async () => {
    const q = '<p>Team 1</p><p>val = -val; "Team " + (i+1) value="Reset" 3 teams</p>';
    const r = await js(`data.title='Reveal Correct Response <kbd>Spacebar</kbd> Team 1'; data.rows[0].cells[0].q=${JSON.stringify(q)};
      const h=quizHTML(), d=new DOMParser().parseFromString(h,'text/html');
      ({q:h.includes(${JSON.stringify(q)}), title:d.title===data.title, team:d.querySelector('.team .name').textContent,
        reset:d.querySelector('#re-init').value})`);
    assert.deepStrictEqual(r, { q: true, title: true, team: 'Spieler 1', reset: 'Neu starten' });
    await js(`dirty=false`);
  });

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const spiel = path.join(os.tmpdir(), 'quiztest-platzierung.html');
  const goto = async () => { await b.send('Page.navigate', { url: pathToFileURL(spiel).href }); await wait(1500);
    await js(`document.getElementById('submit').click()`); await wait(1200); };
  // Quiz mit fest platzierten Überraschungen exportieren und das Spiel starten
  const start = async setup => { fs.writeFileSync(spiel, await js(`${setup}; dirty=false; quizHTML()`)); await js('localStorage.clear()'); await goto(); };
  const verteilt = () => js(`[...document.querySelectorAll('.grid-cell[data-x]')].map(c=>c.id+' '+c.getAttribute('data-x')+(c.hasAttribute('data-xused')?' benutzt':'')).sort()`);

  await test('Fragefenster speichert die gewählte Überraschung', async () => {
    await js(`openCell(0,0); $('fSur').value='steal'; $('fSur').onchange(); $('ok').click()`);
    assert.strictEqual(await js('data.rows[0].cells[0].x'), 'steal');
    assert.strictEqual(await js(`openCell(0,1); $('fSur').value`), '');
    assert.strictEqual(await js(`$('close').click(); openCell(0,0); $('fSur').value`), 'steal');
    assert.strictEqual(await js(`$('fAll').disabled && $('fAnn').disabled`), true);
    await js('dirty=false');
  });

  await test('Haken "Rest zufällig" wird im Quiz gespeichert', async () => {
    await js(`$('xbtn').click(); document.querySelector('#xd [name=z]').checked=false; document.querySelector('#xd form').requestSubmit()`);
    assert.strictEqual(await js('data.x.rest'), false);
    await js('dirty=false');
  });

  await test('nur platzierte Überraschungen, auch doppelt, bleiben nach Neuladen', async () => {
    await start(`data.x={steal:500,robin:300,rest:false}; data.rows[0].cells[0].x='dbl'; data.rows[0].cells[1].x='dbl'`);
    assert.deepStrictEqual(await verteilt(), ['cell-0-0 dbl', 'cell-0-1 dbl']);
    assert.match(await js(`document.getElementById('x-intro').innerText`), /2 Überraschungen sind versteckt[\s\S]*2× /);
    await js(`document.getElementById('x-intro').click(); document.getElementById('cell-0-0').click()`); await wait(1200);
    assert.match(await js(`document.getElementById('x-gate').innerText`), /Doppelte Punkte/);
    await js(`document.querySelector('#teams .plus').click()`); await wait(300);
    await goto();
    assert.deepStrictEqual(await verteilt(), ['cell-0-0 dbl benutzt', 'cell-0-1 dbl']);
  });

  await test('Rest wird zufällig auf freie Felder verteilt', async () => {
    await start(`data.rows[1].cells[1].x='steal'`);
    const v = await verteilt();
    assert.deepStrictEqual(v.map(x => x.split(' ')[1]).sort(), ['dbl', 'duel', 'robin', 'steal']);
    assert(v.includes('cell-1-1 steal'), v.join());
  });

  await b.close();
  process.exitCode = fails ? 1 : 0;
})();
