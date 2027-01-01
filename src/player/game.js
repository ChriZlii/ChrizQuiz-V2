function debounce(func, wait){
    var timeout;
    return function(){
        clearTimeout(timeout);
        timeout = setTimeout(func, wait);
    };
}

function ready(fn) {
  if (document.readyState != 'loading' && document.body){
    fn();
  } else {
    document.addEventListener('DOMContentLoaded', fn);
  }
}

/* größte Schrift zwischen min und max, bei der nichts überläuft */
function shrink_in_place(el, max, min){
    var lo = min, hi = max;
    while(lo < hi){
        var mid = Math.ceil((lo + hi) / 2);
        el.style.fontSize = mid + "px";
        if(el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight){ hi = mid - 1; } else { lo = mid; }
    }
    el.style.fontSize = lo + "px";
}

/* es läuft immer nur ein Ton oder Video, auch wenn eine Frage mehrere hat */
["play", "pause", "ended"].forEach(function(n){ document.addEventListener(n, function(e){ if(e.target.classList){ e.target.classList.toggle("laeuft", n === "play"); } }, true); });
document.addEventListener("play", function(e){
    [].forEach.call(document.querySelectorAll("audio, video"), function(m){ if(m !== e.target){ m.pause(); } });
}, true);

/* Punktänderung groß über dem Team, damit man sie auch in der Übertragung sieht */
function showDelta(team, val){
    if(team.delta){ team.delta.remove(); }
    if(!val){ return; }
    var r = team.getBoundingClientRect(), d = team.delta = document.createElement("div");
    d.className = val < 0 ? "delta minus" : "delta";
    d.textContent = (val > 0 ? "+" : "") + val;
    /* über dem Namen und genau so breit wie die Kachel, so überlappt nichts */
    d.style.left = r.left + r.width / 2 + "px";
    d.style.bottom = window.innerHeight - r.top + 4 + "px";
    d.style.width = r.width + "px";
    d.style.fontSize = Math.max(20, Math.min(window.innerHeight * .07, r.width / (d.textContent.length * .65))) + "px";
    document.body.appendChild(d);
    setTimeout(function(){ d.remove(); }, 2200);
}

/* was ein Klick auf Plus bzw. Minus gerade wert ist: 100 am Brett, sonst der Wert der offenen Frage */
var TEILEN = 1; // Auswahl- und Schätzfrage: So viele Teams haben gewonnen und teilen sich den Wert, nur beim Auswerten größer als 1
function pointsFor(minus){
    var question = modal.is_open && document.querySelector(".active-question");
    if(!question){ return 100; }
    var val = parseInt(question.querySelector(".cell-inner").innerText, 10);
    // ohne Hinweis 100 %, jeder der vier Hinweise kostet 20 %: 80, 60, 40, 20
    if(question.getAttribute("data-art") === "hinweise"){ val = Math.round(val * (STUFEN + 1 - stufe(question)) / (STUFEN + 1)); }
    var doubled = question.hasAttribute("data-double");
    var surprise = question.getAttribute("data-x") === "dbl" && question.hasAttribute("data-xused");
    if(doubled){ val *= 2; }
    if(!minus && surprise){ val = doubled ? val / 2 * 3 : val * 2; }
    return minus ? Math.round(val / 2) : Math.round(val / TEILEN);
}

/* Punkteprotokoll: jede Änderung mit den Ständen davor. Trägt "Punkte zurück", wird mit dem Spielstand gespeichert. */
var protokoll = [];
function teamPoints(){
    return [].filter.call(document.querySelectorAll("#teams .team"), function(t){ return t.style.display !== "none"; })
        .map(function(t){ return parseInt(t.querySelector(".points").textContent, 10) || 0; });
}
function note(art, team, wert, vor){
    var q = modal.is_open && document.querySelector(".active-question");
    protokoll.push({art: art, feld: q ? q.id : null, team: team, wert: wert, vor: vor || teamPoints()});
}

/* Klicks und Tasten auch für später erzeugte Elemente */
function on(names, selector, handler){
    names.split(" ").forEach(function(name){
        document.addEventListener(name, function(e){
            var target = e.target.closest && e.target.closest(selector);
            if(target){ handler.call(target, e); }
        });
    });
}
;
var modal = {}

        var game = {}
        var current_cell = null;
        var do_autoplay = false; // Alt+A

        function getCurrentState(){
            var teams = [];
            var teams_dom = [].filter.call(document.querySelectorAll(".team"), function(t){ return t.style.display !== "none"; });
            for(var i = 0; i < teams_dom.length; i++){
                var t = teams_dom[i];
                var name = t.querySelectorAll(".name")[0].textContent;
                var points = t.querySelectorAll(".points")[0].textContent;
                teams[i] = {name: name, points: points, fifty: t.hasAttribute("data-fifty")}
            }

            var inerts = {};
            var inert_dom = document.querySelectorAll(".grid-row-questions .inert");
            for(var i = 0; i < inert_dom.length; i++){
                var id = inert_dom[i].getAttribute("id");
                inerts[id] = true;
            }

            return {
                "teams": teams,
                "inerts": inerts,
                "doubles": [].map.call(document.querySelectorAll(".grid-row-questions [data-double]"), function(c){ return c.id; }),
                "log": protokoll,
                "stufen": [].reduce.call(document.querySelectorAll("[data-stufe]"), function(o, c){ o[c.id] = c.getAttribute("data-stufe"); return o; }, {}),
            }
        }

        function getOldState(){
            try {
                var old_state = localStorage.getItem("game-" + QKEY)
            } catch (e) {
                return null;

            }
            if(old_state){
                return JSON.parse(old_state);
            }
            return null;
        }

        function saveState(){
            try {
                localStorage.setItem("game-" + QKEY, JSON.stringify(getCurrentState()))
            } catch (e) {

            }
        }

        function clearState(){
            try {
                localStorage.removeItem("game-" + QKEY);
                localStorage.removeItem("x-" + QKEY); // neue Überraschungen verteilen
            } catch (e) {

            }
        }

/* Bilder und Videos der offenen Frage so groß wie möglich zeigen: Sie füllen den Platz, den der Text lässt.
   Mit "fest" bekommen alle genau diese Höhe, das braucht die Schriftanpassung beim Öffnen. */
function bilderEinpassen(fest){
    var inner = document.querySelector("#question-modal .modal-inner");
    if(!inner || !inner.clientHeight) return;
    var platz = function(e){ var k = e.closest(".answer, .question"), s = getComputedStyle(k); return k.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); };
    var alle = [].filter.call(inner.querySelectorAll("img, video, iframe, .zoom"), function(e){ return !e.parentElement.closest(".zoom"); });
    if(!alle.length) return;
    var maße = alle.map(function(e){
        if(e.matches(".zoom")) return {v: 60 * window.innerWidth / (45 * window.innerHeight), max: Infinity};
        if(e.matches("iframe")) return {v: (+e.getAttribute("width") / +e.getAttribute("height")) || 16 / 9, max: Infinity};
        var w = e.naturalWidth || e.videoWidth, h = e.naturalHeight || e.videoHeight;
        return w && h ? {v: w / h, max: h * 2} : null; // kleine Bilder höchstens doppelt so groß, sonst werden sie matschig
    });
    var breit = alle.map(platz);
    function setze(hoehe){
        alle.forEach(function(e, i){
            var m = maße[i];
            if(!m || breit[i] <= 0) return; // noch nicht geladen, danach wird neu eingepasst
            var h = Math.min(hoehe, m.max, breit[i] / m.v);
            e.style.setProperty("max-width", "none", "important");
            e.style.setProperty("max-height", "none", "important");
            e.style.setProperty("height", h + "px", "important");
            e.style.setProperty("width", h * m.v + "px", "important");
        });
    }
    if(fest) return setze(fest);
    var klein = window.innerHeight * .12, h = inner.clientHeight;
    for(setze(h); h > klein && inner.scrollHeight > inner.clientHeight; ) setze(h = Math.max(klein, h - window.innerHeight * .01));
}
/* Endgültige Schriftgröße mit allem, was zur Frage gehört. Nur wenn es auch mit kleinen Bildern nicht passt, wird sie kleiner;
   eine lange Lösung verkleinert zuerst nur sich selbst. */
function schriftEinpassen(inner){
    var q = inner.querySelector(".question"), vh = window.innerHeight, gross = Math.round(vh * (inner.querySelector(".answer :is(" + NACHHER + ")") && frageText(inner) ? .06 : FRAGE_GROSS));
    var n = inner.querySelectorAll(".answer :is(img, video, iframe)").length, alle = inner.querySelectorAll("img, video, iframe").length;
    var zuHoch = function(){ return inner.scrollHeight > inner.clientHeight || inner.scrollWidth > inner.clientWidth; };
    q.style.fontSize = "";
    q.style.display = "none";
    bilderEinpassen(vh * (n > 1 ? .36 / n : .25));
    shrink_in_place(inner, gross, 24);
    q.style.display = "block";
    bilderEinpassen(vh * (alle === 1 ? .14 : n && alle > n ? .5 / alle : .28 / alle)); // Bild in Frage und Lösung: beide stehen nebeneinander
    var px = parseFloat(inner.style.fontSize);
    while(zuHoch() && px > 24) q.style.fontSize = --px + "px";
    if(zuHoch()){
        q.style.fontSize = "";
        shrink_in_place(inner, parseFloat(inner.style.fontSize), 24);
    }
    q.style.display = "none";
}
/* Jede Frage steht beim Öffnen allein und gleich groß in der Mitte. Kommt noch etwas dazu (Bild, Ton, Video, Auswahl),
   fährt sie nach zwei Sekunden hoch und wird dabei so klein, dass alles darunter passt. Bei Hinweisen erst mit dem ersten.
   Solange eine Tafel davor steht, läuft die Zeit nicht. */
var VORAB = 2000, FRAGE_GROSS = .085, vorabUhr, NACHHER = "img, video, audio, iframe, .zoom, .medienr, .wahl, .hints";
function frageText(inner){
    var t = inner.querySelector(".answer").cloneNode(true);
    [].forEach.call(t.querySelectorAll(NACHHER + ", .sch-hinweis"), function(e){ e.remove(); });
    return t.textContent.trim();
}
// Text, der mit einem Bild im selben Absatz steht, bekommt ein eigenes Element, damit er allein stehen und hochfahren kann
function textTrennen(a){
    [a].concat([].filter.call(a.querySelectorAll("p, div"), function(p){ return !p.closest(".zoom") && p.querySelector(":scope > :is(img, video, iframe)"); })).forEach(function(p){
        var lauf = [];
        var ende = function(){
            if(lauf.some(function(n){ return n.textContent.trim(); })){
                var s = document.createElement("span");
                s.className = "textteil";
                lauf[0].before(s);
                lauf.forEach(function(n){ s.appendChild(n); });
            }
            lauf = [];
        };
        [].slice.call(p.childNodes).forEach(function(n){
            var block = n.nodeType === 1 && (n.matches("p, div, ul, ol, h1, h2, h3, h4, table, blockquote, " + NACHHER) || n.querySelector(NACHHER));
            if(block) ende(); else lauf.push(n);
        });
        ende();
    });
}
function vorabStarten(inner){
    clearInterval(vorabUhr);
    var uhr = !!inner.querySelector(".answer :is(img, video, audio, iframe, .wahl)");
    if(!frageText(inner) || !uhr && !inner.querySelector(".answer .hints")) return;
    inner.passend = inner.style.fontSize;
    inner.classList.add("vorab");
    inner.classList.toggle("gleich", uhr);
    shrink_in_place(inner, Math.round(window.innerHeight * FRAGE_GROSS), 24);
    if(!uhr) return;
    var ab = Date.now();
    vorabUhr = setInterval(function(){
        if(!modal.is_open) return clearInterval(vorabUhr);
        if(document.querySelector(".einbl")) ab = Date.now();
        else if(Date.now() - ab >= VORAB) medienZeigen();
    }, 100);
}
function medienZeigen(){
    clearInterval(vorabUhr);
    var inner = document.querySelector("#question-modal .modal-inner.vorab");
    if(!inner) return;
    var teile = [].filter.call(inner.querySelectorAll(".answer > *, .answer .textteil"), function(e){ return e.offsetHeight && !e.matches(NACHHER) && !e.querySelector(NACHHER); })
        .map(function(e){ return {e: e, r: e.getBoundingClientRect()}; });
    var mal = parseFloat(inner.style.fontSize) / parseFloat(inner.passend);
    inner.classList.remove("vorab", "gleich");
    inner.style.fontSize = inner.passend;
    bilderEinpassen();
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    teile.forEach(function(t){
        var r = t.e.getBoundingClientRect(), y = "translateY(" + (t.r.top - r.top) + "px)";
        // bricht der Text kleiner anders um, passt das Schrumpfen nicht genau; dann blendet er beim Hochfahren neu ein
        var gleich = Math.abs(t.r.height / r.height / mal - 1) < .1;
        t.e.animate([gleich ? {transformOrigin: "50% 0", transform: y + " scale(" + mal + ")"} : {opacity: 0, transform: y}, {transformOrigin: "50% 0", opacity: 1, transform: "none"}], {duration: 700, easing: "ease-in-out"});
    });
    [].forEach.call(inner.querySelectorAll(".answer :is(" + NACHHER + ")"), function(e){
        if(!e.parentElement.closest(".zoom, .wahl, .hints")) e.animate([{opacity: 0}, {opacity: 1}], {duration: 500, delay: 450, fill: "backwards", easing: "ease-out"});
    });
}
// wer vorher abspielt, will nicht warten
document.addEventListener("play", function(e){ if(e.target.closest && e.target.closest(".vorab")) medienZeigen(); }, true);

// load und loadedmetadata steigen nicht auf, deshalb schon beim Einfangen
["load", "loadedmetadata"].forEach(function(art){
    document.addEventListener(art, function(e){
        if(e.target.closest && e.target.matches("img, video") && e.target.closest("#question-modal")) bilderEinpassen();
    }, true);
});

        /* Namen alle in derselben Größe: so groß, dass kein Wort bricht und höchstens zwei Zeilen entstehen (bei vielen Teams drei) */
function namenEinpassen(){
    var leiste = document.getElementById("teams");
    var namen = [].filter.call(leiste.querySelectorAll(".name"), function(n){ return n.offsetParent; });
    leiste.classList.toggle("viele", namen.length > 6);
    namen.forEach(function(n){ n.style.overflowWrap = "normal"; });
    for(var f = 1; f >= .5; f -= .05){
        leiste.style.setProperty("--name", f);
        if(namen.every(function(n){
            var s = getComputedStyle(n), r = document.createRange(); r.selectNodeContents(n);
            return n.scrollWidth <= n.clientWidth && r.getBoundingClientRect().height < parseFloat(s.lineHeight) * (namen.length > 6 ? 3.5 : 2.5);
        })) break;
    }
    namen.forEach(function(n){ n.style.overflowWrap = ""; });
}
        /* Name, Teamzahl oder Duell ändern die Höhe der Leiste, die Frage muss dann ausweichen */
new ResizeObserver(function(){ resize(); }).observe(document.getElementById("teams"));
new MutationObserver(namenEinpassen).observe(document.getElementById("spieler"), {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"]});

        /* Kategorien passend verkleinern; die Frage lässt unten Platz für die Spielerleiste */
function resize(){
    namenEinpassen();
    var teams = document.getElementById("teams");
    if(teams.offsetHeight){
        document.documentElement.style.setProperty("--teams-h", teams.offsetHeight + "px");
    }
    bilderEinpassen();
    var cats = document.querySelectorAll(".cat-cell");
    for(var i = 0; i < cats.length; i++){
        shrink_in_place(cats[i], Math.round(window.innerHeight * .028), 11);
    }
}

        ready(function(){
            window.addEventListener("resize", debounce(resize, 100));
            // die Leiste wird niedriger, wenn das Quizmaster-Fenster ihre Knöpfe übernimmt
            if(window.ResizeObserver) new ResizeObserver(resize).observe(document.getElementById("teams"));
            resize();
            renderState(initial_state);
            document.getElementById("team-chooser").focus();

            var active_team_number = 0;
            var active_team = null;

            function deactiveTeamOnNextClick(e){
                var t = e.target.closest(".team");
                if(t == null || t != active_team){
                    deactiveTeam();
                }
            }

            function deactiveTeam(){
                var els = document.querySelectorAll(".active-team");
                for(var i = 0; i < els.length; i++){
                    els[i].classList.remove("active-team");
                    els[i].querySelector(".minus").innerText = "-";
                    els[i].querySelector(".plus").innerText = "+";
                }
                window.removeEventListener("click", deactiveTeamOnNextClick)
                active_team_number = 0;
                active_team = null;
            }

            function activateTeam(team){
                active_team = team;
                active_team.classList.add("active-team");
                active_team.querySelector(".minus").innerHTML = "&#8595;";
                active_team.querySelector(".plus").innerHTML = "&#8593;";
                window.addEventListener("click", deactiveTeamOnNextClick);
            }

            window.addEventListener("keydown", function(e){
                var ESC = 27
                var SPACE = 32
                var ENTER = 13;
                var LEFT = 37;
                var UP = 38;
                var RIGHT = 39;
                var DOWN = 40;
                var on_cell = false;
                var on_input = false;
                if(document.activeElement){
                    on_cell = document.activeElement.matches(".grid-row-questions .grid-cell");
                    on_input = document.activeElement.matches("input, *[role='textbox']");
                }
                var clickable = on_cell && !document.activeElement.classList.contains('empty');

                if(e.altKey && e.keyCode == 65){
                    do_autoplay = !do_autoplay;
                    alert("Automatische Wiedergabe ist " + (do_autoplay ? "an" : "aus"))
                }

                if(!on_input && ((e.keyCode >= 96 && e.keyCode <= 105) || (e.keyCode >=48 && e.keyCode <= 57))){
                    var n = e.keyCode >= 96 ? e.keyCode - 96 : e.keyCode - 48;
                    var shown = [].filter.call(document.querySelectorAll("#teams .team"), function(t){ return t.style.display !== "none"; });
                    var number = active_team_number * 10 + n;
                    if(!shown[number - 1]){ number = n; }
                    deactiveTeam();
                    if(shown[number - 1]){
                        activateTeam(shown[number - 1]);
                        active_team_number = number;
                    }
                }

                if(active_team_number != 0){
                    if(e.keyCode == ESC){
                        deactiveTeam();
                        e.preventDefault();
                    } else if(e.keyCode == 38){
                        handlePoints.call(active_team.querySelector(".plus"), e);
                    } else if(e.keyCode == 40){
                        handlePoints.call(active_team.querySelector(".minus"), e);
                    }
                } else if(modal.is_open){
                    if(e.keyCode == ESC){
                        e.preventDefault();
                        modal.hide();
                    } else if(e.keyCode == SPACE && !on_input){
                        e.preventDefault();
                        modal.reveal();
                    }
                } else if(on_cell){
                    if((e.keyCode == ENTER || e.keyCode == SPACE) && clickable){
                        e.preventDefault();
                        document.activeElement.click();
                    } else if(e.keyCode == LEFT){
                        e.preventDefault();
                        if(document.activeElement.previousElementSibling){
                            document.activeElement.previousElementSibling.focus();
                        }
                    } else if(e.keyCode == RIGHT){
                        e.preventDefault();
                        if(document.activeElement.nextElementSibling){
                            document.activeElement.nextElementSibling.focus();
                        }
                    } else if(e.keyCode == UP){
                        e.preventDefault();
                        var my_col = [].indexOf.call(document.activeElement.parentElement.children, document.activeElement);
                        var previous_row = document.activeElement.parentElement.previousElementSibling;
                        if(previous_row && previous_row.children[my_col] && previous_row.children[my_col].matches(".grid-row-questions .grid-cell")){
                            previous_row.children[my_col].focus();
                        }
                    } else if(e.keyCode == DOWN){
                        e.preventDefault();
                        var my_col = [].indexOf.call(document.activeElement.parentElement.children, document.activeElement);
                        var next_row = document.activeElement.parentElement.nextElementSibling;
                        if(next_row && next_row.children[my_col] && next_row.children[my_col].matches(".grid-row-questions .grid-cell")){
                            next_row.children[my_col].focus();
                        }
                    }
                }
            }, false);

            var debouncedSaveState = debounce(saveState, 100);

            on("keyup change input", "#teams .name, #teams .points", debouncedSaveState);

            on("click", "#re-init", function(e){
                e.preventDefault();
                if(confirm("Punkte und Teamnamen werden gelöscht und ein neues Spiel beginnt. Mit OK bestätigen.")){
                    clearState();
                    game.init(true);
                }
            })

            on("change", "#team-chooser", showNameInputs);
            on("keydown", "#team-names input", function(e){
                if(e.keyCode == 13){
                    e.preventDefault();
                    game.init();
                }
            });

            on("keyup", "#answer-button", function(e){
                if(e.keyCode == 13){
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    modal.reveal();
                }
            });
            on("click", "#answer-button", function(e){
                modal.reveal();
            })

            on("keyup", "#continue-button", function(e){
                if(e.keyCode == 13){
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    modal.hide();
                }
            });
            on("click", "#continue-button", function(e){
                modal.hide();
            })

            on("click", ".grid-row-questions .grid-cell", function(e){
                if(this.querySelector(".cell.inert")) return; // leeres Feld: ohne Punktwert würde "+" den Stand zu NaN machen
                if(game.feldKlick && game.feldKlick(this)) return; // das Finale fragt zuerst die Einsätze ab
                current_cell = this;
                modal.show(this);
            });

            on("mousedown", ".minus, .plus", function(e){
                e.preventDefault();
            });

            on("keydown", ".minus, .plus", function(e){
                if(e.keyCode == 13){
                    handlePoints.call(this, e);
                }
            })

            function handlePoints(e){
                var $team = this.closest(".team");
                // Finale und Stichfrage werten anders als die Felder (extras.js)
                if(game.sonderPunkte && game.sonderPunkte($team, this.classList.contains("minus"))) return;
                var $points = $team.querySelectorAll(".points")[0];
                var points = parseInt($points.innerText, 10);
                if(isNaN(points)){
                    alert("Der Punktestand dieses Teams ist keine Zahl. Bitte trage eine Zahl ein.");
                    return
                }
                var question = modal.is_open && document.querySelector(".active-question");
                var minus = this.classList.contains("minus");
                var val = minus ? -pointsFor(true) : pointsFor(false);
                note(minus ? "minus" : "plus", [].indexOf.call($team.parentElement.children, $team), val);
                $points.innerText = points + val;
                showDelta($team, val);
                if(question){
                    question.classList.add("inert");
                }
                debouncedSaveState();

            }

            on("click", ".minus, .plus", handlePoints);
        });

;
initial_state = {"page": "menu"}

    try {
        history.replaceState(initial_state, "Quiz")
    } catch (e) {}

    game.first_render = true;

    game.init = function(clear){
        var val = document.querySelectorAll("#options select")[0].value;

        if(isNaN(val)){
            val = 0
            do {
                var n = prompt("Wie viele Teams spielen?");
                if(n === null){ return; }
                val = parseInt(n, 10) || 0;
            } while(val <= 0);
        }

        renderState({"page": "game"})
        document.getElementById("teams").style.display = "grid";
        var teams = document.querySelectorAll("#teams .team");
        for(var i = 0; i < teams.length; i++){
            teams[i].style.display = "none";
        }

        for(var i = 0; i < val; i++){
            var t = teams[i];
            if(!t){
                var t = teams[0].cloneNode(true)
                t.removeAttribute("data-fifty");
                teams[0].parentElement.appendChild(t);
                t.querySelectorAll(".name")[0].textContent = "Spieler " + (i+1)
                t.querySelectorAll(".points")[0].textContent = "0"
            } else {
                t = teams[i]
            }
            t.style.display = "block";
        }

        var teams = document.querySelectorAll("#teams .team");

        if(game.first_render){
            var old_state = getOldState();
            if(old_state){
                for(var i = 0; i < val; i++){
                    var t = teams[i];
                    if(old_state.teams[i]){
                        var name = old_state.teams[i].name;
                        var points = old_state.teams[i].points;
                        t.querySelectorAll(".name")[0].textContent = name
                        t.querySelectorAll(".points")[0].textContent = points
                        t.toggleAttribute("data-fifty", !!old_state.teams[i].fifty)
                    }
                }

                protokoll = old_state.log || [];
                for(var feld in old_state.stufen){
                    var f = document.getElementById(feld);
                    if(f){ f.setAttribute("data-stufe", old_state.stufen[feld]); }
                }
                (old_state.doubles || []).forEach(function(id){
                    var c = document.getElementById(id);
                    if(c){ c.setAttribute("data-double", ""); }
                });

                var inerts = old_state.inerts;
                for(var id in inerts){
                    try {
                        document.getElementById(id).classList.add("inert");
                        document.getElementById(id).setAttribute("aria-label", "Beantwortet");
                    } catch (e) {
                        continue;
                    }
                }
            }
        } else if(clear){
            for(var i = 0; i < val; i++){
                var t = teams[i];
                t.querySelectorAll(".name")[0].textContent = "Spieler " + (i+1)
                t.querySelectorAll(".points")[0].textContent = "0"
                t.removeAttribute("data-fifty");
            }
            protokoll = [];
            document.querySelectorAll("[data-stufe]").forEach(function(c){ c.removeAttribute("data-stufe"); });
            document.querySelectorAll(".inert").forEach(function(c){ c.classList.remove("inert"); });
            document.querySelectorAll("[data-double]").forEach(function(c){ c.removeAttribute("data-double"); });
            document.querySelectorAll('[aria-label="Beantwortet"]').forEach(function(c){ c.setAttribute("aria-label", c.querySelector(".cell-inner").textContent); });
        }

        if(!clear){
            var inputs = document.querySelectorAll("#team-names input");
            for(var i = 0; i < val && i < inputs.length; i++){
                teams[i].querySelector(".name").textContent = inputs[i].value.trim() || "Spieler " + (i+1);
            }
        }

        saveState();
        resize()

        try {
            history.pushState({"page": "game"}, "Quiz");
        } catch (e) {}

        game.first_render = false;
        try {
            document.querySelectorAll(".grid-first-row .grid-cell")[0].focus();
        } catch(e) {

        }
    }

    function hideModal(){
        modal.is_open = false;
        document.body.classList.remove("wahl-offen");
        var div = document.getElementById("question-modal");
        div.style.display = "none";
        div.querySelectorAll(".modal-inner")[0].innerHTML = "";
    }

    /* ein Namensfeld je Team; überzählige nur ausblenden, damit Getipptes erhalten bleibt */
    function showNameInputs(){
        var box = document.getElementById("team-names");
        var n = parseInt(document.getElementById("team-chooser").value, 10) || 0;
        var known = game.first_render
            ? ((getOldState() || {}).teams || []).map(function(t){ return t.name; })
            : [].map.call(document.querySelectorAll("#teams .name"), function(el){ return el.textContent; });
        while(box.children.length < n){
            var i = box.children.length;
            var input = document.createElement("input");
            input.placeholder = "Spieler " + (i+1);
            input.setAttribute("aria-label", "Name Team " + (i+1));
            input.value = known[i] && known[i] !== input.placeholder ? known[i] : "";
            box.appendChild(input);
        }
        for(var i = 0; i < box.children.length; i++){
            box.children[i].style.display = i < n ? "" : "none";
        }
    }

    function renderMenu(){
        fillMenu();
        document.getElementById("team-names").innerHTML = "";
        showNameInputs();
    }

    function fillMenu(){
        var old_state = getOldState() || !game.first_render
        if(!game.first_render){
            document.querySelectorAll("#submit")[0].value = "Weiterspielen"
            document.querySelectorAll("#reset-all")[0].style.display = ""
        } else if(old_state){
            document.querySelectorAll("#submit")[0].value = "Weiterspielen"
            document.querySelectorAll("#reset-all")[0].style.display = ""
            var teams = old_state.teams.length;
            var chooser = document.getElementById("team-chooser")
            if(teams > 10){
                var opt = document.createElement("option");
                opt.setAttribute("value", teams);
                opt.textContent = teams + " Spieler"
                chooser.insertBefore(opt, document.getElementById("last-option"));
            }
            document.getElementById("team-chooser").value = teams;
        } else {
            document.querySelectorAll("#submit")[0].value = "Start"
            document.querySelectorAll("#reset-all")[0].style.display = "none"
        }
        document.getElementById("submit-qm").value = document.getElementById("submit").value + " mit Quizmaster";
    }

    function renderState(state){
        document.querySelectorAll("#options")[0].style.display = "none";
        document.querySelectorAll("#teams")[0].style.display = "none";
        document.querySelectorAll("#gameplay")[0].style.filter = "";
        hideModal();

        if(state.page == "menu"){
            document.querySelectorAll("#options")[0].style.display = "flex";
            renderMenu();
        } else if(state.page == "game"){
            document.getElementById("teams").style.display = "";
            document.querySelectorAll("#gameplay")[0].style.filter = "blur(0px)";
        } else if(state.page == "slide"){
            document.getElementById("teams").style.display = "";
            document.querySelectorAll("#gameplay")[0].style.filter = "blur(0px)";
            modal.show(document.getElementById(state.cell), true);
        }
    }

    window.onpopstate = function(event){
        renderState(window.history.state);
    }

    function trimHTML(el){
        var treeWalker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null, false);
        while(treeWalker.nextNode()){
            var node = treeWalker.currentNode;
        }
        var nodes_to_delete = [];
        do {
            var node = treeWalker.currentNode;
            if(node.nodeType == 3 && (node.data || "").trim() == ""){
                nodes_to_delete.push(node);
            } else if(node.tagName == "SCRIPT"){

            } else if (node.tagName == "BR"){
                nodes_to_delete.push(node);
            } else if(node.tagName == "P" && (node.innerText || "").trim() == ""){
                nodes_to_delete.push(node);
            } else {
                break;
            }
        } while(treeWalker.previousNode())
        for(var i = 0; i < nodes_to_delete.length; i++){
            try {
                nodes_to_delete[i].parentElement.removeChild(nodes_to_delete[i]);
            } catch (e) {
                console.log("passing");
            }
        }
    }

    modal.reveal = function(){
        var q = document.querySelectorAll("#question-modal .question")[0];
        if(q.style.display == "block"){
            return;
        }
        medienZeigen();
        q.style.display = "block";
        bilderEinpassen();
        q.scrollIntoView({block: "nearest", behavior: "smooth"});
        q.focus({preventScroll: true});

        setTimeout(function(){
            q.classList.add("reveal");
        }, 0)

        document.querySelectorAll(".active-question")[0].classList.add("inert");
        scharf();

        if(current_cell){
            current_cell.setAttribute("aria-label", "Beantwortet");
        }

        saveState();
        autoplay('#question-modal .question')
    }

    function autoplay(selector, then){
        setTimeout(function(){
            if(do_autoplay){
                var q = document.querySelectorAll(selector)[0];
                try {
                    q.querySelectorAll("video, audio")[0].play();
                } catch (e) {

                }

                try {
                    var iframe = q.querySelectorAll("iframe")[0]
                    var src = iframe.getAttribute("src") || "";
                    var a = document.createElement("a");
                    a.href = src
                    if(a.hostname == "www.youtube.com"){
                        a.search = (a.search || "?") + '&autoplay=1'
                        var iframe_clone = iframe.cloneNode(true);
                        var allow = iframe.getAttribute("allow") || ""
                        iframe_clone.setAttribute("allow", allow + ";autoplay;fullscreen")
                        iframe_clone.setAttribute('src', a.toString());
                        iframe.parentElement.replaceChild(iframe_clone, iframe);
                    }
                } catch (e) {
                }
            }
            if(then){
                then();
            }
        }, 500);
    }

    modal.show = function(cell, no_push_state){
        document.querySelectorAll(".active-question").forEach(function(c){ c.classList.remove("active-question"); });
        cell.classList.add("active-question");

        var row = cell.getAttribute("data-row");
        var col = cell.getAttribute("data-col");
        document.getElementById("question-title").innerText = cell.getAttribute("data-titel") ||
            document.querySelectorAll(".grid-row-cats .cat-cell")[col].innerText + " für " + cell.querySelector(".cell-inner").innerText;

        var div_modal = document.getElementById('question-modal')
    div_modal.style.display = "flex";
    if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
        /* die Frage wächst aus dem angeklickten Feld */
        var c = cell.getBoundingClientRect(), m = div_modal.getBoundingClientRect();
        div_modal.animate([
            {transformOrigin: "0 0", transform: "translate(" + (c.left - m.left) + "px," + (c.top - m.top) + "px) scale(" + c.width / m.width + "," + c.height / m.height + ")", opacity: .4},
            {transformOrigin: "0 0", transform: "none", opacity: 1}
        ], {duration: 500, easing: "ease-in-out"});
    }

    var inner = document.querySelectorAll("#question-modal .modal-inner")[0];
        inner.innerHTML = cell.querySelectorAll(".answer")[0].outerHTML + "\n" + cell.querySelectorAll(".question")[0].outerHTML;
        var images = inner.querySelectorAll("img");
        for(var i = 0; i < images.length; i++){
            var img = images[i];
            if(img.style.width == "" && img.style.height == ""){
                img.style.width = "auto";
                img.style.height = "auto";
                img.style.maxWidth = "100%";
                img.style.maxHeight = "100%";
            }
        }

        if(!no_push_state){
            try {
                history.pushState({"page": "slide", "cell": cell.getAttribute("id")}, "Quiz");
            } catch (e) {

            }
        }

        autoplay('#question-modal .answer', function(){
            try {
                document.querySelectorAll('#question-modal .answer')[0].focus();
            } catch (e) {

            }
        })

        document.querySelectorAll('#question-modal .modal-body .modal-inner')[0].scrollTop = 0;

        trimHTML(document.querySelectorAll('#question-modal .answer')[0]);
        trimHTML(document.querySelectorAll('#question-modal .question')[0]);

        // Auswahlfrage: die richtige Antwort wird nur grün, nichts verschiebt sich. Bild oder Ton in der Lösung erscheinen weiterhin.
        var richtig = inner.querySelector(".answer .wahl li[data-r]"), loes = inner.querySelector(".question");
        loes.classList.toggle("nur-gruen", !!richtig && !!richtig.textContent.trim() && !loes.querySelector("img, video, audio, iframe"));
        // mit den 50:50-Knöpfen ist die Leiste höher, das muss vor dem Messen feststehen
        document.body.classList.toggle("wahl-offen", cell.getAttribute("data-art") === "mc");
        var leiste = document.getElementById("teams").offsetHeight;
        if(leiste) document.documentElement.style.setProperty("--teams-h", leiste + "px");
        textTrennen(inner.querySelector(".answer"));
        schriftEinpassen(inner);
        zeigeStufe(cell); // erst nach dem Messen: die Schrift muss für alle Hinweise passen
        bilderEinpassen();

        modal.is_open = true; // flag for the keyboard event
        vorabStarten(inner);
        document.querySelectorAll(".grid")[0].setAttribute("aria-hidden", "true");

    }

    modal.hide = function(){
        document.querySelectorAll(".grid")[0].setAttribute("aria-hidden", "false");
        backToGame()
        renderState({"page": "game"});
        if(current_cell){
            current_cell.focus()
        }
    }

    function backToGame(){
        var state = window.history.state;
        if(state.page == "slide"){
            window.history.go(-1);
        }
    }

    function backToMenu(){
        renderState({"page": "menu"});
        var state = window.history.state;
        if(state.page == "slide"){
            window.history.go(-2);
        } else if(state.page == "game"){
            window.history.go(-1);
        }
        document.getElementById("team-chooser").focus();
    }

;
if(window.navigator.platform.indexOf("Mac") == 0){
                    document.getElementById("fullscreen").style.display = "block";
                    document.getElementById("mac").style.display = "inline";
                } else if(window.navigator.platform.indexOf("Win") == 0){
                    document.getElementById("fullscreen").style.display = "block";
                    document.getElementById("windows").style.display = "inline";
                }
