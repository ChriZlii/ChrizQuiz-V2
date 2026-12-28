/* Fragearten, die je Feld im Editor eingestellt werden. Bild aufdecken: das erste Bild der Frage
   startet unscharf und wird stufenweise klarer. Hinweise: je Stufe einer mehr, der Wert sinkt;
   sie beginnen bei jedem Öffnen wieder von vorn.
   Auswahl (mc): vier Antworten, jedes Team darf einmal je Spiel zwei falsche streichen (50:50).
   Nach der Lösung ist alles zu sehen. */
var STUFEN = 4;
// offenes Feld, das noch aufgedeckt werden kann, sonst null
function stufenFeld(c){
  c = c || (modal.is_open && document.querySelector(".active-question"));
  // "inert" taugt hier nicht: auch ein Minus für eine falsche Antwort setzt es, dann wird weiter geraten
  var art = c && c.getAttribute("data-art");
  return art === "hinweise" || (art === "bild" && c.querySelector(".front img")) ? c : null;
}
function stufe(c){ return +c.getAttribute("data-stufe") || 0; }
// Feld mitgeben, wenn die Frage gerade erst geöffnet wird
function zeigeStufe(feld){
  var box = document.querySelector("#question-modal .answer"), c = stufenFeld(feld);
  if(!box) return;
  if(feld) document.body.classList.toggle("wahl-offen", feld.getAttribute("data-art") === "mc");
  if(feld && c && c.getAttribute("data-art") === "hinweise") c.removeAttribute("data-stufe");
  var hin = c && c.getAttribute("data-art") === "hinweise", img = box.querySelector("img");
  [].forEach.call(box.querySelectorAll(".hints li"), function(li, i){ li.hidden = hin && i >= stufe(c); });
  if(!img) return;
  if(c && !hin && stufe(c) < STUFEN) img.setAttribute("data-unscharf", STUFEN - stufe(c));
  else img.removeAttribute("data-unscharf");
}
// die Lösung beendet das Raten: Bild scharf, alle Hinweise zu sehen; deren Stufe zählt weiter für den Wert
function scharf(){
  [].forEach.call(document.querySelectorAll("#question-modal .answer .wahl li[data-r]"), function(li){ li.classList.add("richtig"); });
  var c = stufenFeld();
  if(c && c.getAttribute("data-art") === "bild") c.setAttribute("data-stufe", STUFEN);
  zeigeStufe();
  [].forEach.call(document.querySelectorAll("#question-modal .answer .hints li"), function(li){ li.hidden = false; });
}
// offene Auswahlfrage, bei der noch geraten wird
function wahlFeld(){
  var c = modal.is_open && document.querySelector(".active-question"), l = document.querySelector("#question-modal .question");
  return c && c.getAttribute("data-art") === "mc" && !(l && l.style.display === "block") ? c : null;
}
function halbiert(){ return !!document.querySelector("#question-modal .answer .wahl li.weg"); }
function mitspieler(){ return [].filter.call(document.querySelectorAll("#teams .team"), function(t){ return t.style.display !== "none"; }); }
function halbieren(i){
  var c = wahlFeld(), t = mitspieler()[i];
  if(!c || !t || t.hasAttribute("data-fifty") || halbiert() || c.xwait || document.querySelector("#x-gate,#x-intro,#x-tie,#x-win")) return;
  var falsch = [].slice.call(document.querySelectorAll("#question-modal .answer .wahl li:not([data-r])"));
  falsch.splice(Math.floor(Math.random() * falsch.length), 1);
  falsch.forEach(function(li){ li.classList.add("weg"); });
  t.setAttribute("data-fifty", "");
  saveState();
}
document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest(".fifty");
  if(b) halbieren(mitspieler().indexOf(b.closest(".team")));
});
function weiter(n){
  var c = stufenFeld(), l = document.querySelector("#question-modal .question");
  if(l && l.style.display === "block") return;
  // unter einer Tafel bleibt alles, wie es ist
  if(!c || document.querySelector("#x-gate,#x-intro,#x-tie,#x-win") || c.xwait) return;
  c.setAttribute("data-stufe", Math.max(0, Math.min(STUFEN, stufe(c) + n)));
  zeigeStufe();
  saveState();
}
document.addEventListener("keydown", function(e){
  if((e.key === "w" || e.key === "W") && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.isContentEditable && !/INPUT|TEXTAREA/.test(e.target.tagName)) weiter(e.shiftKey ? -1 : 1);
});
