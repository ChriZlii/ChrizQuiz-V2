/* Fragearten, die je Feld im Editor eingestellt werden. Bild aufdecken: das erste Bild der Frage
   startet unscharf und wird stufenweise klarer; nach der Lösung ist es immer scharf. */
var STUFEN = 4;
// offenes Bildfeld, solange noch aufgedeckt werden kann, sonst null
function bildFeld(c){
  c = c || (modal.is_open && document.querySelector(".active-question"));
  // "inert" taugt hier nicht: auch ein Minus für eine falsche Antwort setzt es, dann wird weiter geraten
  return c && c.getAttribute("data-art") === "bild" && c.querySelector(".front img") ? c : null;
}
function stufe(c){ return +c.getAttribute("data-stufe") || 0; }
// Feld mitgeben, wenn die Frage gerade erst geöffnet wird
function zeigeStufe(feld){
  var img = document.querySelector("#question-modal .answer img"), c = bildFeld(feld);
  if(!img) return;
  if(c && stufe(c) < STUFEN) img.setAttribute("data-unscharf", STUFEN - stufe(c));
  else img.removeAttribute("data-unscharf");
}
// die Lösung beendet das Raten: Bild bleibt ab jetzt scharf
function scharf(){
  var c = bildFeld();
  if(c) c.setAttribute("data-stufe", STUFEN);
  zeigeStufe();
}
function weiter(n){
  var c = bildFeld(), l = document.querySelector("#question-modal .question");
  if(l && l.style.display === "block") return;
  // unter einer Tafel bleibt das Bild, wie es ist
  if(!c || document.querySelector("#x-gate,#x-intro,#x-tie,#x-win") || c.xwait) return;
  c.setAttribute("data-stufe", Math.max(0, Math.min(STUFEN, stufe(c) + n)));
  zeigeStufe();
  saveState();
}
document.addEventListener("keydown", function(e){
  if((e.key === "w" || e.key === "W") && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.isContentEditable && !/INPUT|TEXTAREA/.test(e.target.tagName)) weiter(e.shiftKey ? -1 : 1);
});
