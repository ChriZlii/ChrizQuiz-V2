/* Fragearten, die je Feld im Editor eingestellt werden. Bild aufdecken: das erste Bild der Frage
   startet unscharf und wird stufenweise klarer. Hinweise: je Stufe einer mehr, der Wert sinkt;
   sie beginnen bei jedem Öffnen wieder von vorn.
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
  if(feld && c && c.getAttribute("data-art") === "hinweise") c.removeAttribute("data-stufe");
  var hin = c && c.getAttribute("data-art") === "hinweise", img = box.querySelector("img");
  [].forEach.call(box.querySelectorAll(".hints li"), function(li, i){ li.hidden = hin && i >= stufe(c); });
  if(!img) return;
  if(c && !hin && stufe(c) < STUFEN) img.setAttribute("data-unscharf", STUFEN - stufe(c));
  else img.removeAttribute("data-unscharf");
}
// die Lösung beendet das Raten: Bild scharf, alle Hinweise zu sehen; deren Stufe zählt weiter für den Wert
function scharf(){
  var c = stufenFeld();
  if(c && c.getAttribute("data-art") === "bild") c.setAttribute("data-stufe", STUFEN);
  zeigeStufe();
  [].forEach.call(document.querySelectorAll("#question-modal .answer .hints li"), function(li){ li.hidden = false; });
}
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
