(function(){
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
// Felder mit Frage, und davon die noch nicht gespielten
function cells(){return $$('.grid-row-questions .grid-cell')}
function filled(){return cells().filter(function(c){return !c.querySelector('.cell').classList.contains('inert')})}
function openCells(){return filled().filter(function(c){return !c.classList.contains('inert')})}
// Doppelte Punkte für die letzten N Fragen (N aus dem Quiz); der Schalter im Quizmaster-Fenster übersteuert
function goldLimit(){return window.DBL!=null?window.DBL:Math.max($$('.cat-cell').length,$$('.grid-row-questions').length)}
var DK='d-'+window.QKEY,dblMode='auto';
try{dblMode=localStorage.getItem(DK)||'auto'}catch(e){}
function dblFor(left){return dblMode==='auto'?left<=goldLimit():dblMode==='on'}
function mark(c,on){
 c.toggleAttribute('data-double',on);
 if(!modal.is_open)return;
 var t=document.getElementById('question-title');t.textContent=t.textContent.replace(' – DOPPELTE PUNKTE','')+(on?' – DOPPELTE PUNKTE':'');ver++;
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
 var c=e.target.closest&&e.target.closest('.grid-row-questions .grid-cell');if(!c||c.querySelector('.cell.inert'))return;
 var intro=document.getElementById('x-intro');if(intro)intro.remove(); // die Überraschungs-Tafel würde die Frage verdecken
 if(!c.classList.contains('inert'))c.toggleAttribute('data-double',dblFor(openCells().length));
 setTimeout(function(){mark(c,c.hasAttribute('data-double'))},0);
},true);
function part(c,s){var e=c.querySelector(s);return e?e.innerHTML:''}
// Ton und Video der offenen Frage; die der Lösung erst, wenn sie gezeigt wird
function medien(){return modal.is_open?$$('#question-modal audio,#question-modal video').filter(function(m){return !m.closest('.question')||solutionShown()}):[]}
function short(html){var d=document.createElement('div');d.innerHTML=html.replace(/<br>|<\/p>/g,' $&');$$('img,video,audio,iframe',d).forEach(function(x){x.remove()});return d.textContent.trim()}
function inMenu(){return document.getElementById('options').style.display!=='none'}
function teams(){return $$('#teams .team').filter(function(t){return t.style.display!=='none'})}
var st=document.createElement('style');
st.textContent='.grid-cell.dbl,.grid-cell.dbl:hover,.grid-cell.dbl:focus,.grid-cell.dbl .cell{background:linear-gradient(135deg,#fff1a8,#d4a017 55%,#ffd84d)!important}.grid-cell.dbl .cell-inner{color:#000!important}';
document.head.appendChild(st);
var told=false;
function banner(){
 var o=document.createElement('div');o.id='dbl-msg';
 o.style.cssText='position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.7);cursor:pointer';
 o.innerHTML='<div style="background:var(--hl-bg);color:var(--hl-fg);padding:4vh 6vw;border-radius:16px;text-align:center;font:bold 6vw var(--font)">Ab jetzt doppelte Punkte!</div>';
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
function unpick(){clearTimeout(roller);roller=null;picked=null;cells().forEach(function(c){c.classList.remove('rnd','blink')})}
function roll(){
 if(inMenu()||modal.is_open||roller)return;
 var open=openCells();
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
rb.id='rnd-btn';rb.className='side-btn';rb.textContent='🎲 Zufall';
rb.style.top='calc(50% + 140px)';
document.body.appendChild(rb);
rb.addEventListener('click',function(e){e.stopPropagation();rb.blur();roll()});
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.grid-row-questions .grid-cell'))unpick()},true);
var ac=null;
function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}return ac}
document.addEventListener('click',audio,true);document.addEventListener('keydown',audio,true);
function tone(f,dur,vol,type){var a=audio();if(!a)return;var o=a.createOscillator(),g=a.createGain(),t=a.currentTime;o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur)}
// Hinweise und Antworten zählen nicht: "90 Minuten" als Hinweis soll keinen Timer starten
function timerText(c){var f=c.querySelector('.front').cloneNode(true),h=f.querySelector('.hints,.wahl');if(h)h.remove();return f.textContent}
function seconds(t){var x=t.match(/(\d+)\s*Sek/i);if(x)return +x[1];x=t.match(/(\d+)\s*Min/i);return x?x[1]*60:0}
var tcell=null,total=0,left=0,end=0,running=false,last=0;
var tb=document.createElement('button');
tb.id='qm-timer';
tb.style.cssText='position:fixed;right:20px;top:70px;z-index:2500;display:none;min-width:22vh;padding:1vh 2vh;border:4px solid var(--accent);border-radius:14px;background:var(--ov-bg);color:var(--fg);font:bold 8vh var(--font);cursor:pointer';
document.body.appendChild(tb);
tb.addEventListener('click',function(e){e.stopPropagation();tb.blur();startStop()});
var gate=null;
var FULL='position:fixed;inset:0;display:flex;align-items:center;justify-content:center;cursor:pointer;';
function openGate(title,text,textSize,cls){
 gate=document.createElement('div');gate.id='x-gate';if(cls)gate.className=cls;
 gate.style.cssText=FULL+'z-index:2950;background:var(--ov-bg)';
 gate.innerHTML='<div style="background:var(--hl-bg);color:var(--hl-fg);padding:6vh 6vw;border-radius:18px;text-align:center;max-width:84vw;font-family:var(--font)"><div style="font-size:5vw;font-weight:bold"></div><div style="font-size:'+textSize+';margin-top:2vh"></div><div style="font-size:1.7vw;margin-top:5vh;opacity:.7">Klicken oder Leertaste, dann geht es los</div></div>';
 var l=gate.firstChild.children;l[0].textContent=title;l[1].textContent=text;
 gate.addEventListener('click',function(e){e.stopPropagation();gateClose()});
 document.body.appendChild(gate);
}
var secLabel=function(s){return s>=60&&s%60===0?(s/60===1?'1 Minute':s/60+' Minuten'):s+' Sekunden'};
function gateOpen(c,secs){
 var all=c.hasAttribute('data-all'),ann=c.hasAttribute('data-ann');
 var time=ann&&secs?(all?'Ihr habt ':'Du hast ')+secLabel(secs)+' Zeit!':'';
 openGate(all?'Es dürfen alle mitspielen!':(time||'Gleich geht’s los!'),all?time:'','3.6vw');
}
function gateClose(start){
 if(!gate)return;gate.remove();gate=null;
 if(start!==false&&total&&modal.is_open){left=total*1000;end=Date.now()+left;running=true;last=total;tone(880,.2,.3)}
 ver++;tick();
}
['keydown','keypress','keyup'].forEach(function(n){window.addEventListener(n,function(e){
 if(!gate||[' ','Enter','Escape'].indexOf(e.key)<0)return;e.preventDefault();e.stopImmediatePropagation();if(n==='keydown')gateClose();
},true)});
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.grid-row-questions .grid-cell'))setTimeout(tick,0)});
function startStop(){
 if(gate){gateClose();return}
 if(!tcell||!total||!modal.is_open)return;audio();
 if(running){left=Math.max(0,end-Date.now());running=false}
 else{if(left<=0)left=total*1000;end=Date.now()+left;running=true;last=Math.ceil(left/1000);tone(880,.2,.3)}
 tick();
}
function treset(){running=false;left=total*1000;tick()}
function tlabel(){var s=Math.ceil(left/1000);return left<=0?'Zeit um!':(running?'':'▶ ')+(s>=60?Math.floor(s/60)+':'+('0'+s%60).slice(-2):s)}
function tick(){
 var c=modal.is_open?document.querySelector('.active-question'):null;
 if(c!==tcell){tcell=c;total=c?seconds(timerText(c)):0;left=total*1000;gateClose(false);var g=!!c&&(c.hasAttribute('data-all')||c.hasAttribute('data-ann'));var xw=!!c&&!!c.xwait;running=total>0&&!g&&!xw;if(running){end=Date.now()+left;last=total;tone(880,.2,.3)}if(g)gateOpen(c,total)}
 var q=document.querySelector('#question-modal .modal-inner .question');
 if(running&&q&&q.style.display==='block'){left=Math.max(0,end-Date.now());running=false}
 if(running){
  left=Math.max(0,end-Date.now());var s=Math.ceil(left/1000);
  if(s!==last){last=s;if(s>0)tone(s<=5?1200:700,s<=5?.18:.06,s<=5?.4:.12)}
  if(left<=0){running=false;tone(220,1.4,.6,'sawtooth')}
 }
 tb.style.display=tcell&&total?'block':'none';
 if(!(tcell&&total))return;
 tb.textContent=tlabel();
 var warn=left<=5000?'var(--warn)':'var(--accent)';tb.style.borderColor=warn;tb.style.color=left<=5000?'var(--warn)':'var(--fg)';
}
setInterval(tick,100);
document.addEventListener('keydown',function(e){if((e.key==='t'||e.key==='T')&&modal.is_open&&!e.target.isContentEditable)startStop()});
var ver=0,xOn=true,stealOn=false,thief=null;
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
function say(title,text,ms){
 var o=document.createElement('div');o.className='x-msg';
 o.style.cssText='position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:var(--ov-bg);cursor:pointer';
 var box=document.createElement('div');box.style.cssText='background:var(--hl-bg);color:var(--hl-fg);padding:6vh 6vw;border-radius:18px;text-align:center;max-width:84vw;font:bold 5vw var(--font)';
 box.textContent=title;var s=document.createElement('div');s.style.cssText='font-size:2.4vw;margin-top:2vh;font-weight:normal';s.textContent=text||'';box.appendChild(s);o.appendChild(box);
 o.addEventListener('click',function(e){e.stopPropagation();o.remove()});document.body.appendChild(o);later(function(){o.remove()},ms||5000);
}
var XS=(window.XCFG&&window.XCFG.steal)||500,XR=(window.XCFG&&window.XCFG.robin)||300;
function xGate(title,text){
 gateClose(false);
 openGate(title,text,'2.6vw','x-msg');ver++;tick();
}
var X={
 dbl:['🎉 Doppelte Punkte!','Wer richtig antwortet, bekommt die doppelten Punkte.'],
 steal:['🔁 '+XS+' Punkte klauen!','Wer richtig liegt, darf jemandem bis zu '+XS+' Punkte klauen. Mehr als die Person hat, geht nicht.'],
 duel:['🏅 Duell!','Wer das Feld gewählt hat, fordert eine Person heraus. Nur die zwei dürfen antworten.'],
 robin:['🎁 Robin Hood!','Der erste Platz gibt dem letzten '+XR+' Punkte.']};
var introDone=false;
// Name für das Quizmaster-Fenster, solange die Überraschung noch wartet
var XN={dbl:'Doppelt',steal:'Klauen',duel:'Duell',robin:'Robin Hood'};
function wartet(c){var k=c.getAttribute('data-x');if(!xOn||!k||c.hasAttribute('data-xused'))return null;
 return k==='dbl'&&c.hasAttribute('data-double')?{name:'Dreifach',text:'Diese Frage zählt schon doppelt. Jetzt gibt es das Dreifache.'}:{name:XN[k],text:X[k][1]}}
var XK='x-'+window.QKEY;
function keep(){try{var s={};cells().forEach(function(c){var k=c.getAttribute('data-x');if(k)s[c.id]=[k,c.hasAttribute('data-xused')]});localStorage.setItem(XK,JSON.stringify(s))}catch(e){}}
function intro(start){
 if(document.getElementById('x-intro'))return;
 var of=function(k){return cells().filter(function(c){return c.getAttribute('data-x')===k})};
 var used=function(k){return of(k).every(function(c){return c.hasAttribute('data-xused')})};
 var kinds=['dbl','steal','duel','robin'].filter(function(k){return of(k).length}),sum=kinds.reduce(function(n,k){return n+of(k).length},0);
 var o=document.createElement('div');o.id='x-intro';
 o.style.cssText='position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:var(--ov-bg);cursor:pointer;overflow:auto';
 o.innerHTML='<div style="background:var(--hl-bg);color:var(--hl-fg);padding:3vh 4vw;border-radius:16px;max-width:86vw;font:2.6vh var(--font)"><div style="font-size:4.6vh;font-weight:bold;text-align:center">'+sum+(sum===1?' Überraschung ist':' Überraschungen sind')+' versteckt</div>'+kinds.map(function(k){return'<p style="margin:2.2vh 0'+(used(k)?';opacity:.3;filter:grayscale(1)':'')+'"><b style="font-size:3.4vh">'+(of(k).length>1?of(k).length+'× ':'')+X[k][0].replace('!','')+'</b>'+(used(k)?' (schon benutzt)':'')+'<br>'+X[k][1]+'</p>'}).join('')+'<div style="text-align:center;opacity:.6">'+(start?'Klick zum Starten':'Klick zum Schließen')+'</div></div>';
 o.addEventListener('click',function(e){e.stopPropagation();o.remove()});document.body.appendChild(o);
}
setInterval(function(){
 if(inMenu()){if(introDone||document.getElementById('x-intro')){introDone=false;stealOn=false;thief=null;var i=document.getElementById('x-intro');if(i)i.remove()}return}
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
 keep();if(xOn&&fresh&&cells().some(function(c){return c.hasAttribute('data-x')}))intro(true);bump();
},300);
document.addEventListener('click',function(e){
 var c=e.target.closest&&e.target.closest('.grid-row-questions .grid-cell');
 if(!c||!xOn||c.classList.contains('inert')||!c.getAttribute('data-x')||c.hasAttribute('data-xused'))return;
 var k=c.getAttribute('data-x');c.setAttribute('data-xused','1');c.xwait=true;keep();
 later(function(){
  var title=X[k][0],text=X[k][1];
  if(k==='dbl'&&c.hasAttribute('data-double')){title='🎉 Dreifache Punkte!';text='Diese Frage zählt schon doppelt. Jetzt gibt es das Dreifache.'}
  if(k==='steal'){stealOn=true;thief=null}
  if(k==='robin'&&teams().length){
   var p=teams().map(num),max=Math.max.apply(null,p),min=Math.min.apply(null,p);
   if(max===min)text='Noch liegen alle gleich. Diesmal passiert nichts.';
   else{var pick=function(v){var l=teams().filter(function(t){return num(t)===v});return l[Math.floor(Math.random()*l.length)]},rich=pick(max),poor=pick(min);var vor=teamPoints();setP(rich,max-XR);setP(poor,min+XR);note('robin',teams().indexOf(poor),XR,vor);text=nam(rich)+' gibt '+nam(poor)+' '+XR+' Punkte.'}
  }
  c.xwait=false;xGate(title,text);good();bump();
 },50);
},true);
var fx=document.createElement('style');
fx.textContent='.x-conf{position:fixed;top:-3vh;width:1.2vh;height:2.2vh;z-index:3600;pointer-events:none;animation:xfall linear forwards}@keyframes xfall{to{transform:translateY(110vh) rotate(900deg)}}';
document.head.appendChild(fx);
function confetti(){for(var i=0;i<180;i++){(function(){var c=document.createElement('i');c.className='x-conf';var d=2.5+Math.random()*3;c.style.cssText='left:'+Math.random()*100+'vw;background:hsl('+Math.floor(Math.random()*360)+',95%,60%);animation-duration:'+d+'s;animation-delay:'+Math.random()*1.5+'s';document.body.appendChild(c);later(function(){c.remove()},(d+2)*1000)})()}}
function fanfare(){[[523,0],[523,150],[523,300],[659,450],[784,750],[659,950],[784,1100],[1047,1300]].forEach(function(n,i){later(function(){tone(n[0],i===7?1.2:.22,.3,'square')},n[1])})}
function ceremony(){
 var p=document.querySelector('.x-panel');if(p)p.remove();
 if(inMenu()||document.getElementById('x-win'))return;tieClose();if(modal.is_open)modal.hide();
 var list=teams().map(function(t){return{n:nam(t),p:num(t),v:tv(t)}}).sort(function(a,b){return b.p-a.p||b.v-a.v});
 list.forEach(function(x){x.r=1+list.filter(function(y){return y.p>x.p||(y.p===x.p&&y.v>x.v)}).length});
 var o=document.createElement('div');o.id='x-win';
 o.style.cssText='position:fixed;inset:0;z-index:3500;background:var(--ov-bg);color:var(--fg);overflow:auto;text-align:center;font-family:var(--font);padding-top:3vh';
 o.innerHTML='<div style="font:bold 5vh var(--font)">🏆 Siegerehrung</div><div id="x-top" style="display:flex;flex-direction:column-reverse;margin-top:3vh"></div><div id="x-rest" style="font-size:2.6vh;margin-top:3vh"></div>';
 o.addEventListener('click',function(e){e.stopPropagation()});
 leiste(o,'x-win');document.body.appendChild(o);
 var places=[3,2,1].filter(function(r){return list.some(function(x){return x.r===r})}),top=o.querySelector('#x-top');
 places.forEach(function(r,i){later(function(){
  var who=list.filter(function(x){return x.r===r}),d=document.createElement('div');
  d.style.cssText='margin:1vh 0;font:bold '+(who.length>3?3.5:r===1?8:r===2?5.5:4.5)+'vh var(--font);padding:0 3vw;color:'+(r===1?'var(--gold)':r===2?'var(--silver)':'var(--bronze)');
  d.textContent=['🥇','🥈','🥉'][r-1]+' '+r+'. Platz: '+join(who.map(function(x){return x.n}))+' ('+who[0].p+')';top.appendChild(d);
  if(r===1){confetti();fanfare();o.querySelector('#x-rest').textContent=list.filter(function(x){return x.r>3}).map(function(x){return x.r+'. '+x.n+' ('+x.p+')'}).join('   ·   ')}else tone(440+120*(3-r),.4,.3);
 },800+2200*i)});
}
// Rückblick: jede gespielte Frage mit Lösung und wer laut Protokoll gewonnen oder verloren hat
function recapText(c,s){
 var e=c.querySelector(s),r=e&&e.querySelector('.wahl li[data-r]');
 if(s==='.front'&&e){e=e.cloneNode(true);$$('.hints,.wahl',e).forEach(function(x){x.remove()});return short(e.innerHTML)||'(Bild, Ton oder Video)'}
 var h=e&&e.querySelector('.wahl');if(!h)return e?short(e.innerHTML):'';
 var rest=e.cloneNode(true);$$('.wahl,.hints',rest).forEach(function(x){x.remove()});return(r?r.textContent+' ':'')+short(rest.innerHTML);
}
// Siegerehrung, Rückblick und Statistik sind Reiter einer Ansicht: immer nur eine ist zu sehen.
// Die Siegerehrung bleibt darunter stehen (unsichtbar), damit ihr Ablauf nicht von vorn beginnt.
var rc=document.createElement('style');rc.textContent='body:has(.x-panel) #x-win,body:has(.x-panel) #x-tie,body:has(.x-panel) #x-fin{visibility:hidden}';document.head.appendChild(rc);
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
function panel(id,titel){
 var alt=document.querySelector('.x-panel'),gleich=alt&&alt.id===id;if(alt)alt.remove();
 if(gleich||inMenu())return null;if(modal.is_open)modal.hide();
 var o=document.createElement('div');o.id=id;o.className='x-panel';
 o.style.cssText='position:fixed;inset:0;z-index:3550;background:var(--ov-bg);color:var(--fg);overflow:auto;text-align:center;font-family:var(--font);padding:3vh 6vw;font-size:2.4vh';
 o.add=function(tag,text,css){var d=document.createElement(tag);d.textContent=text;d.style.cssText=css||'';o.appendChild(d);return d};
 leiste(o,id);o.add('div',titel,'font:bold 5vh var(--font)');
 o.addEventListener('click',function(e){e.stopPropagation()});
 document.body.appendChild(o);return o;
}
function recap(){
 var o=panel('x-rueck','📋 Rückblick');if(!o)return;var add=o.add;
 var names=teams().map(nam),ids=protokoll.map(function(p){return p.feld});
 var played=filled().filter(function(c){return c.classList.contains('inert')});
 var rank=function(c){var i=ids.indexOf(c.id);return i<0?ids.length:i};
 played.sort(function(a,b){return rank(a)-rank(b)});
 if(!played.length)add('p','Noch keine Frage gespielt.');
 played.forEach(function(c){
  add('h3',$$('.cat-cell')[+c.getAttribute('data-col')].textContent+' für '+c.querySelector('.cell-inner').textContent,'margin:3vh 0 .5vh;color:var(--accent)');
  add('div',recapText(c,'.front'));
  add('div',recapText(c,'.back'),'color:var(--good);font-weight:bold');
  var wer=protokoll.filter(function(p){return p.feld===c.id&&names[p.team]!==undefined}).map(function(p){
   return p.art==='plus'?'✓ '+names[p.team]+' +'+p.wert:p.art==='minus'?'✗ '+names[p.team]+' −'+Math.abs(p.wert):p.art==='klau'?'🔁 '+names[p.team]+' klaut '+p.wert:''}).filter(Boolean);
  add('div',wer.join('   ·   ')||'Keine Punkte vergeben.','opacity:.8;margin-top:.5vh');
 });
}
// Linienfarben, auch bei Farbschwäche unterscheidbar; ab dem 7. Team gestrichelt
var FARBEN=['#e69f00','#56b4e9','#009e73','#d55e00','#cc79a7','#0072b2'];
function stats(){
 var o=panel('x-stat','📊 Statistik');if(!o)return;
 var t=teams(),names=t.map(nam),cats=$$('.cat-cell').map(function(c){return c.textContent});
 var reihe=protokoll.map(function(p){return p.vor}).concat([t.map(num)]);
 if(!protokoll.length){o.add('p','Noch keine Punkte vergeben.');return}
 var werte=names.map(function(x,i){var alt=0;return reihe.map(function(v){return alt=v[i]!==undefined?v[i]:alt})});
 var alle=[].concat.apply([0],werte),min=Math.min.apply(null,alle),max=Math.max.apply(null,alle.concat(min+1));
 var X=function(k){return 60+k*520/(reihe.length-1)},Y=function(v){return 280-(v-min)*260/(max-min)};
 o.add('h3','Punkteverlauf','margin:2vh 0 0');
 var svg='<svg viewBox="0 0 600 300" role="img" aria-label="Punkteverlauf" style="width:min(100%,110vh);fill:none">'
  +[max,0,min].filter(function(v,i,l){return l.indexOf(v)===i}).map(function(v){return'<line x1="60" x2="580" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="currentColor" opacity=".25"/><text x="54" y="'+(Y(v)+4)+'" text-anchor="end" font-size="12" style="fill:currentColor">'+v+'</text>'}).join('')
  +werte.map(function(w,i){return'<polyline stroke="'+FARBEN[i%6]+'" stroke-width="3"'+(i>5?' stroke-dasharray="7 5"':'')+' points="'+w.map(function(v,k){return X(k)+','+Y(v)}).join(' ')+'"/>'}).join('')+'</svg>';
 o.add('div','').innerHTML=svg;
 var tab=o.add('table','','margin:2vh auto;border-collapse:collapse');
 function zeile(tag,zellen,farbe){var tr=tab.insertRow();zellen.forEach(function(x,i){var c=document.createElement(tag);c.textContent=x;c.style.cssText='padding:.6vh 1.6vw;border-bottom:1px solid var(--card-line)'+(!i&&farbe?';border-left:1.2vh solid '+farbe:'');tr.appendChild(c)})}
 zeile('th',['Team','Punkte','Richtig','Falsch','Geklaut','Stärkste Kategorie']);
 names.forEach(function(name,i){
  var mine=protokoll.filter(function(p){return p.team===i}),zahl=function(art){return mine.filter(function(p){return p.art===art}).length},summe={};
  mine.forEach(function(p){var c=p.art==='plus'&&p.feld&&document.getElementById(p.feld);if(c){var k=cats[+c.getAttribute('data-col')];summe[k]=(summe[k]||0)+p.wert}});
  var best=Object.keys(summe).sort(function(x,y){return summe[y]-summe[x]})[0];
  zeile('td',[name,num(t[i]),zahl('plus'),zahl('minus'),mine.reduce(function(s,p){return s+(p.art==='klau'?p.wert:0)},0),best?best+' (+'+summe[best]+')':'–'],FARBEN[i%6]);
 });
}
var wb=document.createElement('button');
wb.id='win-btn';wb.className='side-btn';wb.textContent='🏆 Siegerehrung';
wb.style.cssText='top:auto;bottom:20px;opacity:1;display:none';
document.body.appendChild(wb);
wb.addEventListener('click',function(e){e.stopPropagation();ceremony()});
setInterval(function(){
 var all=!inMenu()&&!modal.is_open&&cells().every(function(c){return c.classList.contains('inert')||c.querySelector('.cell').classList.contains('inert')});
 wb.style.display=all&&!document.body.classList.contains('qm-on')?'block':'none';
},250);
function xdo(a,i){
 var t=teams()[i];
 if(a==='undo')undo();else if(a==='win')ceremony();else if(a==='zu'){auswertungZu();var u=document.getElementById('x-intro');if(u)u.remove()}else if(a==='recap')recap();else if(a==='stats')stats();else if(a==='fin')finStart();else if(a==='fclose')finClose();else if(a==='fnext'){if(fin)finNext()}else if(a==='fyes'||a==='fno')finScore(i,a==='fyes'?1:-1);else if(a==='xon'){xOn=!xOn;if(!xOn){stealOn=false;thief=null}}
 else if(a==='xshow'){var v=document.getElementById('x-intro');if(v)v.remove();else intro(false)}
 else if(a.indexOf('dbl')===0)setDbl(a.slice(3));
 else if(a==='nosteal'){stealOn=false;thief=null}
 else if(a==='steal'){if(!thief)thief=t;else if(thief===t)thief=null;else if(num(t)>0){var n=Math.min(XS,num(t));var vor=teamPoints();setP(thief,num(thief)+n);setP(t,num(t)-n);note('klau',teams().indexOf(thief),n,vor);say('🔁 Geklaut!',nam(thief)+' klaut '+n+' Punkte von '+nam(t),4000);stealOn=false;thief=null}}
 else if(a==='tie')tieStart(i);else if(a==='tsolve'){if(tie)tieSolve()}else if(a==='tnext'){if(tie){tie.q=tqi++%TQ.length;tieShow()}}else if(a==='tclose')tieClose();
 else return false;
 bump();return true;
}
var tbm=new WeakMap(),tie=null,tqi=0;
var TQ=(window.TIEQ?[window.TIEQ]:[]).concat([{q:'Wie viele Stufen führen beim Eiffelturm vom Boden bis zur Spitze?',a:1665},{q:'Wie viele Stufen führen auf den Südturm des Kölner Doms?',a:533},{q:'Wie viele Kilometer ist der Rhein lang?',a:1233}]);
function tv(t){var e=tbm.get(t);return e&&e.p===num(t)?e.v:0}
function played(){return cells().some(function(c){return c.classList.contains('inert')&&!c.querySelector('.cell').classList.contains('inert')})}
function ties(){var g={},o=[];if(inMenu()||!played())return o;teams().forEach(function(t){var k=num(t)+'/'+tv(t);(g[k]=g[k]||[]).push(t)});for(var k in g){var x=g[k][0];if(g[k].length>1&&num(x)!==0&&teams().filter(function(y){return num(y)>num(x)||(num(y)===num(x)&&tv(y)>tv(x))}).length<3)o.push(g[k])}return o.sort(function(a,b){return num(b[0])-num(a[0])})}
function join(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' und '+a[a.length-1]}
function parseN(s){s=String(s).replace(/[^0-9,.\-]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.');return s===''?NaN:Number(s)}
function tieClose(){var o=document.getElementById('x-tie');if(o)o.remove();tie=null}
// Finalrunde (Jeopardy): 0 Einsätze, 1 Frage, 2 Lösung und Wertung. Einsätze sieht nur das Quizmaster-Fenster.
// shortcut: wird wie die Stichfrage nicht gespeichert, Neuladen bricht sie ab
var fin=null;
function finClose(){var o=document.getElementById('x-fin');if(o)o.remove();fin=null}
function finStart(){
 if(!window.FIN||inMenu())return;tieClose();if(modal.is_open)modal.hide();
 var t=teams();
 fin={phase:0,who:t,max:t.map(function(x){return Math.max(0,num(x))}),bet:t.map(function(){return''}),res:t.map(function(){return 0}),warn:''};
 finShow();
}
function finBet(i){return fin.max[i]?Number(fin.bet[i])||0:0}
function finNext(){
 if(fin.phase===0){
  var falsch=fin.who.filter(function(t,i){var v=String(fin.bet[i]).trim();return fin.max[i]&&!(/^\d+$/.test(v)&&+v<=fin.max[i])});
  if(falsch.length){fin.warn='Einsatz von 0 bis zum eigenen Punktestand fehlt bei: '+join(falsch.map(nam));return}
 }
 if(fin.phase===1)fin.base=fin.who.map(num);
 fin.warn='';fin.phase=Math.min(2,fin.phase+1);finShow();
}
// v: 1 richtig, -1 falsch; ein zweiter Klick auf das andere korrigiert
function finScore(i,v){
 if(!fin||fin.phase!==2||!fin.who[i]||fin.res[i]===v)return;
 var vor=teamPoints();fin.res[i]=v;setP(fin.who[i],fin.base[i]+v*finBet(i));note('finale',i,v*finBet(i),vor);
 if(v>0)good();else bad();finShow();
}
function finShow(){
 var o=document.getElementById('x-fin');
 if(!o){o=document.createElement('div');o.id='x-fin';o.style.cssText='position:fixed;inset:0;z-index:2900;background:var(--ov-bg);color:var(--fg);overflow:auto;text-align:center;font-family:var(--font);padding:8vh 6vw';o.addEventListener('click',function(e){e.stopPropagation()});document.body.appendChild(o)}
 o.textContent='';
 function add(text,css){var d=document.createElement('div');d.style.cssText=css;d.textContent=text;o.appendChild(d)}
 add('🏁 Finale','font-size:5vh;color:var(--accent);font-weight:bold');
 if(window.FIN.k)add(window.FIN.k,'font-size:4vh;margin-top:2vh');
 if(!fin.phase){add('Setzt eure Einsätze.','font-size:6vh;margin-top:8vh');add(fin.who.map(nam).join('   ·   '),'font-size:3vh;margin-top:5vh;opacity:.8');return}
 add(window.FIN.q,'font-size:6vh;margin-top:6vh;white-space:pre-wrap');
 if(fin.phase<2)return;
 add('Lösung: '+window.FIN.a,'font-size:6vh;margin-top:5vh;color:var(--good);font-weight:bold');
 fin.who.forEach(function(t,i){if(fin.res[i])add((fin.res[i]>0?'✓ ':'✗ ')+nam(t)+'  '+(fin.res[i]>0?'+':'−')+finBet(i),'font-size:3.5vh;margin-top:1vh')});
}
function tieShow(){
 var o=document.getElementById('x-tie');
 if(!o){o=document.createElement('div');o.id='x-tie';o.style.cssText='position:fixed;inset:0;z-index:2900;background:var(--ov-bg);color:var(--fg);overflow:auto;text-align:center;font-family:var(--font);padding:8vh 6vw';o.addEventListener('click',function(e){e.stopPropagation()});document.body.appendChild(o)}
 o.textContent='';
 function add(text,css){var d=document.createElement('div');d.style.cssText=css;d.textContent=text;o.appendChild(d)}
 add('⚖ Stichfrage','font-size:5vh;color:var(--accent);font-weight:bold');
 add(join(tie.who.map(nam)),'font-size:3vh;margin-top:2vh');
 add(TQ[tie.q].q,'font-size:6vh;margin-top:6vh');
 if(tie.res){add('Lösung: '+TQ[tie.q].a,'font-size:6vh;margin-top:5vh;color:var(--good);font-weight:bold');tie.res.forEach(function(r){add((r.win?'🏅 ':'')+r.n+': '+r.g,'font-size:3.5vh;margin-top:1vh'+(r.win?';color:var(--accent);font-weight:bold':''))})}
 else add('Jede Person schreibt ihre Schätzung auf. Am nächsten dran gewinnt.','font-size:2.6vh;margin-top:6vh;opacity:.8');
}
function tieStart(k){var g=ties()[k];if(!g)return;if(modal.is_open)modal.hide();tie={who:g,q:tqi%TQ.length,g:g.map(function(){return''}),res:null};tqi++;tieShow()}
function tieSolve(){
 var sol=parseN(TQ[tie.q].a),v=tie.g.map(parseN);
 if(isNaN(sol)){say('Stichfrage','Die Lösung ist keine Zahl.',3000);return}
 if(v.some(isNaN)){tie.warn='Bitte zuerst ausfüllen: Schätzung von '+join(tie.who.filter(function(t,i){return isNaN(v[i])}).map(nam))+' fehlt.';bump();return}
 tie.warn='';
 var d=v.map(function(x){return Math.abs(x-sol)}),best=Math.min.apply(null,d);
 tie.res=tie.who.map(function(t,i){
  var old=tbm.get(t),e=old&&old.p===num(t)?old:{p:num(t),v:0,r:0};
  var beaten=d.filter(function(y){return y>d[i]}).length;
  tbm.set(t,{p:num(t),v:e.v+beaten/Math.pow(100,e.r),r:e.r+1});
  return{n:nam(t),g:tie.g[i],d:d[i],win:d[i]===best};
 }).sort(function(a,b){return a.d-b.d});
 tieShow();fanfare();
}
// Schnittstelle für das Quizmaster-Fenster (quizmaster.js): lesen und Aktionen auslösen
// was im Spielfenster gerade über dem Spielfeld liegt, benannt wie die Aktion, die es öffnet
function ansicht(){var p=document.querySelector('.x-panel');return p?(p.id==='x-rueck'?'recap':'stats'):document.getElementById('x-win')?'win':document.getElementById('x-intro')?'xshow':''}
// die Tafel, die gerade das Spielfenster verdeckt, für das Quizmaster-Fenster
function einblendung(){
 var m=document.getElementById('x-gate')||document.querySelector('.x-msg,#dbl-msg');
 if(!m)return document.getElementById('x-intro')?{title:'Überraschungs-Tafel',text:'',art:'msgzu'}:null;
 var n=m.firstChild.childNodes;return{title:n[0].textContent,text:n[1]?n[1].textContent:'',art:gate?'gate':'msgzu'};
}
function activeCell(){return modal.is_open?document.querySelector('.active-question'):null}
function solutionShown(){var q=document.querySelector('#question-modal .modal-inner .question');return !!(modal.is_open&&q&&q.style.display==='block')}
function state(){
 tick();
 var menu=inMenu(),list=menu?[]:teams(),act=activeCell();
 return{menu:menu,cell:act&&act.id,shown:solutionShown(),gate:!!gate,einblendung:einblendung(),ver:ver,timer:!!(act&&total),running:running,rolling:!!roller,picked:!!picked,
  values:[pointsFor(false),pointsFor(true)],
  ansicht:ansicht(),punkte:protokoll.length>0,zurueck:menu?'':zurueck(),gespielt:!menu&&played(),offen:!menu&&openCells().length>0,timerNeu:!running&&left===total*1000,
  auf:stufenFeld()&&!solutionShown()?{art:stufenFeld().getAttribute('data-art'),n:stufe(stufenFeld()),max:STUFEN}:null,
  wahl:!!wahlFeld(),halb:halbiert(),
  media:medien().map(function(m){return{video:m.tagName==='VIDEO',solution:!!m.closest('.question'),playing:!m.paused&&!m.ended}}),
  teams:list.map(function(t){return{name:t.querySelector('.name').textContent,points:t.querySelector('.points').textContent,fifty:t.hasAttribute('data-fifty')}}),
  cells:cells().map(function(c){return c.className}),
  x:{on:xOn,steal:stealOn,thief:list.indexOf(thief),amount:XS},
  dbl:{mode:dblMode,n:goldLimit(),text:menu?'':dblText()},
  ties:ties().map(function(g){return{points:num(g[0]),names:g.map(nam)}}),
  hatFin:!!window.FIN,fin:fin&&{phase:fin.phase,warn:fin.warn,q:window.FIN.q,a:window.FIN.a,names:fin.who.map(nam),max:fin.max,bet:fin.bet,res:fin.res},
  tie:tie&&{q:TQ[tie.q].q,a:String(TQ[tie.q].a),names:tie.who.map(nam),guesses:tie.g,warn:tie.warn,winners:tie.res&&tie.res.filter(function(r){return r.win}).map(function(r){return r.n})}};
}
// im Quizmaster-Fenster ersetzen Knöpfe die Player, sonst läuft der Ton dort ein zweites Mal
function noMedia(html){var d=document.createElement('template');d.innerHTML=html;$$('audio,video',d.content).forEach(function(m){m.remove()});return d.innerHTML}
function question(){
 var c=activeCell();if(!c)return null;
 var label=c.getAttribute('aria-label');
 return{title:$$('.cat-cell')[+c.getAttribute('data-col')].textContent+' für '+(label==='Beantwortet'?c.querySelector('.cell-inner').textContent:label)+(c.hasAttribute('data-double')?' – DOPPELTE PUNKTE':''),
  front:noMedia(part(c,'.front')),back:noMedia(part(c,'.back'))};
}
function board(){
 return{cats:$$('.cat-cell').map(function(c){return c.textContent}),rows:$$('.grid-row-questions').map(function(r){return $$('.grid-cell',r).map(function(c){
  var has=function(n){return c.classList.contains(n)};
  return{cls:(has('inert')?'done':has('dbl')?'dbl':'')+(has('rnd')?' rnd':'')+(has('blink')?' blink':''),x:wartet(c),points:c.querySelector('.cell-inner').textContent,text:short(part(c,'.back'))};
 })})};
}
function action(a,i){
 if(gate&&(a==='gate'||a==='reveal'||a==='close')){gateClose(a!=='close');if(a!=='close')return}
 if(a==='msgzu'){$$('.x-msg:not(#x-gate),#dbl-msg,#x-intro').forEach(function(m){m.remove()});return}
 if(xdo(a,i))return;
 if(a==='reveal'&&modal.is_open)modal.reveal();
 else if(a==='close'&&modal.is_open)modal.hide();
 else if(a==='media'||a==='rewind'){var m=medien()[i];if(!m)return;if(a==='rewind')m.currentTime=0;else if(m.paused||m.ended)m.play().catch(function(){});else m.pause()}
 else if(a==='schaerfer'||a==='unschaerfer')weiter(a==='schaerfer'?1:-1);
 else if(a==='fifty')halbieren(i);
 else if(a==='tstart')startStop();
 else if(a==='treset')treset();
 else if(a==='roll')roll();
 else if(a==='openpick'){if(picked)picked.click()}
 else if(a==='cell'&&!inMenu()){if(!modal.is_open)cells()[i].click()}
 else if(a==='plus'||a==='minus')teams()[i].querySelector('.'+a).click();
}
window.SHOW={state:state,question:question,board:board,action:action,snap:snap,
 timer:function(){return{label:tlabel(),warn:left<=5000}},
 guess:function(i,v){if(tie)tie.g[i]=v},
 bet:function(i,v){if(fin)fin.bet[i]=v},
 edit:function(i,field,text){var y=teams()[i].querySelector('.'+field);y.textContent=text;y.dispatchEvent(new Event('input',{bubbles:true}))}};
})();

// Das im Editor eingestellte Tempo anwenden, ohne Auswahl im Spiel
(function(){
 // Text in derselben Zeile steht links neben der Tondatei
 var st=document.createElement('style');st.textContent='#question-modal p:has(> audio){display:flex;justify-content:center;align-items:center;gap:.3em}#question-modal p > audio{margin:0!important}';document.head.appendChild(st);
 function apply(){Array.prototype.forEach.call(document.querySelectorAll('#question-modal audio'),function(a){
  if(a.bxSpeed)return;a.bxSpeed=1;a.defaultPlaybackRate=a.playbackRate=parseFloat(a.getAttribute('data-speed'))||1;
 })}
 new MutationObserver(apply).observe(document.getElementById('question-modal'),{childList:true,subtree:true});apply();
})();
