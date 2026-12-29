# Plan: Überarbeitung der Quizmaster-Ansicht

Stand: 2026-12-29. Code: `src/player/quizmaster.js` / `.css`, Zustand und Aktionen in `src/player/extras.js` (`window.SHOW`).

## Vorgaben

- Halbe Bildschirmbreite links/rechts bei 1920×1080 (ca. 960 px).
- Bis etwa 10 Teams.
- Spielfeld bleibt immer voll sichtbar.
- Feste Bedienleiste: Teams oben, Hauptknöpfe unten.
- Bedienung mit Maus und Tasten.
- Sinnlose Knöpfe sind gesperrt, der Grund steht im Tooltip.
- Nach vergebenen Punkten wird nichts gesperrt.
- Funktionen, die ein Quiz nicht hat (Finale, 50:50), bleiben ausgeblendet.

## Zielbild

```
┌ Teams (fest), bis 5 je Reihe: Name · Punkte · [+][−] · Joker ┐
├ (scrollt)  Frage │ Lösung        ← nur bei offener Frage     │
│            Spielfeld, kompakt                               │
├ (fest) Timer · Medien · [Lösung aufdecken] · [Schließen]     │
└        Ansichten · Doppelt [Auto|An|Aus] · ● Überraschungen ┘
```

## Schritte

Jeder Schritt: Test zuerst, `node build.js`, betroffene Tests (`node test/test.js Wort …`), Commit nach Freigabe. Alle Tests nur vor einem Push.

### 1. Sinnlose Knöpfe sperren — fertig

| Knopf | gesperrt, wenn |
|---|---|
| + / − | keine Frage offen, Finale oder Stichfrage läuft |
| Spielfeld, Zufall, Finale, Stichfrage | Frage offen, Sonderrunde läuft oder eine Ansicht offen ist |
| 50:50 | benutzt, schon halbiert oder Einblendung offen |
| Lösung aufdecken | schon aufgedeckt |
| Timer „Neu“ | Timer unberührt |
| Punkte zurück | noch keine Punkte vergeben |
| Siegerehrung, Rückblick, Statistik | Frage offen (Rückblick/Statistik auch ohne Daten) |
| Doppelt „Automatik“ | Quiz sieht keine doppelten Fragen vor |
| Überraschungen zeigen | Überraschungen aus |

Nachträge aus dem Ausprobieren (ebenfalls umgesetzt):
- Siegerehrung, Rückblick, Statistik sind im Spielfenster Reiter einer Ansicht; nur eine ist sichtbar.
- Quizmaster-Fenster zeigt mit ✓, was im Spielfenster offen ist, und hat „✖ Schließen“.
- „Punkte zurück“ steht abseits unter den Teams in eigenem Stil.

### 2. Layout — fertig

- Teams oben und Bedienleiste unten feststehend, dazwischen scrollen Frage und Spielfeld.
- Schmale Teamkarten, 5 Spalten.
- Spielfeld kompakt: Punkte und höchstens zwei Zeilen Lösung.

### 3. Zustände sichtbar machen — fertig

- Ein/Aus als Schiebeschalter (Überraschungen).
- „Doppelte Punkte“ als zusammenhängende Leiste.
- Spielende (Siegerehrung, Rückblick, Statistik, Finale) als eigene Gruppe.
- „Punkte zurück“ nennt, was es zurücknimmt (z. B. „Spieler 1 +300“).

### 4. Tasten — fertig

- Wie im Spielfenster: Zahl wählt das Team (10 = „1“, dann „0“), ↑/↓ gibt oder zieht Punkte.
- Neu: Z = Punkte zurück. T, Leertaste, Esc, W bleiben.
- Tasten lösen die Knöpfe aus, dadurch gelten die Sperren automatisch.
- Wie im Spielfenster bleibt das Team nach den Punkten gewählt; Esc oder ein Klick daneben hebt die Wahl auf.
- Kleine Tastenmarken auf den Knöpfen.

### 5. Überraschung auf dem Spielfeld benennen — fertig

- Im Quizmaster-Fenster steht auf Feldern mit Stern neben ★ der Name der Überraschung: „★ Klauen“, „★ Robin Hood“, „★ Duell“, „★ Doppelt“ (auf schon doppelten Fragen „★ Dreifach“).
- Ohne Hover sichtbar; der Tooltip erklärt in einem Satz, was passiert.
- Schon ausgelöste oder abgeschaltete Überraschungen: kein Stern, kein Name (wie bisher).
- Das Spielfenster bleibt unverändert.

## Für später vorgemerkt (nicht freigegeben)

- Hinweis-System mit jeder Frageart kombinierbar.

## Plan 2026-12-29: eine Bühne, feste Plätze (Pakete 1–5 gebaut, 36 betroffene Tests grün, freigegeben)

Ersetzt die Vorgaben „Teams oben“ und „Spielfeld immer voll sichtbar“: Bei offener Frage ersetzt die Frage das Feld.
„Lösung aufdecken“ und „Frage schließen“ stehen auf der Bühne direkt unter der Frage (dort gilt der Doppelklick-Schutz). Die Paketliste unten beschreibt den ersten Stand.
Kein Menü „Spiel“: Alles bleibt sichtbar.

### Zielbild

```
Keine Frage offen                     Frage offen
┌ Doppelt · Spielende · Überrasch. ┐  ┌ Doppelt · Spielende · Überrasch. ┐  Spielleiste
│                                  │  │ (Einblendung) Kategorie für 200  │
│            Spielfeld             │  │ Frage           │ Lösung         │  Bühne (scrollt)
│                                  │  │ [Lösung] [Schließen]             │
│                                  │  │ Timer · Medien · Hinweise/Bild   │
├ Teams: Name · Punkte · [+][−]    ┤  ├ Teams: Name · Punkte · [+][−]    ┤  Teams
├ [Zufall] [Gewählte]   [↶ Zurück] ┤  ├                       [↶ Zurück] ┤  Hauptknöpfe
└──────────────────────────────────┘  └──────────────────────────────────┘
```

### Architektur

- `window.SHOW` (extras.js) liefert dem Fenster Zustand und Aktionen (Einblendungen: `einblendung`, `msgzu`); im Quizmaster-Fenster liegen keine Regeln.
- Vier feste Behälter, je eine Funktion, die nur aus dem Zustand HTML baut: `#top` (Spielleiste), `#mid` (Bühne), `#teams`, `#bar` (Hauptknöpfe).
- Die Bühne zeigt genau eines: Menü-Hinweis, Frage, Finale, Stichfrage oder Spielfeld (mit Gleichstand-Angebot darüber).
- Die Bühne hat zwei Unterbehälter: Inhalt und Fragesteuerung. So baut ein Klick auf Timer oder Medien die Fragebilder nicht neu auf (`fill` ersetzt nur Geändertes).
- Knöpfe hängen weiter über `data-a` an einem Klick-Handler, Tasten drücken die Knöpfe. Verschieben ändert deshalb weder Sperren noch Tasten.
- Keine neuen Dateien oder Abhängigkeiten.

### Arbeitspakete

Jedes Paket lässt die Ansicht vollständig bedienbar und ist ein eigener Commit nach Freigabe.
Je Paket: Test anpassen oder neu, `node build.js` (ändert auch `dist/editor.html`), `node test/test.js Quizmaster`.
Nacheinander bauen, da alle dieselben Dateien ändern. Alle Tests nur vor einem Push.

| Nr. | Paket | Inhalt | Fertig, wenn | braucht |
|---|---|---|---|---|
| 1 | Spielleiste oben | Doppelt, Spielende, Überraschungen, „✖ Schließen“ von unten nach `#top` | unten steht nur noch die Fragesteuerung; alle Knöpfe wirken wie bisher | – |
| 2 | Teams unten | eigener Behälter `#teams` über `#bar`; Klauen-Zeile direkt bei den Teams; „Punkte zurück“ rechts in `#bar` | 10 Teams in zwei Reihen, ohne Scrollen erreichbar | 1 |
| 3 | Bühne | `stageView` zeigt Frage **oder** Feld; Finale und Stichfrage auf der Bühne | bei offener Frage kein Feld; nach dem Schließen Feld wieder oben; bei 960×1000 und 10 Teams ist das ganze Feld ohne Scrollen sichtbar | 2 |
| 4 | Fragekarte | Timer, Medien, Hinweise/Bildstufe, „Einblendung wegklicken“ in die Fragesteuerung unter der Frage | Timer- und Medienklick lässt Fragebilder unangetastet | 3 |
| 5 | Feste Hauptknöpfe | feste Plätze und größer: Zufall/Lösung links, Gewählte öffnen/Schließen daneben, Zurück rechts | Position bei allen Fragearten gleich; Doppelklick löst in `#bar` nur einmal aus | 4 |

### Risiken

- Paket 5: Die Knöpfe wechseln am selben Platz ihre Bedeutung. Ein Doppelklick auf „Gewählte Frage öffnen“ träfe sonst „Schließen“; deshalb zählt in `#bar` nur der erste Klick (`ev.detail>1` ignorieren).
- Paket 3: Ein großes Spielfeld (viele Zeilen) passt bei 10 Teams eventuell nicht; dann Teamkarten verkleinern.
- Bestehende Tests prüfen „Teams oben“ sowie `#bar` und `#ansicht` und müssen in Paket 1 und 2 mitziehen.

### Nachtrag: Rückmeldungen (gebaut und freigegeben 2026-12-29)

- Fragekarte: „Lösung noch verdeckt“ bzw. dicker grüner Rahmen mit „✓ Lösung wird im Spielfenster gezeigt“.
- Verdeckt eine Einblendung das Spielfenster (Überraschung, Ansage, doppelte Punkte, Überraschungs-Tafel), meldet die Bühne oben Titel, Text und einen Knopf zum Wegklicken. Dafür liefert `window.SHOW.state()` jetzt `einblendung`.
