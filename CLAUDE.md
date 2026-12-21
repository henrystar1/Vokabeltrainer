# CLAUDE.md

Immer auf Deutsch antworten. Weitere Hintergründe: `UEBERGABE_FUER_CLAUDE.md` und `ARCHITEKTUR.md`.

## Pflicht bei jedem Update (auch bei Issue-Änderungen)
1. In `src/features/updates/log.ts` oben in `UPDATE_LOG` einen neuen Eintrag ergänzen (`nr`, `title`, `items` – kurz und verständlich auf Deutsch).
2. In `src/version.ts` die Zahl `APP_UPDATE` auf dieselbe Nummer erhöhen (um 1 gegenüber dem bisher höchsten Eintrag).

Beides gehört in denselben Commit wie die eigentliche Änderung.
