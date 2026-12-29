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
