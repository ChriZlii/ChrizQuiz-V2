/* Punktzahlen als gebogene Neonröhre (nur im Neon-Design sichtbar). Jede Ziffer ist eine Linie im Feld 12x20;
   die Zahl selbst bleibt als Text daneben stehen, weil das Spiel sie von dort liest. */
var ZIFFERN = ['M6 1C2.7 1 1 4 1 10s1.7 9 5 9 5-3 5-9S9.3 1 6 1Z', 'M3 5 7 1V19', 'M1.5 5.5C1.5 3 3.3 1 6 1s4.5 1.8 4.5 4.5C10.5 9 7 11 1.5 19H11',
  'M1.5 3C2.6 1.7 4.1 1 6 1c2.7 0 4.5 1.6 4.5 4.2S8.5 9.5 5 9.5c3.8 0 6 1.8 6 4.7S8.9 19 6 19c-2 0-3.7-.8-4.8-2.2', 'M8.5 19V1L1 13.5H11.5',
  'M10 1H2.5L1.8 9.2C3 8 4.4 7.6 6 7.6c3 0 5 2.3 5 5.6S8.9 19 6 19c-2 0-3.6-.8-4.8-2.2', 'M9.5 2C8.7 1.3 7.7 1 6.500 1 3 1 1 4.500 1 10.500 1 16 3 19 6 19s5-2.200 5-5.500S9 8 6 8c-2.300 0-4.200 1.300-4.900 3.500',
  'M1 1H11L4.5 19', 'M6 1C3.5 1 2 2.8 2 5.2S3.6 9.4 6 9.4s4-1.800 4-4.200S8.500 1 6 1ZM6 9.400C3 9.400 1 11.400 1 14.200S3 19 6 19s5-2 5-4.800S9 9.400 6 9.400Z',
  'M2.500 18c.800.700 1.800 1 3 1 3.500 0 5.500-3.500 5.500-9.500C11 4 9 1 6 1S1 3.200 1 6.500 3 12 6 12c2.300 0 4.200-1.300 4.900-3.500'];
function roehre(wert, klasse) {
  var z = String(wert).split('');
  if (!z.every(function (c) { return ZIFFERN[c]; })) return '';
  var bogen = function (klasse) { return z.map(function (c, i) { return '<path class="' + klasse + '" transform="translate(' + i * 16 + ' 0)" d="' + ZIFFERN[c] + '"/>'; }).join(''); };
  return '<svg class="rohr' + (klasse || '') + '" viewBox="-3 -3 ' + (z.length * 16 + 2) + ' 26" aria-hidden="true">' + bogen('glas') + bogen('kern') + '</svg>';
}
/* Baut das Spiel aus window.QUIZ auf. CSS und HTML setzt build.js als GAME ein. */
(function () {
  var Q = window.QUIZ;
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;'); };
  // eingebettete Medien (eine Datei); im Ordnerformat bleibt der relative Pfad stehen
  var media = function (h) {
    return h.replace(/(src=")media\/([^"]+)"/g, function (all, pre, name) { var u = Q.media && Q.media[name]; return u ? pre + u.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"' : all; });
  };
  var title = Q.title || 'Quiz';

  // was in einem Feld steckt: Frage und Lösung
  var inhalt = function (x) {
    return '<div class="front answer" tabindex="0">' + media(x.q) + (x.art === 'hinweise' ? '<ol class="hints">' + x.h.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : '') +
      (x.art === 'mc' ? '<ol class="wahl">' + x.o.map(function (t, i) { return '<li' + (i === x.r ? ' data-r="1"' : '') + '>' + esc(t) + '</li>'; }).join('') + '</ol>' : '') + (x.art === 'schaetz' ? '<p class="sch-hinweis">Alle schätzen – am nächsten dran gewinnt.</p>' : '') + '</div>\n<div class="back question" tabindex="0">' + media(x.a) + '</div>\n';
  };
  var marken = function (x) { return (x.all ? ' data-all="1"' : '') + (x.ann ? ' data-ann="1"' : '') + (x.art ? ' data-art="' + esc(x.art) + '"' : ''); };
  // Finale und Stichfragen: Felder wie die übrigen, aber außerhalb des Spielfelds; extras.js zeigt sie, wenn sie dran sind
  var sonder = function (x, id, titel, label, innen) {
    return '<div class="cell-group grid-cell sonder" role="cell" id="' + id + '"' + marken(x) + ' data-titel="' + esc(titel) + '" tabindex="0" aria-label="' + esc(label) + '"><div class="cell"><div class="cell-inner">' + innen + '</div>\n' + inhalt(x) + '</div></div>';
  };

  var g = '<div class="grid-row grid-row-cats" role="row">';
  Q.cats.forEach(function (c, i) {
    g += '<div class="grid-cell " data-row="0" data-col="' + i + '"><div class="cell"><div class="cell-inner cat-cell" role="columnheader">' + esc(c) + '</div></div></div>';
  });
  g += '</div>';
  Q.rows.forEach(function (row, r) {
    var cls = (r === 0 ? ' grid-first-row' : '') + (r === Q.rows.length - 1 ? ' grid-last-row' : '');
    g += '<div class="grid-row grid-row-questions' + cls + '" role="row">';
    row.cells.forEach(function (x, c) {
      var full = x.q || x.a;
      g += '<div class="cell-group grid-cell" role="cell" id="cell-' + r + '-' + c + '"' + marken(x) +
        (x.x && full ? ' data-fix="' + esc(x.x) + '"' : '') + ' tabindex="0" aria-label="' + esc(row.points) + '" data-row="' + (r + 1) + '" data-col="' + c + '">' +
        '<div class="cell ' + (full ? 'points' : 'inert') + '"><div class="cell-inner" data-category="' + esc(Q.cats[c]) + '"' + (full && roehre(row.points) ? ' data-doppelt="' + 2 * row.points + '" style="--z:' + Q.cats.length * String(2 * row.points).length + '"' : '') + '>' + (full ? (roehre(row.points) ? '<span class="wert">' + esc(row.points) + '</span>' + roehre(row.points) + roehre(2 * row.points, ' doppelt') : esc(row.points)) : '&mdash;') + '</div>\n' + inhalt(x) + '</div></div>';
    });
    g += '</div>';
  });
  g += '</div>\n';
  if (Q.fin) g += '<div class="grid" id="finfeld"><div class="grid-row grid-row-questions">' + sonder(Q.fin, 'cell-fin', '🏁 Finale' + (Q.fin.k ? ': ' + Q.fin.k : ''), 'Finale', '<b>🏁 Finale</b>' + (Q.fin.k ? '<span class="fin-kat">' + esc(Q.fin.k) + '</span>' : '')) + '</div></div>\n';
  if (Q.ties) {
    g += '<div class="grid" id="stichfeld"><div class="stich-kopf"><b>⚖ Stichfrage</b><span id="stich-wer"></span><button type="button" id="stich-zu">Beenden</button></div>';
    for (var z = 0; z < Q.ties.length; z += 3) g += '<div class="grid-row grid-row-questions">' + Q.ties.slice(z, z + 3).map(function (x, i) { var n = z + i + 1; return sonder(x, 'cell-tie-' + (n - 1), '⚖ Stichfrage ' + n, 'Stichfrage ' + n, '<span class="wert">' + n + '</span>' + roehre(n)); }).join('') + '</div>';
    g += '</div>\n';
  }

  // Schlüssel für den gespeicherten Spielstand: ändert sich mit dem Inhalt
  var h = 0, s = JSON.stringify([Q.title, Q.cats, Q.rows]);
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  window.QKEY = (Q.id || '') + '-' + h;
  window.DBL = Q.dbl;
  window.XCFG = Q.x;

  var hint = document.getElementById('hint');
  if (hint) hint.remove();
  document.title = title;
  /* im Quizmaster umgestelltes Design bleibt auch nach dem Neuladen */
  var design = null;
  window.QTHEME = Q.theme || 'dunkel';
  /* gemerkt wird „gewählt|Design der Datei“: Wird es im Editor geändert, gilt wieder die Datei */
  try { design = (localStorage.getItem('design:' + window.QKEY) || '').split('|'); } catch (e) {}
  document.documentElement.dataset.theme = design && design[1] === window.QTHEME ? design[0] : window.QTHEME;
  var style = document.createElement('style');
  style.textContent = GAME.css;
  document.head.appendChild(style);
  document.body.insertAdjacentHTML('afterbegin', GAME.html.split('%%TITLE%%').join(esc(title)).split('%%GRID%%').join(g));
})();
