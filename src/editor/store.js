/* Datenformat, Medien, Speichern und Öffnen.
   Im Quiz steht immer src="media/<name>"; MEDIA hält dazu die Daten-URL. */
const FORMAT = 1;
const MEDIA = new Map();
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/bmp': 'bmp',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/flac': 'flac', 'audio/webm': 'weba',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov' };
const NAME = /^[0-9a-f]{16}-\d+\.[a-z0-9]+$/;
const jsonText = v => JSON.stringify(v).replace(/</g, '\\u003c');

function hash(s) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
function addMedia(url) {
  const type = url.slice(5, url.search(/[;,]/)).toLowerCase();
  const name = hash(url) + '-' + url.length + '.' + (EXT[type] || 'bin');
  MEDIA.set(name, url);
  return name;
}

/* jedes src in einem HTML-Stück ersetzen; fn gibt den neuen Wert oder nichts zurück */
function mapSrc(html, fn) {
  if (!/src\s*=/i.test(html)) return html;
  const t = document.createElement('template'); t.innerHTML = html;
  t.content.querySelectorAll('[src]').forEach(e => { const v = fn(e.getAttribute('src')); if (v) e.setAttribute('src', v); });
  return t.innerHTML;
}
const toView = html => mapSrc(html, s => s.startsWith('media/') && MEDIA.get(s.slice(6)));
const toModel = html => mapSrc(html, s => s.startsWith('data:') && 'media/' + addMedia(s));

/* geöffnete Quizze stammen vielleicht von anderen: nichts Ausführbares in den Editor lassen */
function clean_html(html) {
  const t = document.createElement('template'); t.innerHTML = String(html || '');
  t.content.querySelectorAll('script,object,embed,base,meta,link,form,noscript,template,svg,math').forEach(e => e.remove());
  t.content.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => {
    if (/^on|^srcdoc$/i.test(a.name) || /^\s*(javascript|vbscript):/i.test(a.value.replace(/[\u0000-\u001f]/g, ''))) e.removeAttribute(a.name);
  }));
  return t.innerHTML;
}

const toPoints = v => { const s = String(v).replace(/[.\s]/g, ''); return /^\d+$/.test(s) ? String(+s) : ''; };

/* Finale und Stichfragen sind Felder wie die übrigen, stehen aber neben dem Spielfeld. Jedes Quiz hat sie; ohne eigene sind es diese. */
const FINALE = { k: 'Geschichte', q: 'In welchem Jahr fiel die Berliner Mauer?', a: '1989', art: 'schaetz' };
const STICH = [['Wie viele Stufen führen beim Eiffelturm vom Boden bis zur Spitze?', '1665'], ['Wie viele Stufen führen auf den Südturm des Kölner Doms?', '533'],
  ['Wie viele Kilometer ist der Rhein lang?', '1233'], ['Wie viele Meter hoch ist der Berliner Fernsehturm?', '368'], ['Wie viele Meter hoch ist die Zugspitze?', '2962'],
  ['Wie viele Knochen hat ein erwachsener Mensch?', '206'], ['Wie viele Meter tief ist der Bodensee an der tiefsten Stelle?', '251'],
  ['Wie viele Meter hoch ist der Mount Everest?', '8849'], ['Wie viele Minuten hat eine Woche?', '10080']].map(([q, a]) => ({ q, a, art: 'schaetz' }));
const alleFelder = data => [...data.rows.flatMap(r => r.cells), ...(data.fin ? [data.fin] : []), ...(data.ties || [])];
/* ältere Quizze hatten Finale und Stichfrage als reinen Text, ohne Art der Frage */
function sonderFelder(data, q = {}) {
  const text = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
  const f = q.fin;
  data.fin = !f ? { ...FINALE } : 'art' in f ? { ...checkCell(f), art: checkCell(f).art || '', k: String(f.k || '') }
    : { k: String(f.k || ''), q: text(f.q), a: text(f.a), art: /\d/.test(f.a) ? 'schaetz' : '' };
  delete data.fin.x;
  data.ties = STICH.map((s, i) => {
    const c = Array.isArray(q.ties) && q.ties[i] && checkCell(q.ties[i]);
    return c ? { q: c.q, a: c.a, art: 'schaetz', ...(c.all && { all: true }), ...(c.ann && { ann: true }) } : !i && q.tie ? { q: text(q.tie.q), a: text(q.tie.a), art: 'schaetz' } : { ...s };
  });
  return data;
}
function checkCell(c) {
  const n = { q: clean_html(c.q), a: clean_html(c.a) };
  if (c.all) n.all = true;
  if (c.ann) n.ann = true;
  if (c.art === 'bild' || c.art === 'schaetz') n.art = c.art;
  if (c.art === 'mc') { n.art = c.art; n.o = [0, 1, 2, 3].map(i => String((c.o || [])[i] || '')); n.r = [0, 1, 2, 3].includes(c.r) ? c.r : 0; }
  if (c.art === 'hinweise') { n.art = c.art; n.h = [0, 1, 2, 3].map(i => String((c.h || [])[i] || '')); }
  if (['dbl', 'steal', 'duel', 'robin', 'none'].includes(c.x)) n.x = c.x;
  return n;
}
/* prüft ein gelesenes Quiz und baut daraus ein sauberes Datenobjekt */
function checkQuiz(q) {
  if (!q || q.format !== FORMAT) throw new Error('Diese Datei ist kein Quiz in einem bekannten Format.');
  if (!Array.isArray(q.cats) || !Array.isArray(q.rows) || !q.cats.length || !q.rows.length || q.rows.some(r => !Array.isArray(r.cells) || r.cells.length !== q.cats.length))
    throw new Error('Das Quiz ist beschädigt.');
  const data = { format: FORMAT, id: String(q.id).replace(/[^\w-]/g, ''), saved: +q.saved || 0, title: String(q.title || ''), cats: q.cats.map(String),
    rows: q.rows.map((r, i) => ({ points: toPoints(r.points) || String((i + 1) * 100), cells: r.cells.map(checkCell) })) };
  if (['hell', 'neon'].includes(q.theme)) data.theme = q.theme;
  if (Number.isInteger(q.dbl) && q.dbl >= 0) data.dbl = q.dbl;
  sonderFelder(data, q);
  if (q.x) { data.x = { steal: +q.x.steal || 500, robin: +q.x.robin || 300 }; if (q.x.rest === false) data.x.rest = false; }
  return data;
}

const addChecked = entries => { for (const [n, url] of entries) if (NAME.test(n) && String(url).startsWith('data:')) MEDIA.set(n, url); };

const usedMedia = data => {
  const names = new Set();
  alleFelder(data).forEach(c => [c.q, c.a].forEach(h => (h.match(/media\/[\w.-]+/g) || []).forEach(m => names.add(m.slice(6)))));
  return [...names].filter(n => MEDIA.has(n));
};

/* ---------- Format "eine Datei" ---------- */
const page = (title, body) => '<!DOCTYPE html>\n<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">' +
  '<title>' + title.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</title></head><body>\n' + body + '\n</body></html>\n';

function fileHTML(data) {
  const media = {};
  usedMedia(data).forEach(n => media[n] = MEDIA.get(n));
  return page(data.title || 'Quiz',
    '<script type="application/json" id="quiz">' + jsonText(data) + '<\/script>\n' +
    '<script type="application/json" id="media">' + jsonText(media) + '<\/script>\n' +
    '<script>window.QUIZ=JSON.parse(document.getElementById("quiz").textContent);QUIZ.media=JSON.parse(document.getElementById("media").textContent)<\/script>\n' +
    '<script>' + window.PLAYER_JS.replace(/<\/(script)/gi, '<\\/$1') + '<\/script>');
}

function parseFile(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), quiz = doc.getElementById('quiz');
  if (!quiz) throw new Error(/src="quiz\.js"/.test(html) ? 'Das ist die Startseite eines Quiz-Ordners. Bitte "Ordner öffnen" wählen.' : 'In dieser Datei steckt kein Quiz.');
  const data = checkQuiz(JSON.parse(quiz.textContent));
  const media = JSON.parse(doc.getElementById('media')?.textContent || '{}');
  addChecked(Object.entries(media));
  return data;
}

/* ---------- Format "Ordner" ---------- */
const startHTML = title => page(title, '<p id="hint" style="font:18px sans-serif">Startet das Quiz nicht? Dann den Ordner zuerst entpacken.</p>\n<script src="quiz.js"><\/script>\n<script src="player.js"><\/script>');

const exists = async (dir, name) => { try { await dir.getFileHandle(name); return true; } catch (e) { if (e.name === 'NotFoundError') return false; throw e; } };
async function readQuizJs(dir) {
  const text = await (await (await dir.getFileHandle('quiz.js')).getFile()).text();
  return JSON.parse(text.replace(/^\s*window\.QUIZ\s*=\s*/, '').replace(/;\s*$/, ''));
}
async function writeFile(dir, name, content) {
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(content);
  await w.close();
}
/* der Editor als eigene Datei: Markup vom Start (noch unverändert) plus alle Skripte, so liegt er neben jedem Ordner-Quiz */
const editorHTML = () => '<!DOCTYPE html>\n' + window.MARKUP.replace(/<\/body><\/html>$/, '') +
  [...document.scripts].filter(s => !s.src && s.parentNode === document.body).slice(1).map(s => '\n<script>' + s.textContent + '<\/script>').join('') + '\n</body></html>\n';

/* quiz.js kommt zuletzt und alte Medien erst danach weg: ein Abbruch lässt das alte Quiz heil */
async function writeFolder(dir, data) {
  const media = await dir.getDirectoryHandle('media', { create: true }), used = usedMedia(data);
  for (const n of used) if (!await exists(media, n) || !(await (await media.getFileHandle(n)).getFile()).size) await writeFile(media, n, await (await fetch(MEDIA.get(n))).blob());
  await writeFile(dir, 'player.js', window.PLAYER_JS);
  await writeFile(dir, 'start.html', startHTML(data.title || 'Quiz'));
  await writeFile(dir, 'editor.html', editorHTML());
  await writeFile(dir, 'quiz.js', 'window.QUIZ=' + jsonText(data) + ';\n');
  const old = [], named = usedNames(data);
  for await (const n of media.keys()) if (NAME.test(n) && !named.includes(n)) old.push(n);
  for (const n of old) await media.removeEntry(n);
}
/* ---------- Ordner ohne Ordnerzugriff (Brave, Firefox, Safari) ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = bytes => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/* ZIP ohne Kompression: Bilder, Ton und Video sind schon komprimiert */
function zip(files) {
  const parts = [], central = [], le = (...v) => new Uint8Array(v.flatMap(([n, len]) => Array.from({ length: len }, (_, i) => (n >>> (8 * i)) & 255)));
  let pos = 0;
  for (const [name, bytes] of files) {
    const n = new TextEncoder().encode(name), crc = crc32(bytes);
    const common = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5c21, 2], [crc, 4], [bytes.length, 4], [bytes.length, 4], [n.length, 2], [0, 2]];
    parts.push(le([0x04034b50, 4], ...common), n, bytes);
    central.push(le([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]), n);
    pos += 30 + n.length + bytes.length;
  }
  const size = central.reduce((s, p) => s + p.length, 0);
  return new Blob([...parts, ...central, le([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [pos, 4], [0, 2])], { type: 'application/zip' });
}
/* derselbe Inhalt wie writeFolder, als ZIP mit einem Ordner darin */
async function folderZip(data, name) {
  const text = s => new TextEncoder().encode(s), files = [
    ['start.html', text(startHTML(data.title || 'Quiz'))], ['editor.html', text(editorHTML())], ['player.js', text(window.PLAYER_JS)], ['quiz.js', text('window.QUIZ=' + jsonText(data) + ';\n')]];
  for (const n of usedMedia(data)) files.push(['media/' + n, new Uint8Array(await (await fetch(MEDIA.get(n))).arrayBuffer())]);
  return zip(files.map(([n, b]) => [name + '/' + n, b]));
}
/* ein per Dateiauswahl gewählter Ordner, so weit readFolder ihn braucht */
function pickedDir(list) {
  const all = new Map([...list].map(f => [f.webkitRelativePath.split('/').slice(1).join('/'), f]));
  const dir = prefix => ({
    async getFileHandle(n) { const f = all.get(prefix + n); if (!f) throw new DOMException('fehlt', 'NotFoundError'); return { getFile: async () => f }; },
    async getDirectoryHandle(n) { return dir(prefix + n + '/'); },
  });
  return dir('');
}

/* nie in einen Ordner mit fremdem Inhalt schreiben: dann dort einen Unterordner anlegen */
async function quizFolder(dir, name) {
  if (await exists(dir, 'quiz.js')) {
    if (confirm('In diesem Ordner liegt schon ein Quiz. Überschreiben?')) return dir;
    return null;
  }
  for await (const _ of dir.keys()) return quizFolder(await dir.getDirectoryHandle(name, { create: true }), name);
  return dir;
}
async function readFolder(dir) {
  const data = checkQuiz(await readQuizJs(dir));
  if (usedNames(data).length) {
    const media = await dir.getDirectoryHandle('media').catch(() => null); /* fehlt er, wird jede Datei gemeldet */
    for (const n of usedNames(data)) {
      try {
        const file = await (await media.getFileHandle(n)).getFile();
        if (!file.size) throw new Error('leer');
        const type = Object.keys(EXT).find(t => EXT[t] === n.split('.').pop()) || 'application/octet-stream';
        MEDIA.set(n, await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(new Blob([file], { type })); }));
      } catch (e) { alert('Datei fehlt oder ist nicht lesbar: media/' + n); }
    }
  }
  return data;
}
function usedNames(data) {
  const all = JSON.stringify(alleFelder(data)).match(/media\/[0-9a-f]{16}-\d+\.[a-z0-9]+/g) || [];
  return [...new Set(all.map(m => m.slice(6)))];
}

/* ---------- automatische Sicherung (IndexedDB fasst auch große Medien) ---------- */
const db = new Promise((ok, no) => {
  const r = indexedDB.open('quizeditor', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('backup');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function idb(mode, fn) {
  const tx = (await db).transaction('backup', mode), req = fn(tx.objectStore('backup'));
  return new Promise((ok, no) => { tx.oncomplete = () => ok(req.result); tx.onabort = tx.onerror = () => no(tx.error); });
}
const backupPut = data => idb('readwrite', s => s.put({ time: Date.now(), data, media: usedMedia(data).map(n => [n, MEDIA.get(n)]) }, data.id));
const backupDelete = id => idb('readwrite', s => s.delete(id));
const backups = () => idb('readonly', s => s.getAll());
