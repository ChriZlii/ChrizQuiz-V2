/* Quizmaster-Fenster: nur Anzeige und Bedienung. Spielstand und Regeln bleiben im Spiel,
   dieses Fenster liest sie über window.SHOW (extras.js) und schickt Aktionen dorthin zurück. */
(function(game){
var w=null,sig='',timer=null,cell=null,sel=0,mehr=false;
/* Anordnung: Spalten mit Breite b und Modulen [Name, Höhenanteil]; Anteil 0 = so hoch wie der Inhalt.
   Halbes und ganzes Fenster haben je eine eigene, beide bleiben im Browser gespeichert. */
var MODULE={uebersicht:['Übersicht','card'],frage:['Frage','frage'],loesung:['Lösung','loes'],steuer:['Knöpfe','ctl'],timer:['Timer','zeit'],spieler:['Spieler','teams']};
var STANDARD='{"schmal":[{"b":100,"m":[["uebersicht",100],["frage",60],["loesung",32],["steuer",0],["timer",0],["spieler",0]]}],"breit":[{"b":66,"m":[["uebersicht",100],["frage",60],["loesung",32],["steuer",0],["timer",0]]},{"b":34,"m":[["spieler",100]]}]}';
var FEST=/^(steuer|timer)$/; // immer so hoch wie ihr Inhalt
var plan=JSON.parse(STANDARD),ordnen=false,probe='frage',bau='',zug=null;
function gueltig(l){return Array.isArray(l)&&l.every(function(c){return c&&c.b>0&&Array.isArray(c.m)&&c.m.length&&c.m.every(function(m){return m[1]>=0})})&&[].concat.apply([],l.map(function(c){return c.m.map(function(m){return m[0]})})).sort().join()===Object.keys(MODULE).sort().join()}
try{var alt=JSON.parse(localStorage.getItem('qm-layout'));plan.uhr=!!alt.uhr;plan.design=/^(dunkel|hell|neon)$/.test(alt.design)?alt.design:'';['schmal','breit'].forEach(function(k){if(!/"timer"/.test(JSON.stringify(alt[k])))alt[k].forEach(function(c){var i=c.m.findIndex(function(m){return m[0]==='steuer'});if(i>=0)c.m.splice(i+1,0,['timer',0])});if(gueltig(alt[k]))plan[k]=alt[k]})}catch(e){}
function merken(){try{localStorage.setItem('qm-layout',JSON.stringify(plan))}catch(e){}}
function groesse(){return w.innerWidth>=1300?'breit':'schmal'}
// Ohne Frage stehen Übersicht und Spieler da, mit Frage alles andere; die Übersicht macht dann Platz
// plan.uhr: Timer auch ohne offene Frage zeigen
function zuSehen(s){var feld='uebersicht,'+(plan.uhr?'timer,':'')+'spieler';return ordnen?(probe==='frage'?'frage,loesung,steuer,timer,spieler':feld):s.menu?'uebersicht':s.cell?'frage,loesung,steuer,'+(s.timer?'timer,':'')+'spieler':feld}
function aufbauen(s){
 var k=groesse(),seh=zuSehen(s),key=[k,seh,ordnen,JSON.stringify(plan[k])].join();if(key===bau)return;bau=key;
 var d=w.document,mid=d.getElementById('mid'),el=function(c){var e=d.createElement('div');e.className=c;return e};
 var teile={};Object.keys(MODULE).forEach(function(n){teile[n]=d.getElementById('m-'+n)});
 var lager=d.getElementById('lager');Object.keys(teile).forEach(function(n){lager.appendChild(teile[n])});mid.textContent='';
 d.getElementById('root').classList.toggle('ordnen',ordnen);
 plan[k].forEach(function(c,ci){
  var da=c.m.filter(function(m){return seh.split(',').indexOf(m[0])>=0});if(!da.length)return;
  if(mid.firstChild){var tv=el('teiler senk');tv.setAttribute('data-c',ci);mid.appendChild(tv)}
  var sp=el('spalte');sp.style.flexGrow=c.b;sp.setAttribute('data-c',ci);mid.appendChild(sp);
  var voll=da.some(function(m){return m[1]>0&&!FEST.test(m[0])});
  da.forEach(function(m,i){
   if(i){
    // Knöpfe und Timer sind immer so hoch wie ihr Inhalt; die Linie verteilt die Höhe zwischen den Modulen darum herum
    var flex=function(x){return !FEST.test(x[0])},vor=da.slice(0,i).filter(flex).pop(),nach=da.slice(i).filter(flex)[0],tw=el('teiler waag'+(vor&&nach?'':' fest'));
    if(vor&&nach)tw.setAttribute('data-paar',vor[0]+' '+nach[0]);sp.appendChild(tw)}
   var g=(voll&&FEST.test(m[0])?0:m[1])||(!voll&&i===da.length-1?1:0);teile[m[0]].style.flex=g?g+' 1 0px':FEST.test(m[0])?'0 0 auto':'0 1 auto';sp.appendChild(teile[m[0]]);
  });
 });
 passend();
}
function finde(name){var l=plan[groesse()];for(var c=0;c<l.length;c++)for(var i=0;i<l[c].m.length;i++)if(l[c].m[i][0]===name)return{c:c,i:i}}
// setzt ein Modul über, unter oder als eigene Spalte neben ein anderes
function setzen(name,ziel,seite){
 if(name===ziel)return;var l=plan[groesse()],v=finde(name),m=l[v.c].m.splice(v.i,1)[0];
 var z=finde(ziel),c=l[z.c];
 if(seite==='links'||seite==='rechts'){c.b/=2;l.splice(z.c+(seite==='rechts'?1:0),0,{b:c.b,m:[[name,100]]})}
 else{m[1]=/steuer|timer|spieler/.test(name)?0:c.m[z.i][1]||50;c.m.splice(z.i+(seite==='unten'?1:0),0,m)}
 plan[groesse()]=l.filter(function(x){return x.m.length});merken();redraw();
}
function zielBei(x,y){
 var d=w.document,e=d.elementFromPoint(x,y),m=e&&e.closest('.modul');if(!m||m.id==='m-'+zug.name)return null;
 var b=m.getBoundingClientRect(),breit=w.innerWidth/(d.querySelectorAll('.spalte').length+1)>=230,a={oben:(y-b.top)/b.height,unten:(b.bottom-y)/b.height};
 if(breit){a.links=(x-b.left)/b.width;a.rechts=(b.right-x)/b.width}
 var seite=Object.keys(a).sort(function(p,q){return a[p]-a[q]})[0];
 return{name:m.id.slice(2),seite:seite,b:b};
}
function ziehen(ev){
 if(!zug)return;var d=w.document;
 if(zug.name){
  var z=zug.ziel=zielBei(ev.clientX,ev.clientY),o=d.getElementById('ziel');o.style.display=z?'block':'none';
  if(z){var h=/oben|unten/.test(z.seite);o.style.left=(z.seite==='rechts'?z.b.left+z.b.width/2:z.b.left)+'px';o.style.top=(z.seite==='unten'?z.b.top+z.b.height/2:z.b.top)+'px';o.style.width=z.b.width/(h?1:2)+'px';o.style.height=z.b.height/(h?2:1)+'px'}
  return;
 }
 // Trennlinie: die beiden Nachbarn teilen sich den Platz neu
 var p=zug.senk?ev.clientX-zug.x:ev.clientY-zug.y,min=zug.senk?230:60;p=Math.max(min-zug.a,Math.min(zug.b-min,p));
 if(zug.a+zug.b<2*min)return;
 zug.vor.style.flex=(zug.a+p)+' 1 0px';zug.nach.style.flex=(zug.b-p)+' 1 0px';passend();
}
function greifen(ev){
 if(!ordnen)return;var g=ev.target.closest('.griff'),t=ev.target.closest('.teiler');if(!g&&!t||ev.button||t&&t.classList.contains('fest'))return;ev.preventDefault();
 if(g){g.focus();zug={name:g.parentNode.id.slice(2)};g.parentNode.classList.add('zieht');return}
 var senk=t.classList.contains('senk'),mass=function(e){var b=e.getBoundingClientRect();return senk?b.width:b.height};
 var paar=senk?[t.previousSibling,t.nextSibling]:t.getAttribute('data-paar').split(' ').map(function(n){return w.document.getElementById('m-'+n)});
 // alle Nachbarn erst auf ihre jetzige Größe festlegen, damit beim Ziehen nichts springt
 var alle=[].filter.call(t.parentNode.children,function(e){return!e.classList.contains('teiler')&&!FEST.test(e.id.slice(2))});
 alle.forEach(function(e){e.neu=mass(e)});alle.forEach(function(e){e.style.flex=e.neu+' 1 0px'});
 zug={senk:senk,vor:paar[0],nach:paar[1],x:ev.clientX,y:ev.clientY,a:mass(paar[0]),b:mass(paar[1])};
}
function loslassen(ab){
 var z=zug,d=w.document;if(!z)return;zug=null;d.getElementById('ziel').style.display='none';
 d.querySelectorAll('.zieht').forEach(function(e){e.classList.remove('zieht')});
 if(z.name){if(z.ziel&&ab!==true)setzen(z.name,z.ziel.name,z.ziel.seite);return}
 var l=plan[groesse()];
 if(z.senk)d.querySelectorAll('.spalte').forEach(function(e){l[+e.getAttribute('data-c')].b=Math.round(e.getBoundingClientRect().width)});
 else z.vor.parentNode.querySelectorAll('.modul').forEach(function(e){var f=finde(e.id.slice(2)),m=l[f.c].m[f.i];if(!FEST.test(m[0])&&(m[1]||e===z.vor||e===z.nach))m[1]=Math.round(e.getBoundingClientRect().height)});
 merken();redraw();
}
// Pfeiltasten am Griff tun dasselbe wie Ziehen
function ruecken(name,k){
 var d=w.document,m=d.getElementById('m-'+name),sp=m.parentNode,l=[].slice.call(sp.querySelectorAll('.modul')),i=l.indexOf(m),sps=[].slice.call(d.querySelectorAll('.spalte')),c=sps.indexOf(sp),n;
 if(k==='arrowup')n=l[i-1]&&[l[i-1],'oben'];else if(k==='arrowdown')n=l[i+1]&&[l[i+1],'unten'];
 else{var neben=sps[c+(k==='arrowleft'?-1:1)];n=neben?[neben.querySelector('.modul:last-child'),'unten']:l.length>1&&w.innerWidth/(sps.length+1)>=230&&[l[i?0:1],k==='arrowleft'?'links':'rechts']}
 if(n){setzen(name,n[0].id.slice(2),n[1]);setTimeout(function(){var g=d.querySelector('#m-'+name+' .griff');if(g)g.focus()},120)}
}
function ordnenView(){
 return ordnen?'<span>Modul am Balken ziehen, Größe an der Linie ändern.</span><span class="seg">'+button('probe','Ohne Frage',0,probe==='frage'?'':' class="on"')+button('probe','Mit Frage',1,probe==='frage'?' class="on"':'')+'</span>'+(probe==='frage'?'':button('uhr','Timer anzeigen',null,' class="switch" role="switch" aria-checked="'+!!plan.uhr+'"'))+button('standard','Zurücksetzen')+button('ordnen','Fertig',null,' class="on"'):'';
}
function mitStufen(html){var a='<div id="auf"></div>',i=html.lastIndexOf('<ol class="hints">');return i<0?html+a:html.slice(0,i)+a+html.slice(i)}
// Hinweise und Bild aufdecken: steht in der Fragekarte direkt unter der Frage, bei Hinweisen mit dem aktuellen Wert
function stufenKnoepfe(a){
 if(!a)return'';
 var h=a.art==='hinweise';
 return'<div class="row stufen">'+(h&&a.wert!=null?'<b class="wert">jetzt '+a.wert+' Punkte</b>':'')+button('schaerfer',h?'Nächster Hinweis (W)':'Schärfer (W)',null,a.n>=a.max?' disabled':'')+button('unschaerfer',h?'Hinweis zurück (Umschalt+W)':'Unschärfer (Umschalt+W)',null,a.n?'':' disabled')+'<span>'+(h?'Hinweis ':'Stufe ')+a.n+' von '+a.max+'</span></div>';
}
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML.replace(/"/g,'&quot;')}
function join(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1]}
function button(action,label,i,attrs){return'<button data-a="'+action+'"'+(i==null?'':' data-i="'+i+'"')+(attrs||'')+'>'+label+'</button>'}

// gesperrt mit Grund als Tooltip; ohne Grund bedienbar
function lock(grund){return grund?' disabled title="'+grund+'"':''}
// Grund, der alles sperrt, was die offene Frage oder eine laufende Sonderrunde stören würde
function belegtFeld(s){return s.fin?'Das Finale läuft':s.cell?'Eine Frage ist offen':/^(win|recap|stats)$/.test(s.ansicht)?'Erst die offene Ansicht schließen':''}
function belegt(s){return s.fin?'Das Finale läuft':s.tie?'Die Stichfrage läuft':s.cell?'Eine Frage ist offen':/^(win|recap|stats)$/.test(s.ansicht)?'Erst die offene Ansicht schließen':''}
function teamsView(s){
 var x=s.x,fin=s.sonder==='fin'&&s.fin,stich=s.sonder==='stich',frei=s.cell&&(!s.sonder||fin||stich&&s.tie&&!s.tie.sieger),zuAlle=lock(frei?'':s.cell?'Schon entschieden':s.fin?'Erst die Einsätze bestätigen':'Keine Frage offen');
 return s.teams.map(function(t,i){
  if(s.duel&&s.duel.length===2&&s.duel.indexOf(i)<0)return''; // beim Duell nur die zwei Gegner, „dabei ✓“ holt die übrigen zurück
  var zu=!zuAlle&&stich&&s.tie.wer.indexOf(i)<0?lock('Spielt hier nicht mit'):zuAlle,r=fin?fin.res[i]:0;
  var joker='',an=sel===i+1,taste=function(k){return an?' data-k="'+k+'"':''};
  if(x.steal)joker=x.thief>=0&&x.thief!==i&&!(parseInt(t.points,10)>0)?'<div class="joker">keine Punkte</div>':'<div class="joker">'+button('steal',x.thief<0?'klaut':x.thief===i?'klaut ✓':'beklauen',i,x.thief===i?' class="on"':'')+'</div>';
  if(s.duel){var dabei=s.duel.indexOf(i)>=0;joker+='<div class="joker">'+button('duel',dabei?'⚔ dabei ✓':'⚔ Duell',i,dabei?' class="on"':s.duel.length>1?' disabled':'')+'</div>'}
  var field=function(f){return'<div class="'+f+'" contenteditable="true" data-f="'+f+'" data-i="'+i+'">'+esc(t[f])+'</div>'};
  return'<div class="team'+(an?' sel':'')+'" data-k="'+(i+1)+'">'+field('name')+field('points')+tippFeld(s,t,i)+'<div class="pm">'+button('plus',stich?'🏅 gewinnt':fin?(r>0?'✓ ':'')+'+'+fin.setzt[i]:'+'+s.values[0],i,' class="plus'+(r>0?' on':'')+'"'+taste('↑')+zu)+(stich?'':button('minus',(r<0?'✗ ':'')+'−'+(fin?fin.setzt[i]:s.values[1]),i,' class="minus'+(r<0?' on':'')+'"'+taste('↓')+zu))+'</div>'+joker+(s.wahl?'<div class="joker">'+button('fifty','50:50',i,' class="fifty'+(t.fifty?' benutzt':'')+'"'+(lock(t.fifty?'Schon benutzt':s.halb?'Schon halbiert':s.gate?'Erst die Einblendung wegklicken':'')||' title="50:50-Joker für dieses Team einsetzen"'))+'</div>':'')+'</div>';
 }).join('');
}
// Meldet oben auf der Bühne, was das Spielfenster gerade verdeckt
function noteView(s){
 var e=s.einblendung;if(s.menu||!e)return'';
 return'<div id="ein" role="status"><span><small>📺 Einblendung im Spielfenster</small><b>'+esc(e.title)+'</b> '+esc(e.text)+'</span>'+button(e.art,e.knopf?e.knopf:e.art==='gate'?'▶ Wegklicken und starten':'✖ Wegklicken')+'</div>';
}
// Ohne offene Frage: Menü-Hinweis, Finaleinsätze oder Spielfeld
function stageView(s){return s.menu?'<h2>Starte im Hauptfenster zuerst das Spiel.</h2>':s.fin&&!s.cell?finView(s):tieView(s)+boardView(s)}
function frageView(s,q){return q?'<div id="now"><h2>'+esc(q.title)+'</h2>'+mitStufen(q.front)+'<div id="med-f"></div></div>':'<p class="leer">Hier steht die offene Frage.</p>'}
function loesungView(s,q){
 if(!q)return'<p class="leer">Hier steht die Lösung, nur für dich.</p>';
 // bei Auswahlfragen ist die richtige Antwort nur in der Liste markiert
 var t=document.createElement('div');t.innerHTML=q.front;var l=[].slice.call(t.querySelectorAll('.wahl li')),i=l.findIndex(function(x){return x.hasAttribute('data-r')});
 return'<div class="sol'+(s.shown?' auf':'')+'"><p class="stand">'+(s.shown?'✓ Aufgedeckt: Alle sehen die Lösung':'🔒 Für die Spieler noch verdeckt')+'</p>'+(i<0?'':'<p class="antw"><b>'+'ABCDEFGH'[i]+'</b> '+esc(l[i].textContent)+'</p>')+q.back+'<div id="med-l"></div></div>';
}
// Steuerung der offenen Frage; eigener Behälter, damit Timer und Medien die Fragebilder nicht neu aufbauen
// Schätz- und Auswahlfragen: Die Antwort steht direkt beim Team, danach vergibt „Auswerten“ die Punkte
function tippFeld(s,m,i){
 var mc=!!s.mc,t=s.mc||s.schaetz;if(!t||!s.cell||s.tie&&s.tie.wer.indexOf(i)<0)return'';
 var joker=mc&&!t.fertig?t.joker:-1,erg=mc&&t.fertig&&t.g[i]?(t.ok[i]?'<b class="ja">✓ richtig</b>':'<b class="nein">✗ falsch</b>'):'';
 return'<div class="guess'+(mc?' buchstabe':'')+'"><input data-f="tipp" data-i="'+i+'" value="'+esc(t.g[i]||'')+'" placeholder="'+(mc?'A–D':'Tipp')+'" aria-label="Antwort von '+esc(m.name)+'"'+(mc?' maxlength="1" autocomplete="off"':' inputmode="decimal" autocomplete="off"')+(t.fertig||joker>=0&&joker!==i?' disabled':'')+'>'+erg+'</div>';
}
function wertenView(s){
 var mc=!!s.mc,t=s.mc||s.schaetz;if(!t)return'';
 return button(mc?'msolve':'ssolve',t.fertig?(s.sonder?'✓ Ausgewertet':mc?(t.ok.some(Boolean)?'✓ Je '+t.je+' Punkte vergeben':'✓ Niemand lag richtig'):'✓ Punkte vergeben'):'Auswerten',null,(t.fertig?'':' class="on"')+(lock(t.fertig?'Schon ausgewertet':'')||' title="'+(s.sonder==='stich'?'Am nächsten dran gewinnt':s.sonder?'Einsatz doppelt zurück oder weg':'Antworten prüfen und Punkte geben')+'"'));
}
function hinweisView(s){
 var t=s.mc||s.schaetz;if(!t)return'';var joker=s.mc&&!t.fertig?t.joker:-1;
 return(joker>=0?'<p class="row"><span>🔒 50:50: Nur '+esc(s.teams[joker].name)+' darf noch antworten.</span>'+button('mfrei','Sperre aufheben')+'</p>':'')+(t.warn?'<p class="warn">'+esc(t.warn)+'</p>':'');
}
// Abspielen und „Von vorn“ stehen in der Karte bei Frage bzw. Lösung, bei mehreren nummeriert wie im Spiel
function mediaView(s,loesung){
 if(s.menu||!s.cell)return'';
 var alle=s.media.map(function(m,i){return{m:m,i:i}}).filter(function(x){return x.m.solution===loesung});
 return alle.map(function(x){var name=esc(x.m.name||(x.m.video?'Video':'Ton'));
  return'<p class="row">'+button('media',(x.m.playing?'⏸ ':'▶ ')+name,x.i)+button('rewind','↺ Von vorn',x.i)+'</p>'}).join('');
}
function ctlView(s){
 if(s.menu||!s.cell)return'<p class="leer">Hier stehen Auswerten, Aufdecken und Schließen.</p>';
 var t=s.mc||s.schaetz;
 return hinweisView(s)+'<div id="haupt" class="row">'+wertenView(s)+button('reveal','Lösung aufdecken',null,' data-k="Leer"'+(s.shown||t&&!t.fertig?'':' class="on"')+lock(s.shown?'Schon aufgedeckt':''))+button('close','Frage schließen',null,' data-k="Esc"'+(s.shown?' class="on"':''))+'</div>';
}
function zeitView(s){
 return(s.cell?s.timer:plan.uhr&&!s.menu)?'<div class="row uhr"><b id="tm"></b><button id="tgo" data-a="tstart" data-k="T">'+(s.running?'⏸ Stoppen':'▶ Timer starten')+'</button>'+button('treset','↺ Neu',null,lock(s.timerNeu?'Der Timer ist unberührt':''))+'<label class="sek">Sekunden <input data-f="sek" value="'+s.sek+'" maxlength="5" autocomplete="off" title="Zeit in Sekunden, auch 1:30"></label></div>':'<p class="leer">Hier steht der Timer der offenen Frage.</p>';
}
// Auswahl der nächsten Frage, oben in der Kopfzeile; während einer Frage gesperrt statt ausgeblendet, damit nichts springt
function wahlView(s){
 return'<span class="row">'+button('roll','🎲 Zufall',null,lock(belegtFeld(s)||(s.rolling?'Läuft schon':s.offen?'':'Alle Fragen gespielt')))+(s.picked&&!s.cell?button('openpick','Gewählte Frage öffnen',null,' class="on"'+lock(belegtFeld(s))):'')+'</span>';
}
// nur die Einsätze; die Finalfrage selbst läuft danach wie jede andere
function finView(s){
 var f=s.fin,q=game.finText();
 return'<div class="tie" id="finale"><b>🏁 Finale: Einsätze eintragen</b><p class="fq">'+esc(q.q)+'</p><p class="fa"><small>Lösung (nur für dich)</small> '+esc(q.a)+'</p><div class="fks">'+f.names.map(function(n,i){
  return'<div class="fk"><b>'+esc(n)+'</b><label>Einsatz (höchstens '+f.max[i]+')'+(f.max[i]?'<input data-f="bet" data-i="'+i+'" value="'+esc(f.bet[i])+'" inputmode="numeric" autocomplete="off">':'<strong>0</strong>')+'</label></div>'}).join('')+'</div>'+(f.warn?'<p class="warn">'+esc(f.warn)+'</p>':'')
  +'<div class="row gross">'+button('fnext','Frage zeigen',null,' class="on"')+button('fclose','Abbrechen')+'</div></div>';
}
function tieView(s){
 var t=s.tie;
 if(!t)return s.ties.map(function(g,k){return'<div class="tie">⚖ Gleichstand ('+g.points+'): <b>'+esc(join(g.names))+'</b> '+button('tie','Stichfrage starten',k,lock(belegt(s)))+'</div>'}).join('');
 return'<div class="tie"><div class="row"><b>⚖ Stichfrage</b><span>'+esc(join(t.wer.map(function(i){return s.teams[i].name})))+': Feld anklicken oder oben 🎲 Zufall.</span>'+button('tclose','Stichrunde beenden')+'</div></div>';
}
// Umschalter für das, was im Spielfenster zu sehen ist: der aktive trägt ✓
function sicht(s,a,label,grund){var an=s.ansicht===a;return button(a,(an?'✓ ':'')+label,null,(an?' class="on" aria-pressed="true"':'')+lock(an?'':grund))}
// abseits der übrigen Knöpfe, damit er nicht versehentlich gedrückt wird
function undoView(s){return s.menu?'':'<span class="undo">'+button('undo','↶ Punkte zurück'+(s.zurueck?'<i> ('+esc(s.zurueck)+')</i>':''),null,' data-k="Z"'+(lock(s.zurueck?'':'Noch keine Punkte vergeben')||' title="Nimmt zurück: '+esc(s.zurueck)+'"'))+'</span>'}
function stealView(s){
 var x=s.x;
 if(s.menu||!x.steal)return'';
 return'<p><b>'+(!s.teams.some(function(t,i){return i!==x.thief&&parseInt(t.points,10)>0})?'Niemand sonst hat Punkte. Es kann nichts geklaut werden.':x.thief>=0?'Bei wem wird geklaut?':'Wer darf bis zu '+x.amount+' Punkte klauen?')+'</b> '+button('nosteal','Niemand klaut')+'</p>';
}
// Oben steht nur, was im Spiel ständig gebraucht wird; alles Übrige liegt im Menü
function toolsView(s){
 var gruppe=function(titel,html,id){return'<div class="gruppe"'+(id?' id="'+id+'"':'')+'><small>'+titel+'</small>'+html+'</div>'};
 var design='<div class="paar">'+gruppe('Design des Spiels','<span class="seg">'+[['dunkel','Dunkel'],['hell','Hell'],['neon','Neon']].map(function(m,i){return button('theme',m[1],i,s.theme===m[0]?' class="on"':'')}).join('')+'</span>')+gruppe('Design dieses Fensters','<span class="seg">'+[['','Wie im Spiel'],['dunkel','Dunkel'],['hell','Hell'],['neon','Neon']].map(function(m,i){return button('meindesign',m[1],i,((plan.design||'')===m[0]?' class="on"':'')+(i?'':' title="Folgt dem Design des Spiels, bei Neon bleibt es dunkel"'))}).join('')+'</span>')+'</div>',fenster=button('ordnen','⠿ Anpassen',null,(ordnen?' class="on"':'')+' title="Module in diesem Fenster verschieben und ihre Größe ändern"');
 var kopf=function(inhalt){return'<span class="menue'+(mehr?' auf':'')+'">'+button('mehr','☰ Menü',null,' aria-expanded="'+mehr+'"')+'<div id="klapp">'+inhalt+'</div></span>'};
 if(s.menu)return'<div id="kopf" class="row">'+kopf(design)+'<span class="undo">'+fenster+'</span></div>';
 var x=s.x,d=s.dbl,frage=s.cell?'Eine Frage ist offen':'';
 var dbl=gruppe('Doppelte Punkte','<span class="seg">'+[['auto','Automatik (letzte '+d.n+')'],['on','Immer an'],['off','Aus']].map(function(m){return button('dbl'+m[0],m[1],null,(d.mode===m[0]?' class="on"':'')+lock(m[0]==='auto'&&!d.n?'In diesem Quiz nicht vorgesehen':''))}).join('')+'</span><em>'+d.text+'</em>','dbl');
 var ende=gruppe('Spielende',sicht(s,'win','🏆 Siegerehrung',frage)+sicht(s,'recap','📋 Rückblick',frage||(s.gespielt?'':'Noch nichts gespielt'))+sicht(s,'stats','📊 Statistik',frage||(s.punkte?'':'Noch keine Punkte vergeben'))+(s.hatFin&&!s.fin?button('fin','🏁 Finale',null,lock(belegt(s))):'')+button('tieall','⚖ Stichfrage',null,lock(belegt(s)||(s.teams.length?'':'Keine Teams'))),'ende');
 var spiel='<div class="paar">'+gruppe('Spiel',button('menu','Zurück zum Startmenü')+sicht(s,'regeln','📖 Intro',belegt(s)))+gruppe('Überraschungen',button('xon','Im Spiel aktiv',null,' class="switch" role="switch" aria-checked="'+x.on+'"'))+'</div>';
 return'<div id="kopf" class="row">'+kopf(spiel+ende+dbl+design)+wahlView(s)+sicht(s,'xshow','🎁 Überraschungstafel',x.on?'':'Überraschungen sind aus')
  +(s.gespielt&&!s.offen&&!s.cell&&!s.fin&&!s.tie&&!s.ansicht?button('win','🏆 Siegerehrung'):'')+button('zu','✖ Schließen',null,lock(s.ansicht?'':'Es ist nichts geöffnet'))+undoView(s)+fenster+'</div>';
}
function boardView(s){
 var b=game.board(),n=0,zu=belegtFeld(s);
 return'<table'+(zu?' class="lock" title="'+zu+'"':'')+'>'+(b.cats.length?'<tr>'+b.cats.map(function(c){return'<th>'+esc(c)+'</th>'}).join('')+'</tr>':'')+b.rows.map(function(r){return'<tr>'+r.map(function(c){return'<td'+(zu?'':' data-a="cell" data-i="'+n+'"')+(n++,'')+' title="'+esc((c.x&&!zu?c.x.text+'\n':'')+c.text)+'"'+' class="'+c.cls+(c.x?' ueb':'')+'"><b>'+esc(c.points)+'</b>'+(c.typ?'<i class="typ">'+c.typ+'</i>':'')+(c.x?'<em>★ '+c.x.name+'</em>':'')+'<span>'+esc(c.text)+'</span></td>'}).join('')+'</tr>'}).join('')+'</table>';
}
function draw(){
 if(!w||w.closed){clearInterval(timer);timer=null;return}
 clock();
 var d=w.document,f=d.activeElement,theme=document.documentElement.dataset.theme;
 d.documentElement.dataset.theme=(plan.design||(theme==='neon'?'':theme)).replace('dunkel',''); // eigenes Design oder „wie im Spiel“, dann bleibt es bei Neon ruhig dunkel
 // nicht neu aufbauen, solange ein Knopf gedrückt ist oder im Feld getippt wird: sonst ginge der Klick bzw. die Eingabe verloren
 if(d.querySelector('[data-a]:active')||(f&&f.getAttribute('data-f')&&d.hasFocus()))return;
 var s=game.state(),key=[sel,mehr,ordnen,probe,groesse()]+JSON.stringify(plan)+JSON.stringify(s);
 if(key!==sig){
  sig=key;
  var q=game.question();
  fill('top',toolsView(s));fill('anpassen',ordnenView());
  fill('note',noteView(s));
  fill('card',stageView(s));
  fill('frage',frageView(s,q));
  fill('loes',loesungView(s,q));
  fill('auf',stufenKnoepfe(s.auf));
  fill('med-f',mediaView(s,false));
  fill('med-l',mediaView(s,true));
  fill('ctl',ctlView(s));fill('zeit',zeitView(s));
  // eine neue Frage beginnt oben
  if(s.cell!==cell)['frage','loes'].forEach(function(id){d.getElementById(id).scrollTop=0});
  cell=s.cell;
  // was die Spieler schon sehen: gestrichene Antworten und aufgedeckte Hinweise
  d.querySelectorAll('#now .wahl li').forEach(function(l,i){l.classList.toggle('weg',s.weg.indexOf(i)>=0)});
  d.querySelectorAll('#now .hints li').forEach(function(l,i){l.classList.toggle('offen',s.shown||!!(s.auf&&s.auf.art==='hinweise'&&i<s.auf.n))});
  fill('teams',stealView(s)+'<div class="teams" style="--n:'+Math.min(5,s.duel&&s.duel.length===2?2:s.teams.length||1)+'">'+teamsView(s)+'</div>');
  aufbauen(s);passend();
 }
 clock();
}
// Die Übersicht füllt genau den Platz zwischen Einblendung und Teams, ohne Scrollen: Wird es eng, rücken die Kacheln
// zusammen und zeigen weniger Zeilen der Lösung; der ganze Text steht dann beim Überfahren da
function passend(){
 // Teams: Karten nebeneinander oder, in schmaler oder hoher Spalte, eine Zeile je Team
 var d=w.document,tm=d.getElementById('teams'),b=tm.clientWidth,hoch=!/^0 /.test(tm.parentNode.style.flex);
 tm.classList.toggle('zeilen',b<560||hoch&&b<720);tm.classList.toggle('schmal',b<480);tm.classList.toggle('knapp',b>=560&&b<760&&!hoch);
 var t=d.querySelector('#card table');if(!t||!t.offsetParent)return;
 var m=d.getElementById('card'),platz=m.getBoundingClientRect().bottom-t.getBoundingClientRect().top-m.scrollTop-parseFloat(w.getComputedStyle(m).paddingBottom),stufen=[[3,''],[2,''],[3,'eng'],[2,'eng'],[1,'eng'],[0,'eng'],[0,'eng mini']];
 // Alle Zeilen gleich hoch. Schmale oder enge Kacheln zeigen Überraschungen nur als Rahmen, der Name steht beim Überfahren
 var z=[].slice.call(t.rows).filter(function(r){return r.querySelector('td')}),schmal=t.querySelector('td')&&t.querySelector('td').offsetWidth<200,frei;
 t.style.height='';t.style.setProperty('--hoehe','auto');
 stufen.some(function(s){t.style.setProperty('--zeilen',s[0]||1);t.className=t.className.replace(/\b(eng|mini|ohne|rahmen)\b/g,'').trim();(s[1]+(s[0]?'':' ohne')+(schmal||s[1]?' rahmen':'')).split(' ').filter(Boolean).forEach(function(c){t.classList.add(c)});
  frei=platz-(t.offsetHeight-z.reduce(function(a,r){return a+r.offsetHeight},0));
  return Math.max.apply(null,z.map(function(r){return r.offsetHeight}))*z.length<=frei-4});
 if(z.length)t.style.setProperty('--hoehe',Math.floor((frei-4)/z.length)+'px');
}
// nur Geändertes ersetzen; die Elemente selbst bleiben, damit die Mitte nicht zurückspringt
function fill(id,html){var e=w.document.getElementById(id);if(e&&e.x!==html){e.innerHTML=html;e.x=html}}
function clock(){
 var tm=w.document.getElementById('tm'),t=game.timer();
 if(tm){tm.textContent=t.label;tm.className=t.warn?'late':''}
}
function redraw(){sig='';setTimeout(draw,30)}
function act(a,i){game.action(a,i);setTimeout(draw,60)}

// Tasten drücken die Knöpfe, so gelten deren Sperren auch hier; Teamwahl wie im Spielfenster (10 = „1“, dann „0“)
function tasten(ev){
 if(ev.target.getAttribute('data-f')){if(ev.key==='Enter'){ev.preventDefault();var l=[].slice.call(w.document.querySelectorAll('[data-f=tipp]:not(:disabled)')),n=l[l.indexOf(ev.target)+1];if(n&&l.indexOf(ev.target)>=0){n.focus();n.select()}else ev.target.blur()}return}
 if(ev.ctrlKey||ev.altKey||ev.metaKey)return;
 var k=ev.key.toLowerCase(),d=w.document,press=function(q){var b=d.querySelector(q);if(b)b.click()};
 if(ordnen&&ev.target.closest('.griff')&&/^arrow/.test(k)){ev.preventDefault();ruecken(ev.target.parentNode.id.slice(2),k);return}
 if(ordnen&&k==='escape'){if(zug)loslassen(true);else{ordnen=false;redraw()}return}
 if(/^[0-9]$/.test(k)){var n=game.state().teams.length,z=sel*10+ +k;if(z>n)z=+k;sel=z<=n?z:0;draw()}
 else if(sel&&(k==='arrowup'||k==='arrowdown')){ev.preventDefault();press('.team.sel .'+(k==='arrowup'?'plus':'minus'))}
 else if(k==='escape'){if(mehr){mehr=false;draw()}else if(sel){sel=0;draw()}else press('[data-a=close]')}
 else if(k===' '){ev.preventDefault();press(d.querySelector('[data-a=rweiter]')?'[data-a=rweiter]':'[data-a=reveal]')}
 else if(k==='t')press('[data-a=tstart]');
 else if(k==='z')press('[data-a=undo]');
 else if(k==='w'&&!ev.repeat)press(ev.shiftKey?'[data-a=unschaerfer]':'[data-a=schaerfer]');
}

var open=document.createElement('button');
open.id='qm-open';open.className='bar-btn';open.textContent='Quizmaster';
document.querySelector('#teams .menu-picker').after(open);
open.addEventListener('click',function(e){
 e.stopPropagation();open.blur();
 w=window.open('','quizmaster','width=1000,height=750');
 if(!w){alert('Bitte Pop-ups für diese Seite erlauben.');return}
 var d=w.document;d.open();d.write('<!DOCTYPE html><meta charset="utf-8"><title>Quizmaster</title><style>'+GAME.qmCss+'</style><div id="root"><div id="top"></div><div id="anpassen"></div><div id="note"></div><div id="mid"></div><div id="lager">'+Object.keys(MODULE).map(function(n){return'<section class="modul" id="m-'+n+'" aria-label="'+MODULE[n][0]+'"><div class="griff" tabindex="0" title="Ziehen oder Pfeiltasten">⠿ '+MODULE[n][0]+'</div><div class="inhalt" id="'+MODULE[n][1]+'"></div></section>'}).join('')+'</div><div id="ziel"></div></div>');d.close();
 d.addEventListener('click',function(ev){if(sel&&!ev.target.closest('.team.sel')){sel=0;redraw()}var x=ev.target.closest('[data-a]');
  var was=x&&x.getAttribute('data-a');
  if(was==='mehr'){mehr=!mehr;redraw();return}
  if(was==='ordnen'){ordnen=!ordnen;mehr=false;probe=game.state().cell?'frage':'feld';redraw();return}
  if(was==='probe'){probe=x.getAttribute('data-i')==='1'?'frage':'feld';redraw();return}
  if(was==='meindesign'){plan.design=['','dunkel','hell','neon'][+x.getAttribute('data-i')];merken();redraw();return}
  if(was==='uhr'){plan.uhr=!plan.uhr;merken();redraw();return}
  if(was==='standard'){plan[groesse()]=JSON.parse(STANDARD)[groesse()];merken();redraw();return}
  if(ordnen&&ev.target.closest('#mid'))return; // beim Anordnen löst kein Klick etwas im Spiel aus
  // Schalter im Menü lassen es offen, alles andere schließt es
  if(ev.target.closest('#klapp')&&(!x||/^(dbl|xon|theme)/.test(was))){if(x)act(was,+x.getAttribute('data-i'));redraw();return}
  if(mehr){mehr=false;redraw()}// ein Doppelklick auf ein Feld darf nicht gleich „Aufdecken“ oder „Schließen“ der neuen Frage treffen
  if(x&&!(ev.detail>1&&x.closest('#haupt,#kopf')))act(x.getAttribute('data-a'),+x.getAttribute('data-i'))});
 d.addEventListener('input',function(ev){var x=ev.target,k=x.getAttribute('data-f'),i=+x.getAttribute('data-i');if(k==='sek')game.zeit(x.value);else if(k==='tipp')game.schaetz(i,x.value);else if(k==='bet')game.bet(i,x.value);else if(k)game.edit(i,k,x.textContent)});
 d.addEventListener('focusin',function(ev){if(ev.target.getAttribute('data-f')==='points')game.snap()});
 d.addEventListener('focusout',redraw);
 w.addEventListener('resize',function(){if(groesse()!==bau.split(',')[0])redraw();else passend()});
 d.addEventListener('pointerdown',greifen);d.addEventListener('pointermove',ziehen);d.addEventListener('pointerup',loslassen);d.addEventListener('pointercancel',function(){loslassen(true)});
 d.addEventListener('keydown',tasten);
 sig=bau='';ordnen=mehr=false;clearInterval(timer);timer=setInterval(draw,100);draw();if(window.bxWatch)bxWatch(d);
});
// im selben Klick, sonst sperrt der Browser das Fenster als Pop-up
document.getElementById('submit-qm').addEventListener('click',function(){document.getElementById('submit').click();open.click()});
// solange das Fenster offen ist, braucht das übertragene Spiel keine Bedienknöpfe
setInterval(function(){document.body.classList.toggle('qm-on',!!(w&&!w.closed))},300);
window.addEventListener('pagehide',function(){if(w&&!w.closed)w.close()});
})(window.SHOW);
