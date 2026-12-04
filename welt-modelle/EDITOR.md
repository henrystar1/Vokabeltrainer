# Bau-Editor (ohne Blender)

Eigene Seite im Projekt: **`editor.html`**. Lokal: `npm run dev` und im Browser `http://localhost:5173/editor.html` öffnen. Nach dem Deploy liegt sie neben dem Spiel unter `…/editor.html`. Es läuft komplett im Browser, kein Login, kein Server.

## Bedienung

| Werkzeug | Taste | So geht's |
|---|---|---|
| Auswahl | V | Element anklicken, Griffe (weiße Quadrate) ziehen, Werte rechts ändern, Entf löscht |
| Wand | W | **Zwei Punkte** klicken. Dicke, Höhe, Unterkante und Material vorher unter „Vorgaben“ einstellen. Auch **schräg**. Shift = 15°-Winkel, Alt = ohne Raster, „Kette“ = Ende wird nächster Anfang |
| Fläche | F | Punkte klicken, Enter/Doppelklick schließt. Boden, Decke oder Dach (waagerecht, Höhe + Dicke einstellbar) |
| Treppe | T | Anfang und Ende klicken, Breite und „Höhe oben“ einstellen. Begehbar |
| Tür / Fenster | D / N | Auf eine Wand klicken. Breite/Höhe/Position danach in der Wand-Liste änderbar |
| Lernplatz | L | Position klicken, Name vergeben. Dort erscheint im Spiel „Vokabeln lernen (G)“ |

- **Material:** Farbe wählen oder „Glas“ (durchsichtig, blockiert trotzdem).
- **Etage:** Knöpfe EG / 1. OG / 2. OG setzen Unterkante, Wandhöhe, Deckenhöhe passend (3,4 m je Etage).
- **Schnitt bei y:** zeigt den Grundriss auf einer Höhe (z. B. 1 für EG, 4,5 für 1. OG).
- **3D-Vorschau:** Knopf links, mit der Maus drehen/zoomen.
- Mittlere/rechte Maustaste oder Leertaste + ziehen = Karte verschieben, Mausrad = Zoom. Strg+Z / Strg+Y = zurück/vor.
- **Vorlagenbild:** Luftbild o. ä. hochladen und unter dem Plan einpassen (nur zur Ansicht, wird nicht gespeichert).
- Das Projekt wird im Browser automatisch zwischengespeichert, **gültig ist aber nur die heruntergeladene Datei**.

## Dateien

- **⬇ Speichern** → `Name.bau.json` (das Spiel-Format). **⬆ Datei laden** liest sie wieder ein, so bearbeitest du alte Stände weiter.
- **⬇ GLB** → Modell für Blender (Farben und Glas bleiben).
- **Neu: Schulfläche** = Wiese, Pausenhof, Zufahrt der Schule als Startpunkt (liegt auch fertig als `welt-modelle/schule-start.bau.json`). Alte Gebäude erscheinen orange gestrichelt nur als Orientierung.

## Ins Spiel bringen

1. Datei nach `public/welt/schule.bau.json` legen (Name frei).
2. `public/welt/welt.json`:

```json
{
  "teile": [
    { "bau": "schule.bau.json", "ersetzt": "Schule", "codeHitboxenAus": true }
  ]
}
```

`ersetzt` blendet die Code-Schule aus, `codeHitboxenAus` schaltet ihre Wände und Innenräume ab. Dann gilt **nur dein Bau**. Mehrere Dateien gehen als mehrere Einträge. Alles Weitere zu `welt.json` steht in `ANLEITUNG.md`.

## Was das Spiel daraus macht

- Jede Wand wird ein **schräg stehender Hitbox-Quader**, mit Lücken bei Türen und Fenstern (unter/über der Öffnung bleibt Wand). Zu Fuß: man läuft dagegen, Autos auch. Stücke über 1,5 m Höhe (Sturz, Obergeschoss) blockieren Autos nicht.
- **Flächen und Treppen sind begehbar.** Auf einer Decke oder einem Dach kann man stehen, wenn man sie erreicht (über eine Treppe oder von oben). Von unten läuft man darunter durch.
- Lernplätze funktionieren wie die alten Klassenräume.

## Grenzen (ehrlich)

- Flächen sind waagerecht (kein Schrägdach). Schrägdächer baust du aus schrägen Wänden oder in Blender.
- Keine Schatten, kein Nachtlicht in eigenen Teilen. Minimap/große Karte zeigen sie nicht.
- Treppen sind gerade Rampen, kein Geländer. Fallhöhe ist unbegrenzt: Wer von einer Decke läuft, fällt.
- Sehr viele Elemente (über ca. 2000) werden langsam, für eine Schule reicht es locker.
