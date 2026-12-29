/* Quizmaster-Fenster: nur Anzeige und Bedienung. Spielstand und Regeln bleiben im Spiel,
   dieses Fenster liest sie über window.SHOW (extras.js) und schickt Aktionen dorthin zurück. */
(function(game){
var w=null,sig='',timer=null,cell=null,sel=0;
function stufenKnoepfe(a){var h=a.art==='hinweise';return'<span><b>'+(h?'Hinweise: '+a.n+' von '+a.max:'Bild: Stufe '+a.n+' von '+a.max)+'</b> '+button('schaerfer',h?'Nächster Hinweis (W)':'Schärfer (W)',null,a.n>=a.max?' disabled':'')+' '+button('unschaerfer',h?'Hinweis zurück (Umschalt+W)':'Unschärfer (Umschalt+W)',null,a.n?'':' disabled')+'</span>'}
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML.replace(/"/g,'&quot;')}
function join(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1]}
function button(action,label,i,attrs){return'<button data-a="'+action+'"'+(i==null?'':' data-i="'+i+'"')+(attrs||'')+'>'+label+'</button>'}

// gesperrt mit Grund als Tooltip; ohne Grund bedienbar
function lock(grund){return grund?' disabled title="'+grund+'"':''}
// Grund, der alles sperrt, was die offene Frage oder eine laufende Sonderrunde stören würde
function belegt(s){return s.fin?'Das Finale läuft':s.tie?'Die Stichfrage läuft':s.cell?'Eine Frage ist offen':/^(win|recap|stats)$/.test(s.ansicht)?'Erst die offene Ansicht schließen':''}
function teamsView(s){
 var x=s.x,zu=lock(s.fin?'Das Finale läuft':s.tie?'Die Stichfrage läuft':s.cell?'':'Keine Frage offen');
 return s.teams.map(function(t,i){
  var joker='',an=sel===i+1,taste=function(k){return an?' data-k="'+k+'"':''};
  if(x.steal)joker=x.thief>=0&&x.thief!==i&&!(parseInt(t.points,10)>0)?'<div class="joker">keine Punkte</div>':'<div class="joker">'+button('steal',x.thief<0?'klaut':x.thief===i?'klaut ✓':'beklauen',i,x.thief===i?' class="on"':'')+'</div>';
  var field=function(f){return'<div class="'+f+'" contenteditable="true" data-f="'+f+'" data-i="'+i+'">'+esc(t[f])+'</div>'};
  return'<div class="team'+(an?' sel':'')+'" data-k="'+(i+1)+'">'+field('name')+field('points')+'<div class="pm">'+button('plus','+'+s.values[0],i,' class="plus"'+taste('↑')+zu)+button('minus','−'+s.values[1],i,' class="minus"'+taste('↓')+zu)+'</div>'+joker+(s.wahl?'<div class="joker">'+button('fifty',t.fifty?'50:50 benutzt':'50:50',i,lock(t.fifty?'Schon benutzt':s.halb?'Schon halbiert':s.gate?'Erst die Einblendung wegklicken':''))+'</div>':'')+'</div>';
 }).join('');
}
// Meldet oben auf der Bühne, was das Spielfenster gerade verdeckt
function noteView(s){
 var e=s.einblendung;if(s.menu||!e)return'';
 return'<div id="ein" role="status"><span><small>📺 Einblendung im Spielfenster</small><b>'+esc(e.title)+'</b> '+esc(e.text)+'</span>'+button(e.art,e.art==='gate'?'▶ Wegklicken und starten':'✖ Wegklicken')+'</div>';
}
// Die Bühne zeigt genau eines: Menü-Hinweis, Frage, Finale, Stichfrage oder Spielfeld
function stageView(s){
 if(s.menu)return'<h2>Starte im Hauptfenster zuerst das Spiel.</h2>';
 var q=game.question();
 if(q)return'<div id="now"'+(s.shown?' class="auf"':'')+'><p class="stand">'+(s.shown?'✓ Lösung wird im Spielfenster gezeigt':'🔒 Lösung noch verdeckt')+'</p><h2>'+esc(q.title)+'</h2><div class="two"><div><b>Frage</b>'+q.front+'</div><div class="sol"><b>Lösung</b>'+q.back+'</div></div></div>';
 return s.fin?finView(s):tieView(s)+(s.tie?'':boardView(s));
}
// Steuerung der offenen Frage; eigener Behälter, damit Timer und Medien die Fragebilder nicht neu aufbauen
function ctlView(s){
 if(s.menu||!game.question())return'';
 return'<div id="haupt" class="row">'+button('reveal','Lösung aufdecken (Leertaste)',null,lock(s.shown?'Schon aufgedeckt':''))+button('close','Frage schließen (Esc)')+'</div><div class="row">'
  +(s.timer?'<span><b id="tm"></b><button id="tgo" data-a="tstart">'+(s.running?'⏸ Timer stoppen (T)':'▶ Timer starten (T)')+'</button> '+button('treset','↺ Neu',null,lock(s.timerNeu?'Der Timer ist unberührt':''))+'</span>':'')
  +(s.auf?stufenKnoepfe(s.auf):'')
  +s.media.map(function(m,i){return'<span>'+button('media',(m.playing?'⏸ ':'▶ ')+(m.video?'Video':'Ton')+(m.solution?' (Lösung)':' (Frage)'),i)+' '+button('rewind','↺ Von vorn',i)+'</span>'}).join('')+'</div>';
}
// Hauptknöpfe zur Auswahl der nächsten Frage; die zur offenen stehen auf der Bühne
function mainView(s){
 if(s.menu)return'';
 if(game.question())return'';
 return button('roll','🎲 Zufall',null,lock(belegt(s)||(s.rolling?'Läuft schon':s.offen?'':'Alle Fragen gespielt')))+(s.picked?button('openpick','Gewählte Frage öffnen',null,lock(belegt(s))):'')+'<span>Keine Frage offen. Klick auf ein Feld.</span>';
}
function finView(s){
 var f=s.fin;if(!f)return'';
 var body=f.names.map(function(n,i){
  if(!f.phase)return'<p class="guess">'+esc(n)+' (höchstens '+f.max[i]+')<br>'+(f.max[i]?'<input data-f="bet" data-i="'+i+'" value="'+esc(f.bet[i])+'" inputmode="numeric">':'setzt 0')+'</p>';
  var e=f.max[i]?+f.bet[i]:0;
  return'<p>'+esc(n)+': Einsatz '+e+(f.phase===2?' '+button('fyes','✓ richtig',i,f.res[i]>0?' class="on"':'')+' '+button('fno','✗ falsch',i,f.res[i]<0?' class="on"':''):'')+'</p>';
 }).join('');
 return'<div class="tie"><b>🏁 Finale</b><p>'+esc(f.q)+'<br>Lösung (nur für dich): <b>'+esc(f.a)+'</b></p>'+body+(f.warn?'<p class="warn">'+esc(f.warn)+'</p>':'')
  +(f.phase<2?button('fnext',f.phase?'Lösung zeigen':'Frage zeigen')+' ':'')+button('fclose',f.phase<2?'Abbrechen':'Zurück zum Spiel')+'</div>';
}
function tieView(s){
 var t=s.tie;
 if(!t)return s.ties.map(function(g,k){return'<div class="tie">⚖ Gleichstand ('+g.points+'): <b>'+esc(join(g.names))+'</b> '+button('tie','Stichfrage starten',k,lock(belegt(s)))+'</div>'}).join('');
 var body=t.winners?'<p>Gewonnen: <b>'+esc(join(t.winners))+'</b></p>'
  :t.names.map(function(n,i){return'<p class="guess">'+esc(n)+'<br><input data-f="guess" data-i="'+i+'" value="'+esc(t.guesses[i])+'" inputmode="decimal"></p>'}).join('')+(t.warn?'<p class="warn">'+esc(t.warn)+'</p>':'')+'<br>'+button('tsolve','Auflösen')+' '+button('tnext','Andere Frage')+' ';
 return'<div class="tie"><b>⚖ Stichfrage</b><p>'+esc(t.q)+'<br>Lösung (nur für dich): <b>'+esc(t.a)+'</b></p>'+body+button('tclose',t.winners?'Zurück zum Spiel':'Abbrechen')+'</div>';
}
// Umschalter für das, was im Spielfenster zu sehen ist: der aktive trägt ✓
function sicht(s,a,label,grund){var an=s.ansicht===a;return button(a,(an?'✓ ':'')+label,null,(an?' class="on" aria-pressed="true"':'')+lock(an?'':grund))}
// abseits der übrigen Knöpfe, damit er nicht versehentlich gedrückt wird
function undoView(s){return s.menu?'':'<div class="undo">'+button('undo','↶ Punkte zurück'+(s.zurueck?' ('+esc(s.zurueck)+')':''),null,' data-k="Z"'+lock(s.zurueck?'':'Noch keine Punkte vergeben'))+'</div>'}
function stealView(s){
 var x=s.x;
 if(s.menu||!x.steal)return'';
 return'<p><b>'+(!s.teams.some(function(t,i){return i!==x.thief&&parseInt(t.points,10)>0})?'Niemand sonst hat Punkte. Es kann nichts geklaut werden.':x.thief>=0?'Bei wem wird geklaut?':'Wer darf bis zu '+x.amount+' Punkte klauen?')+'</b> '+button('nosteal','Niemand klaut')+'</p>';
}
function toolsView(s){
 if(s.menu)return'';
 var x=s.x,d=s.dbl;
 var dbl='<p id="dbl"><b>✖2 Doppelte Punkte:</b> <span class="seg">'+[['auto','Automatik (letzte '+d.n+')'],['on','Immer an'],['off','Aus']].map(function(m){return button('dbl'+m[0],m[1],null,(d.mode===m[0]?' class="on"':'')+lock(m[0]==='auto'&&!d.n?'In diesem Quiz nicht vorgesehen':''))}).join('')+'</span> '+d.text+'</p>';
 var frage=s.cell?'Eine Frage ist offen':'';
 var ende='<span class="grp" id="ende"><b>Spielende:</b>'+sicht(s,'win','🏆 Siegerehrung',frage)+sicht(s,'recap','📋 Rückblick',frage||(s.gespielt?'':'Noch nichts gespielt'))+sicht(s,'stats','📊 Statistik',frage||(s.punkte?'':'Noch keine Punkte vergeben'))+(s.hatFin&&!s.fin?button('fin','🏁 Finale',null,lock(belegt(s))):'')+'</span>';
 var ueber='<span class="grp">'+button('xon','🎁 Überraschungen',null,' class="switch" role="switch" aria-checked="'+x.on+'"')+sicht(s,'xshow','Zeigen',x.on?'':'Überraschungen sind aus')+'</span>';
 return dbl+'<p id="ansicht" class="row">'+ende+ueber+button('zu','✖ Schließen',null,lock(s.ansicht?'':'Es ist nichts geöffnet'))+'</p>';
}
function boardView(s){
 var b=game.board(),n=0,zu=belegt(s);
 return'<table'+(zu?' class="lock" title="'+zu+'"':'')+'><tr>'+b.cats.map(function(c){return'<th>'+esc(c)+'</th>'}).join('')+'</tr>'+b.rows.map(function(r){return'<tr>'+r.map(function(c){return'<td'+(zu?'':' data-a="cell" data-i="'+n+'"')+(n++,'')+(c.x&&!zu?' title="'+esc(c.x.text)+'"':'')+' class="'+c.cls+'"><b>'+esc(c.points)+'</b>'+(c.x?'<em>★ '+c.x.name+'</em>':'')+'<span>'+esc(c.text)+'</span></td>'}).join('')+'</tr>'}).join('')+'</table>';
}
function draw(){
 if(!w||w.closed){clearInterval(timer);timer=null;return}
 clock();
 var d=w.document,f=d.activeElement;
 // nicht neu aufbauen, solange ein Knopf gedrückt ist oder im Feld getippt wird: sonst ginge der Klick bzw. die Eingabe verloren
 if(d.querySelector('[data-a]:active')||(f&&f.getAttribute('data-f')&&d.hasFocus()))return;
 var s=game.state(),key=sel+JSON.stringify(s);
 if(key!==sig){
  sig=key;
  fill('top',toolsView(s));
  // beim Öffnen und Schließen einer Frage beginnt die Bühne oben
  if(s.cell!==cell)d.getElementById('mid').scrollTop=0;
  cell=s.cell;
  fill('note',noteView(s));
  fill('card',stageView(s));
  fill('ctl',ctlView(s));
  fill('teams',stealView(s)+'<div class="teams">'+teamsView(s)+'</div>');
  fill('bar',mainView(s)+undoView(s));
 }
 clock();
}
// nur Geändertes ersetzen; die Elemente selbst bleiben, damit die Mitte nicht zurückspringt
function fill(id,html){var e=w.document.getElementById(id);if(e.x!==html){e.innerHTML=html;e.x=html}}
function clock(){
 var tm=w.document.getElementById('tm'),t=game.timer();
 if(tm){tm.textContent=t.label;tm.className=t.warn?'late':''}
}
function redraw(){sig='';setTimeout(draw,30)}
function act(a,i){game.action(a,i);setTimeout(draw,60);if(a==='tsolve')w.focus()}

// Tasten drücken die Knöpfe, so gelten deren Sperren auch hier; Teamwahl wie im Spielfenster (10 = „1“, dann „0“)
function tasten(ev){
 if(ev.target.getAttribute('data-f')){if(ev.key==='Enter'){ev.preventDefault();ev.target.blur()}return}
 if(ev.ctrlKey||ev.altKey||ev.metaKey)return;
 var k=ev.key.toLowerCase(),d=w.document,press=function(q){var b=d.querySelector(q);if(b)b.click()};
 if(/^[0-9]$/.test(k)){var n=game.state().teams.length,z=sel*10+ +k;if(z>n)z=+k;sel=z<=n?z:0;draw()}
 else if(sel&&(k==='arrowup'||k==='arrowdown')){ev.preventDefault();press('.team.sel .'+(k==='arrowup'?'plus':'minus'))}
 else if(k==='escape'){if(sel){sel=0;draw()}else press('[data-a=close]')}
 else if(k===' '){ev.preventDefault();press('[data-a=reveal]')}
 else if(k==='t')press('[data-a=tstart]');
 else if(k==='z')press('[data-a=undo]');
 else if(k==='w'&&!ev.repeat)press(ev.shiftKey?'[data-a=unschaerfer]':'[data-a=schaerfer]');
}

var open=document.createElement('button');
open.id='qm-open';open.className='side-btn';open.textContent='Quizmaster';
document.body.appendChild(open);
open.addEventListener('click',function(e){
 e.stopPropagation();open.blur();
 w=window.open('','quizmaster','width=1000,height=750');
 if(!w){alert('Bitte Pop-ups für diese Seite erlauben.');return}
 var d=w.document;d.open();d.write('<!DOCTYPE html><meta charset="utf-8"><title>Quizmaster</title><style>'+GAME.qmCss+'</style><div id="root"><div id="top"></div><div id="mid"><div id="note"></div><div id="card"></div><div id="ctl"></div></div><div id="teams"></div><div id="bar"></div></div>');d.close();
 d.documentElement.dataset.theme=document.documentElement.dataset.theme;
 d.addEventListener('click',function(ev){if(sel&&!ev.target.closest('.team.sel')){sel=0;redraw()}var x=ev.target.closest('[data-a]');// ein Doppelklick auf ein Feld darf nicht gleich „Aufdecken“ oder „Schließen“ der neuen Frage treffen
  if(x&&!(ev.detail>1&&x.closest('#haupt')))act(x.getAttribute('data-a'),+x.getAttribute('data-i'))});
 d.addEventListener('input',function(ev){var x=ev.target,k=x.getAttribute('data-f'),i=+x.getAttribute('data-i');if(k==='guess')game.guess(i,x.value);else if(k==='bet')game.bet(i,x.value);else if(k)game.edit(i,k,x.textContent)});
 d.addEventListener('focusin',function(ev){if(ev.target.getAttribute('data-f')==='points')game.snap()});
 d.addEventListener('focusout',redraw);
 d.addEventListener('keydown',tasten);
 sig='';clearInterval(timer);timer=setInterval(draw,100);draw();if(window.bxWatch)bxWatch(d);
});
// solange das Fenster offen ist, braucht das übertragene Spiel keine Bedienknöpfe
setInterval(function(){document.body.classList.toggle('qm-on',!!(w&&!w.closed))},300);
window.addEventListener('pagehide',function(){if(w&&!w.closed)w.close()});
})(window.SHOW);
