# Schule bearbeiten – fertig vorbereitet

`public/welt/schule.glb` ist schon eingebunden (`public/welt/welt.json`): Das Spiel zeigt jetzt **diese Datei** statt der Code-Schule (sieht gleich aus). Du musst sie nur noch in Blender ändern und wieder nach `public/welt/schule.glb` exportieren (glTF Binary, *+Y Up*).

## Aufbau in Blender (Outliner)

| Gruppe | Inhalt |
|---|---|
| `Gebaeude_Haupthaus` | Hauptgebäude, 2 Etagen, 120 × 34 m, Tür Nordseite |
| `Gebaeude_Pavillon_1/2/3`, `Gebaeude_Quadratbau` | Glas-Pavillons mit Gründach, einstöckig |
| `Gebaeude_Turnhalle` | Halle, Tür Westseite |
| `Boden_Wege_Hof` | Wiese, Pausenhof, Zufahrt, Wege, Sandplätze, Rasenflächen |
| `Aussenanlagen` | Bäume, Bänke, Laufbahn, Spielfelder, Schilder … |
| `Instanzen` | wiederholte Teile (z. B. Autos) |
| `hit_schule_*` | Hitboxen der 6 Gebäude (rote Drahtgitter) |
| `lern_*` | Lernplätze je Klassenraum (leere Objekte) |

## Was du beachten musst

- **Innenräume bleiben vom Code** (Klassenräume, Treppen, Türen), solange `codeHitboxenAus` nicht gesetzt ist. Deshalb Gebäude-**Grundrisse und Türseiten beibehalten** (Position/Größe der Hitboxen `hit_schule_*` nicht verändern), sonst laufen Spieler durch Wände oder die Tür sitzt falsch. Fassaden, Dächer, Fenster, Hof, Bäume, Sportplätze kannst du frei ändern.
- **Komplett eigene Schule** (Grundriss ändern): in `welt.json` zusätzlich `"codeHitboxenAus": true` setzen. Dann gelten nur noch deine `hit_`-Boxen, und es gibt keine begehbaren Innenräume mehr. Das Lernen geht über die `lern_`-Plätze (sind schon an den bisherigen Klassenräumen gesetzt, du verschiebst sie dorthin, wo deine Räume sind).
- Neue Hitboxen: Quader mit Namen `hit_…`. Gelände/Hügel/Rampe: Netz mit Namen `boden_…`.
- Wenn die Schule mal kaputt aussieht: `public/welt/welt.json` auf `{ "teile": [] }` setzen, dann ist wieder die Code-Schule da.
