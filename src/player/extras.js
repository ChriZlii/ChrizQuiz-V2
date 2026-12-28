(function(){
var w=null,sig='',timer=null;
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var b=document.createElement('button');
b.id='qm-open';b.textContent='Quizmaster';
b.style.cssText='position:fixed;right:0;top:50%;z-index:2000;writing-mode:vertical-rl;padding:10px 5px;background:var(--hl-bg);border:0;border-radius:6px 0 0 6px;cursor:pointer;opacity:.6';
document.body.appendChild(b);
var CSS='body{margin:0;padding:12px;background:#151b4b;color:#fff;font:15px Verdana,sans-serif}'
+'button{font:14px Verdana,sans-serif;padding:6px 12px;cursor:pointer}'
+'#now{background:#2a3698;border:3px solid #ff0;padding:12px;margin-bottom:12px}#now h2{margin:0 0 8px;font-size:18px}'
+'.two{display:flex;gap:12px}.two>div{flex:1;min-width:0;background:#1d2675;padding:10px;overflow:hidden}.sol{border:2px solid #2da94e}'
+'#now img{max-width:100%;max-height:30vh}#now p{margin:6px 0}a{color:#fff}'
+'.teams{display:flex;justify-content:flex-start;flex-wrap:wrap;gap:20px;margin:0 0 14px}.team{background:#fff;color:#000;border-radius:2px;padding:6px;min-width:112px;text-align:center}'
+'.team .name{display:inline-block;min-width:100px;white-space:nowrap;font-weight:bold;font-size:20px;border-bottom:2px solid #000;margin-bottom:8px}'
+'.team .points{background:#2a3698;color:#fff;font-weight:bold;font-size:20px;padding:3px}'
+'.pm span{display:inline-block;width:45%;font:bold 30px/36px monospace;cursor:pointer;user-select:none}.pm .plus{color:#2da94e}.pm .minus{color:#f00}'
+'table{width:100%;table-layout:fixed;border-collapse:collapse}th,td{border:1px solid #000;padding:4px;vertical-align:top;font-size:12px}'
+'td{background:#2a3698;cursor:pointer;overflow-wrap:anywhere}td:hover{outline:2px solid #ff0}td.done{opacity:.35}td.dbl{background:#d4a017;color:#000}td.rnd{outline:5px solid #ff0;outline-offset:-5px}td.dbl.rnd{outline-color:#fff}td.blink{animation:b .5s steps(1) infinite}@keyframes b{50%{outline-color:transparent}}td img,td video,td audio,td .q{display:none}td p{margin:2px 0}';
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
 var t=document.getElementById('question-title');t.textContent=t.textContent.replace(' – DOPPELTE PUNKTE','')+(on?' – DOPPELTE PUNKTE':'');sig='';
}
function setDbl(mode){
 dblMode=mode;try{localStorage.setItem(DK,mode)}catch(e){}
 var c=modal.is_open&&document.querySelector('.active-question'),m=document.getElementById('dbl-msg');
 if(c)mark(c,dblFor(openCells().length+(c.classList.contains('inert')?1:0)));
 if(m&&mode==='off')m.remove();
}
function dblPanel(){
 var c=modal.is_open&&document.querySelector('.active-question'),n=goldLimit(),k=openCells().length-n;
 var s=c?(c.hasAttribute('data-double')?'Diese Frage zählt doppelt.':'Diese Frage zählt einfach.')
  :dblMode==='on'?'Gelten jetzt.':dblMode==='off'?'Abgeschaltet.':!n?'In diesem Quiz nicht vorgesehen.':k>0?'Beginnen nach '+k+(k===1?' weiteren Frage.':' weiteren Fragen.'):'Gelten jetzt.';
 return'<p id="dbl"><b>✖2 Doppelte Punkte:</b> '+[['auto','Automatik (letzte '+n+')'],['on','Immer an'],['off','Aus']].map(function(x){return'<button data-a="dbl'+x[0]+'"'+(dblMode===x[0]?' style="background:#ffd84d;font-weight:bold"':'')+'>'+x[1]+'</button>'}).join(' ')+' '+s+'</p>';
}
document.addEventListener('click',function(e){
 var c=e.target.closest&&e.target.closest('.grid-row-questions .grid-cell');if(!c)return;
 if(!c.classList.contains('inert'))c.toggleAttribute('data-double',dblFor(openCells().length));
 setTimeout(function(){mark(c,c.hasAttribute('data-double'))},0);
},true);
function part(c,s){var e=c.querySelector(s);return e?e.innerHTML:''}
function short(html){var d=document.createElement('div');d.innerHTML=html.replace(/<br>|<\/p>/g,' $&');$$('img,video,audio,iframe',d).forEach(function(x){x.remove()});return d.textContent.trim()}
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML}
function inMenu(){return document.getElementById('options').style.display!=='none'}
function teams(){return $$('#teams .team').filter(function(t){return t.style.display!=='none'})}
var st=document.createElement('style');
st.textContent='.grid-cell.dbl,.grid-cell.dbl:hover,.grid-cell.dbl:focus,.grid-cell.dbl .cell{background:linear-gradient(135deg,#fff1a8,#d4a017 55%,#ffd84d)!important}.grid-cell.dbl .cell-inner{color:#000!important}';
document.head.appendChild(st);
var hs=document.createElement('style');
hs.textContent='body.qm-on #teams .pointer,body.qm-on #qm-open{display:none}';
document.head.appendChild(hs);
setInterval(function(){document.body.classList.toggle('qm-on',!!(w&&!w.closed))},300);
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
function show(){sig='';if(w&&!w.closed)draw()}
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
  show();
 })();
}
var rb=document.createElement('button');
rb.id='rnd-btn';rb.textContent='🎲 Zufall';
rb.style.cssText=b.style.cssText+';top:calc(50% + 140px)';
document.body.appendChild(rb);
rb.addEventListener('click',function(e){e.stopPropagation();rb.blur();roll()});
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.grid-row-questions .grid-cell'))unpick()},true);
var ac=null;
function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}return ac}
document.addEventListener('click',audio,true);document.addEventListener('keydown',audio,true);
function tone(f,dur,vol,type){var a=audio();if(!a)return;var o=a.createOscillator(),g=a.createGain(),t=a.currentTime;o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur)}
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
 sig='';tick();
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
 if(c!==tcell){tcell=c;total=c?seconds(c.querySelector('.front').textContent):0;left=total*1000;gateClose(false);var g=!!c&&(c.hasAttribute('data-all')||c.hasAttribute('data-ann'));var xw=!!c&&!!c.xwait;running=total>0&&!g&&!xw;if(running){end=Date.now()+left;last=total;tone(880,.2,.3)}if(g)gateOpen(c,total)}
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
 if(w&&!w.closed){var x=w.document.getElementById('tm');if(x){x.textContent=tlabel();x.style.color=left<=5000?'#f66':'#fff'}var y=w.document.getElementById('tgo');if(y)y.textContent=running?'⏸ Timer stoppen (T)':'▶ Timer starten (T)'}
}
setInterval(tick,100);
document.addEventListener('keydown',function(e){if((e.key==='t'||e.key==='T')&&modal.is_open&&!e.target.isContentEditable)startStop()});
var hist=[],ver=0,xOn=true,stealOn=false,thief=null;
function bump(){ver++;show()}
var num=function(t){return parseInt(t.querySelector('.points').textContent,10)||0};
var nam=function(t){return t.querySelector('.name').textContent.trim()};
function setP(t,v){showDelta(t,v-num(t));var p=t.querySelector('.points');p.textContent=v;p.dispatchEvent(new Event('input',{bubbles:true}))}
function snap(){hist.push(teams().map(function(t){return[t,num(t)]}));if(hist.length>60)hist.shift()}
function undo(){while(hist.length){var h=hist.pop();if(h.some(function(x){return num(x[0])!==x[1]})){h.forEach(function(x){setP(x[0],x[1])});break}}bump()}
function later(f,ms){setTimeout(f,ms)}
function good(){tone(660,.15,.3);later(function(){tone(990,.3,.3)},120)}
function bad(){tone(180,.45,.35,'sawtooth')}
document.addEventListener('click',function(e){
 var x=e.target.closest&&e.target.closest('#teams .plus,#teams .minus');if(!x)return;
 snap();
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
 openGate(title,text,'2.6vw','x-msg');sig='';tick();
}
var X={
 dbl:['🎉 Doppelte Punkte!','Wer richtig antwortet, bekommt die doppelten Punkte.'],
 steal:['🔁 '+XS+' Punkte klauen!','Wer richtig liegt, darf jemandem bis zu '+XS+' Punkte klauen. Mehr als die Person hat, geht nicht.'],
 duel:['🏅 Duell!','Wer das Feld gewählt hat, fordert eine Person heraus. Nur die zwei dürfen antworten.'],
 robin:['🎁 Robin Hood!','Der erste Platz gibt dem letzten '+XR+' Punkte.']};
var introDone=false;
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
 cells().forEach(function(c){['data-x','data-xused','data-xon'].forEach(function(a){c.removeAttribute(a)})});
 var all=filled();
 var open=openCells().filter(function(c){return !c.hasAttribute('data-all')&&!c.hasAttribute('data-ann')});
 var fresh=all.every(function(c){return !c.classList.contains('inert')});
 var old=null;if(!fresh){try{old=JSON.parse(localStorage.getItem(XK))}catch(e){}}
 if(old){Object.keys(old).forEach(function(id){var c=document.getElementById(id);if(c){c.setAttribute('data-x',old[id][0]);if(old[id][1])c.setAttribute('data-xused','1')}})}
 else{
  var fix=all.filter(function(c){return c.hasAttribute('data-fix')});
  fix.forEach(function(c){c.setAttribute('data-x',c.getAttribute('data-fix'))});
  open=open.filter(function(c){return !c.hasAttribute('data-fix')});
  if(!window.XCFG||window.XCFG.rest!==false)['dbl','steal','duel','robin'].forEach(function(k){if(open.length&&!fix.some(function(c){return c.getAttribute('data-fix')===k}))open.splice(Math.floor(Math.random()*open.length),1)[0].setAttribute('data-x',k)});
 }
 keep();if(xOn&&fresh&&cells().some(function(c){return c.hasAttribute('data-x')}))intro(true);bump();
},300);
document.addEventListener('click',function(e){
 var c=e.target.closest&&e.target.closest('.grid-row-questions .grid-cell');
 if(!c||!xOn||c.classList.contains('inert')||!c.getAttribute('data-x')||c.hasAttribute('data-xused'))return;
 var k=c.getAttribute('data-x');c.setAttribute('data-xused','1');c.setAttribute('data-xon',k);c.xwait=true;keep();
 later(function(){
  var title=X[k][0],text=X[k][1];
  if(k==='dbl'&&c.hasAttribute('data-double')){title='🎉 Dreifache Punkte!';text='Diese Frage zählt schon doppelt. Jetzt gibt es das Dreifache.'}
  if(k==='steal'){stealOn=true;thief=null}
  if(k==='robin'&&teams().length){
   var p=teams().map(num),max=Math.max.apply(null,p),min=Math.min.apply(null,p);
   if(max===min)text='Noch liegen alle gleich. Diesmal passiert nichts.';
   else{var pick=function(v){var l=teams().filter(function(t){return num(t)===v});return l[Math.floor(Math.random()*l.length)]},rich=pick(max),poor=pick(min);snap();setP(rich,max-XR);setP(poor,min+XR);text=nam(rich)+' gibt '+nam(poor)+' '+XR+' Punkte.'}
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
 if(inMenu()||document.getElementById('x-win'))return;tieClose();if(modal.is_open)modal.hide();
 var list=teams().map(function(t){return{n:nam(t),p:num(t),v:tv(t)}}).sort(function(a,b){return b.p-a.p||b.v-a.v});
 list.forEach(function(x){x.r=1+list.filter(function(y){return y.p>x.p||(y.p===x.p&&y.v>x.v)}).length});
 var o=document.createElement('div');o.id='x-win';
 o.style.cssText='position:fixed;inset:0;z-index:3500;background:var(--ov-bg);color:var(--fg);overflow:auto;text-align:center;font-family:var(--font);padding-top:3vh';
 o.innerHTML='<div style="font:bold 5vh var(--font)">🏆 Siegerehrung</div><div id="x-top" style="display:flex;flex-direction:column-reverse;margin-top:3vh"></div><div id="x-rest" style="font-size:2.6vh;margin-top:3vh"></div><button style="margin:3vh;padding:8px 20px;cursor:pointer">✖ Schließen</button>';
 o.querySelector('button').addEventListener('click',function(e){e.stopPropagation();o.remove()});
 o.addEventListener('click',function(e){e.stopPropagation()});
 document.body.appendChild(o);
 var places=[3,2,1].filter(function(r){return list.some(function(x){return x.r===r})}),top=o.querySelector('#x-top');
 places.forEach(function(r,i){later(function(){
  var who=list.filter(function(x){return x.r===r}),d=document.createElement('div');
  d.style.cssText='margin:1vh 0;font:bold '+(who.length>3?3.5:r===1?8:r===2?5.5:4.5)+'vh var(--font);padding:0 3vw;color:'+(r===1?'var(--gold)':r===2?'var(--silver)':'var(--bronze)');
  d.textContent=['🥇','🥈','🥉'][r-1]+' '+r+'. Platz: '+join(who.map(function(x){return x.n}))+' ('+who[0].p+')';top.appendChild(d);
  if(r===1){confetti();fanfare();o.querySelector('#x-rest').textContent=list.filter(function(x){return x.r>3}).map(function(x){return x.r+'. '+x.n+' ('+x.p+')'}).join('   ·   ')}else tone(440+120*(3-r),.4,.3);
 },800+2200*i)});
}
var wb=document.createElement('button');
wb.id='win-btn';wb.textContent='🏆 Siegerehrung';
wb.style.cssText=b.style.cssText+';top:auto;bottom:20px;opacity:1;display:none';
document.body.appendChild(wb);
wb.addEventListener('click',function(e){e.stopPropagation();ceremony()});
setInterval(function(){
 var all=!inMenu()&&!modal.is_open&&cells().every(function(c){return c.classList.contains('inert')||c.querySelector('.cell').classList.contains('inert')});
 wb.style.display=all&&!(w&&!w.closed)?'block':'none';
},250);
function jokers(t,i){
 if(!stealOn)return'';
 if(thief&&thief!==t&&num(t)<=0)return'<div style="margin-top:4px;font-size:11px;color:#777">keine Punkte</div>';
 return'<div style="margin-top:4px"><button data-a="steal" data-i="'+i+'" style="padding:2px 5px;'+(thief===t?'background:var(--hl-bg)':'')+'">'+(!thief?'klaut':thief===t?'klaut ✓':'beklauen')+'</button></div>'}
function tools(){return inMenu()?'':dblPanel()+'<p><button data-a="undo">↶ Punkte zurück</button> <button data-a="win">🏆 Siegerehrung</button> <button data-a="xshow">🎁 Überraschungen zeigen</button> <button data-a="xon">🎁 Überraschungen: '+(xOn?'an':'aus')+'</button>'+(stealOn?' <b>'+(!teams().some(function(t){return t!==thief&&num(t)>0})?'Niemand sonst hat Punkte. Es kann nichts geklaut werden.':thief?'Bei wem wird geklaut?':'Wer darf bis zu '+XS+' Punkte klauen?')+'</b> <button data-a="nosteal">Niemand klaut</button>':'')+'</p>'}
function xdo(a,i){
 var t=teams()[i];
 if(a==='undo')undo();else if(a==='win')ceremony();else if(a==='xon'){xOn=!xOn;if(!xOn){stealOn=false;thief=null}}
 else if(a==='xshow'){var v=document.getElementById('x-intro');if(v)v.remove();else intro(false)}
 else if(a.indexOf('dbl')===0)setDbl(a.slice(3));
 else if(a==='nosteal'){stealOn=false;thief=null}
 else if(a==='steal'){if(!thief)thief=t;else if(thief===t)thief=null;else if(num(t)>0){var n=Math.min(XS,num(t));snap();setP(thief,num(thief)+n);setP(t,num(t)-n);say('🔁 Geklaut!',nam(thief)+' klaut '+n+' Punkte von '+nam(t),4000);stealOn=false;thief=null}}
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
 if(v.some(isNaN)){tie.warn='Bitte zuerst ausfüllen: Schätzung von '+join(tie.who.filter(function(t,i){return isNaN(v[i])}).map(nam))+' fehlt.';bump();if(w&&!w.closed){w.focus()}return}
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
function tiePanel(){
 if(tie){var Q=TQ[tie.q];return'<div style="border:3px solid #ffd84d;padding:10px;margin-bottom:12px"><b>⚖ Stichfrage</b><p>'+esc(Q.q)+'<br>Lösung (nur für dich): <b>'+esc(String(Q.a))+'</b></p>'+(tie.res?'<p>Gewonnen: <b>'+esc(join(tie.res.filter(function(r){return r.win}).map(function(r){return r.n})))+'</b></p>':tie.who.map(function(t,i){return'<p style="display:inline-block;margin:0 14px 8px 0">'+esc(nam(t))+'<br><input data-f="guess" data-i="'+i+'" style="width:110px;font:18px var(--font);padding:4px" inputmode="decimal"></p>'}).join('')+(tie.warn?'<p style="background:#d8232a;color:var(--fg);padding:8px;font-weight:bold">'+esc(tie.warn)+'</p>':'')+'<br><button data-a="tsolve">Auflösen</button> <button data-a="tnext">Andere Frage</button> ')+'<button data-a="tclose">'+(tie.res?'Zurück zum Spiel':'Abbrechen')+'</button></div>'}
 return ties().map(function(g,k){return'<div style="border:3px solid #ffd84d;padding:8px;margin-bottom:8px">⚖ Gleichstand ('+num(g[0])+'): <b>'+esc(join(g.map(nam)))+'</b> <button data-a="tie" data-i="'+k+'">Stichfrage starten</button></div>'}).join('');
}
function draw(){
 if(!w||w.closed){clearInterval(timer);timer=null;return}
 var f=w.document.activeElement;if(f&&f.getAttribute('data-f'))return;
 var open=!!modal.is_open,act=document.querySelector('.active-question');
 var q=document.querySelector('#question-modal .modal-inner .question'),shown=open&&q&&q.style.display==='block';
 tick();
 var state=JSON.stringify([!!gate,ver,total,played(),inMenu(),open,shown,open&&act&&act.id,inMenu()?[]:teams().map(function(t){return[t.querySelector('.name').textContent,t.querySelector('.points').textContent]}),cells().map(function(c){return c.className})]);
 if(state===sig)return;sig=state;
 var now='';
 if(inMenu())now='<h2>Starte im Hauptfenster zuerst das Spiel.</h2>';
 else if(open&&act){
  var col=+act.getAttribute('data-col'),cat=$$('.cat-cell')[col].textContent;
  now='<h2>'+esc(cat)+' für '+esc(act.getAttribute('aria-label')==='Beantwortet'?act.querySelector('.cell-inner').textContent:act.getAttribute('aria-label'))+(act.hasAttribute('data-double')?' – DOPPELTE PUNKTE':'')+'</h2>'+(gate?'<p><button data-a="gate" style="background:var(--hl-bg);font-weight:bold">▶ Einblendung wegklicken und starten</button></p>':'')+(total?'<p><b id="tm" style="font-size:40px;margin-right:14px">'+tlabel()+'</b><button id="tgo" data-a="tstart">'+(running?'⏸ Timer stoppen (T)':'▶ Timer starten (T)')+'</button> <button data-a="treset">↺ Neu</button></p>':'')+'<div class="two"><div><b>Frage</b>'+part(act,'.front')+'</div><div class="sol"><b>Lösung</b>'+part(act,'.back')+'</div></div><p><button data-a="reveal"'+(shown?' disabled':'')+'>Lösung aufdecken (Leertaste)</button> <button data-a="close">Frage schließen (Esc)</button></p>';
 } else now='<h2>Keine Frage offen. Klick unten auf ein Feld.</h2><button data-a="roll"'+(roller?' disabled':'')+'>🎲 Zufall</button>'+(picked?' <button data-a="openpick">Gewählte Frage öffnen</button>':'');
 var t=inMenu()?'':'<div class="teams">'+teams().map(function(x,i){return'<div class="team"><div class="name" contenteditable="true" data-f="name" data-i="'+i+'">'+esc(x.querySelector('.name').textContent)+'</div><div class="points" contenteditable="true" data-f="points" data-i="'+i+'">'+esc(x.querySelector('.points').textContent)+'</div><div class="pm"><span class="plus" data-a="plus" data-i="'+i+'">+</span><span class="minus" data-a="minus" data-i="'+i+'">-</span></div>'+jokers(x,i)+'</div>'}).join('')+'</div>';
 var rows=$$('.grid-row-questions'),h='<table><tr>'+$$('.cat-cell').map(function(c){return'<th>'+esc(c.textContent)+'</th>'}).join('')+'</tr>',n=0;
 rows.forEach(function(r){h+='<tr>';$$('.grid-cell',r).forEach(function(c){
  var src=part(c,'.back');
  h+='<td data-a="cell" data-i="'+(n++)+'" class="'+(c.classList.contains('inert')?'done':c.classList.contains('dbl')?'dbl':'')+(c.classList.contains('rnd')?' rnd':'')+(c.classList.contains('blink')?' blink':'')+'"><b>'+(xOn&&c.getAttribute('data-x')&&!c.hasAttribute('data-xused')?'★ ':'')+esc(c.querySelector('.cell-inner').textContent)+'</b><br>'+esc(short(src))+'</td>'});h+='</tr>'});
 var html='<div id="now">'+now+'</div>'+tiePanel()+tools()+'<div>'+t+'</div>'+h+'</table>',root=w.document.getElementById('root');
 if(root.x!==html){root.innerHTML=html;root.x=html;if(tie)$$('[data-f=guess]',root).forEach(function(x){x.value=tie.g[+x.getAttribute('data-i')]})}
}
function doit(a,i){
 if(gate&&(a==='gate'||a==='reveal'||a==='close')){gateClose(a!=='close');if(a!=='close'){setTimeout(draw,60);return}}
 if(xdo(a,i)){setTimeout(draw,60);return}
 if(a==='reveal'&&modal.is_open)modal.reveal();
 else if(a==='close'&&modal.is_open)modal.hide();
 else if(a==='tstart')startStop();
 else if(a==='treset')treset();
 else if(a==='roll')roll();
 else if(a==='openpick'){if(picked)picked.click()}
 else if(a==='cell'&&!inMenu()){if(modal.is_open)return;cells()[i].click()}
 else if(a==='plus'||a==='minus')teams()[i].querySelector('.'+a).click();
 setTimeout(draw,60);
}
b.addEventListener('click',function(e){
 e.stopPropagation();b.blur();
 w=window.open('','quizmaster','width=1000,height=750');
 if(!w){alert('Bitte Pop-ups für diese Seite erlauben.');return}
 var d=w.document;d.open();d.write('<!DOCTYPE html><meta charset="utf-8"><title>Quizmaster</title><style>'+CSS+'</style><div id="root"></div>');d.close();
 d.addEventListener('click',function(ev){var x=ev.target.closest('[data-a]');if(x)doit(x.getAttribute('data-a'),+x.getAttribute('data-i'))});
 d.addEventListener('input',function(ev){var x=ev.target,k=x.getAttribute('data-f');if(!k)return;if(k==='guess'){if(tie)tie.g[+x.getAttribute('data-i')]=x.value;return}var y=teams()[+x.getAttribute('data-i')].querySelector('.'+k);y.textContent=x.textContent;y.dispatchEvent(new Event('input',{bubbles:true}))});
 d.addEventListener('focusin',function(ev){if(ev.target.getAttribute('data-f')==='points')snap()});
 d.addEventListener('focusout',function(){sig='';setTimeout(draw,30)});
 d.addEventListener('keydown',function(ev){if(ev.target.getAttribute('data-f')){if(ev.key==='Enter'){ev.preventDefault();ev.target.blur()}return}if(ev.key==='t'||ev.key==='T')doit('tstart');else if(ev.key===' '){ev.preventDefault();doit('reveal')}else if(ev.key==='Escape')doit('close')});
 sig='';clearInterval(timer);timer=setInterval(draw,300);draw();if(window.bxWatch)bxWatch(d);
});
window.addEventListener('pagehide',function(){if(w&&!w.closed)w.close()});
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
