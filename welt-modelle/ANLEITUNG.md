# Welt-Modelle bearbeiten (Blender → Spiel)

Alles ist optional: Solange `public/welt/welt.json` `{ "teile": [] }` enthält, läuft das Spiel wie bisher.

> **Schule:** schon vorbereitet und eingebunden, siehe `SCHULE.md`.

## Was liegt wo?

| Datei | Inhalt |
|---|---|
| `welt-modelle/schule.glb` | Schulanlage (Außenhülle, Hof, Sportplätze …) |
| `welt-modelle/flughafen.glb` | Flughafen (Bahn, Terminal, Hangars, Tower, Flugzeug …) |
| `welt-modelle/bauernhof.glb` | Martinshof |
| `welt-modelle/welt-rest-1.glb`, `welt-rest-2.glb` | Stadt, Straßen, Berge, Seilbahn, Wald … in zwei Dateien (je unter 25 MB wegen GitHub-Upload; zum Ansehen und als Maßstab, werden **nicht** zurückgeladen) |
| `welt-modelle/beispiele/beispiel-villa-schloss.glb` | Beispiel: riesige Villa + Hügel mit Schloss (zeigt alle Namensregeln) |

Maße: 1 Einheit = 1 Meter, Koordinaten = Spielkoordinaten (Ursprung = Stadtmitte). Die Teile sind schon an ihrer richtigen Stelle.

## Blender

1. **Datei → Importieren → glTF 2.0 (.glb)**, Teil auswählen. Die **roten Drahtgitter-Boxen** heißen `hit_…`: das sind die bisherigen Hitboxen aus dem Code.
2. Modellieren, Farben als Material (Base Color) oder Vertex-Farben vergeben. Texturen sind möglich, bleib bei kleinen Bildern (≤ 1024 px).
3. **Datei → Exportieren → glTF 2.0**, Format **glb**, Haken bei *Apply Modifiers*, *+Y Up* (Standard). Speichern nach `public/welt/<name>.glb`.
4. 3MF/OBJ (z. B. zum Drucken): in Blender über Datei → Exportieren (3MF je nach Blender-Version als Erweiterung). Fürs Spiel nutzen wir GLB, weil dort Farben und Materialien sicher mitkommen.

## Namensregeln (Objektnamen in Blender)

| Name beginnt mit | Bedeutung |
|---|---|
| `hit_` | **Hitbox.** Unsichtbar im Spiel. Wird zur Achsen-parallelen Box (Drehungen werden zur Umfassungsbox). Zu Fuß: man läuft dagegen und kann **auf die Oberkante** steigen/springen. Autos prallen immer ab. |
| `boden_` | **Begehbarer, befahrbarer Boden** (Hügel, Berg, Rampe). Das Netz wird sichtbar gezeichnet und gleichzeitig zur Geländehöhe. Gut für einen Berg mit Schloss. Rasterweite 1,5 m, nach oben ragende Flächen werden bevorzugt. Keine Höhlen/Überhänge. |
| `lern_` | **Lernplatz** (leeres Objekt / Empty). Dort erscheint „Vokabeln lernen (G)“, Name = Rest des Namens (`lern_Raum_A1`). |
| alles andere | nur Optik |

Tipp: Hitboxen als einfache Quader modellieren (Add → Mesh → Cube), im Objekt-Reiter *Anzeige als: Drahtgitter*.

## welt.json

`public/welt/welt.json`:

```json
{
  "teile": [
    { "datei": "beispiel-villa-schloss.glb", "x": 500, "y": 0, "z": -1200, "drehung": 0, "skala": 1 },
    { "datei": "schule.glb", "ersetzt": "Schule", "codeHitboxenAus": true }
  ]
}
```

- `datei`: Datei in `public/welt/`.
- `x`, `y`, `z`, `drehung` (Grad um die senkrechte Achse), `skala`: Platzierung. Bei Teilen, die schon an ihrer Stelle liegen (exportierte Schule), weglassen.
- `ersetzt`: `"Schule"`, `"Flughafen"` oder `"Bauernhof"` – das Code-Modell wird dann ausgeblendet.
- `codeHitboxenAus`: `true` schaltet die alten Code-Hitboxen dieses Teils ab. Dann gelten **nur deine `hit_`-Boxen**. Wichtig: bei Schule/Flughafen sind damit auch die **begehbaren Innenräume** weg (Klassenräume, Terminal, Flugzeug, Pilotenjob). Dafür setzt du `lern_`-Plätze. Lässt du `codeHitboxenAus` weg, bleiben die Innenräume und ihre Wände vom Code, und du ersetzt nur die Außenhülle (Grundriss einhalten).

## Ausprobieren

1. `welt-modelle/beispiele/beispiel-villa-schloss.glb` nach `public/welt/` kopieren.
2. Den Inhalt von `welt-modelle/beispiele/welt.beispiel.json` nach `public/welt/welt.json` kopieren.
3. Spiel starten, Stadt-Strecke: Villa und Schlosshügel stehen im Südosten bei x 500, z −1200 (südöstlich hinter der Rennstrecke). Auf den Hügel fahren oder laufen.

## Welt neu exportieren

`python scripts/export-welt.py` (braucht `pip install playwright` und `npx playwright install chromium`). Schreibt alle Dateien in `welt-modelle/`. Nötig, wenn sich die Code-Welt geändert hat.

## Grenzen (ehrlich)

- Minimap und große Karte zeigen eigene Teile nicht.
- Innenräume von Schule/Terminal sind Code, nicht Modell (siehe oben).
- Straßen, Seilbahn und Stadt sind nur zum Ansehen exportiert (`welt-rest-*.glb`), nicht ersetzbar.
- Nacht-Beleuchtung und Wasser-Effekte gibt es für eigene Teile nicht; Schatten werfen sie nicht.
- Sehr große/komplexe Modelle (mehrere 100 000 Dreiecke) können die Bildrate drücken. Faustregel: Ein Teil unter ca. 50 000 Dreiecke, Texturen klein.
