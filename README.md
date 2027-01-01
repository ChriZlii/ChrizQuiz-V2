# Quiz-Editor

Der Editor erstellt und bearbeitet Quizze. Gespielt wird das gespeicherte Quiz selbst: Es bringt seinen Player mit und läuft ohne Server per Doppelklick.

## Benutzen

Repository klonen (oder als ZIP laden), dann `dist/editor.html` doppelklicken (Edge oder Chrome). Mehr ist nicht nötig, Node braucht nur, wer am Code arbeitet. Beim ersten Speichern wählst du das Format:

| Format | Inhalt | Zum Spielen |
|---|---|---|
| Eine Datei | `name.html`, Medien eingebettet | Datei doppelklicken |
| Ordner | `start.html`, `quiz.js`, `player.js`, `media/` | `start.html` doppelklicken |

In Firefox, Safari und Brave wird ein Ordner-Quiz als ZIP heruntergeladen (vor dem Spielen entpacken) und zum Bearbeiten über die Ordnerauswahl geöffnet.

Beim Speichern schreibt der Editor immer den aktuellen Player mit. Ein Quiz bekommt eine Korrektur also, sobald du es öffnest und speicherst.

## Entwickeln

```
node build.js      # erzeugt dist/editor.html
node test/test.js  # baut und testet alles parallel, vor jedem Push (Node >= 22, Edge)
node test/test.js Auswahl Timer  # nur passende Tests (Teil des Namens)
```

`dist/editor.html` ist eingecheckt: nach Änderungen in `src/` neu bauen und mit committen.

```
src/editor/   Oberfläche, Speichern und Öffnen (store.js)
src/player/   Spiel (game.*), Aufbau aus den Quizdaten (render.js), Timer und Überraschungen (extras.js), Bild aufdecken (fragearten.js), Quizmaster-Fenster (quizmaster.*), Farben je Design (theme.css)
src/shared/   Icons für beide (Boxicons, MIT, siehe LICENSE-boxicons.txt)
src/demo.json Demo-Quiz beim Start
```

## Datenformat (`format: 1`)

`{format, id, saved, title, cats[], rows[{points, cells[{q, a, all?, ann?, x?, art?, h?, o?, r?}]}], tie?, fin?, x?, theme?, dbl?}`

`theme`: `hell` oder `neon`, ohne Angabe „Modern dunkel“. Die Farben stehen oben in `src/player/theme.css`.

`q` und `a` sind HTML. Medien stehen darin als `src="media/<hash>-<länge>.<endung>"`. In der Ein-Datei-Form liegen ihre Daten in einem eigenen JSON-Block `id="media"`.
