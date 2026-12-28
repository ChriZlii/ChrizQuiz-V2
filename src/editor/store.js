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

/* prüft ein gelesenes Quiz und baut daraus ein sauberes Datenobjekt */
function checkQuiz(q) {
  if (!q || q.format !== FORMAT) throw new Error('Diese Datei ist kein Quiz in einem bekannten Format.');
  if (!Array.isArray(q.cats) || !Array.isArray(q.rows) || !q.cats.length || !q.rows.length || q.rows.some(r => !Array.isArray(r.cells) || r.cells.length !== q.cats.length))
    throw new Error('Das Quiz ist beschädigt.');
  const data = { format: FORMAT, id: String(q.id).replace(/[^\w-]/g, ''), saved: +q.saved || 0, title: String(q.title || ''), cats: q.cats.map(String),
    rows: q.rows.map((r, i) => ({ points: toPoints(r.points) || String((i + 1) * 100), cells: r.cells.map(c => {
      const n = { q: clean_html(c.q), a: clean_html(c.a) };
      if (c.all) n.all = true;
      if (c.ann) n.ann = true;
      if (c.art === 'bild') n.art = c.art;
      if (c.art === 'mc') { n.art = c.art; n.o = [0, 1, 2, 3].map(i => String((c.o || [])[i] || '')); n.r = [0, 1, 2, 3].includes(c.r) ? c.r : 0; }
      if (c.art === 'hinweise') { n.art = c.art; n.h = [0, 1, 2, 3].map(i => String((c.h || [])[i] || '')); }
      if (['dbl', 'steal', 'duel', 'robin', 'none'].includes(c.x)) n.x = c.x;
      return n;
    }) })) };
  if (['hell', 'neon'].includes(q.theme)) data.theme = q.theme;
  if (Number.isInteger(q.dbl) && q.dbl >= 0) data.dbl = q.dbl;
  if (q.tie) data.tie = { q: String(q.tie.q), a: String(q.tie.a) };
  if (q.fin) data.fin = { k: String(q.fin.k || ''), q: String(q.fin.q), a: String(q.fin.a) };
  if (q.x) { data.x = { steal: +q.x.steal || 500, robin: +q.x.robin || 300 }; if (q.x.rest === false) data.x.rest = false; }
  return data;
}

const addChecked = entries => { for (const [n, url] of entries) if (NAME.test(n) && String(url).startsWith('data:')) MEDIA.set(n, url); };

const usedMedia = data => {
  const names = new Set();
  data.rows.forEach(r => r.cells.forEach(c => [c.q, c.a].forEach(h => (h.match(/media\/[\w.-]+/g) || []).forEach(m => names.add(m.slice(6))))));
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
/* quiz.js kommt zuletzt und alte Medien erst danach weg: ein Abbruch lässt das alte Quiz heil */
async function writeFolder(dir, data) {
  const media = await dir.getDirectoryHandle('media', { create: true }), used = usedMedia(data);
  for (const n of used) if (!await exists(media, n) || !(await (await media.getFileHandle(n)).getFile()).size) await writeFile(media, n, await (await fetch(MEDIA.get(n))).blob());
  await writeFile(dir, 'player.js', window.PLAYER_JS);
  await writeFile(dir, 'start.html', startHTML(data.title || 'Quiz'));
  await writeFile(dir, 'quiz.js', 'window.QUIZ=' + jsonText(data) + ';\n');
  const old = [], named = usedNames(data);
  for await (const n of media.keys()) if (NAME.test(n) && !named.includes(n)) old.push(n);
  for (const n of old) await media.removeEntry(n);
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
  const all = JSON.stringify(data.rows).match(/media\/[0-9a-f]{16}-\d+\.[a-z0-9]+/g) || [];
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
