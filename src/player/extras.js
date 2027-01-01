(function(){
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
// Felder mit Frage, und davon die noch nicht gespielten
function cells(){return $$('.grid-play .grid-row-questions .grid-cell')}
function filled(){return cells().filter(function(c){return !c.querySelector('.cell').classList.contains('inert')})}
function openCells(){return filled().filter(function(c){return !c.classList.contains('inert')})}
// Doppelte Punkte für die letzten N Fragen (N aus dem Quiz); der Schalter im Quizmaster-Fenster übersteuert
function goldLimit(){return window.DBL!=null?window.DBL:Math.max($$('.grid-play .cat-cell').length,$$('.grid-play .grid-row-questions').length)}
var DK='d-'+window.QKEY,dblMode='auto';
try{dblMode=localStorage.getItem(DK)||'auto'}catch(e){}
function dblFor(left){return dblMode==='auto'?left<=goldLimit():dblMode==='on'}
// Titel der Frage; verdoppelt steht dort gleich der doppelte Wert
function feldTitel(c){
 if(c.matches('.sonder'))return c.getAttribute('data-titel');
 var i=c.querySelector('.cell-inner'),d=c.hasAttribute('data-double'),zwei=i.getAttribute('data-doppelt');
 return $$('.cat-cell')[+c.getAttribute('data-col')].textContent+' für '+(d&&zwei||i.textContent)+(d?zwei?' (doppelt)':' – doppelte Punkte':'');
}
function mark(c,on){
 if(c.matches('.sonder'))return;
 c.toggleAttribute('data-double',on);
 if(!modal.is_open)return;
 document.getElementById('question-title').textContent=feldTitel(c);ver++;
}
function setDbl(mode){
 dblMode=mode;try{localStorage.setItem(DK,mode)}catch(e){}
 var c=modal.is_open&&document.querySelector('.active-question'),m=document.getElementById('dbl-msg');
 if(c)mark(c,dblFor(openCells().length+(c.classList.contains('inert')?1:0)));
 if(m&&mode==='off')m.remove();
}
function dblText(){
 var c=modal.is_open&&document.querySelector('.active-question'),n=goldLimit(),k=openCells().length-n;
 return c?(c.hasAttribute('data-double')?'Diese Frage zählt doppelt.':'Diese Frage zählt einfach.')
  :dblMode==='on'?'Gelten jetzt.':dblMode==='off'?'Abgeschaltet.':!n?'In diesem Quiz nicht vorgesehen.':k>0?'Beginnen nach '+k+(k===1?' weiteren Frage.':' weiteren Fragen.'):'Gelten jetzt.';
}
document.addEventListener('click',function(e){
 var c=e.target.closest&&e.target.closest('.grid-row-questions .grid-cell');if(!c||c.matches('.sonder')||c.querySelector('.cell.inert'))return;
 var intro=document.getElementById('x-intro');if(intro)intro.remove();regelnZu(); // die Überraschungs-Tafel würde die Frage verdecken
 if(!c.classList.contains('inert'))c.toggleAttribute('data-double',dblFor(openCells().length));
 setTimeout(function(){mark(c,c.hasAttribute('data-double'))},0);
},true);
function part(c,s){var e=c.querySelector(s);return e?e.innerHTML:''}
// Ton und Video der offenen Frage; die der Lösung erst, wenn sie gezeigt wird
function medien(){return modal.is_open?$$('#question-modal audio,#question-modal video').filter(function(m){return !m.closest('.question')||solutionShown()}):[]}
function short(html){var d=document.createElement('div');d.innerHTML=html.replace(/<br>|<\/p>/g,' $&');$$('img,video,audio,iframe,.medienr',d).forEach(function(x){x.remove()});return d.textContent.trim()}
function inMenu(){return document.getElementById('options').style.display!=='none'}
function teams(){return $$('#teams .team').filter(function(t){return t.style.display!=='none'})}
var told=false;
function banner(){
 var o=document.createElement('div');o.id='dbl-msg';
 o.className='einbl';
 o.innerHTML='<div class="tafel"><div class="titel">Ab jetzt doppelte Punkte</div><div class="text">Auf den Feldern steht schon der doppelte Wert.</div></div>';karte(o,'dbl');
 o.addEventListener('click',function(e){e.stopPropagation();o.remove()});
 document.body.appendChild(o);setTimeout(function(){o.remove()},5000);
}
setInterval(function(){
 if(inMenu()||modal.is_open)return;
 var open=openCells();
 var on=open.length>0&&dblFor(open.length);
 cells().forEach(function(c){c.classList.toggle('dbl',on&&open.indexOf(c)>=0)});
 if(on&&!told)banner();
 told=on;
},300);
var rs=document.createElement('style');
rs.textContent='.grid-cell.rnd::after{border-radius:inherit;content:"";position:absolute;top:0;left:0;right:0;bottom:0;border:8px solid var(--accent);box-shadow:inset 0 0 18px var(--accent);z-index:5;pointer-events:none}.grid-cell.dbl.rnd::after{border-color:#fff;box-shadow:inset 0 0 18px #fff}.grid-cell.blink::after{animation:qmblink .5s steps(1) infinite}@keyframes qmblink{50%{opacity:0}}body.qm-on #rnd-btn{display:none}';
document.head.appendChild(rs);
var roller=null,picked=null;
function unpick(){clearTimeout(roller);roller=null;picked=null;$$('.grid-cell.rnd').forEach(function(c){c.classList.remove('rnd','blink')})}
function roll(){
 if(inMenu()||modal.is_open||roller)return;
 var open=tie?stichOffen():openCells();
 if(!open.length)return;
 unpick();if(document.activeElement)document.activeElement.blur();
 var n=0,total=28+Math.floor(Math.random()*8),cur=null;
 (function step(){
  var next;do{next=open[Math.floor(Math.random()*open.length)]}while(open.length>1&&next===cur);
  if(cur)cur.classList.remove('rnd');cur=next;cur.classList.add('rnd');n++;
  if(n<total)roller=setTimeout(step,60+340*Math.pow(n/total,3));
  else{roller=null;picked=cur;cur.classList.add('blink')}
  ver++;
 })();
}
var rb=document.createElement('button');
rb.id='rnd-btn';rb.className='bar-btn';rb.textContent='🎲 Zufall';
document.querySelector('#teams .menu-picker').after(rb);
rb.addEventListener('click',function(e){e.stopPropagation();rb.blur();roll()});
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.grid-row-questions .grid-cell'))unpick()},true);
var ac=null;
function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}return ac}
document.addEventListener('click',audio,true);document.addEventListener('keydown',audio,true);
function tone(f,dur,vol,type){var a=audio();if(!a)return;var o=a.createOscillator(),g=a.createGain(),t=a.currentTime;o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur)}
// Text mit Abstand zwischen den Zeilen, sonst wird aus „8760“ und „24 mal 365“ darunter die Zahl 876024
function zeilen(e){e=e.cloneNode(true);$$('.medienr',e).forEach(function(x){x.remove()});$$('br,p,div,li,ul,ol,td,h1,h2,h3,h4,blockquote',e).forEach(function(x){x.before('\n');x.after('\n')});return e.textContent}
// Hinweise und Antworten zählen nicht: "90 Minuten" als Hinweis soll keinen Timer starten
function timerText(c){var f=c.querySelector('.front').cloneNode(true),h=f.querySelector('.hints,.wahl');if(h)h.remove();return zeilen(f)}
function seconds(t){var x=t.match(/(\d+)\s*Sek/i);if(x)return +x[1];x=t.match(/(\d+)\s*Min/i);return x?x[1]*60:0}
// ohne Zeitangabe in der Frage startet der Timer nie von selbst, lässt sich aber von Hand starten (STANDARD Sekunden);
// im Spiel erscheint er dann erst mit dem Start
var STANDARD=10,vonSelbst=false,benutzt=false;
// FREI steht für den Timer ohne offene Frage: startet nur aus dem Quizmaster-Fenster, endet mit der nächsten Frage
var FREI=document.createElement('i'),freiSek=STANDARD;
var tcell=null,total=0,left=0,end=0,running=false,last=0;
var tb=document.createElement('button');
tb.id='qm-timer';
document.body.appendChild(tb);
tb.addEventListener('click',function(e){e.stopPropagation();tb.blur();startStop()});
var gate=null;
function openGate(title,text,cls){
 gate=document.createElement('div');gate.id='x-gate';gate.className='einbl '+(cls||'');gate.style.zIndex=2950;
 gate.innerHTML='<div class="tafel"><div class="titel"></div><div class="text"></div><div class="fuss">Klicken oder Leertaste, dann geht es los</div></div>';
 var l=gate.firstChild.children;l[0].textContent=title;l[1].textContent=text;
 gate.addEventListener('click',function(e){e.stopPropagation();gateClose()});
 document.body.appendChild(gate);
}
var secLabel=function(s){return s>=60&&s%60===0?(s/60===1?'1 Minute':s/60+' Minuten'):s+' Sekunden'};
function gateOpen(c,secs){
 var all=c.hasAttribute('data-all'),ann=c.hasAttribute('data-ann');
 var time=ann&&secs?(all?'Ihr habt ':'Du hast ')+secLabel(secs)+' Zeit!':'';
 openGate(all?'Es dürfen alle mitspielen!':(time||'Gleich geht’s los!'),all?time:'');
}
function gateClose(start){
 if(!gate)return;gate.remove();gate=null;
 if(start!==false&&vonSelbst&&modal.is_open){left=total*1000;end=Date.now()+left;running=true;last=total;tone(880,.2,.3)}
 ver++;tick();
}
['keydown','keypress','keyup'].forEach(function(n){window.addEventListener(n,function(e){
 if(!gate||[' ','Enter','Escape'].indexOf(e.key)<0)return;e.preventDefault();e.stopImmediatePropagation();if(n==='keydown')gateClose();
},true)});
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.grid-row-questions .grid-cell'))setTimeout(tick,0)});
function startStop(){
 if(gate){gateClose();return}
 if(!tcell||!total||tcell!==FREI&&!modal.is_open)return;audio();
 if(running){left=Math.max(0,end-Date.now());running=false}
 else{benutzt=true;if(left<=0)left=total*1000;end=Date.now()+left;running=true;last=Math.ceil(left/1000);tone(880,.2,.3)}
 tick();
}
function treset(){running=benutzt=false;left=total*1000;tick()}
function tlabel(){var s=Math.ceil(left/1000);return left<=0?'Zeit um!':(running?'':'▶ ')+(s>=60?Math.floor(s/60)+':'+('0'+s%60).slice(-2):s)}
function tick(){
 var zf=document.getElementById('x-zahl');if(zf&&!modal.is_open)zf.remove();
 if(duel&&!modal.is_open){duel=null;paintDuel();bump()}
 var c=modal.is_open?document.querySelector('.active-question'):inMenu()?null:FREI;
 if(c!==tcell){tcell=c;total=c===FREI?0:c?seconds(timerText(c)):0;vonSelbst=total>0;benutzt=false;if(c&&!total)total=c===FREI?freiSek:STANDARD;left=total*1000;gateClose(false);var g=!!c&&(c.hasAttribute('data-all')||c.hasAttribute('data-ann'));var xw=!!c&&!!c.xwait;running=vonSelbst&&!g&&!xw;if(running){end=Date.now()+left;last=total;tone(880,.2,.3)}if(g)gateOpen(c,vonSelbst?total:0)}
 werZeigen();
 wertZeigen(); // eine Überraschung kann den Wert ändern
 var q=document.querySelector('#question-modal .modal-inner .question');
 if(c===FREI)q=null;
 if(running&&q&&q.style.display==='block'){left=Math.max(0,end-Date.now());running=false}
 if(running&&q&&q.parentNode.classList.contains('gleich'))end=Date.now()+left; // zählt erst, wenn Bild oder Ton da ist
 if(running){
  left=Math.max(0,end-Date.now());var s=Math.ceil(left/1000);
  if(s!==last){last=s;if(s>0)tone(s<=5?1200:700,s<=5?.18:.06,s<=5?.4:.12)}
  if(left<=0){running=false;tone(220,1.4,.6,'sawtooth');if(c===FREI)setTimeout(function(){if(tcell===FREI&&!running&&left<=0)treset()},5000)}
 }
 tb.style.display=tcell&&(vonSelbst||benutzt)?'block':'none';
 if(!(tcell&&total))return;
 tb.textContent=tlabel();
 // bündig in die obere rechte Ecke der Fragekarte
 var k=document.querySelector('#question-modal .modal-inner'),r=k.getBoundingClientRect(),eck=getComputedStyle(k).borderTopRightRadius;
 if(c===FREI){var u=document.getElementById('teams').getBoundingClientRect();tb.style.top=Math.min(innerHeight-tb.offsetHeight-6,u.top+(u.height-tb.offsetHeight)/2)+'px';tb.style.right='1.5vh';tb.style.borderRadius=''}
 else{tb.style.top=r.top+'px';tb.style.right=(document.documentElement.clientWidth-r.right)+'px';tb.style.borderRadius='0 '+eck}
 var warn=left<=5000?'var(--warn)':'var(--accent)';tb.style.borderColor=warn;tb.style.color=left<=5000?'var(--warn)':'var(--fg)';
}
setInterval(tick,100);
document.addEventListener('keydown',function(e){if((e.key==='t'||e.key==='T')&&modal.is_open&&!e.target.isContentEditable)startStop()});
var ver=0,xOn=true,stealOn=false,thief=null;
// Duell: die zwei Teilnehmer antippen (in der Spielerleiste oder im Quizmaster-Fenster)
var duel=null;
function paintDuel(){
 var d=duel||[];
 $$('#teams .team').forEach(function(t){t.classList.toggle('duel-on',d.indexOf(t)>=0)});
 document.body.classList.toggle('duel-pick',!!duel);
 document.body.classList.toggle('duel-full',d.length===2);
}
// stehen die Gegner fest, zählen nur ihre Antworten, auch wenn andere vorher schon etwas eingetragen hatten
function spieltMit(t){return !duel||duel.length<2||duel.indexOf(t)>=0}
function duelToggle(t){
 if(!duel||!t)return;
 var i=duel.indexOf(t);
 if(i>=0)duel.splice(i,1);else if(duel.length<2)duel.push(t);else return;
 paintDuel();bump();
 if(duel.length===2)say('duel','Duell',nam(duel[0])+'\ngegen\n'+nam(duel[1]),3000).classList.add('paarung');
}
['mousedown','click'].forEach(function(n){document.addEventListener(n,function(e){
 var t=duel&&e.target.closest&&e.target.closest('#teams .team');
 if(!t||e.target.closest('.pointer'))return;
 e.preventDefault();e.stopPropagation();if(n==='click')duelToggle(t);
},true)});
function bump(){ver++}
var num=function(t){return parseInt(t.querySelector('.points').textContent,10)||0};
var nam=function(t){return t.querySelector('.name').textContent.trim()};
function setP(t,v){showDelta(t,v-num(t));var p=t.querySelector('.points');p.textContent=v;p.dispatchEvent(new Event('input',{bubbles:true}))}
// Handkorrektur im Quizmaster-Fenster: Stand davor merken
function snap(){note('hand')}
// letzter Protokolleintrag, dessen Stand vom jetzigen abweicht
function letzte(){var t=teams(),k=protokoll.length;while(k--){var v=protokoll[k].vor;if(t.some(function(y,i){return i<v.length&&num(y)!==v[i]}))break}return k}
function undo(){var k=letzte();if(k>=0){var v=protokoll[k].vor;teams().forEach(function(y,i){if(i<v.length)setP(y,v[i])})}protokoll.length=Math.max(k,0);bump()}
// was "Punkte zurück" zurücknimmt, z. B. "Spieler 1 +300"
function zurueck(){var k=letzte();if(k<0)return'';var v=protokoll[k].vor;return teams().map(function(y,i){var d=i<v.length?num(y)-v[i]:0;return d?nam(y)+' '+(d>0?'+':'−')+Math.abs(d):''}).filter(Boolean).join(', ')}
function later(f,ms){setTimeout(f,ms)}
function good(){tone(660,.15,.3);later(function(){tone(990,.3,.3)},120)}
function bad(){tone(180,.45,.35,'sawtooth')}
document.addEventListener('click',function(e){
 var x=e.target.closest&&e.target.closest('#teams .plus,#teams .minus');if(!x)return;
 if(x.classList.contains('plus'))good();else bad();
 later(bump,0);
},true);
// Überraschung als eine große Karte, dieselbe wie in der Übersicht: k ist ihre Art aus XB
function karte(o,k){
 o.classList.add('solo');o.querySelector('.titel').insertAdjacentHTML('afterbegin',bild(k));
}
function bild(k){return'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+XB[k][2]+'</svg>'}
function say(k,title,text,ms){
 var o=document.createElement('div');o.className='einbl x-msg';
 o.innerHTML='<div class="tafel"><div class="titel"></div><div class="text"></div></div>';
 o.querySelector('.titel').textContent=title;o.querySelector('.text').textContent=text||'';karte(o,k);
 o.addEventListener('click',function(e){e.stopPropagation();o.remove()});document.body.appendChild(o);later(function(){o.remove()},ms||5000);return o;
}
var XS=(window.XCFG&&window.XCFG.steal)||500,XR=(window.XCFG&&window.XCFG.robin)||300;
function xGate(k,title,text){
 gateClose(false);
 openGate(title,text,'x-msg');karte(gate,k);ver++;tick();
}
var X={
 dbl:['Doppelte Punkte','Wer richtig antwortet, bekommt die doppelten Punkte.'],
 steal:[XS+' Punkte klauen','Wer richtig liegt, darf jemandem bis zu '+XS+' Punkte klauen. Mehr als die Person hat, geht nicht.'],
 duel:['Duell','Wer das Feld gewählt hat, fordert eine Person heraus. Nur die zwei dürfen antworten – tippt beide unten an.'],
 robin:['Robin Hood','Der erste Platz gibt dem letzten '+XR+' Punkte.']};
var introDone=false;
// Name für das Quizmaster-Fenster, solange die Überraschung noch wartet
var XN={dbl:'Doppelt',steal:'Klauen',duel:'Duell',robin:'Robin Hood'};
function wartet(c){var k=c.getAttribute('data-x');if(!xOn||!k||c.hasAttribute('data-xused'))return null;
 return k==='dbl'&&c.hasAttribute('data-double')?{name:'Dreifach',text:'Diese Frage zählt schon doppelt. Jetzt gibt es das Dreifache.'}:{name:XN[k],text:X[k][1]}}
var XK='x-'+window.QKEY;
function keep(){try{var s={};cells().forEach(function(c){var k=c.getAttribute('data-x');if(k)s[c.id]=[k,c.hasAttribute('data-xused')]});localStorage.setItem(XK,JSON.stringify(s))}catch(e){}}
// Überraschungen als aufgedeckte Spielkarten, für die Tafel aus dem Quizmaster und die zweite Seite der Regeln: [Name, kurzer Text, Zeichnung aus Boxicons (MIT) wie in icons.js]
var XB={
 dbl:['Doppelte Punkte','Richtig beantwortet gibt es die doppelten Punkte.','<mask id="x-oben" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path fill="#fff" d="M0 0h24v24H0z"/><path fill="#000" stroke="#000" stroke-width="1.6" d="M2 9.500C2 6.550 7.030 5 12 5s10 1.550 10 4.500v5c0 2.950-5.030 4.500-10 4.500S2 17.450 2 14.500z" transform="translate(-1.500 -3.800)"/></mask><g mask="url(#x-oben)"><path transform="translate(1.500 3.800)" d="M12 5C7.03 5 2 6.55 2 9.5v5C2 17.45 7.03 19 12 19s10-1.55 10-4.5v-5C22 6.55 16.97 5 12 5m-8 9.5v-2.2c.58.34 1.25.62 2 .86v2.88c-1.31-.51-2-1.13-2-1.54m12-.85v2.97c-.87.18-1.87.31-3 .36v-3c1.03-.04 2.04-.16 3-.33m-5 .33v3c-1.13-.05-2.13-.18-3-.36v-2.97c.96.17 1.97.29 3 .33m7 2.07v-2.88c.75-.24 1.42-.52 2-.86v2.2c0 .42-.69 1.03-2 1.54m-6-4.04c-5.18 0-8-1.65-8-2.5s2.82-2.5 8-2.5s8 1.65 8 2.5s-2.82 2.5-8 2.5"/></g><path transform="translate(-1.5 -3.8)" d="M12 5C7.03 5 2 6.55 2 9.5v5C2 17.45 7.03 19 12 19s10-1.55 10-4.5v-5C22 6.55 16.97 5 12 5m-8 9.5v-2.2c.58.34 1.25.62 2 .86v2.88c-1.31-.51-2-1.13-2-1.54m12-.85v2.97c-.87.18-1.87.31-3 .36v-3c1.03-.04 2.04-.16 3-.33m-5 .33v3c-1.13-.05-2.13-.18-3-.36v-2.97c.96.17 1.97.29 3 .33m7 2.07v-2.88c.75-.24 1.42-.52 2-.86v2.2c0 .42-.69 1.03-2 1.54m-6-4.04c-5.18 0-8-1.65-8-2.5s2.82-2.5 8-2.5s8 1.65 8 2.5s-2.82 2.5-8 2.5"/>'],
 steal:[XS+' Punkte klauen','Wer richtig liegt, nimmt jemandem bis zu '+XS+' Punkte weg.','<path d="M18 18h-1.64c-1.17 0-2.28-.56-2.98-1.49c-.66-.88-2.1-.88-2.76 0A3.76 3.76 0 0 1 7.64 18H6c-2.21 0-4-1.79-4-4V9c0-1.65 1.35-3 3-3h14c1.65 0 3 1.35 3 3v5c0 2.21-1.79 4-4 4m-6-4.18c1.18 0 2.27.54 2.98 1.49c.32.43.84.69 1.38.69H18c1.1 0 2-.9 2-2V9c0-.55-.45-1-1-1H5c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2h1.64c.54 0 1.06-.26 1.38-.69A3.69 3.69 0 0 1 12 13.82"/><path d="M7.5 10a2.5 1.5 0 1 0 0 3a2.5 1.5 0 1 0 0-3m9 0a2.5 1.5 0 1 0 0 3a2.5 1.5 0 1 0 0-3"/>'],
 duel:['Duell','Nur zwei dürfen antworten. Wer das Feld wählt, sucht sich den Gegner aus.','<mask id="x-vorn" maskUnits="userSpaceOnUse" x="-4" y="0" width="32" height="24"><path fill="#fff" d="M-4 0h32v24H-4z"/><path stroke="#000" stroke-width="6" d="M.2 21.9 20.1 2"/></mask><g mask="url(#x-vorn)"><path transform="matrix(-1 0 0 1 25.9 0)" d="M21 2h-3c-.27 0-.52.11-.71.29L7 12.59L4.71 10.3L3.3 11.71L5.59 14L2.3 17.29a.996.996 0 0 0 0 1.41l3 3c.2.2.45.29.71.29s.51-.1.71-.29l3.29-3.29l2.29 2.29l1.41-1.41L11.42 17L21.71 6.71A1 1 0 0 0 22 6V3c0-.55-.45-1-1-1M6 19.59L4.41 18L7 15.41L8.59 17zm14-14l-10 10L8.41 14l10-10H20z"/></g><path transform="translate(-1.9 0)" d="M21 2h-3c-.27 0-.52.11-.71.29L7 12.59L4.71 10.3L3.3 11.71L5.59 14L2.3 17.29a.996.996 0 0 0 0 1.41l3 3c.2.2.45.29.71.29s.51-.1.71-.29l3.29-3.29l2.29 2.29l1.41-1.41L11.42 17L21.71 6.71A1 1 0 0 0 22 6V3c0-.55-.45-1-1-1M6 19.59L4.41 18L7 15.41L8.59 17zm14-14l-10 10L8.41 14l10-10H20z"/>'],
 robin:['Robin Hood','Der erste Platz gibt dem letzten '+XR+' Punkte.','<path d="m18.79 3.79l-1.33 1.33c-3.84-3.05-9.99-2.71-13.86.87H2v2h2v9.17l1-1V7.44c3.06-2.79 7.96-3.13 11.03-.88L5 17.59l-1 1l-1.71 1.71l1.41 1.41L5.41 20l1-1L17.44 7.97c1.05 1.41 1.57 3.23 1.47 5.23c-.11 2.18-.97 4.27-2.36 5.8H7.83l-1 1H16v2h2v-1.6c1.72-1.87 2.78-4.44 2.91-7.1c.13-2.58-.59-4.94-2.04-6.76l1.33-1.33L21.99 7V2h-5l1.79 1.79Z"/>']};
function xKarten(){
 var x=cells().filter(function(c){return c.getAttribute('data-x')}),arten=['dbl','steal','duel','robin'].filter(function(a){return x.some(function(c){return c.getAttribute('data-x')===a})});
 var n=x.filter(function(c){return !c.hasAttribute('data-xused')}).length,noch=n<x.length?' noch':'';
 return{titel:!n?'Alle Überraschungen sind gespielt':n===1?'Eine Überraschung ist'+noch+' versteckt':n+' Überraschungen sind'+noch+' versteckt',html:'<div class="kacheln karten" style="--n:'+arten.length+'">'+arten.map(function(a){
  var alle=x.filter(function(c){return c.getAttribute('data-x')===a}),weg=alle.every(function(c){return c.hasAttribute('data-xused')});
  return'<div class="kachel'+(weg?' weg':'')+'">'+bild(a)+'<b>'+(alle.length>1?alle.length+'× ':'')+XB[a][0]+'</b><p>'+XB[a][1]+'</p>'+(weg?'<span class="schon">Schon gespielt</span>':'')+'</div>'}).join('')+'</div>'};
}
function intro(){
 if(document.getElementById('x-intro'))return;
 var k=xKarten(),o=document.createElement('div');o.id='x-intro';o.className='einbl';
 o.innerHTML='<h2>'+k.titel+'</h2>'+k.html+'<div class="fuss">Klick zum Schließen</div>';
 o.addEventListener('click',function(e){e.stopPropagation();o.remove()});document.body.appendChild(o);
}
// Intro vor dem Spiel: erklärt in Kacheln nur, was in diesem Quiz vorkommt; die Überraschungen stehen auf einer eigenen Seite
function regelSeiten(){
 var art=function(a){return cells().some(function(c){return c.getAttribute('data-art')===a})},gold=goldLimit(),k=[];
 k.push(['✅ Punkte','Richtig: der volle Wert des Feldes. Falsch: Die Hälfte wird abgezogen.']);
 if(art('mc'))k.push(['🔤 Auswahl A bis D','Jedes Team legt sich auf eine Antwort fest. Die Punkte werden unter allen aufgeteilt, die richtig liegen.'],
  ['✂️ 50:50-Joker','Einmal je Team im ganzen Spiel. Erst loggen alle anderen ein, dann verschwinden zwei falsche Antworten.']);
 if(art('hinweise'))k.push(['💡 Hinweise','Ihr könnt bis zu vier Hinweise bekommen, aber sie kosten: Ohne gibt es 100 %, jeder kostet 20 %, mit allen vier bleiben 20 %.']);
 if(art('schaetz'))k.push(['🔢 Schätzfragen','Jedes Team nennt eine Zahl. Wer am nächsten dran ist, bekommt die Punkte. Bei Gleichstand werden sie geteilt.']);
 if(art('bild'))k.push(['🖼 Bild aufdecken','Das Bild ist am Anfang unscharf und wird Schritt für Schritt klarer.']);
 if(cells().some(function(c){return c.hasAttribute('data-all')}))k.push(['🙌 Alle dürfen','Steht das vor der Frage, dürfen alle Teams antworten, nicht nur das Team am Zug.']);
 k.push(['⏱ Zeit','Läuft oben rechts der Timer, habt ihr nur so lange Zeit zum Antworten.']);
 if(gold>0&&dblMode!=='off')k.push(['✌️ Doppelte Punkte',(gold===1?'Die letzte Frage zählt':'Die letzten '+gold+' Fragen zählen')+' doppelt, auch beim Abzug. Auf dem Feld steht dann schon der doppelte Wert.']);
 if(finFeld&&!window.QUIZ.einzeln)k.push(['🏁 Finale','Am Schluss setzt jedes Team eigene Punkte. Richtig: Ihr bekommt den Einsatz doppelt zurück. Falsch: Er ist weg. Bei Gleichstand entscheidet eine Stichfrage.']);
 var seiten=[{titel:'So läuft das Quiz',k:k}];
 if(xOn&&cells().some(function(c){return c.getAttribute('data-x')}))seiten.push(xKarten());
 return seiten;
}
var regelSeite=0;
function regelnZu(){var o=document.getElementById('x-regeln');if(o){o.remove();bump()}}
function regelnWeiter(n){regelSeite=Math.max(0,regelSeite+n);if(regelSeite>=regelSeiten().length)regelnZu();else{regeln();bump()}}
function regeln(){
 var alle=regelSeiten(),s=alle[regelSeite],o=document.getElementById('x-regeln');
 if(!o){o=document.createElement('div');o.id='x-regeln';o.className='einbl';o.addEventListener('click',function(e){e.stopPropagation();regelnWeiter(1)});document.body.appendChild(o)}
 var n=s.k&&s.k.length;
 o.innerHTML='<h2></h2>'+(s.html||'<div class="kacheln" style="--sp:'+(n<=4?2:n<=9?3:4)+'">'+s.k.map(function(){return'<div class="kachel"><b></b><p></p></div>'}).join('')+'</div>')+'<div class="fuss"></div>';
 o.querySelector('h2').textContent=s.titel;
 if(s.k)$$('.kachel',o).forEach(function(d,i){d.firstChild.textContent=s.k[i][0];d.lastChild.textContent=s.k[i][1]});
 o.querySelector('.fuss').textContent=(alle.length>1?'Seite '+(regelSeite+1)+' von '+alle.length+' · ':'')+(regelSeite<alle.length-1?'Klick oder Leertaste: weiter':'Klick oder Leertaste: los geht’s');
 if(s.k)shrink_in_place(o.querySelector('.kacheln'),Math.round(innerHeight*.033),14);
}
['keydown','keypress','keyup'].forEach(function(n){window.addEventListener(n,function(e){
 if(!document.getElementById('x-regeln')||[' ','Enter','Escape','ArrowRight','ArrowLeft'].indexOf(e.key)<0)return;
 e.preventDefault();e.stopImmediatePropagation();if(n!=='keydown'||e.repeat)return;
 if(e.key==='Escape')regelnZu();else regelnWeiter(e.key==='ArrowLeft'?-1:1);
},true)});
setInterval(function(){
 if(inMenu()){regelnZu();if(introDone||document.getElementById('x-intro')){introDone=false;stealOn=false;thief=null;var i=document.getElementById('x-intro');if(i)i.remove()}return}
 if(introDone)return;introDone=true;
 cells().forEach(function(c){['data-x','data-xused'].forEach(function(a){c.removeAttribute(a)})});
 var all=filled();
 var open=openCells().filter(function(c){return !c.hasAttribute('data-all')&&!c.hasAttribute('data-ann')});
 var fresh=all.every(function(c){return !c.classList.contains('inert')});
 // "Neu starten" löscht XK (game.js); sonst bleibt die Verteilung, auch wenn noch kein Feld gespielt ist
 var old=null;try{old=JSON.parse(localStorage.getItem(XK))}catch(e){}
 if(old){Object.keys(old).forEach(function(id){var c=document.getElementById(id);if(c){c.setAttribute('data-x',old[id][0]);if(old[id][1])c.setAttribute('data-xused','1')}})}
 else{
  var fix=all.filter(function(c){return c.hasAttribute('data-fix')&&c.getAttribute('data-fix')!=='none'});
  fix.forEach(function(c){c.setAttribute('data-x',c.getAttribute('data-fix'))});
  open=open.filter(function(c){return !c.hasAttribute('data-fix')});
  if(!window.XCFG||window.XCFG.rest!==false)['dbl','steal','duel','robin'].forEach(function(k){if(open.length&&!fix.some(function(c){return c.getAttribute('data-fix')===k}))open.splice(Math.floor(Math.random()*open.length),1)[0].setAttribute('data-x',k)});
 }
 keep();if(fresh){regelSeite=0;regeln()}bump();
},300);
document.addEventListener('click',function(e){
 var c=e.target.closest&&e.target.closest('.grid-row-questions .grid-cell');
 if(!c||!xOn||c.classList.contains('inert')||!c.getAttribute('data-x')||c.hasAttribute('data-xused'))return;
 var k=c.getAttribute('data-x');c.setAttribute('data-xused','1');c.xwait=true;keep();
 later(function(){
  var title=X[k][0],text=X[k][1];
  if(k==='dbl'&&c.hasAttribute('data-double')){title='Dreifache Punkte';text='Diese Frage zählt schon doppelt. Jetzt gibt es das Dreifache.'}
  if(k==='steal'){stealOn=true;thief=null}
  if(k==='duel'){duel=[];paintDuel()}
  if(k==='robin'&&teams().length){
   var p=teams().map(num),max=Math.max.apply(null,p),min=Math.min.apply(null,p);
   if(max===min)text='Noch liegen alle gleich. Diesmal passiert nichts.';
   else{var pick=function(v){var l=teams().filter(function(t){return num(t)===v});return l[Math.floor(Math.random()*l.length)]},rich=pick(max),poor=pick(min);var vor=teamPoints();setP(rich,max-XR);setP(poor,min+XR);note('robin',teams().indexOf(poor),XR,vor);text=nam(rich)+' gibt '+nam(poor)+' '+XR+' Punkte.'}
  }
  c.xwait=false;xGate(k,title,text);good();bump();
 },50);
},true);
var fx=document.createElement('style');
fx.textContent='.x-conf{position:fixed;top:-3vh;width:1.2vh;height:2.2vh;z-index:3600;pointer-events:none;animation:xfall linear forwards}@keyframes xfall{to{transform:translateY(110vh) rotate(900deg)}}';
document.head.appendChild(fx);
function confetti(){for(var i=0;i<180;i++){(function(){var c=document.createElement('i');c.className='x-conf';var d=2.5+Math.random()*3;c.style.cssText='left:'+Math.random()*100+'vw;background:var('+['--gold','--points','--accent','--good','--cat-bg','--fg'][i%6]+');animation-duration:'+d+'s;animation-delay:'+Math.random()*1.5+'s';document.body.appendChild(c);later(function(){c.remove()},(d+2)*1000)})()}}
function fanfare(){[[523,0],[523,150],[523,300],[659,450],[784,750],[659,950],[784,1100],[1047,1300]].forEach(function(n,i){later(function(){tone(n[0],i===7?1.2:.22,.3,'square')},n[1])})}
// Schriftgröße für Namen: höchstens max vh, das längste Wort passt in die Breite vw, alles zusammen in so viele Zeilen
var messer=document.createElement('canvas').getContext('2d');
// Ziffern sitzen je nach Schrift über oder unter der Zeilenmitte; --ruck gleicht das in den Stilen aus (Anteil der Schriftgröße)
function mittig(){
 messer.font='800 100px '+getComputedStyle(document.body).fontFamily;
 var m=messer.measureText('0'),r=(m.actualBoundingBoxAscent-m.fontBoundingBoxAscent+m.fontBoundingBoxDescent)/200;
 document.documentElement.style.setProperty('--ruck',isFinite(r)?r.toFixed(3):0);
}
mittig();
function nameGross(namen,vw,max,zeilen){
 messer.font='700 100px '+getComputedStyle(document.body).fontFamily;
 var b=function(t){return messer.measureText(t).width/100},wort=.5,ganz=.5;
 namen.forEach(function(n){ganz=Math.max(ganz,b(n));(n.match(/[^\s-]+-?/g)||[]).forEach(function(w){wort=Math.max(wort,b(w))})});
 return 'min('+max+'vh,'+(vw*.94/wort).toFixed(3)+'vw,'+(vw*zeilen*.8/ganz).toFixed(3)+'vw)';
}
var POKAL='<svg class="pokal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" fill-opacity=".18" d="M7 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 5H3.5c0 4 1.5 5.5 3.800 6M17 5h3.500c0 4-1.500 5.500-3.800 6M12 15v5M8 20.500h8"/></svg>';
// Siegerehrung: die hinteren Plätze als Karten unten, Platz 3 bis 1 auf dem Treppchen, nacheinander enthüllt
function ceremony(){
 var p=document.querySelector('.x-panel');if(p)p.remove();
 if(inMenu()||document.getElementById('x-win'))return;tieClose();if(modal.is_open)modal.hide();
 var list=teams().map(function(t){return{n:nam(t),p:num(t),v:tv(t)}}).sort(function(a,b){return b.p-a.p||b.v-a.v});
 list.forEach(function(x){x.r=1+list.filter(function(y){return y.p>x.p||(y.p===x.p&&y.v>x.v)}).length});
 var el=function(k,t){var e=document.createElement('div');e.className=k;if(t!=null)e.textContent=t;return e};
 var o=el('');o.id='x-win';o.addEventListener('click',function(e){e.stopPropagation()});
 var treppe=el('treppe'),unten=el('rest'),oben=list.filter(function(x){return x.r<4}),rest=list.filter(function(x){return x.r>3});
 [el('licht'),el('schein'),el('spannung','Und gewonnen hat …'),treppe,unten].forEach(function(e){o.appendChild(e)});
 // bis fünf Teams bekommt jedes seine eigene Stufe, sonst teilen sich Gleichplatzierte eine
 var gruppen=oben.length<6?oben.map(function(x){return[x]}):[1,2,3].map(function(r){return oben.filter(function(x){return x.r===r})}).filter(function(g){return g.length});
 var n=gruppen.length,w=Math.min(31,(96-n)/n),hoch=rest.length?{1:36,2:27,3:20}:{1:44,2:33,3:24},stufen=[];
 gruppen.forEach(function(g){
  var r=g[0].r,d=el('sp p'+r),wer=el('wer'),st=el('st'),nr=el('nr'),pk=el('pk'),namen=g.map(function(x){return x.n});
  namen.forEach(function(x){wer.appendChild(el('',x))});
  d.style.setProperty('--w',w+'vw');d.style.setProperty('--h',(g.length>3?20:hoch[r])+'vh');
  if(n<2&&g.length>1)d.classList.add('viele');
  d.style.setProperty('--f',g.length>1?nameGross(namen,n<2?36:w,Math.min(5,(n<2?60:34)/g.length/1.2),1.25):nameGross(namen,w,r===1?8:r===2?5.8:5,2));
  if(r===1)d.insertAdjacentHTML('beforeend',POKAL);
  nr.innerHTML='<b>'+r+'</b>'+roehre(r);pk.textContent=g[0].p+' Punkte';st.appendChild(nr);st.appendChild(pk);d.appendChild(wer);d.appendChild(st);
  d.rang=r;d.punkte=function(){var a=performance.now();(function zahl(t){if(!o.isConnected)return;var q=Math.min(1,Math.max(0,(t-a)/900));pk.textContent=Math.round(g[0].p*(1-Math.pow(1-q,3)))+' Punkte';if(q<1)requestAnimationFrame(zahl)})(a);later(function(){pk.textContent=g[0].p+' Punkte'},1000)};
  stufen.push(d);
 });
 stufen.forEach(function(d,i){i%2?treppe.insertBefore(d,treppe.firstChild):treppe.appendChild(d)});
 // die Strahlen gehen vom Sieger aus, bei mehreren aus ihrer Mitte
 var mitte=[].map.call(treppe.children,function(d,i){return d.rang===1?50+(i-(n-1)/2)*(w+1):null}).filter(function(x){return x!==null});
 o.style.setProperty('--lx',mitte.reduce(function(a,b){return a+b},0)/mitte.length+'vw');
 var m=rest.length;if(m){
  unten.classList.toggle('voll',m>4);
  unten.style.setProperty('--kf',nameGross(rest.map(function(x){return x.r+'. '+x.n}),m>4?95/m-2.2:Math.min(24,95/m)-2.5,3.2,2));
 }
 var karten=rest.map(function(x){var k=el('kt');k.appendChild(el('n',x.r+'. '+x.n));k.appendChild(el('p',x.p));unten.appendChild(k);return k});
 stufen.concat(karten).forEach(function(e){e.classList.add('zu')});
 leiste(o,'x-win');document.body.appendChild(o);
 var z=500,dann=function(f){later(function(){if(o.isConnected)f()},z)};
 karten.slice().reverse().forEach(function(k){dann(function(){k.classList.remove('zu')});z+=650});
 [3,2,1].forEach(function(r){
  var d=stufen.filter(function(s){return s.rang===r});if(!d.length)return;
  if(r===1){z+=300;dann(function(){o.classList.add('warte')});z+=2200}
  dann(function(){o.classList.remove('warte');d.forEach(function(s){s.classList.remove('zu');s.punkte()});if(r===1){o.classList.add('sieg');confetti();fanfare()}else tone(440+120*(3-r),.4,.3)});
  z+=1900;
 });
}
// Rückblick: jede gespielte Frage mit Lösung und wer laut Protokoll gewonnen oder verloren hat
function recapText(c,s){
 var e=c.querySelector(s);if(!e)return'';
 if(s==='.front'){e=e.cloneNode(true);$$('.hints,.wahl,.sch-hinweis',e).forEach(function(x){x.remove()});return short(e.innerHTML)||'(Bild, Ton oder Video)'}
 // die richtige Antwort einer Auswahlfrage ist nur in der Liste bei der Frage markiert
 var wahl=$$('.front .wahl li',c),i=wahl.findIndex(function(l){return l.hasAttribute('data-r')}),text=short(e.innerHTML);
 return i<0?text:'ABCDEFGH'[i]+'. '+wahl[i].textContent+(text?'\n'+text:'');
}
// Siegerehrung, Rückblick und Statistik sind Reiter einer Ansicht: immer nur eine ist zu sehen.
// Die Siegerehrung bleibt darunter stehen (unsichtbar), damit ihr Ablauf nicht von vorn beginnt.
var rc=document.createElement('style');rc.textContent='body:has(.x-panel) #x-win,body:has(.x-panel) #x-fin{visibility:hidden}';document.head.appendChild(rc);
function auswertungZu(){$$('.x-panel,#x-win').forEach(function(x){x.remove()})}
function leiste(o,aktiv){
 var n=document.createElement('div');n.className='x-nav';n.style.cssText='margin-bottom:3vh';
 [['x-win','🏆 Siegerehrung',ceremony],['x-rueck','📋 Rückblick',recap],['x-stat','📊 Statistik',stats],['','✖ Schließen',auswertungZu]].forEach(function(r){
  var b=document.createElement('button'),an=r[0]===aktiv;b.textContent=r[1];
  b.style.cssText='margin:0 .5vw;padding:8px 20px;cursor:pointer;border:2px solid var(--card-line);border-radius:10px;font:2.2vh var(--font);background:'+(an?'var(--hl-bg);color:var(--hl-fg);font-weight:bold':'var(--card);color:var(--fg)');
  if(an)b.setAttribute('aria-current','page');
  b.addEventListener('click',function(e){e.stopPropagation();if(!an)r[2]()});n.appendChild(b);
 });
 o.insertBefore(n,o.firstChild);
}
// bildschirmfüllende Auswertung; ein zweiter Aufruf schließt sie, eine andere ersetzt sie
function panel(id){
 var alt=document.querySelector('.x-panel'),gleich=alt&&alt.id===id;if(alt)alt.remove();
 if(gleich||inMenu())return null;if(modal.is_open)modal.hide();
 var o=document.createElement('div');o.id=id;o.className='x-panel';
 o.add=function(tag,text,klasse,wo){var d=document.createElement(tag);d.textContent=text;d.className=klasse||'';(wo||o).appendChild(d);return d};
 leiste(o,id);
 o.addEventListener('click',function(e){e.stopPropagation()});
 document.body.appendChild(o);return o;
}
function recap(){
 var o=panel('x-rueck');if(!o)return;var add=o.add;
 var names=teams().map(nam),ids=protokoll.map(function(p){return p.feld});
 var played=filled().filter(function(c){return c.classList.contains('inert')});
 var rank=function(c){var i=ids.indexOf(c.id);return i<0?ids.length:i};
 played.sort(function(a,b){return rank(a)-rank(b)});
 if(finFeld&&finFeld.classList.contains('inert'))played.push(finFeld);
 if(!played.length)add('p','Noch keine Frage gespielt.','leer');
 played.forEach(function(c){
  var z=add('div','','rk'),t=feldTitel(c),m=/^(.*) für (\S+)( .*)?$/.exec(t),kopf=add('h3',m?m[1]:t,'rk-feld',z);
  if(m){add('i',' für ','',kopf);add('b',m[2],'',kopf);if(m[3])add('span',m[3],'',kopf)}
  var text=add('div','','rk-text',z);add('div',recapText(c,'.front'),'rk-frage',text);add('div',recapText(c,'.back'),'rk-loesung',text);
  // im Finale zählt je Team nur die letzte Wertung, vorher kann sie korrigiert worden sein
  var wer=add('div','','rk-wer',z);
  protokoll.forEach(function(p,i){
   var n=names[p.team];if(p.feld!==c.id||n===undefined)return;
   if(p.art==='finale'&&protokoll.some(function(q,k){return k>i&&q.art==='finale'&&q.feld===p.feld&&q.team===p.team}))return;
   if(p.art==='klau')add('span','🔁 '+n+' klaut '+p.wert,'zettel',wer);
   else if(p.art==='plus'||p.art==='minus'||p.art==='finale'){var ja=p.art==='plus'||(p.art==='finale'&&p.wert>=0);add('span',(ja?'✓ ':'✗ ')+n+(ja?' +':' −')+Math.abs(p.wert),'zettel '+(ja?'ja':'nein'),wer)}
  });
  if(!wer.firstChild)add('span','Keine Punkte vergeben.','rk-leer',wer);
 });
}
function stats(){
 var o=panel('x-stat');if(!o)return;
 var t=teams(),names=t.map(nam),cats=$$('.grid-play .cat-cell').map(function(c){return c.textContent});
 if(!protokoll.length){o.add('p','Noch keine Punkte vergeben.','leer');return}
 var reihe=protokoll.map(function(p){return p.vor}).concat([t.map(num)]);
 var werte=names.map(function(x,i){var alt=0;return reihe.map(function(v){return alt=v[i]!==undefined?v[i]:alt})});
 if(t.length>6)o.classList.add('dicht');
 var oben=o.add('div','','st-oben');
 // Linienfarben stehen je Design in game.css; ab dem 7. Team gestrichelt, der Name steht am Linienende
 var alle=[].concat.apply([0],werte),min=Math.min.apply(null,alle),max=Math.max.apply(null,alle.concat(min+1));
 var X=function(k){return 74+k*870/(reihe.length-1)},H=t.length>6?300:400,Y=function(v){return H-20-(v-min)*(H-50)/(max-min)},farbe=function(i){return'var(--linie'+i%6+')'};
 var enden=werte.map(function(w,i){return{i:i,y:Y(w[w.length-1])}}).sort(function(a,b){return a.y-b.y}),luft=Math.min(25,(H-28)/names.length);
 enden.forEach(function(e,k){if(k)e.y=Math.max(e.y,enden[k-1].y+luft)});
 for(var k=enden.length-1,u=H-12;k>=0;k--){enden[k].y=Math.min(enden[k].y,u);u=enden[k].y-luft}
 var kurz=function(n){return n.length>17?n.slice(0,16)+'…':n},sicher=function(n){return n.replace(/&/g,'&amp;').replace(/</g,'&lt;')};
 var bild=o.add('div','','kasten st-verlauf',oben);o.add('h3','Punkteverlauf','',bild);
 bild.insertAdjacentHTML('beforeend','<svg viewBox="0 0 1150 '+H+'" role="img" aria-label="Punkteverlauf">'
  +[max,0,min].filter(function(v,i,l){return l.indexOf(v)===i}).map(function(v){return'<line x1="74" x2="944" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text class="achse" x="64" y="'+(Y(v)+7)+'" text-anchor="end">'+v+'</text>'}).join('')
  +werte.map(function(w,i){return'<polyline style="stroke:'+farbe(i)+'"'+(i>5?' stroke-dasharray="10 8"':'')+' points="'+w.map(function(v,k){return X(k)+','+Y(v)}).join(' ')+'"/>'}).join('')
  +enden.map(function(e){return'<circle cx="'+X(reihe.length-1)+'" cy="'+Y(werte[e.i][reihe.length-1])+'" r="6" style="fill:'+farbe(e.i)+'"/><text x="962" y="'+(e.y+7)+'" style="fill:'+farbe(e.i)+'">'+sicher(kurz(names[e.i]))+'</text>'}).join('')+'</svg>');
 var bilanz=names.map(function(name,i){
  var mine=protokoll.filter(function(p){return p.team===i}),zahl=function(art){return mine.filter(function(p){return p.art===art}).length},summe={};
  mine.forEach(function(p){var c=p.art==='plus'&&p.feld&&document.getElementById(p.feld);if(c){var k=cats[+c.getAttribute('data-col')];summe[k]=(summe[k]||0)+p.wert}});
  var best=Object.keys(summe).sort(function(x,y){return summe[y]-summe[x]})[0];
  return{i:i,punkte:num(t[i]),plus:zahl('plus'),zeile:[name,num(t[i]),zahl('plus'),zahl('minus'),mine.reduce(function(s,p){return s+(p.art==='klau'?p.wert:0)},0),best?best+' (+'+summe[best]+')':'–']};
 });
 // drei Höhepunkte neben dem Verlauf
 var neben=o.add('div','','st-neben',oben),hoehe=function(titel,wert,wer){var d=o.add('div','','kasten',neben);o.add('h3',titel,'',d);o.add('b',wert,'',d);o.add('span',wer,'',d)};
 var meiste=Math.max.apply(null,bilanz.map(function(b){return b.plus})),viele=bilanz.filter(function(b){return b.plus===meiste});
 hoehe('Meiste richtige Antworten',meiste,!meiste?'Noch niemand':viele.length>2?viele.length+' Teams gleichauf':join(viele.map(function(b){return names[b.i]})));
 var gewinn=protokoll.filter(function(p){return(p.art==='plus'||p.art==='finale')&&p.wert>0&&names[p.team]!==undefined}).sort(function(a,b){return b.wert-a.wert})[0],gf=gewinn&&gewinn.feld&&document.getElementById(gewinn.feld);
 hoehe('Größter Gewinn',gewinn?'+'+gewinn.wert:'–',gewinn?names[gewinn.team]+(gf?' · '+feldTitel(gf):''):'Noch niemand');
 var vorn=-1,wechsel=0;reihe.forEach(function(x,k){var v=werte.map(function(w){return w[k]}),h=Math.max.apply(null,v);if(v.filter(function(y){return y===h}).length>1)return;var i=v.indexOf(h);if(vorn>=0&&i!==vorn)wechsel++;vorn=i});
 hoehe('Führungswechsel',wechsel,wechsel>3?'Spannend bis zum Schluss':wechsel?'Die Führung war umkämpft':'Ein Team lag durchgehend vorn');
 var tab=o.add('table','','kasten');
 function zeile(tag,zellen,i){var tr=tab.insertRow();zellen.forEach(function(x,k){var c=document.createElement(tag);c.textContent=x;if(!k&&i!==undefined)c.style.setProperty('--f',farbe(i));tr.appendChild(c)})}
 zeile('th',['Team','Punkte','Richtig','Falsch','Geklaut','Stärkste Kategorie']);
 bilanz.sort(function(a,b){return b.punkte-a.punkte}).forEach(function(b){zeile('td',b.zeile,b.i)});
}
var wb=document.createElement('button');
wb.id='win-btn';wb.className='side-btn';wb.textContent='🏆 Siegerehrung';
wb.style.cssText='top:auto;bottom:20px;opacity:1;display:none';
document.body.appendChild(wb);
wb.addEventListener('click',function(e){e.stopPropagation();ceremony()});
setInterval(function(){
 var all=!inMenu()&&!modal.is_open&&!fin&&!tie&&cells().every(function(c){return c.classList.contains('inert')||c.querySelector('.cell').classList.contains('inert')});
 wb.style.display=all&&!document.body.classList.contains('qm-on')?'block':'none';
},250);
function xdo(a,i){
 var t=teams()[i];
 if(a==='undo')undo();else if(a==='win')ceremony();else if(a==='regeln'){if(document.getElementById('x-regeln'))regelnZu();else{regelSeite=0;regeln();bump()}}else if(a==='rweiter'){if(document.getElementById('x-regeln'))regelnWeiter(1)}else if(a==='zu'){auswertungZu();regelnZu();var u=document.getElementById('x-intro');if(u)u.remove()}else if(a==='recap')recap();else if(a==='stats')stats();else if(a==='fin')finStart();else if(a==='fclose')finClose();else if(a==='fnext'){if(fin)finNext()}else if(a==='xon'){xOn=!xOn;if(!xOn){stealOn=false;thief=null}}
 else if(a==='xshow'){var v=document.getElementById('x-intro');if(v)v.remove();else{regelnZu();intro()}}
 else if(a.indexOf('dbl')===0)setDbl(a.slice(3));
 else if(a==='duel')duelToggle(t);
 else if(a==='nosteal'){stealOn=false;thief=null}
 else if(a==='steal'){if(!thief)thief=t;else if(thief===t)thief=null;else if(num(t)>0){var n=Math.min(XS,num(t));var vor=teamPoints();setP(thief,num(thief)+n);setP(t,num(t)-n);note('klau',teams().indexOf(thief),n,vor);say('steal','Geklaut',nam(thief)+' klaut '+n+' Punkte von '+nam(t),4000);stealOn=false;thief=null}}
 else if(a==='tie')tieStart(i);else if(a==='tieall')tieStart(0,true);else if(a==='ssolve')schaetzLoesen();else if(a==='msolve')mcLoesen();else if(a==='mfrei'){if(mcFeld()){mcFeld().joker=-1;bump()}}else if(a==='tclose')tieClose();
 else return false;
 bump();return true;
}
function tv(t){var e=tbm.get(t);return e&&e.p===num(t)?e.v:0}
function played(){return cells().some(function(c){return c.classList.contains('inert')&&!c.querySelector('.cell').classList.contains('inert')})}
function ties(){var g={},o=[];if(inMenu()||!played())return o;teams().forEach(function(t){var k=num(t)+'/'+tv(t);(g[k]=g[k]||[]).push(t)});for(var k in g){var x=g[k][0];if(g[k].length>1&&(num(x)!==0||finFeld&&finFeld.classList.contains('inert'))&&teams().filter(function(y){return num(y)>num(x)||(num(y)===num(x)&&tv(y)>tv(x))}).length<3)o.push(g[k])}return o.sort(function(a,b){return num(b[0])-num(a[0])})}
function join(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1]}
function parseN(s){s=String(s).replace(/[^0-9,.\-]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.');return s===''?NaN:Number(s)}
function tieClose(){var o=document.getElementById('x-tie');if(o)o.remove();tie=null}
// Finale: eine Frage wie jede andere, nur setzt vorher jedes Team Punkte. Phase 0: Einsätze, Phase 1: die Frage ist offen.
// shortcut: wird wie die Stichfrage nicht gespeichert, Neuladen bricht sie ab
var fin=null,finAlt=null,finFeld=document.getElementById('cell-fin');
function finOffen(){return !!fin&&fin.phase===1}
function finTafelZu(){var o=document.getElementById('x-fin');if(o)o.remove()}
function finClose(){var offen=finOffen()&&modal.is_open;finTafelZu();fin=null;if(offen)modal.hide()}
function frisch(c){c.classList.remove('inert');c.tipps=null;c.joker=null;c.removeAttribute('data-stufe')}
function oeffnen(c){current_cell=c;audio();modal.show(c)}
function finStart(){
 if(!finFeld||inMenu())return;tieClose();if(modal.is_open)modal.hide();auswertungZu();
 var t=teams();frisch(finFeld);finAlt=null;
 if(!t.length){oeffnen(finFeld);return}
 fin={phase:0,who:t,max:t.map(function(x){return Math.max(0,num(x))}),bet:t.map(function(){return''}),res:t.map(function(){return 0}),warn:''};
 finShow();
}
function finBet(i){return fin.max[i]?Number(fin.bet[i])||0:0}
// nur solange der Stand dazu passt: „Punkte zurück“ oder eine Handkorrektur hebt die Wertung auf
function finRes(i){return fin.res[i]&&num(fin.who[i])===fin.base[i]+fin.res[i]*finBet(i)?fin.res[i]:0}
function finNext(){
 if(!fin||fin.phase)return;
 var falsch=fin.who.filter(function(t,i){var v=String(fin.bet[i]).trim();return fin.max[i]&&!(/^\d+$/.test(v)&&+v<=fin.max[i])});
 if(falsch.length){fin.warn='Einsatz von 0 bis zum eigenen Punktestand fehlt bei: '+join(falsch.map(nam));finShow();return}
 fin.warn='';fin.phase=1;fin.base=fin.who.map(num);finTafelZu();leisteZeigen();oeffnen(finFeld);bump();
}
// Abstand zum ersten Platz, damit alle wissen, was ihr Einsatz bringen muss
function finAbstand(i){
 var andere=fin.who.filter(function(t,k){return k!==i}).map(num);if(!andere.length)return'';
 var d=num(fin.who[i])-Math.max.apply(null,andere);
 return d>0?'Führt mit '+d+' Vorsprung':d===0?'Gleichauf auf Platz 1':'Zum Sieg fehlen '+(1-d);
}
// v: 1 richtig, -1 falsch; ein zweiter Klick auf das andere korrigiert
function finScore(i,v){
 if(!finOffen()||!fin.who[i]||finRes(i)===v)return;
 var vor=teamPoints();fin.res[i]=v;setP(fin.who[i],fin.base[i]+v*finBet(i));note('finale',i,v*finBet(i),vor);
 finFeld.classList.add('inert');leisteZeigen();bump();
}
// ohne Quizmaster-Fenster stehen die Eingabefelder für die Einsätze direkt auf der Tafel
function finShow(){
 var o=document.getElementById('x-fin'),selbst=!document.body.classList.contains('qm-on');
 if(!o){o=document.createElement('div');o.id='x-fin';o.addEventListener('click',function(e){
   e.stopPropagation();var b=e.target.closest('button');if(!b)return;if(b.name==='los')finNext();else finClose();bump()});
  o.addEventListener('input',function(e){fin.bet[+e.target.name]=e.target.value});
  o.addEventListener('keydown',function(e){e.stopPropagation();if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();finNext();bump()}});
  document.body.appendChild(o)}
 o.textContent='';o.selbst=selbst;
 function add(text,klasse,wo,tag){var d=document.createElement(tag||'div');if(klasse)d.className=klasse;d.textContent=text;(wo||o).appendChild(d);return d}
 add('🏁 Finale','fin-titel');
 if(window.QUIZ.fin.k)add(window.QUIZ.fin.k,'cat-cell fin-kat'); // gleiche Farbe wie auf dem Spielbrett
 add('Setzt eure Einsätze.','fin-auf');
 var k=add('','fin-teams');
 fin.who.forEach(function(t,i){
  var d=add('','',k),v=String(fin.bet[i]).trim();
  add(nam(t),'name',d,'span');
  if(selbst&&fin.max[i]){var l=add('Einsatz ','gross',d,'label'),e=document.createElement('input');e.name=i;e.inputMode='numeric';e.autocomplete='off';e.value=fin.bet[i];l.appendChild(e)}
  else add('Einsatz '+(!fin.max[i]?0:/^\d+$/.test(v)&&+v<=fin.max[i]?+v:'–'),'gross',d,'span');
  add(num(t)+' Punkte','',d,'span');add(finAbstand(i),'klein',d,'span');
 });
 if(!selbst)return;
 if(fin.warn)add(fin.warn,'fin-warn');
 var z=add('','fin-los');add('Frage zeigen','',z,'button').name='los';add('Abbrechen','',z,'button').name='zu';
 var erst=o.querySelector('input');if(erst)erst.focus();
}
// Stichfragen: 9 Felder, die bei Gleichstand das Spielfeld ersetzen; nur die Gleichstehenden spielen
var tbm=new WeakMap(),tie=null,stichFelder=$$('#stichfeld .grid-cell');
function stichOffen(){return stichFelder.filter(function(c){return !c.classList.contains('inert')})}
function tieClose(){if(!tie)return;tie=null;unpick();zeigeBrett();leisteZeigen()}
// je weiter das Team vorn liegt, desto höher sein Rang bei gleichem Punktestand
function tieWerten(d){
 tie.who.forEach(function(t,i){
  var old=tbm.get(t),e=old&&old.p===num(t)?old:{p:num(t),v:0,r:0},beaten=d.filter(function(y){return y>d[i]}).length;
  tbm.set(t,{p:num(t),v:e.v+beaten/Math.pow(100,e.r),r:e.r+1});
 });
 var best=Math.min.apply(null,d);tie.sieger=tie.who.filter(function(t,i){return d[i]===best});
 leisteZeigen();bump();
}
// nach der Stichfrage: bei neuem Gleichstand geht es mit dem nächsten Feld weiter, sonst ist Schluss
function tieWeiter(){
 var s=tie.sieger,alle=tie.alle;tie.sieger=null;
 var g=ties()[0]||(alle&&s.length>1?s:null);
 if(!g){tieClose();bump();return}
 tie.who=g;if(!stichOffen().length)stichFelder.forEach(frisch);zeigeBrett();leisteZeigen();bump();
}
// Was gerade statt des Spielfelds zu sehen ist: Stichfragen, Finale (sobald alle Felder gespielt sind) oder nichts davon
function brett(){return inMenu()||window.QUIZ.einzeln?'':tie?'stich':finFeld&&filled().length&&!openCells().length?'fin':''}
function zeigeBrett(){
 var b=brett();if((document.body.getAttribute('data-brett')||'')!==b){document.body.setAttribute('data-brett',b);bump()}
 var w=document.getElementById('stich-wer'),text=tie?join(tie.who.map(nam))+': Wählt ein Feld.':'';if(w&&w.textContent!==text)w.textContent=text;
}
function sichtbar(){var b=brett();return b==='stich'?stichFelder:b==='fin'?[finFeld]:cells()}
// Zettel in der Spielerleiste: Einsatz und Ergebnis im Finale, Sieger der Stichfrage
function leisteZeigen(){
 $$('#teams .team').forEach(function(t){
  var i=fin?fin.who.indexOf(t):-1,text='',art='',z=t.querySelector('.zettel');
  if(finOffen()&&i>=0){var e=finBet(i),r=finRes(i);text=!r?'Einsatz '+e:r>0?'✓ '+e+' × 2 zurück':'✗ '+e+' weg';art=r>0?' ja':r<0?' nein':''}
  else if(tie&&tie.sieger&&modal.is_open&&tie.sieger.indexOf(t)>=0){text='🏅 am nächsten';art=' ja'}
  t.classList.toggle('pause',!!tie&&tie.who.indexOf(t)<0);
  if((z?z.text+z.art:'')===text+art)return;
  if(z)z.remove();if(!text)return;
  z=document.createElement('div');z.className='zettel'+art;z.textContent=z.text=text;z.art=art;t.querySelector('.points').after(z);
 });
}
// Plus und Minus bei Finale und Stichfrage; true: hier erledigt
game.sonderPunkte=function(team,minus){
 var c=activeCell();if(!c||!c.matches('.sonder'))return false;
 var i=teams().indexOf(team);
 if(c===finFeld)finScore(i,minus?-1:1);
 else if(tie&&!minus&&!tie.sieger&&tie.who.indexOf(team)>=0){tieWerten(tie.who.map(function(t){return t===team?0:1}));c.classList.add('inert');tipps(c).fertig=true}
 return true;
};
game.feldKlick=function(c){
 if(tie&&c.id.indexOf('cell-tie')===0){if(c.classList.contains('inert'))return true;frisch(c);return false}
 if(c!==finFeld)return false;
 // ein schon gespieltes Finale geht wieder auf, um die Wertung zu ändern
 if(c.classList.contains('inert')){if(finAlt){fin=finAlt;leisteZeigen()}return false}
 finStart();return true;
};
var stichZu=document.getElementById('stich-zu');if(stichZu)stichZu.addEventListener('click',function(e){e.stopPropagation();tieClose();bump()});
setInterval(function(){
 if(inMenu()){finTafelZu();fin=finAlt=null;if(tie)tieClose()}
 if(finOffen()&&!modal.is_open){
  if(finFeld.classList.contains('inert')){finAlt=fin;fin=null;bump();if(!ansicht()&&ties()[0])tieStart(0)}
  else{fin.phase=0;finShow();bump()}
 }
 var tafel=document.getElementById('x-fin');if(tafel&&fin&&tafel.selbst===document.body.classList.contains('qm-on'))finShow();
 if(tie&&tie.sieger&&!modal.is_open)tieWeiter();
 zeigeBrett();leisteZeigen();
},150);
// „alle“: aus dem Menü, auch ohne Gleichstand; gibt es einen, treten nur die Gleichstehenden an
function tieStart(k,alle){
 var t=ties()[k],g=t||(alle&&!inMenu()&&teams().length?teams():null);if(!g||!stichFelder.length)return;
 if(modal.is_open)modal.hide();finClose();unpick();stichFelder.forEach(frisch);
 tie={who:g,alle:!t,sieger:null};zeigeBrett();leisteZeigen();bump();
}
// Schätzfrage: Tipps kommen aus dem Quizmaster-Fenster; die Lösung ist die erste Zahl im Lösungstext
function schaetzFeld(){var c=modal.is_open&&document.querySelector('.active-question');return c&&c.getAttribute('data-art')==='schaetz'?c:null}
function tipps(c){return c.tipps||(c.tipps={g:[],fertig:false,warn:''})}
function schaetzLoesen(){
 var c=schaetzFeld();if(!c||gate||c.xwait)return;
 var t=tipps(c);if(t.fertig)return;
 var zahl=(zeilen(c.querySelector('.back')).match(/-?\d+(?:\.\d{3})*(?:,\d+)?/)||[])[0],sol=zahl===undefined?NaN:parseN(zahl);
 var dran=teams().map(function(team,i){return{team:team,i:i,g:t.g[i]||'',d:Math.abs(parseN(t.g[i]||'')-sol)}}).filter(function(r){return !isNaN(r.d)&&spieltMit(r.team)}).sort(function(a,b){return a.d-b.d});
 // im Finale müssen alle mit Einsatz antworten, in der Stichfrage alle Gleichstehenden; andere spielen dort nicht mit
 var ist=c===finFeld&&finOffen(),st=!!tie&&c.matches('.sonder')&&c!==finFeld,muss=st?tie.who:ist?fin.who.filter(function(x,i){return finBet(i)}):[];
 if(st)dran=dran.filter(function(r){return tie.who.indexOf(r.team)>=0});
 var fehlt=muss.filter(function(x){return !dran.some(function(r){return r.team===x})});
 t.warn=isNaN(sol)?'In der Lösung steht keine Zahl.':fehlt.length?'Zahl fehlt bei: '+join(fehlt.map(nam)):dran.length?'':'Bitte zuerst die Schätzungen eintragen.';
 if(t.warn){bump();return}
 t.fertig=true;bump();
 hochzaehlen(c,sol,zahl,dran,ist,st);
}
// Auswahlfrage: je Team ein Buchstabe (oder 1 bis 4) aus dem Quizmaster-Fenster; alle Richtigen teilen sich den Wert (auf ganze Punkte gerundet)
function mcFeld(){var c=activeCell();return c&&c.getAttribute('data-art')==='mc'?c:null}
// Team, das hier den 50:50-Joker genommen hat, sonst -1; die anderen haben dann schon eingeloggt
function jokerTeam(c){return halbiert()&&c.joker>=0?c.joker:-1}
function mcZahl(v){v=(v||'').trim().toLowerCase();return /^[a-d]$/.test(v)?v.charCodeAt(0)-97:/^[1-4]$/.test(v)?v-1:-1}
// im Spielfenster steht auf jeder Antwort, welche Teams dort eingeloggt sind
function werZeigen(){
 var c=mcFeld();if(!c)return;
 var t=tipps(c),neu=false;
 $$('#question-modal .answer .wahl li').forEach(function(li,n){
  var namen=teams().filter(function(x,i){return mcZahl(t.g[i])===n&&spieltMit(x)}).map(nam),key=JSON.stringify(namen),box=li.querySelector('.wer');
  if((li.wer||'[]')===key)return;
  li.wer=key;neu=true;if(box)box.remove();if(!namen.length)return;
  box=document.createElement('span');box.className='wer';
  namen.forEach(function(name){var s=document.createElement('span');s.textContent=name;box.appendChild(s)});
  li.prepend(box);
 });
 if(neu)bilderEinpassen();
}
function mcLoesen(){
 var c=mcFeld();if(!c||gate||c.xwait)return;
 var t=tipps(c);if(t.fertig)return;
 var liste=teams().map(function(team,i){return{team:team,i:i,g:(t.g[i]||'').trim()}}).filter(function(r){return r.g&&spieltMit(r.team)}),falsch=liste.filter(function(r){return mcZahl(r.g)<0});
 var ist=c===finFeld&&finOffen(),fehlt=ist?fin.who.filter(function(x,i){return finBet(i)&&!liste.some(function(r){return r.i===i})&&(jokerTeam(c)<0||mcZahl(t.g[i])>=0||jokerTeam(c)===i)}):[];
 t.warn=!liste.length?'Bitte zuerst die Antworten eintragen.':fehlt.length?'Antwort fehlt bei: '+join(fehlt.map(nam)):falsch.length?'Nur A bis D oder 1 bis 4: '+join(falsch.map(function(r){return nam(r.team)}))+' prüfen.':'';
 if(t.warn){bump();return}
 var r=[].findIndex.call(c.querySelectorAll('.front .wahl li'),function(l){return l.hasAttribute('data-r')});
 t.fertig=true;t.ok=[];
 if(!solutionShown())modal.reveal();
 liste.forEach(function(x){t.ok[x.i]=mcZahl(x.g)===r});
 if(ist)fin.who.forEach(function(x,i){if(finBet(i))finScore(i,t.ok[i]?1:-1)});
 TEILEN=t.ok.filter(Boolean).length||1;t.je=ist?0:pointsFor();
 try{liste.forEach(function(x){if(t.ok[x.i]&&!ist)x.team.querySelector('.plus').click()})}finally{TEILEN=1}
 if(t.ok.some(Boolean))fanfare();
 bump();
}
// zählt in n bis zur Lösung hoch und ruft dann fertig auf; verschwindet n vorher, passiert nichts
function zaehlen(n,sol,zahl,fertig){
 var stellen=(zahl.split(',')[1]||'').length,dauer=4000,start=Date.now(),schritt=0;
 (function lauf(){
  if(!n.isConnected)return;
  var p=Math.min(1,(Date.now()-start)/dauer),wert=sol*(1-Math.pow(1-p,3));
  n.textContent=stellen?wert.toFixed(stellen).replace('.',','):String(Math.round(wert));
  if(p<1){if(schritt++%3===0)tone(500+700*p,.05,.15);later(lauf,40);return}
  n.textContent=zahl;n.classList.add('da');tone(1047,.5,.3);later(function(){if(n.isConnected)fertig()},1200); // die Lösung steht erst kurz allein da
 })();
}
// im Spielfenster läuft die Zahl bis zur Lösung hoch, erst dann stehen Gewinner und Punkte fest:
// solange ist nur die Zahl zu sehen, auch ohne Spielerleiste. Danach je Team eine Kachel mit Tipp und Abstand, am nächsten zuerst
function hochzaehlen(c,sol,zahl,dran,ist,st){
 var el=function(k,t){var e=document.createElement('div');e.className=k;if(t!=null)e.textContent=t;return e};
 var o=el(''),n=el('sch-zahl'),box=el('sch-erg'),m=dran.length,sp=m<6?m:Math.ceil(m/2),breit=Math.min(30,92/sp-1),hoch=m<6?1:.62;o.id='x-zahl';
 // Tausenderpunkte wie in der Lösung, damit Jahreszahlen ohne bleiben
 var tipp=function(r){return zahl.indexOf('.')<0?r.g:parseN(r.g).toLocaleString('de-DE',{maximumFractionDigits:6})};
 var tafel=el('sch-tafel');tafel.appendChild(n);o.appendChild(el('sch-frage',recapText(c,'.front')));o.appendChild(tafel);o.appendChild(box);
 tafel.style.setProperty('--z',Math.min(1,9/zahl.length));tafel.style.setProperty('--gross','min(44vh,'+(140/Math.max(2,zahl.length)).toFixed(1)+'vw)');
 o.addEventListener('click',function(e){e.stopPropagation();if(box.firstChild)o.remove()});
 document.body.appendChild(o);
 zaehlen(n,sol,zahl,function(){
  TEILEN=dran.filter(function(r){return r.d===dran[0].d}).length; // gleich nah dran: Punkte teilen
  box.style.cssText='--sp:'+sp+';--b:'+breit+'vw;--h:'+hoch+';--f:'+nameGross(dran.map(function(r){return nam(r.team)}),breit-3,3.6*hoch,2)+';--t:min('+9*hoch+'vh,'+((breit-3)*1.5/Math.max.apply(null,dran.map(function(r){return tipp(r).length}).concat(2))).toFixed(2)+'vw)';
  try{dran.forEach(function(r,k){
   var win=r.d===dran[0].d,e=ist?finBet(r.i):0,ab=Math.round(r.d*100)/100,z=el('sch-kt'+(win?' sieger':''));
   z.style.animationDelay=.25+k*.12+'s';
   z.appendChild(el('wer',(win?'🏅 ':'')+nam(r.team)));z.appendChild(el('tipp',tipp(r)));
   z.appendChild(el('ab',ab?ab.toLocaleString('de-DE',{useGrouping:zahl.indexOf('.')>=0||ab>=10000})+(parseN(r.g)>sol?' zu hoch':' zu niedrig'):'Genau richtig!'));
   var folge=ist?e?win?e+' × 2 = '+2*e+' zurück':'Einsatz '+e+' weg':'':!win?'':st?'Am nächsten dran':'+'+pointsFor()+' Punkte';
   if(folge)z.appendChild(el('folge'+(win?'':' weg'),folge));
   if(ist)finScore(r.i,win?1:-1);else if(win&&!st)r.team.querySelector('.plus').click();
   box.appendChild(z)})}finally{TEILEN=1}
  o.classList.add('fertig');
  if(st&&tie)tieWerten(tie.who.map(function(t){return dran.filter(function(r){return r.team===t})[0].d}));
  if(!solutionShown())modal.reveal();
  fanfare();bump();
 });
}
// Schnittstelle für das Quizmaster-Fenster (quizmaster.js): lesen und Aktionen auslösen
// was im Spielfenster gerade über dem Spielfeld liegt, benannt wie die Aktion, die es öffnet
function ansicht(){if(document.getElementById('x-regeln'))return'regeln';var p=document.querySelector('.x-panel');return p?(p.id==='x-rueck'?'recap':'stats'):document.getElementById('x-win')?'win':document.getElementById('x-intro')?'xshow':''}
// die Tafel, die gerade das Spielfenster verdeckt, für das Quizmaster-Fenster
function einblendung(){
 if(document.getElementById('x-regeln')){var rl=regelSeiten();return{title:'Intro: '+rl[regelSeite].titel,text:rl.length>1?'(Seite '+(regelSeite+1)+' von '+rl.length+')':'',art:'rweiter',knopf:regelSeite<rl.length-1?'▶ Weiter':'▶ Los geht’s'}}
 var m=document.getElementById('x-gate')||document.querySelector('.x-msg,#dbl-msg');
 if(!m)return document.getElementById('x-intro')?{title:'Überraschungs-Tafel',text:'',art:'msgzu'}:null;
 var n=m.firstChild.childNodes;return{title:n[0].textContent,text:n[1]?n[1].textContent:'',art:gate?'gate':'msgzu'};
}
function activeCell(){return modal.is_open?document.querySelector('.active-question'):null}
function solutionShown(){var q=document.querySelector('#question-modal .modal-inner .question');return !!(modal.is_open&&q&&q.style.display==='block')}
function state(){
 tick();
 var menu=inMenu(),list=menu?[]:teams(),act=activeCell();
 return{menu:menu,theme:document.documentElement.dataset.theme,cell:act&&act.id,shown:solutionShown(),gate:!!gate,einblendung:einblendung(),ver:ver,timer:!!(act&&total),sek:total,running:running,rolling:!!roller,picked:!!picked,
  values:[pointsFor(false),pointsFor(true)],
  ansicht:ansicht(),punkte:protokoll.length>0,zurueck:menu?'':zurueck(),gespielt:!menu&&played(),offen:!menu&&(tie?stichOffen():openCells()).length>0,timerNeu:!running&&left===total*1000,
  auf:stufenFeld()&&!solutionShown()?{art:stufenFeld().getAttribute('data-art'),n:stufe(stufenFeld()),max:STUFEN,wert:act.matches('.sonder')?null:pointsFor()}:null,
  wahl:!!wahlFeld(),halb:halbiert(),
  sonder:!act?'':act===finFeld?'fin':act.matches('.sonder')?'stich':'',
  schaetz:schaetzFeld()&&tipps(schaetzFeld()),mc:mcFeld()&&Object.assign({joker:jokerTeam(mcFeld())},tipps(mcFeld())),
  weg:[].map.call(document.querySelectorAll('#question-modal .answer .wahl li'),function(l,i){return modal.is_open&&l.classList.contains('weg')?i:-1}).filter(function(i){return i>=0}),
  media:medien().map(function(m){return{video:m.tagName==='VIDEO',name:m.getAttribute('data-label')||'',solution:!!m.closest('.question'),playing:!m.paused&&!m.ended}}),
  teams:list.map(function(t){return{name:t.querySelector('.name').textContent,points:t.querySelector('.points').textContent,fifty:t.hasAttribute('data-fifty')}}),
  cells:sichtbar().map(function(c){return c.className}),
  duel:duel&&duel.map(function(t){return list.indexOf(t)}),
  x:{on:xOn,steal:stealOn,thief:list.indexOf(thief),amount:XS},
  dbl:{mode:dblMode,n:goldLimit(),text:menu?'':dblText()},
  ties:ties().map(function(g){return{points:num(g[0]),names:g.map(nam)}}),
  brett:brett(),hatFin:!!finFeld,fin:fin&&{phase:fin.phase,warn:fin.warn,names:fin.who.map(nam),max:fin.max,bet:fin.bet,setzt:fin.who.map(function(t,i){return finBet(i)}),res:fin.phase?fin.who.map(function(t,i){return finRes(i)}):[]},
  tie:tie&&{wer:tie.who.map(function(t){return list.indexOf(t)}),sieger:tie.sieger&&tie.sieger.map(nam)}};
}
// im Quizmaster-Fenster ersetzen Knöpfe die Player, sonst läuft der Ton dort ein zweites Mal
function noMedia(html){var d=document.createElement('template');d.innerHTML=html;$$('audio,video,.medienr',d.content).forEach(function(m){m.remove()});return d.innerHTML}
function question(){
 var c=activeCell();if(!c)return null;
 return{title:feldTitel(c),
  front:noMedia(part(c,'.front')),back:noMedia(part(c,'.back'))};
}
// was für eine Frage hinter dem Feld steckt, für die Übersicht im Quizmaster
function typ(c){
 var a={schaetz:'🔢 Schätzen',mc:'🔤 Auswahl',hinweise:'💡 Hinweise',bild:'🖼 Aufdecken'}[c.getAttribute('data-art')];
 return a||(c.querySelector('.front audio')?'🎵 Ton':c.querySelector('.front video,.front iframe')?'🎬 Video':c.querySelector('.front img')?'🖼 Bild':'');
}
function board(){
 var b=brett();
 if(b){
  var z=function(c){return{cls:(c.classList.contains('inert')?'done':'')+(c.classList.contains('rnd')?' rnd':'')+(c.classList.contains('blink')?' blink':''),typ:'',points:c===finFeld?'🏁 Finale':c.querySelector('.wert').textContent,text:recapText(c,'.front')+' → '+recapText(c,'.back')}};
  var s=sichtbar().map(z),r=[];while(s.length)r.push(s.splice(0,3));return{cats:[],rows:r};
 }
 return{cats:$$('.grid-play .cat-cell').map(function(c){return c.textContent}),rows:$$('.grid-play .grid-row-questions').map(function(r){return $$('.grid-cell',r).map(function(c){
  var has=function(n){return c.classList.contains(n)};
  return{cls:(has('inert')?'done':has('dbl')?'dbl':'')+(has('rnd')?' rnd':'')+(has('blink')?' blink':''),x:wartet(c),typ:has('inert')?'':typ(c),points:has('dbl')&&c.querySelector('.cell-inner').getAttribute('data-doppelt')||c.querySelector('.cell-inner').textContent,text:recapText(c,'.back')};
 })})};
}
function design(name){
 if(!name)return;
 document.documentElement.dataset.theme=name;mittig();
 try{localStorage.setItem('design:'+window.QKEY,name+'|'+window.QTHEME)}catch(e){}
 window.dispatchEvent(new Event('resize')); // Schrift der Kategorien neu einpassen
}
function action(a,i){
 if(gate&&(a==='gate'||a==='reveal'||a==='close')){gateClose(a!=='close');if(a!=='close')return}
 if(a==='msgzu'){$$('.x-msg:not(#x-gate),#dbl-msg,#x-intro').forEach(function(m){m.remove()});regelnZu();return}
 if(xdo(a,i))return;
 if(a==='reveal'&&modal.is_open)modal.reveal();
 else if(a==='close'&&modal.is_open)modal.hide();
 else if(a==='media'||a==='rewind'){var m=medien()[i];if(!m)return;if(a==='rewind')m.currentTime=0;else if(m.paused||m.ended)m.play().catch(function(){});else m.pause()}
 else if(a==='schaerfer'||a==='unschaerfer')weiter(a==='schaerfer'?1:-1);
 else if(a==='fifty')halbieren(i);
 else if(a==='tstart')startStop();
 else if(a==='menu')backToMenu();
 else if(a==='theme')design(['dunkel','hell','neon'][i]);
 else if(a==='treset')treset();
 else if(a==='roll')roll();
 else if(a==='openpick'){if(picked)picked.click()}
 else if(a==='cell'&&!inMenu()){var f=sichtbar()[i];if(!modal.is_open&&f)f.click()}
 else if(a==='plus'||a==='minus')teams()[i].querySelector('.'+a).click();
}
// Über jedem Ton steht sein Name aus dem Editor, sonst sein Tempo („10x“). Sagt das Tempo nichts aus, weil es bei mehreren
// gleich ist, bekommen sie Nummern; ein einzelner Ton in normalem Tempo bleibt ohne.
function namen(m,video){
 var t=m.map(function(x){return video?'':(parseFloat(x.getAttribute('data-speed'))||1).toString().replace('.',',')+'x'});
 return m.map(function(x,i){return(x.getAttribute('data-name')||'').trim()||(m.length<2?(t[i]==='1x'?'':t[i]):!t[i]||t.indexOf(t[i])!==t.lastIndexOf(t[i])?(video?'Video ':'Ton ')+(i+1):t[i])});
}
// früher schrieb man „10x“ selbst vor die Datei; steht das Tempo jetzt darüber, wäre es doppelt
function tempoTextWeg(x,name,t){
 var w=document.createTreeWalker(t,NodeFilter.SHOW_ALL),n;w.currentNode=x;
 while((n=w.previousNode())&&!(n.nodeType===3&&n.data.trim()))if(/^(AUDIO|VIDEO|IMG|IFRAME)$/.test(n.nodeName))return;
 if(!n||n.data.trim().toLowerCase().replace(/\s/g,'').replace('×','x').replace('.',',')!==name)return;
 var p=n.parentNode;n.remove();while(p!==t&&!p.textContent.trim()&&!p.querySelector('audio,video,img,iframe')){n=p.parentNode;p.remove();p=n}
}
cells().forEach(function(c){['.front','.back'].forEach(function(s){var t=c.querySelector(s);if(!t)return;
 ['audio','video'].forEach(function(art){var m=$$(art,t);namen(m,art==='video').forEach(function(name,i){if(!name)return;var x=m[i],n=document.createElement('div');tempoTextWeg(x,name,t);n.className='medienr';n.textContent=name;x.setAttribute('data-label',name);x.before(n)})})})});
window.SHOW={state:state,question:question,board:board,action:action,snap:snap,
 timer:function(){return{label:tlabel(),warn:left<=5000}},
 schaetz:function(i,v){var c=schaetzFeld()||mcFeld(),j=c&&c===mcFeld()?jokerTeam(c):-1;if(c&&(j<0||j===i))tipps(c).g[i]=v},
 bet:function(i,v){if(!fin)return;fin.bet[i]=v;clearTimeout(fin.uhr);fin.uhr=setTimeout(function(){if(fin&&!fin.phase)finShow()},800)}, // kurze Tipppause, sonst erscheinen halbe Zahlen
 // Zeit für die offene Frage, in Sekunden oder als 1:30; leer: wie vorgegeben
 zeit:function(v){
  var m=String(v).trim().match(/^(?:(\d{1,2}):)?(\d{1,4})$/),n=m?(+m[1]||0)*60+ +m[2]:0;
  if(!tcell)return;if(!n)n=tcell!==FREI&&seconds(timerText(tcell))||STANDARD;
  total=n;if(tcell===FREI)freiSek=n;if(!running)left=n*1000;tick();bump()},
 finText:function(){return{q:recapText(finFeld,'.front'),a:recapText(finFeld,'.back')}},
 // Vorschau eines einzelnen Felds aus dem Editor
 zeigen:function(id){oeffnen(document.getElementById(id))},
 edit:function(i,field,text){var y=teams()[i].querySelector('.'+field);y.textContent=text;y.dispatchEvent(new Event('input',{bubbles:true}))}};
})();

// Das im Editor eingestellte Tempo anwenden, ohne Auswahl im Spiel
(function(){
 // Text in derselben Zeile steht links neben der Tondatei
 var st=document.createElement('style');st.textContent='#question-modal p:has(> audio){display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:.3em}#question-modal p > audio{margin:0!important}';document.head.appendChild(st);
 function apply(){Array.prototype.forEach.call(document.querySelectorAll('#question-modal audio'),function(a){
  if(a.bxSpeed)return;a.bxSpeed=1;a.defaultPlaybackRate=a.playbackRate=parseFloat(a.getAttribute('data-speed'))||1;
 })}
 new MutationObserver(apply).observe(document.getElementById('question-modal'),{childList:true,subtree:true});apply();
})();
