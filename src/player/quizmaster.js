/* Quizmaster-Fenster: nur Anzeige und Bedienung. Spielstand und Regeln bleiben im Spiel,
   dieses Fenster liest sie über window.SHOW (extras.js) und schickt Aktionen dorthin zurück. */
(function(game){
var w=null,sig='',timer=null;
function stufenKnoepfe(a){var h=a.art==='hinweise';return'<p><b>'+(h?'Hinweise: '+a.n+' von '+a.max:'Bild: Stufe '+a.n+' von '+a.max)+'</b> '+button('schaerfer',h?'Nächster Hinweis (W)':'Schärfer (W)',null,a.n>=a.max?' disabled':'')+' '+button('unschaerfer',h?'Hinweis zurück (Umschalt+W)':'Unschärfer (Umschalt+W)',null,a.n?'':' disabled')+'</p>'}
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML.replace(/"/g,'&quot;')}
function join(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1]}
function button(action,label,i,attrs){return'<button data-a="'+action+'"'+(i==null?'':' data-i="'+i+'"')+(attrs||'')+'>'+label+'</button>'}

function teamsView(s){
 var x=s.x;
 return s.teams.map(function(t,i){
  var joker='';
  if(x.steal)joker=x.thief>=0&&x.thief!==i&&!(parseInt(t.points,10)>0)?'<div class="joker">keine Punkte</div>':'<div class="joker">'+button('steal',x.thief<0?'klaut':x.thief===i?'klaut ✓':'beklauen',i,x.thief===i?' class="on"':'')+'</div>';
  var field=function(f){return'<div class="'+f+'" contenteditable="true" data-f="'+f+'" data-i="'+i+'">'+esc(t[f])+'</div>'};
  return'<div class="team">'+field('name')+field('points')+'<div class="pm"><span class="plus" data-a="plus" data-i="'+i+'">+'+s.values[0]+'</span><span class="minus" data-a="minus" data-i="'+i+'">−'+s.values[1]+'</span></div>'+joker+(s.wahl?'<div class="joker">'+button('fifty',t.fifty?'50:50 benutzt':'50:50',i,t.fifty||s.halb?' disabled':'')+'</div>':'')+'</div>';
 }).join('');
}
function questionView(s){
 if(s.menu)return'<h2>Starte im Hauptfenster zuerst das Spiel.</h2>';
 var q=game.question();
 if(!q)return'<h2>Keine Frage offen. Klick unten auf ein Feld.</h2>'+button('roll','🎲 Zufall',null,s.rolling?' disabled':'')+(s.picked?' '+button('openpick','Gewählte Frage öffnen'):'');
 return'<h2>'+esc(q.title)+'</h2>'
  +(s.gate?'<p>'+button('gate','▶ Einblendung wegklicken und starten',null,' class="on"')+'</p>':'')
  +(s.timer?'<p><b id="tm"></b><button id="tgo" data-a="tstart">'+(s.running?'⏸ Timer stoppen (T)':'▶ Timer starten (T)')+'</button> '+button('treset','↺ Neu')+'</p>':'')
  +(s.auf?stufenKnoepfe(s.auf):'')
  +s.media.map(function(m,i){return'<p>'+button('media',(m.playing?'⏸ ':'▶ ')+(m.video?'Video':'Ton')+(m.solution?' (Lösung)':' (Frage)'),i)+' '+button('rewind','↺ Von vorn',i)+'</p>'}).join('')
  +'<div class="two"><div><b>Frage</b>'+q.front+'</div><div class="sol"><b>Lösung</b>'+q.back+'</div></div>'
  +'<p>'+button('reveal','Lösung aufdecken (Leertaste)',null,s.shown?' disabled':'')+' '+button('close','Frage schließen (Esc)')+'</p>';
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
 if(!t)return s.ties.map(function(g,k){return'<div class="tie">⚖ Gleichstand ('+g.points+'): <b>'+esc(join(g.names))+'</b> '+button('tie','Stichfrage starten',k)+'</div>'}).join('');
 var body=t.winners?'<p>Gewonnen: <b>'+esc(join(t.winners))+'</b></p>'
  :t.names.map(function(n,i){return'<p class="guess">'+esc(n)+'<br><input data-f="guess" data-i="'+i+'" value="'+esc(t.guesses[i])+'" inputmode="decimal"></p>'}).join('')+(t.warn?'<p class="warn">'+esc(t.warn)+'</p>':'')+'<br>'+button('tsolve','Auflösen')+' '+button('tnext','Andere Frage')+' ';
 return'<div class="tie"><b>⚖ Stichfrage</b><p>'+esc(t.q)+'<br>Lösung (nur für dich): <b>'+esc(t.a)+'</b></p>'+body+button('tclose',t.winners?'Zurück zum Spiel':'Abbrechen')+'</div>';
}
function toolsView(s){
 if(s.menu)return'';
 var x=s.x,d=s.dbl;
 var dbl='<p id="dbl"><b>✖2 Doppelte Punkte:</b> '+[['auto','Automatik (letzte '+d.n+')'],['on','Immer an'],['off','Aus']].map(function(m){return button('dbl'+m[0],m[1],null,d.mode===m[0]?' class="on"':'')}).join(' ')+' '+d.text+'</p>';
 var steal='';
 if(x.steal)steal=' <b>'+(!s.teams.some(function(t,i){return i!==x.thief&&parseInt(t.points,10)>0})?'Niemand sonst hat Punkte. Es kann nichts geklaut werden.':x.thief>=0?'Bei wem wird geklaut?':'Wer darf bis zu '+x.amount+' Punkte klauen?')+'</b> '+button('nosteal','Niemand klaut');
 return dbl+'<p>'+button('undo','↶ Punkte zurück')+' '+button('win','🏆 Siegerehrung')+' '+button('recap','📋 Rückblick')+' '+button('stats','📊 Statistik')+' '+(s.hatFin&&!s.fin?button('fin','🏁 Finale')+' ':'')+button('xshow','🎁 Überraschungen zeigen')+' '+button('xon','🎁 Überraschungen: '+(x.on?'an':'aus'))+steal+'</p>';
}
function boardView(){
 var b=game.board(),n=0;
 return'<table><tr>'+b.cats.map(function(c){return'<th>'+esc(c)+'</th>'}).join('')+'</tr>'+b.rows.map(function(r){return'<tr>'+r.map(function(c){return'<td data-a="cell" data-i="'+(n++)+'" class="'+c.cls+'"><b>'+(c.star?'★ ':'')+esc(c.points)+'</b><br>'+esc(c.text)+'</td>'}).join('')+'</tr>'}).join('')+'</table>';
}
function draw(){
 if(!w||w.closed){clearInterval(timer);timer=null;return}
 clock();
 var d=w.document,f=d.activeElement;
 // nicht neu aufbauen, solange ein Knopf gedrückt ist oder im Feld getippt wird: sonst ginge der Klick bzw. die Eingabe verloren
 if(d.querySelector('[data-a]:active')||(f&&f.getAttribute('data-f')&&d.hasFocus()))return;
 var s=game.state(),key=JSON.stringify(s);
 if(key!==sig){
  sig=key;
  var root=w.document.getElementById('root'),html='<div class="teams">'+teamsView(s)+'</div><div id="now">'+questionView(s)+'</div>'+finView(s)+tieView(s)+toolsView(s)+boardView();
  if(root.x!==html){root.innerHTML=html;root.x=html}
 }
 clock();
}
function clock(){
 var tm=w.document.getElementById('tm'),t=game.timer();
 if(tm){tm.textContent=t.label;tm.className=t.warn?'late':''}
}
function redraw(){sig='';setTimeout(draw,30)}
function act(a,i){game.action(a,i);setTimeout(draw,60);if(a==='tsolve')w.focus()}

var open=document.createElement('button');
open.id='qm-open';open.className='side-btn';open.textContent='Quizmaster';
document.body.appendChild(open);
open.addEventListener('click',function(e){
 e.stopPropagation();open.blur();
 w=window.open('','quizmaster','width=1000,height=750');
 if(!w){alert('Bitte Pop-ups für diese Seite erlauben.');return}
 var d=w.document;d.open();d.write('<!DOCTYPE html><meta charset="utf-8"><title>Quizmaster</title><style>'+GAME.qmCss+'</style><div id="root"></div>');d.close();
 d.documentElement.dataset.theme=document.documentElement.dataset.theme;
 d.addEventListener('click',function(ev){var x=ev.target.closest('[data-a]');if(x)act(x.getAttribute('data-a'),+x.getAttribute('data-i'))});
 d.addEventListener('input',function(ev){var x=ev.target,k=x.getAttribute('data-f'),i=+x.getAttribute('data-i');if(k==='guess')game.guess(i,x.value);else if(k==='bet')game.bet(i,x.value);else if(k)game.edit(i,k,x.textContent)});
 d.addEventListener('focusin',function(ev){if(ev.target.getAttribute('data-f')==='points')game.snap()});
 d.addEventListener('focusout',redraw);
 d.addEventListener('keydown',function(ev){if(ev.target.getAttribute('data-f')){if(ev.key==='Enter'){ev.preventDefault();ev.target.blur()}return}if(ev.key==='t'||ev.key==='T')act('tstart');else if(ev.key===' '){ev.preventDefault();act('reveal')}else if(ev.key==='Escape')act('close');else if((ev.key==='w'||ev.key==='W')&&!ev.repeat)act(ev.shiftKey?'unschaerfer':'schaerfer')});
 sig='';clearInterval(timer);timer=setInterval(draw,100);draw();if(window.bxWatch)bxWatch(d);
});
// solange das Fenster offen ist, braucht das übertragene Spiel keine Bedienknöpfe
setInterval(function(){document.body.classList.toggle('qm-on',!!(w&&!w.closed))},300);
window.addEventListener('pagehide',function(){if(w&&!w.closed)w.close()});
})(window.SHOW);
