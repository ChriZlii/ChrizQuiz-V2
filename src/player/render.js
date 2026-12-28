/* Baut das Spiel aus window.QUIZ auf. CSS und HTML setzt build.js als GAME ein. */
(function () {
  var Q = window.QUIZ;
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;'); };
  // eingebettete Medien (eine Datei); im Ordnerformat bleibt der relative Pfad stehen
  var media = function (h) {
    return h.replace(/(src=")media\/([^"]+)"/g, function (all, pre, name) { var u = Q.media && Q.media[name]; return u ? pre + u.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"' : all; });
  };
  var title = Q.title || 'Quiz';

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
      g += '<div class="cell-group grid-cell" role="cell" id="cell-' + r + '-' + c + '"' + (x.all ? ' data-all="1"' : '') + (x.ann ? ' data-ann="1"' : '') + (x.art ? ' data-art="' + esc(x.art) + '"' : '') +
        (x.x && full ? ' data-fix="' + esc(x.x) + '"' : '') + ' tabindex="0" aria-label="' + esc(row.points) + '" data-row="' + (r + 1) + '" data-col="' + c + '">' +
        '<div class="cell ' + (full ? 'points' : 'inert') + '"><div class="cell-inner" data-category="' + esc(Q.cats[c]) + '">' + (full ? esc(row.points) : '&mdash;') + '</div>\n' +
        '<div class="front answer" tabindex="0">' + media(x.q) + (x.art === 'hinweise' ? '<ol class="hints">' + x.h.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : '') +
        (x.art === 'mc' ? '<ol class="wahl">' + x.o.map(function (t, i) { return '<li' + (i === x.r ? ' data-r="1"' : '') + '>' + esc(t) + '</li>'; }).join('') + '</ol>' : '') + '</div>\n<div class="back question" tabindex="0">' + media(x.a) + '</div>\n</div></div>';
    });
    g += '</div>';
  });
  g += '</div>\n';

  // Schlüssel für den gespeicherten Spielstand: ändert sich mit dem Inhalt
  var h = 0, s = JSON.stringify([Q.title, Q.cats, Q.rows]);
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  window.QKEY = (Q.id || '') + '-' + h;
  window.TIEQ = Q.tie;
  window.FIN = Q.fin;
  window.DBL = Q.dbl;
  window.XCFG = Q.x;

  var hint = document.getElementById('hint');
  if (hint) hint.remove();
  document.title = title;
  document.documentElement.dataset.theme = Q.theme || 'dunkel';
  var style = document.createElement('style');
  style.textContent = GAME.css;
  document.head.appendChild(style);
  document.body.insertAdjacentHTML('afterbegin', GAME.html.split('%%TITLE%%').join(esc(title)).split('%%GRID%%').join(g));
})();
