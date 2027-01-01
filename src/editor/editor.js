const $=id=>document.getElementById(id);
/* target: wohin gespeichert wird, {kind:'file'|'dir', handle}; disk: Speicherzeit auf der Platte */
let data, undoS=[], redoS=[], dirty=false, target=null, disk=0, version=0, doc=0;
const snap=()=>JSON.stringify(data);
const status=t=>{$('status').textContent=t};
function changed(){dirty=true;version++;status('nicht gespeichert');
 backupPut(data).catch(()=>status('nicht gespeichert – automatische Sicherung geht nicht, bitte mit Strg+S speichern'))}
/* quiet: ohne Neuaufbau, für Textfelder – sonst verschwindet das Ziel des Klicks, der das Feld verlässt */
function act(fn,quiet){const before=snap();fn();if(snap()===before)return;undoS.push(before);if(undoS.length>50)undoS.shift();redoS=[];changed();quiet?history_buttons():render()}
function history_buttons(){$('undo').disabled=!undoS.length;$('redo').disabled=!redoS.length}
function travel(from,to){if(!from.length)return;to.push(snap());data=JSON.parse(from.pop());changed();render()}
function setDoc(d,to){doc++;data=d;target=to;disk=to?d.saved:0;undoS=[];redoS=[];dirty=false;status('');render()}
const newId=()=>'q'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blank=()=>({q:'',a:''});
function el(tag,cls,html){const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function btn(t,title,fn){const b=el('button','',t);b.title=title;b.onclick=e=>{e.stopPropagation();fn()};return b}
function move(arr,i,j){if(j>=0&&j<arr.length)arr.splice(j,0,arr.splice(i,1)[0])}
/* ein Feld, wie es unter den Kategorien, beim Finale und bei den Stichfragen steht */
function kachel(cell,leer,auf){
 const d=el('div','cell'),has=cell.q||cell.a,inner=el('div','inner',toView(cell.q||cell.a));
 if(!has){inner.textContent=leer;inner.classList.add('empty')}
 inner.querySelectorAll('img').forEach(i=>i.draggable=false);
 const schilder=el('div','schilder'),schild=(t,title)=>{const s=el('div','schild',t);s.title=title;schilder.append(s)};d.append(inner,schilder);
 if(cell.all||cell.ann)schild((cell.all?'Alle':'')+(cell.all&&cell.ann?' · ':'')+(cell.ann?'Zeit':''),'Einblendung vor der Frage');
 if(cell.art)schild({bild:'Bild aufdecken',hinweise:'Hinweise',mc:'Auswahl',schaetz:'Schätzfrage'}[cell.art],'Art der Frage');
 if(cell.x)schild(cell.x==='none'?'ohne Überraschung':'★ '+$('fSur').querySelector('[value="'+cell.x+'"]').textContent,'Feste Überraschung');
 d.onclick=auf;return d}
/* Finale und die 9 Stichfragen unter dem Spielfeld; ↺ holt die mitgelieferte Frage zurück */
function renderSonder(){
 const fin=$('fin'),ties=$('ties');fin.innerHTML=ties.innerHTML='';
 const zurueck=(d,cell,std,fn)=>{if(JSON.stringify(cell)===JSON.stringify(std))return;const x=btn('↺','Mitgelieferte Frage zurückholen',()=>act(fn));x.className='del';d.append(x)};
 const k=el('div','cat');k.contentEditable=true;k.textContent=data.fin.k;k.onblur=()=>{act(()=>data.fin.k=k.textContent.trim(),true);k.textContent=data.fin.k};k.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();k.blur()}};
 const f=kachel(data.fin,'Finalfrage',()=>openCell('fin'));zurueck(f,data.fin,FINALE,()=>data.fin={...FINALE});fin.append(k,f);
 data.ties.forEach((c,i)=>{const d=kachel(c,'Stichfrage '+(i+1),()=>openCell('tie',i));zurueck(d,c,STICH[i],()=>data.ties[i]={...STICH[i]});ties.append(d)});
}
function render(){
 renderSonder();
 const g=$('grid'),n=data.cats.length;g.innerHTML='';g.style.gridTemplateColumns=`50px repeat(${n},minmax(130px,1fr)) 40px`;
 $('title').value=data.title;$('theme').value=data.theme||'dunkel';document.documentElement.dataset.theme=data.theme||'';$('dblN').value=data.dbl??'';history_buttons();hintButton();
 g.append(el('div'));
 data.cats.forEach((c,i)=>{const d=el('div','cat');d.contentEditable=true;d.textContent=c;d.onblur=()=>{act(()=>data.cats[i]=d.textContent.trim(),true);d.textContent=data.cats[i]};d.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();d.blur()}};g.append(d)});
 g.append(el('div'));
 data.rows.forEach((row,r)=>{
  const p=el('input','pts');p.value=row.points;p.title='Punkte';p.onchange=()=>{const v=toPoints(p.value);if(!v){p.value=row.points;return alert('Bitte eine ganze Zahl als Punktwert eintragen.')}p.value=v;act(()=>row.points=v,true);g.querySelectorAll('.empty[data-row="'+r+'"]').forEach(e=>e.textContent=v)};g.append(p);
  row.cells.forEach((cell,c)=>{
   const d=kachel(cell,row.points,()=>openCell(r,c));d.draggable=true;
   d.querySelector('.empty')?.setAttribute('data-row',r);
   if(cell.q||cell.a){const x=btn('🗑','Feld leeren',()=>act(()=>row.cells[c]=blank()));x.className='del';d.append(x)}
   d.ondragstart=e=>e.dataTransfer.setData('text/cell',r+','+c);
   d.ondragover=e=>e.preventDefault();
   d.ondrop=e=>{e.preventDefault();const s=e.dataTransfer.getData('text/cell');if(!s)return;const[a,b]=s.split(',').map(Number);act(()=>{const t=data.rows[a].cells[b];data.rows[a].cells[b]=row.cells[c];row.cells[c]=t})};
   g.append(d)});
  const s=el('div','tools side');s.append(btn('▲','Zeile nach oben',()=>swapRow(r,r-1)),btn('▼','Zeile nach unten',()=>swapRow(r,r+1)),btn('🗑','Zeile löschen',()=>{if(data.rows.length>1)act(()=>data.rows.splice(r,1))}));g.append(s)});
 g.append(el('div'));
 data.cats.forEach((c,i)=>{const t=el('div','tools');t.append(btn('◀','Spalte nach links',()=>moveCol(i,i-1)),btn('▸','Spalte nach rechts',()=>moveCol(i,i+1)),btn('🗑','Spalte löschen',()=>{if(data.cats.length>1)act(()=>{data.cats.splice(i,1);data.rows.forEach(r=>r.cells.splice(i,1))})}));g.append(t)});
}
/* points stay with their position, only the questions move */
function swapRow(i,j){if(j<0||j>=data.rows.length)return;act(()=>{const t=data.rows[i].cells;data.rows[i].cells=data.rows[j].cells;data.rows[j].cells=t})}
function moveCol(i,j){if(j<0||j>=data.cats.length)return;act(()=>{move(data.cats,i,j);data.rows.forEach(r=>move(r.cells,i,j))})}
$('addRow').onclick=()=>act(()=>{const l=data.rows[data.rows.length-1],prev=data.rows[data.rows.length-2];const step=prev?l.points-prev.points:+l.points;data.rows.push({points:String((+l.points||0)+(step||100)),cells:data.cats.map(blank)})});
$('addCol').onclick=()=>act(()=>{data.cats.push('');data.rows.forEach(r=>r.cells.push(blank()))});
$('undo').onclick=()=>travel(undoS,redoS);$('redo').onclick=()=>travel(redoS,undoS);
$('title').onchange=e=>act(()=>data.title=e.target.value,true);

/* cell editor */
let cur=null,eds=[],start='';
function makeField(label,hint,timer){
 const col=el('div','col','<b>'+label+'</b>'),tb=el('div','tb'),ed=el('div','ed'),src=el('textarea','src');ed.contentEditable=true;
 let range=null;const keep=()=>{const s=getSelection();if(s.rangeCount&&ed.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()};
 ed.onkeyup=ed.onmouseup=ed.onblur=keep;
 const restore=()=>{ed.focus();if(range){const s=getSelection();s.removeAllRanges();s.addRange(range)}};
 const cmd=c=>{restore();document.execCommand(c)};
 const insert=h=>{restore();document.execCommand('insertHTML',false,h);keep()};
 const sep=()=>tb.append(el('span','sep'));
 const b=(t,title,fn)=>{const x=btn(t,title,fn);x.onmousedown=e=>e.preventDefault();tb.append(x)};
 b('x²','Hochgestellt',()=>cmd('superscript'));b('x₂','Tiefgestellt',()=>cmd('subscript'));
 b('<b>F</b>','Fett',()=>cmd('bold'));b('<i>K</i>','Kursiv',()=>cmd('italic'));b('<u>U</u>','Unterstrichen',()=>cmd('underline'));b('⌫','Formatierung entfernen',()=>cmd('removeFormat'));
 sep();
 b('🖼 Link','Bild aus dem Internet',()=>{const u=prompt('Adresse des Bildes (https://…)');if(u)insert(`<img src="${attr(u)}" referrerpolicy="no-referrer">`)});
 b('⬆ Bild','Bild vom Computer',()=>pick('image/*',f=>shrink(f,u=>insert(`<img src="${u}">`))));
 b('🎵 Musik','Musik oder Ton vom Computer',()=>pick('audio/*',f=>{if(f.size>25e6&&!confirm('Die Datei ist groß. Trotzdem einfügen?'))return;const rd=new FileReader();rd.onload=()=>insert(`<p><audio controls src="${rd.result}" data-speed="1"></audio></p>`);rd.readAsDataURL(f)}));
 b('🎬 Video','Video vom Computer',()=>pick('video/*',f=>{if(f.size>25e6&&!confirm('Die Datei ist groß. Trotzdem einfügen?'))return;const rd=new FileReader();rd.onload=()=>{const t=f.type.startsWith('audio')?'audio':'video';insert(`<${t} controls src="${rd.result}"></${t}><br>`)};rd.readAsDataURL(f)}));
 sep();
 b('🔗','Link, z. B. zu YouTube',()=>{const u=prompt('Adresse (https://…)');if(u&&/^https?:/i.test(u))insert(`<a href="${attr(u)}" target="_blank" style="color:inherit">▶ Video ansehen</a>`)});
 b('Σ','Zeichen einfügen',()=>{const z=prompt('Zeichen kopieren oder ändern:','√ π ∑ ± × ÷ ≤ ≥ ≈ ° ²');if(z)insert(attr(z))});
 if(timer)b('⏱ Timer','Zeit für den Timer einfügen',()=>{if(/\d+\s*(Sek|Min)/i.test(ed.textContent))return alert('Die Frage hat schon eine Zeit. Ändere einfach die Zahl im Text.');const n=parseInt(prompt('Zeit in Sekunden','30'),10);if(n>0)ed.insertAdjacentHTML('beforeend',`<p>⏱ ${n} Sekunden</p>`)});
 b('🔍 Zoom','Bild stark vergrößert zeigen (nochmal klicken: aus)',()=>{const z=ed.querySelector('.zoom');if(z){z.replaceWith(...z.childNodes);const i=ed.querySelector('img');if(i){i.style.transform='';i.style.transformOrigin=''}return}const i=ed.querySelector('img');if(!i)return alert('Füge zuerst ein Bild ein.');const f=parseFloat(prompt('Wie stark vergrößern? (2 bis 10)','4'));if(!f)return;const w=el('div','zoom');i.replaceWith(w);i.style.transform=`scale(${f})`;w.append(i)});
 b('&lt;/&gt;','HTML bearbeiten',()=>{if(src.style.display==='block'){ed.innerHTML=src.value;src.style.display='none';ed.style.display=''}else{src.value=clean(ed);src.style.display='block';ed.style.display='none'}});
 col.append(tb,ed,src,el('small','',hint));$('cols').append(col);
 return{set(h){range=null;src.style.display='none';ed.style.display='';ed.innerHTML=h},get(){return(src.style.display==='block'?src.value:clean(ed)).replace(/^(<br>|\s)+$/,'')},ed}}
const attr=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function pick(accept,fn){const f=$('file');f.accept=accept;f.value='';f.onchange=()=>f.files[0]&&fn(f.files[0]);f.click()}
function shrink(f,fn){const rd=new FileReader();rd.onload=()=>{if(/gif|svg/.test(f.type))return fn(rd.result);const i=new Image();i.onload=()=>{const k=Math.min(1,1400/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);fn(c.toDataURL(f.type==='image/png'?'image/png':'image/jpeg',.85))};i.onerror=()=>alert('Dieses Bildformat kann der Browser nicht lesen.');i.src=rd.result};rd.readAsDataURL(f)}
eds=[makeField('Frage','Was die Teams zuerst sehen.',true),makeField('Richtige Antwort','Erscheint mit der Leertaste.')];
// Trennlinie zwischen Frage und Antwort: ziehen, Pfeiltasten oder Doppelklick für die Mitte
(()=>{
 const cols=$('cols'),g=document.createElement('div');g.id='teiler';g.tabIndex=0;g.title='Ziehen: Frage oder Antwort breiter machen. Doppelklick: wieder halb und halb';
 for(const[k,v]of Object.entries({role:'separator','aria-orientation':'vertical','aria-label':'Breite von Frage und Antwort','aria-valuemin':25,'aria-valuemax':75}))g.setAttribute(k,v);
 cols.children[0].after(g);
 const setze=p=>{p=Math.round(Math.max(25,Math.min(75,+p||50)));cols.style.setProperty('--links',p);cols.style.setProperty('--rechts',100-p);g.setAttribute('aria-valuenow',p);try{localStorage.setItem('editor-teiler',p)}catch(e){}};
 let p=50;try{p=localStorage.getItem('editor-teiler')}catch(e){}
 setze(p);
 g.onpointerdown=e=>{e.preventDefault();g.focus();g.setPointerCapture(e.pointerId)};
 g.onpointermove=e=>{if(!g.hasPointerCapture(e.pointerId))return;const l=cols.children[0].getBoundingClientRect().left,r=cols.children[2].getBoundingClientRect().right;setze((e.clientX-l)/(r-l)*100)};
 g.ondblclick=()=>setze(50);
 g.onkeydown=e=>{const d={ArrowLeft:-5,ArrowRight:5}[e.key];if(d){e.preventDefault();e.stopPropagation();setze(+g.getAttribute('aria-valuenow')+d)}};
})();
eds.forEach(e=>{e.ed.ondragover=ev=>ev.preventDefault();e.ed.ondrop=ev=>{const f=ev.dataTransfer.files[0];if(f&&f.type.startsWith('image/')){ev.preventDefault();shrink(f,u=>e.ed.insertAdjacentHTML('beforeend',`<img src="${u}">`))}}});
/* das Feld hinter cur: im Spielfeld [Zeile, Spalte], sonst ['fin'] oder ['tie', Nummer] */
const feld=([r,c])=>r==='fin'?data.fin:r==='tie'?data.ties[c]:data.rows[r].cells[c];
const feldTitel=([r,c])=>r==='fin'?'🏁 Finale'+(data.fin.k?': '+data.fin.k:''):r==='tie'?'⚖ Stichfrage '+(c+1):(data.cats[c]||'Kategorie '+(c+1))+' für '+data.rows[r].points;
function openCell(r,c){cur=[r,c];const x=feld(cur);$('fsArt').hidden=r==='tie';$('fsSur').hidden=r==='fin'||r==='tie';$('fsStich').hidden=r!=='tie';$('fsFin').hidden=r!=='fin';eds[0].set(toView(x.q));eds[1].set(toView(x.a));$('fAll').checked=!!x.all;$('fAnn').checked=!!x.ann;$('fSur').value=x.x||'';$('fSur').onchange();$('fArt').value=x.art||'';$('fArt').onchange();document.querySelectorAll('.fH').forEach((e,i)=>e.value=(x.h||[])[i]||'');document.querySelectorAll('.fO').forEach((e,i)=>e.value=(x.o||[])[i]||'');document.querySelectorAll('[name=fR]')[x.r||0].checked=true;start=JSON.stringify(cellNow());$('mtitle').textContent=feldTitel(cur);$('modal').style.display='flex';eds[0].ed.focus()}
function cellNow(){const n={q:toModel(eds[0].get()),a:toModel(eds[1].get())},s=$('fSur').value;if(s)n.x=s;if(!s||s==='none'){if($('fAll').checked)n.all=true;if($('fAnn').checked)n.ann=true}if($('fArt').value)n.art=$('fArt').value;if(n.art==='hinweise')n.h=[...document.querySelectorAll('.fH')].map(e=>e.value.trim());if(n.art==='mc'){n.o=[...document.querySelectorAll('.fO')].map(e=>e.value.trim());n.r=+document.querySelector('[name=fR]:checked').value}if(cur[0]==='tie')n.art='schaetz';if(cur[0]==='fin'){n.art=n.art||'';n.k=data.fin.k}return n}
function closeCell(save){if(save){const[r,c]=cur,n=cellNow();act(()=>{if(r==='fin')data.fin=n.q||n.a?n:{...FINALE};else if(r==='tie')data.ties[c]=n.q||n.a?n:{...STICH[c]};else data.rows[r].cells[c]=n})}else if(JSON.stringify(cellNow())!==start&&!confirm('Änderungen verwerfen?'))return;$('modal').style.display='none'}
$('fArt').onchange=()=>{$('fHin').hidden=$('fArt').value!=='hinweise';$('fMc').hidden=$('fArt').value!=='mc'};
$('fSur').onchange=()=>{$('fAll').disabled=$('fAnn').disabled=!['','none'].includes($('fSur').value)};
$('ok').onclick=()=>closeCell(true);$('close').onclick=()=>closeCell(false);

/* ---------- Speichern, Öffnen, Neu, Vorschau ---------- */
const fname=()=>(data.title||'Quiz').replace(/[^\p{L}\p{N} _-]/gu,'').trim().replace(/ +/g,'_')||'Quiz';
function download(name,text,type){const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:type||'text/html'}));a.download=name;document.body.append(a);a.click();a.remove()}
/* kleine Auswahl mit Knöpfen; liefert den Wert des gewählten Knopfs oder '' */
const choose=(title,options)=>new Promise(res=>{
 const d=el('dialog');d.id='choose';d.style.cssText='border:0;border-radius:10px;padding:22px;width:min(440px,90vw);font:15px/1.5 Verdana,sans-serif;text-align:center;box-shadow:0 10px 40px #0008';
 d.append(el('p','',title));
 let value='';
 for(const [v,label,off] of [...options,['','Abbrechen']]){const b=btn(label,off||'',()=>{value=v;d.close()});b.value=v;b.disabled=!!off;b.style.cssText='display:block;width:100%;margin:6px 0';d.append(b)}
 d.onkeydown=e=>e.stopPropagation();d.onclose=()=>{d.remove();res(value)};document.body.append(d);d.showModal();
});

async function saveTo(to,snapshot){
 if(to.kind==='file'){
  const w=await to.handle.createWritable();await w.write(fileHTML(snapshot));await w.close();
 }else await writeFolder(to.handle,snapshot);
}
/* Speicherzeit auf der Platte, um Änderungen aus einem zweiten Fenster zu bemerken */
async function savedOnDisk(to){
 try{return to.kind==='file'?parseFile(await(await to.handle.getFile()).text()).saved:(await readQuizJs(to.handle)).saved}catch(e){return 0}
}
let saving=false;
async function save(as){
 if(saving)return false;saving=true;
 const mine=doc;
 try{
  let to=as?null:target;
  if(!to){
   const kind=await choose('Wie soll das Quiz gespeichert werden?',[
    ['file','📄 Eine Datei – zum Weitergeben'],
    ['dir',window.showDirectoryPicker?'📁 Ordner – Medien als einzelne Dateien':'📁 Ordner als ZIP – Medien als einzelne Dateien']]);
   if(!kind)return false;
   if(target)data.id=newId(); /* eine Kopie bekommt ihren eigenen Spielstand */
   if(kind==='dir'&&!window.showDirectoryPicker)to={kind:'zip'};
   else if(kind==='dir'){
    const dir=await quizFolder(await showDirectoryPicker({mode:'readwrite'}),fname());
    if(!dir)return false;
    to={kind,handle:dir};
   }else if(window.showSaveFilePicker){
    to={kind,handle:await showSaveFilePicker({suggestedName:fname()+'.html',types:[{description:'Quiz',accept:{'text/html':['.html']}}]})};
   }else to={kind:'download'};
  }else{
   const there=await savedOnDisk(to);
   if(there>disk&&!confirm('Die gespeicherte Fassung wurde inzwischen an anderer Stelle geändert. Trotzdem überschreiben?'))return false;
  }
  if(doc!==mine)return false; /* inzwischen ist ein anderes Quiz offen */
  data.saved=Date.now();
  const at=version,snapshot=JSON.parse(snap());
  if(to.kind==='download')download(fname()+'.html',fileHTML(snapshot));
  else if(to.kind==='zip')download(fname()+'.zip',await folderZip(snapshot,fname()),'application/zip');
  else await saveTo(to,snapshot);
  if(doc!==mine)return true;
  const geladen=to.kind==='download'||to.kind==='zip';
  target=geladen?null:to;disk=snapshot.saved;
  if(version===at){dirty=false;status(to.kind==='zip'?'ZIP heruntergeladen – zum Spielen entpacken':geladen?'heruntergeladen':'gespeichert');backupDelete(data.id).catch(()=>{})}
  return true;
 }catch(e){
  if(e.name!=='AbortError'){status('nicht gespeichert');alert('Speichern ging nicht: '+e.message)}
  return false;
 }finally{saving=false}
}
$('save').onclick=()=>save(false);$('saveas').onclick=()=>save(true);

/* nach dem Öffnen: passende Sicherung anbieten */
async function offerBackup(b){
 if(!confirm('Es gibt nicht gespeicherte Änderungen an „'+(b.data.title||'Quiz')+'“. Wiederherstellen?'))return confirm('Sicherung endgültig löschen?')&&backupDelete(b.data.id);
 /* die Sicherung könnte auch von einer anderen lokalen Seite stammen */
 const restored=checkQuiz(b.data);addChecked(b.media);data=restored;dirty=true;status('wiederhergestellt, noch nicht gespeichert');render();
}
async function opened(d,to){
 setDoc(d,to);
 const b=(await backups().catch(()=>[])).find(b=>b.data.id===d.id&&b.data.saved===d.saved);
 if(b)await offerBackup(b);
}
const mayDiscard=()=>!dirty||confirm('Nicht gespeicherte Änderungen verwerfen?');
async function openQuiz(){
 if(!mayDiscard())return;
 const kind=await choose('Was möchtest du öffnen?',[['file','📄 Quiz-Datei'],['dir','📁 Quiz-Ordner']]);
 if(!kind)return;
 try{
  if(kind==='dir'&&!window.showDirectoryPicker){
   const i=el('input');i.type='file';i.webkitdirectory=true;
   i.onchange=async()=>{try{await opened(await readFolder(pickedDir(i.files)),null)}catch(e){alert('Öffnen ging nicht: '+(e.name==='NotFoundError'?'In diesem Ordner liegt kein Quiz (quiz.js fehlt).':e.message))}};
   i.click();
  }
  else if(kind==='dir'){const dir=await showDirectoryPicker({mode:'readwrite'});await opened(await readFolder(dir),{kind,handle:dir})}
  else if(window.showOpenFilePicker){const[h]=await showOpenFilePicker({types:[{description:'Quiz',accept:{'text/html':['.html']}}]});await opened(parseFile(await(await h.getFile()).text()),{kind,handle:h})}
  else pick('.html',async f=>{try{await opened(parseFile(await f.text()),null)}catch(e){alert(e.message)}});
 }catch(e){if(e.name!=='AbortError')alert('Öffnen ging nicht: '+e.message)}
}
$('open').onclick=openQuiz;

function emptyQuiz(cols,rows){return sonderFelder({format:FORMAT,id:newId(),saved:0,title:'',cats:Array(cols).fill(''),rows:Array.from({length:rows},(_,i)=>({points:String((i+1)*100),cells:Array.from({length:cols},blank)}))})}
$('newQuiz').onclick=()=>{if(mayDiscard())setDoc({...emptyQuiz(data.cats.length,data.rows.length),...(data.theme&&{theme:data.theme})},null)};
$('theme').onchange=e=>act(()=>{if(e.target.value==='dunkel')delete data.theme;else data.theme=e.target.value});

$('dblN').onchange=e=>act(()=>{const v=e.target.value;if(v!==''&&+v>=0)data.dbl=Math.floor(+v);else{delete data.dbl;e.target.value=''}},true);

function preview(quiz,ready){
 const o=document.createElement('div');o.id='pv';o.style.cssText='position:fixed;inset:0;z-index:99999;background:#000;display:flex;flex-direction:column';
 o.innerHTML='<div style="display:flex;gap:10px;align-items:center;justify-content:center;padding:6px;background:#ff0;color:#000;font:bold 15px sans-serif">VORSCHAU – so sehen es die Spieler <button id="pvNew">↺ Neu starten</button><button id="pvClose">✖ Zurück zum Editor</button></div>';
 const f=document.createElement('iframe');f.style.cssText='flex:1;border:0;width:100%';f.allow='autoplay; fullscreen';o.append(f);document.body.append(o);
 /* eigene Kennung, damit die Vorschau den echten Spielstand nicht anfasst */
 const load=()=>{f.srcdoc=fileHTML(quiz);f.onload=()=>{f.contentWindow.focus();if(ready)ready(f.contentDocument)}};load();
 const over=document.body.style.overflow;document.body.style.overflow='hidden';
 o.querySelector('#pvNew').onclick=load;
 o.querySelector('#pvClose').onclick=()=>{o.remove();document.body.style.overflow=over};
}
$('preview').onclick=()=>preview({...data,id:data.id+'-vorschau'});
/* nur das offene Feld: ein Quiz mit 1×1, ohne alten Spielstand, die Frage gleich geöffnet */
$('pvCell').onclick=()=>{
 const[r,c]=cur,cell=cellNow(),id=data.id+'-feld';
 if(!cell.q&&!cell.a)return alert('Das Feld ist noch leer.');
 Object.keys(localStorage).filter(k=>k.includes(id)).forEach(k=>localStorage.removeItem(k));
 const sonder=r==='fin'||r==='tie',ties=data.ties.map((t,i)=>r==='tie'&&i===c?cell:t);
 preview({...data,id,dbl:0,einzeln:true,x:{...data.x,rest:false},...(sonder?{fin:r==='fin'?cell:data.fin,ties}:{cats:[data.cats[c]],rows:[{points:data.rows[r].points,cells:[cell]}]})},d=>{
  d.getElementById('submit').click();
  setTimeout(()=>{d.getElementById('x-intro')?.click();d.getElementById('x-regeln')?.click();if(sonder)d.defaultView.SHOW.zeigen(r==='fin'?'cell-fin':'cell-tie-'+c);else d.getElementById('cell-0-0')?.click()},700)});
};
/* Hinweise vor dem Speichern: nur eine Anzeige, Speichern bleibt immer möglich */
const BIG=10e6;
function hints(){
 const out=[];
 [...data.rows.flatMap((row,r)=>row.cells.map((_,c)=>[r,c])),['fin'],...data.ties.map((_,c)=>['tie',c])].forEach(([r,c])=>{
  const cell=feld([r,c]),add=text=>out.push({r,c,text:feldTitel([r,c]).replace(/^🏁 |^⚖ /,'')+': '+text});
  if(!cell.q&&!cell.a)return add('leer');
  if(!cell.q)add('Frage fehlt');
  if(!cell.a)add('Antwort fehlt');
  if(cell.art==='bild'&&!cell.q.includes('<img'))add('Bild zum Aufdecken fehlt');
  if(cell.art==='hinweise'&&cell.h.some(t=>!t))add('Hinweis fehlt');
  if(cell.art==='schaetz'&&!/\d/.test(cell.a.replace(/<[^>]*>/g,'')))add('Zahl in der Lösung fehlt');
  if(cell.art==='mc'&&cell.o.some(t=>!t))add('Antwortmöglichkeit fehlt');
  ((cell.q+cell.a).match(/media\/[\w.-]+/g)||[]).forEach(m=>{const size=(MEDIA.get(m.slice(6))||'').length*.75;if(size>BIG)add('Datei sehr groß ('+Math.round(size/1e6)+' MB)')})});
 return out;
}
function hintButton(){const n=hints().length,b=$('check');b.hidden=!n;b.textContent='⚠ '+n+(n===1?' Hinweis':' Hinweise')}
$('check').onclick=()=>{
 const d=el('dialog');d.id='hints';d.style.cssText='border:0;border-radius:10px;padding:20px 24px;width:min(480px,92vw);max-height:85vh;font:15px/1.5 Verdana,sans-serif;box-shadow:0 10px 40px #0008';
 d.append(el('h3','','⚠ Das fehlt noch oder ist auffällig'));
 const ul=el('ul');ul.style.paddingLeft='18px';
 hints().forEach(h=>{const li=el('li'),b=btn('','Feld öffnen',()=>{d.close();openCell(h.r,h.c)});b.textContent=h.text;b.style.cssText='border:0;background:none;padding:2px 0;font:inherit;text-align:left;text-decoration:underline;cursor:pointer';li.append(b);ul.append(li)});
 d.append(ul,btn('Schließen','',()=>d.close()));
 d.onclose=()=>d.remove();d.onkeydown=e=>e.stopPropagation();document.body.append(d);d.showModal();
};
$('xbtn').onclick=()=>{
 const d=document.createElement('dialog');d.id='xd';d.style.cssText='border:0;border-radius:10px;padding:22px;width:min(420px,90vw);font:15px/1.5 Verdana,sans-serif;box-shadow:0 10px 40px #0008';
 const v=data.x||{};
 d.innerHTML='<form><h3 style="margin:0 0 8px">Überraschungen</h3><p style="margin:0 0 10px">Stelle ein, um wie viele Punkte es geht.</p><p><label>So viel wird geklaut<br><input name="s" type="number" min="10" step="10" required style="font:inherit"></label></p><p><label>So viel gibt Robin Hood ab<br><input name="r" type="number" min="10" step="10" required style="font:inherit"></label></p><p><label><input type="checkbox" name="z"> Nicht platzierte Überraschungen zufällig verstecken</label></p><p style="text-align:right;margin:0"><button type="button" name="c">Abbrechen</button> <button>Übernehmen</button></p></form>';
 document.body.append(d);const f=d.querySelector('form'),E=f.elements;E.s.value=v.steal||500;E.r.value=v.robin||300;E.z.checked=v.rest!==false;
 E.c.onclick=()=>d.close();d.onclose=()=>d.remove();d.onkeydown=e=>e.stopPropagation();
 f.onsubmit=e=>{e.preventDefault();act(()=>{data.x={steal:Math.round(+E.s.value),robin:Math.round(+E.r.value)};if(!E.z.checked)data.x.rest=false});d.close()};
 d.showModal();
};
$('tiebtn').onclick=()=>$('sonder').scrollIntoView({behavior:'smooth'});
$('finbtn').onclick=()=>openCell('fin');
function showHelp(){
 if(document.getElementById('help'))return;
 const d=document.createElement('dialog');d.id='help';d.style.cssText='border:0;border-radius:10px;padding:0;width:min(760px,94vw);max-height:90vh;font:15px/1.55 Verdana,sans-serif;color:#111;box-shadow:0 10px 40px #0008';
 /* Abschnitte zum Aufklappen; Strg+F im Browser findet auch in zugeklappten */
 const part=(t,body,open)=>'<details'+(open?' open':'')+' style="border-top:2px solid #2a3698;padding:8px 0"><summary style="cursor:pointer;font-weight:bold;font-size:17px;color:#2a3698">'+t+'</summary>'+body+'</details>';
 const list=(t,l,tag,open)=>part(t,'<'+tag+' style="margin:8px 0 0;padding-left:22px">'+l.map(x=>'<li style="margin-bottom:4px">'+x+'</li>').join('')+'</'+tag+'>',open);
 const table=(t,rows)=>part(t,'<table style="width:100%;border-collapse:collapse;margin-top:8px">'+rows.map(r=>'<tr style="border-top:1px solid #ddd;vertical-align:top"><td style="padding:6px 12px 6px 0;width:190px"><b>'+r[0]+'</b></td><td style="padding:6px 0">'+r[1]+'</td></tr>').join('')+'</table>');
 d.innerHTML='<div style="padding:20px 24px 12px"><h2 style="margin:0 0 6px">❓ So funktioniert dein Quiz-Editor</h2><p style="margin:0 0 12px">Klick auf eine Überschrift, um sie aufzuklappen.</p>'
 +list('In 4 Schritten zum Quiz',['Oben den Titel und die Kategorien eintippen.','Ein Feld anklicken. Frage und Antwort eingeben. Dann <b>Übernehmen</b>.','Mit <b>▶ Vorschau</b> ausprobieren.','Mit <b>Speichern</b> sichern. Zum Spielen die gespeicherte Datei oder <b>start.html</b> im Ordner doppelklicken.'],'ol',true)
 +table('Das Raster',[
  ['Titel und Kategorien','Anklicken und tippen.'],
  ['Punkte','Die Zahl links an jeder Zeile lässt sich ändern.'],
  ['Feld','Anklicken öffnet das Fragefenster. Zum Tauschen ein Feld auf ein anderes ziehen.'],
  ['Pfeile und Papierkorb','An Zeilen und Spalten: verschieben oder löschen. Die Punkte bleiben an ihrem Platz. Der Papierkorb im Feld leert nur dieses Feld.'],
  ['Schildchen','Zeigen, was am Feld eingestellt ist: <b>Alle</b>, <b>Zeit</b>, <b>Bild aufdecken</b>, <b>Hinweise</b>, <b>Auswahl</b> oder <b>★ Überraschung</b>.']])
 +table('Die Leiste oben',[
  ['📄 Neues Quiz','Leert den Editor. Größe und Design bleiben.'],
  ['📂 Öffnen','Öffnet ein Quiz von einem beliebigen Ort: eine Datei oder einen Ordner.'],
  ['↶ Rückgängig','Nimmt die letzte Änderung zurück.'],
  ['↷ Wiederholen','Holt die zurückgenommene Änderung wieder.'],
  ['+ Zeile','Fügt unten eine Zeile mit höheren Punkten an.'],
  ['+ Spalte','Fügt rechts eine neue Kategorie an.'],
  ['Design','Wählt das Aussehen des Spiels: Modern dunkel, Modern hell oder Game-Show / Neon.'],
  ['Doppelte Punkte','So viele Fragen am Ende zählen doppelt. Leer: automatisch (so viele wie Spalten oder Zeilen, was mehr ist). 0: keine.'],
  ['▶ Vorschau','Zeigt das Spiel so, wie die Spieler es sehen. Der echte Spielstand bleibt unberührt.'],
  ['⚖ Stichfragen','Springt zu den 9 Schätzfragen für einen Gleichstand, ganz unten auf der Seite. Sie sind schon ausgefüllt; ein Klick auf ein Feld ändert sie wie jede andere Frage, <b>↺</b> holt die mitgelieferte zurück. Die Lösung muss eine Zahl enthalten.'],
  ['🏁 Finale','Öffnet die Finalfrage. Sie steht unter dem Spielfeld und lässt sich bearbeiten wie jede andere Frage: mit Bild, Ton, Auswahl, Hinweisen oder als Schätzfrage. Mitgeliefert ist die Berliner Mauer. Die Kategorie darüber sehen die Teams schon beim Einsetzen.'],
  ['★ Überraschungen','Wie viele Punkte geklaut werden, wie viele Robin Hood abgibt und ob nicht platzierte Überraschungen zufällig versteckt werden.'],
  ['❓ Anleitung','Öffnet dieses Fenster.'],
  ['📥 Bilder speichern','Holt Bilder aus dem Internet fest in die Datei. Dann laufen sie auch ohne Internet.'],
  ['⚠ Hinweise','Erscheint, wenn etwas fehlt (Frage, Antwort, Bild zum Aufdecken) oder eine Datei sehr groß ist. Ein Klick listet die Stellen auf. Speichern geht trotzdem.']])
 +table('Speichern und Öffnen',[
  ['💾 Speichern','Beim ersten Mal wählst du: eine Datei (zum Weitergeben) oder ein Ordner (Medien einzeln). Auch mit Strg+S, ein offenes Feld wird dabei übernommen.'],
  ['Speichern unter','Legt eine Kopie an, auch im anderen Format. Die Kopie hat ihren eigenen Spielstand.'],
  ['Sicherung','Nicht gespeicherte Änderungen merkt sich der Browser und bietet sie beim nächsten Start oder Öffnen wieder an.'],
  ['Zweites Fenster','Wurde die Datei inzwischen woanders gespeichert, fragt der Editor vor dem Überschreiben.'],
  ['Alte Quizze','Ein Quiz bringt sein Spiel selbst mit. Neuerungen bekommt es erst, wenn du es öffnest und wieder speicherst.'],
  ['Browser','Edge oder Chrome. Firefox und Safari öffnen Quiz-Dateien und laden sie herunter, Ordner gehen dort nicht.']])
 +table('Im Fragefenster: Text und Medien',[
  ['x² x₂ F K U ⌫','Hochgestellt, tiefgestellt, fett, kursiv, unterstrichen, Formatierung entfernen.'],
  ['🖼 Link / ⬆ Bild','Fügt ein Bild aus dem Internet oder vom Computer ein. Du kannst eine Bilddatei auch in das Textfeld ziehen.'],
  ['🎵 Musik','Fügt eine Tondatei ein. Der Ton startet mit dem Play-Knopf.'],
  ['Tempo','Über der Datei eintippen, zum Beispiel 2 oder 0,5. Von 0,1 bis 10.'],
  ['Trennlinie','Die Linie zwischen Frage und Antwort lässt sich mit der Maus ziehen, dann ist eine Seite breiter. Doppelklick stellt sie wieder in die Mitte.'],
  ['⧉ Duplikat','Macht eine zweite Kopie der Tondatei mit eigenem Tempo.'],
  ['Name','Steht im Spiel über dem Ton und im Quizmaster auf dem Knopf. Ohne eigenen Namen steht dort das Tempo, zum Beispiel „10x“. Haben mehrere Töne dasselbe Tempo, heißen sie Ton 1, Ton 2 …'],
  ['🎬 Video','Fügt ein Video vom Computer ein.'],
  ['🔗 / Σ / &lt;/&gt;','Link einfügen (zum Beispiel zu YouTube), Sonderzeichen einfügen oder den HTML-Code bearbeiten.'],
  ['⏱ Timer','Nur im Feld Frage. Legt die Zeit fest. Du kannst auch „45 Sekunden“ oder „2 Minuten“ in die Frage schreiben. Jede solche Angabe in der Frage startet den Timer.'],
  ['🔍 Zoom','Zeigt ein Bild stark vergrößert. Mit der Maus ziehst du den Ausschnitt zurecht, das Mausrad ändert die Vergrößerung. Nochmal klicken schaltet es aus.']])
 +table('Im Fragefenster: Einstellungen',[
  ['Art der Frage','<b>normal</b>, <b>Bild schrittweise aufdecken</b> oder <b>4 Hinweise nacheinander</b> oder <b>Auswahl A–D</b>. Auswahl: Die richtige Antwort markieren; mit der Lösung wird sie grün. Jedes Team darf einmal je Spiel <b>50:50</b> nutzen (Knopf beim Team oder im Quizmaster-Fenster), dann verschwinden zwei falsche für alle. Tragt deshalb zuerst die Antworten der anderen Teams ein: Ihre Felder sind danach gesperrt (<b>Sperre aufheben</b>, falls eine fehlt). Im Quizmaster-Fenster kannst du je Team A bis D oder 1 bis 4 eintragen, der Name erscheint dann im Spiel auf dieser Antwort; „Auswerten“ teilt die Punkte unter allen Richtigen auf. Hinweise: Anfangs ist keiner zu sehen, jeder kommt mit Taste W (zurück: Umschalt+W), bei jedem Öffnen wieder von vorn. Ohne Hinweis gilt der volle Wert, mit jedem Hinweis 20 % weniger: 80, 60, 40 und 20 % (aus 500 werden 400, 300, 200, 100). Eine falsche Antwort kostet die Hälfte davon. Bild: Das erste Bild der Frage startet unscharf und wird in 4 Stufen klar (Taste W). Mit der Lösung ist es ganz scharf.'],
  ['Tafel vor der Frage','„Es dürfen alle mitspielen“ und „Du hast X Sekunden Zeit“ zeigen vor der Frage eine Tafel. Der Timer startet erst nach dem Wegklicken.'],
  ['Überraschung','<b>zufällig möglich</b> (Vorgabe), <b>keine</b> (hier wird nichts versteckt) oder eine bestimmte. Eine bestimmte ersetzt die Tafel vor der Frage.'],
  ['▶ Feld ansehen','Zeigt nur dieses Feld so, wie die Spieler es sehen. Übernommen wird dabei nichts.'],
  ['Übernehmen','Speichert das Feld. <b>Schließen ohne Speichern</b> (Esc) verwirft die Änderungen nach Rückfrage.']])
 +list('Spiel: Start und Ablauf',['Anzahl der Teams wählen (auch „Ohne Spieler“), Namen eintragen, <b>Start</b>. <b>Start mit Quizmaster</b> öffnet dein Quizmaster-Fenster gleich mit (Pop-ups erlauben). <b>F11</b> schaltet den Vollbildmodus ein.','Zuerst erscheint das <b>Intro</b>: Kacheln erklären alles, was in deinem Quiz vorkommt, auf der zweiten Seite die Überraschungen. Klick oder Leertaste blättert weiter, Esc überspringt. Im Quizmaster-Fenster holst du es mit <b>📖 Intro</b> jederzeit zurück.','Bei jeder Frage steht zuerst nur der Text groß da. Bild, Ton oder Auswahl kommen nach 2 Sekunden dazu.','Ein Feld anklicken öffnet die Frage. Gespielte Felder lassen sich erneut öffnen.','<b>🎲 Zufall</b> wählt ein offenes Feld aus. Es blinkt, dann anklicken. Solange das Quizmaster-Fenster offen ist, liegt der Knopf dort.','Der Spielstand wird von selbst gemerkt. Nach Schließen oder Neuladen geht es mit <b>Weiterspielen</b> weiter.','<b>Menü</b> führt zurück zum Start. Dort setzt <b>Neu starten</b> Punkte, Namen und Felder zurück und verteilt die Überraschungen neu.'],'ul')
 +list('Spiel: Punkte',['Mit <b>+</b> und <b>−</b> am Team, <b>solange die Frage offen ist</b>: Plus gibt den vollen Wert, Minus zieht die Hälfte ab.','Bei geschlossener Frage zählt jeder Klick 100.','Name und Punktestand lassen sich anklicken und überschreiben.','Die letzten Fragen werden farbig hervorgehoben und zählen doppelt, auf dem Feld steht dann gleich der doppelte Wert. Davor erscheint eine Ansage.'],'ul')
 +table('Spiel: Tasten',[
  ['Pfeiltasten','Auf dem Brett zum nächsten Feld.'],
  ['Enter / Leertaste','Öffnet das markierte Feld.'],
  ['Leertaste','Zeigt die Lösung.'],
  ['Esc','Schließt die Frage.'],
  ['T','Startet oder stoppt den Timer. Ein Klick auf die große Zeitanzeige geht auch.'],
  ['W / Umschalt+W','Bild schärfer oder wieder unschärfer.'],
  ['Zahl, dann ↑ oder ↓','Markiert das Team mit dieser Nummer und gibt oder nimmt Punkte. Esc hebt die Markierung auf, erst dann wirken Leertaste und Esc wieder auf die Frage.'],
  ['Alt+A','Ton und Video automatisch abspielen, an oder aus.']])
 +table('Die vier Überraschungen',[
  ['Doppelte Punkte','Wer richtig antwortet, bekommt doppelt. Auf einem goldenen Feld gibt es das Dreifache.'],
  ['Punkte klauen','Nur von Personen mit Punkten. Hat jemand weniger als den Klaubetrag, wird nur das Vorhandene abgezogen. Ausgeführt wird es im Quizmaster-Fenster.'],
  ['Duell','Wer das Feld gewählt hat, fordert eine Person heraus. Nur die zwei antworten; stehen sie fest, sind bis zum Ende der Frage nur noch diese beiden Teams zu sehen. Falsch getippt? Ein Klick auf eines der beiden holt alle zurück.'],
  ['Robin Hood','Der erste Platz gibt dem letzten automatisch Punkte ab. Bei mehreren entscheidet der Zufall. Liegen alle gleich, passiert nichts.'],
  ['Ablauf','Vor der Frage erscheint eine Tafel. Klick oder Leertaste schließt sie. Erst dann läuft ein Timer. Ist das zufällige Verstecken an, kommt jede Art einmal dazu, die du nicht selbst platziert hast. Felder mit „Alle“ oder „Zeit“ bleiben frei; bei zu wenig Platz fehlen Arten.']])
 +table('Dein Quizmaster-Fenster',[
  ['Quizmaster','Der Knopf rechts im Spiel. Er öffnet dein Fenster mit allen Lösungen. Erlaube dafür Pop-ups. Zeig beim Übertragen nur das Spielfenster.'],
  ['Tasten','Leertaste, Esc, T, W und Umschalt+W wirken auch in diesem Fenster.'],
  ['Teams','Punkte mit + und − vergeben, Namen und Punktestand überschreiben.'],
  ['Frage','Frage und Lösung sehen, Tafel wegklicken, Lösung aufdecken, Frage schließen.'],
  ['Timer','Geht bei jeder Frage. Ohne Zeitangabe in der Frage läuft er 10 Sekunden und startet nur, wenn du ihn startest. Unter <b>Sekunden</b> kannst du für diese Frage eine andere Zeit eintippen, auch 1:30. Mit <b>⠿ Anpassen</b>, „Ohne Frage“ und <b>Timer anzeigen</b> steht er dir auch ohne offene Frage bereit.'],
  ['Schätzfrage und Auswahl','Je Team die Antwort eintragen, dann <b>Auswerten</b>. Im Spiel zählt bei der Schätzfrage zuerst nur die Zahl hoch, danach erscheinen Tipps und Punkte. Bei der Schätzfrage bekommt der nächste Tipp die Punkte, bei Gleichstand werden sie geteilt; bei der Auswahl werden sie unter allen richtigen Teams aufgeteilt (400 Punkte, zwei richtig: je 200). Falsche kosten dabei nichts.'],
  ['Hinweise','Unter der Frage steht, wie viel sie gerade noch wert ist, daneben holst du den nächsten Hinweis.'],
  ['Ton, Video','Starten, stoppen und von vorn. Medien der Lösung erst, wenn sie aufgedeckt ist.'],
  ['Bild','Stufe sehen und schärfer oder unschärfer stellen. Du siehst das Bild immer scharf.'],
  ['⠿ Anpassen','Die Module Übersicht, Frage, Lösung, Knöpfe, Timer und Spieler am Balken verschieben, an den Linien ihre Größe ändern. Mit der Tastatur: Balken anwählen, dann Pfeiltasten. Halbes und ganzes Fenster haben je eine eigene Anordnung. Sie bleibt gespeichert, <b>Zurücksetzen</b> stellt die ursprüngliche her.'],
  ['☰ Menü','Hier liegt alles, was du seltener brauchst: Startmenü, Intro, Spielende, Überraschungen, doppelte Punkte und das Design, für das Spiel und für dein Fenster getrennt.'],
  ['Übersicht','Ein Klick öffnet die Frage, wenn gerade keine offen ist. <b>★</b> zeigt dir, wo eine Überraschung steckt, in kleinen Fenstern nur der pinke Rahmen. Solange eine Frage offen ist, macht die Übersicht Platz.'],
  ['🎲 Zufall','Wählt ein offenes Feld aus. Mit <b>Gewählte Frage öffnen</b> geht es los.'],
  ['klaut / beklauen','Beim Klauen zuerst die Person anklicken, die klaut. Dann die, der etwas weggenommen wird. Sonst „Niemand klaut“.'],
  ['↶ Punkte zurück','Nimmt Punktänderungen Schritt für Schritt zurück.'],
  ['🏁 Finale','Sind alle Felder gespielt, steht statt des Spielfelds das Finalfeld da. Ein Klick darauf fragt zuerst die Einsätze ab (0 bis eigener Punktestand), eingetippt im Quizmaster-Fenster oder, ohne dieses, direkt im Spiel. Dort stehen auch Punktestand und wie viel zum Sieg fehlt. <b>Frage zeigen</b> öffnet die Frage wie jede andere. <b>Auswerten</b> bei Schätz- und Auswahlfragen oder Plus und Minus je Team entscheiden: Richtig bringt den Einsatz doppelt zurück, falsch ist er weg. Im Menü unter <b>Spielende</b> lässt sich das Finale auch früher starten.'],
  ['📊 Statistik','Punkteverlauf, drei Höhepunkte und je Team richtige und falsche Antworten, geklaute Punkte und die stärkste Kategorie. Auch aus der Siegerehrung erreichbar.'],
  ['📋 Rückblick','Alle gespielten Fragen mit Lösung und wer Punkte bekommen oder verloren hat. Auch aus der Siegerehrung erreichbar.'],
  ['✖2 Doppelte Punkte','Automatik, immer an oder aus.'],
  ['🎁 Überraschungstafel','Zeigt allen als Karten, was versteckt ist; schon gespielte sind blass. Im Menü lassen sich die Überraschungen ganz abschalten.'],
  ['⚖ Gleichstand','Steht es nach dem Finale auf Platz 1 bis 3 unentschieden, kommen sofort die 9 Stichfragen. Feld anklicken oder <b>🎲 Zufall</b> auslosen lassen, Schätzungen eintragen, <b>Auswerten</b>: Wer näher liegt, steht vorn. Ohne Quizmaster-Fenster tippst du beim Sieger auf Plus. Bleibt es unentschieden, wählst du die nächste. Vorher geht es mit <b>Stichfrage starten</b>, sobald zwei Teams gleich viele Punkte haben.'],
  ['🏆 Siegerehrung','Zeigt die Gewinner nacheinander. Ohne Quizmaster-Fenster erscheint der Knopf im Spiel, sobald alle Fragen gespielt sind.']])
 +list('Vor dem Spielabend',['Eine Proberunde machen und den Ton testen.','Danach im Spiel über das Menü <b>Neu starten</b>, damit alle bei 0 beginnen.'],'ul')
 +'</div><div style="position:sticky;bottom:0;background:#fff;text-align:right;padding:12px 24px;border-top:1px solid #ddd"><button style="font:inherit;padding:8px 22px;cursor:pointer" autofocus>Los geht\'s</button></div>';
 document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.onkeydown=e=>e.stopPropagation();
 d.showModal();d.scrollTop=0;
}
// Tempo und Duplikat für Tondateien im Fragefenster
const clean=ed=>{const c=ed.cloneNode(true);c.querySelectorAll('.spd').forEach(x=>x.remove());return c.innerHTML};
function decoAudio(){document.querySelectorAll('#modal .ed audio').forEach(a=>{
 if(a.previousElementSibling&&a.previousElementSibling.classList.contains('spd'))return;
 // wurde die Zeile im Textfeld gelöscht, kommt sie neu, ohne Reste der alten
 a.parentNode.querySelectorAll(':scope > .spd').forEach(x=>{if(!(x.nextElementSibling&&x.nextElementSibling.matches('audio')))x.remove()});
 const s=document.createElement('span');s.className='spd';s.contentEditable=false;
 const t=document.createElement('input');t.type='text';t.inputMode='decimal';t.title='Tempo eintippen, 0,1 bis 10';t.setAttribute('aria-label','Tempo');
 const nm=document.createElement('input');nm.type='text';nm.className='tonname';nm.maxLength=40;nm.title='So heißt der Ton im Spiel. Leer = das Tempo, zum Beispiel 10x';nm.setAttribute('aria-label','Name des Tons');nm.value=a.getAttribute('data-name')||'';
 nm.oninput=()=>{const v=nm.value.trim();if(v)a.setAttribute('data-name',v);else a.removeAttribute('data-name')};
 const feld=(...x)=>{const l=document.createElement('label');l.append(...x);return l};
 s.append(feld('Name ',nm),feld('Tempo ',t,' ×'));
 const show=()=>{t.value=String(parseFloat(a.getAttribute('data-speed'))||1).replace('.',',')};
 const set=()=>{nm.placeholder=String(parseFloat(a.getAttribute('data-speed'))||1).replace('.',',')+'x';a.defaultPlaybackRate=a.playbackRate=parseFloat(a.getAttribute('data-speed'))||1};
 const read=()=>{const v=parseFloat(t.value.replace(',','.'));if(v>0){a.setAttribute('data-speed',Math.min(10,Math.max(.1,v)));set()}};
 t.oninput=read;t.onchange=()=>{read();show()};t.onkeydown=nm.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}if(e.key!=='Escape')e.stopPropagation()};
 show();set();
 const d=document.createElement('button');d.type='button';d.textContent='⧉ Duplikat';d.title='Zweite Kopie mit eigenem Tempo';
 d.onclick=()=>{const p=document.createElement('p'),c=a.cloneNode(true);c.removeAttribute('data-name');p.append(c);const host=a.closest('.ed');let after=a;while(after.parentNode!==host)after=after.parentNode;after.after(p);decoAudio()};
 s.append(d);a.before(s);
})}
new MutationObserver(decoAudio).observe($('cols'),{childList:true,subtree:true});
// Zoom-Ausschnitt mit der Maus einstellen
(()=>{
 const hit=e=>e.target.closest&&e.target.closest('#modal .ed .zoom');
 const get=i=>{const o=(i.style.transformOrigin||'50% 50%').split(' ').map(parseFloat);return{x:o[0],y:isNaN(o[1])?50:o[1],f:parseFloat((/scale\(([\d.]+)/.exec(i.style.transform)||[])[1])||1}};
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 let d=null;
 document.addEventListener('pointerdown',e=>{const z=hit(e),i=z&&z.querySelector('img');if(!i||e.button)return;e.preventDefault();d={z,i,px:e.clientX,py:e.clientY,...get(i)};z.style.cursor='grabbing'},true);
 document.addEventListener('pointermove',e=>{if(!d)return;const k=Math.max(d.f-1,.1),r=d.z.getBoundingClientRect();
  d.i.style.transformOrigin=clamp(d.x-(e.clientX-d.px)/(k*r.width)*100,0,100).toFixed(1)+'% '+clamp(d.y-(e.clientY-d.py)/(k*r.height)*100,0,100).toFixed(1)+'%'});
 const end=()=>{if(d){d.z.removeAttribute('style');d=null}};
 document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
 document.addEventListener('dragstart',e=>{if(hit(e))e.preventDefault()},true);
 document.addEventListener('wheel',e=>{const z=hit(e),i=z&&z.querySelector('img');if(!i)return;e.preventDefault();i.style.transform='scale('+clamp(get(i).f*(e.deltaY<0?1.1:1/1.1),1.2,12).toFixed(2)+')'},{passive:false,capture:true});
})();
$('helpbtn').onclick=showHelp;showHelp();
const webImages=()=>{const s=new Set();alleFelder(data).forEach(c=>[c.q,c.a].forEach(h=>{const t=document.createElement('template');t.innerHTML=h;t.content.querySelectorAll('img').forEach(i=>{const u=i.getAttribute('src')||'';if(/^https?:/i.test(u))s.add(u)})}));return[...s]};
function embed(url,dataUrl){act(()=>alleFelder(data).forEach(c=>['q','a'].forEach(k=>{const t=document.createElement('template');t.innerHTML=c[k];let hit=false;t.content.querySelectorAll('img').forEach(i=>{if(i.getAttribute('src')===url){i.setAttribute('src',dataUrl);i.removeAttribute('referrerpolicy');hit=true}});if(hit)c[k]=toModel(t.innerHTML)})))}
const toData=blob=>new Promise((ok,no)=>{if(!/^image\//.test(blob.type))return no();shrink(blob,ok);setTimeout(no,8000)});
async function loadImages(auto){
 const list=webImages();if(!list.length)return;
 const d=document.createElement('dialog');d.id='im';d.style.cssText='border:0;border-radius:10px;padding:20px 24px;width:min(640px,94vw);max-height:88vh;font:15px/1.5 Verdana,sans-serif;box-shadow:0 10px 40px #0008';
 d.innerHTML='<h3 style="margin:0 0 8px">📥 Bilder fest speichern</h3><p id="imst"></p><ol id="imfail" style="padding-left:20px"></ol><p style="text-align:right;margin:0"><button style="font:inherit;padding:6px 18px">Schließen</button></p>';
 document.body.append(d);d.querySelector('button').onclick=()=>d.close();const closed=new Promise(res=>d.onclose=()=>{d.remove();res()});d.onkeydown=e=>e.stopPropagation();if(auto)d.querySelector('button').textContent='Weiter';d.showModal();
 const st=d.querySelector('#imst'),ol=d.querySelector('#imfail');let ok=0;const failed=[];
 const status=()=>{st.textContent=ok+' von '+list.length+' Bildern stecken jetzt in der Datei.'+(webImages().length?'':' Fertig! Drück jetzt Strg+S.')};
 for(const u of list){st.textContent='Lade Bild '+(ok+failed.length+1)+' von '+list.length+' …';
  try{const c=new AbortController();setTimeout(()=>c.abort(),15000);const r=await fetch(u,{signal:c.signal,referrerPolicy:'no-referrer'});if(!r.ok)throw 0;embed(u,await toData(await r.blob()));ok++}catch(e){failed.push(u)}}
 status();if(!failed.length){if(auto)d.close();return closed}
 st.textContent+=' Diese '+failed.length+' gibt die Webseite nicht direkt her. Je Bild: öffnen, mit Rechtsklick „Bild speichern“, dann hier auswählen.';
 failed.forEach(u=>{const li=document.createElement('li');li.style.marginBottom='10px';
  const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noreferrer';a.textContent='Öffnen: '+decodeURIComponent(u.split('/').pop().split('?')[0]);
  const f=document.createElement('input');f.type='file';f.accept='image/*';
  f.onchange=()=>{if(f.files[0])shrink(f.files[0],x=>{embed(u,x);ok++;li.textContent='✅ '+a.textContent.slice(8);status()})};
  li.append(a,document.createElement('br'),f);ol.append(li)});
 return closed;
}
$('imgbtn').onclick=()=>webImages().length?loadImages(false):alert('Alle Bilder stecken schon in der Datei.');
addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if($('modal').style.display==='flex')closeCell(true);document.activeElement.blur();save(false)}
 else if(e.key==='Escape'&&$('modal').style.display==='flex'&&!$('pv'))closeCell(false)});
addEventListener('beforeunload',e=>{if(dirty||$('modal').style.display==='flex'){e.preventDefault();e.returnValue=''}});
/* Start: mit dem Demo-Quiz; eine liegengebliebene Sicherung zuerst anbieten */
function demo(){const d=JSON.parse(JSON.stringify(window.DEMO));d.rows.forEach(r=>r.cells.forEach(c=>{c.q=toModel(c.q);c.a=toModel(c.a)}));const{tie,...rest}=d;return sonderFelder({...rest,format:FORMAT,id:newId(),saved:0},d)}
setDoc(demo(),null);
backups().then(all=>{const b=all.sort((x,y)=>y.time-x.time)[0];if(b&&!dirty)return offerBackup(b)}).catch(()=>{});
