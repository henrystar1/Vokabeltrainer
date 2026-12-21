# Vokabeltrainer

Vokabel-Lern-App mit vielen Zusatzfunktionen (Coins & Shop, Duelle, Liga, Minispiele, Parkour, Auto-Spiel/Stadt, 3D-Druck-Shop, OCR-Scan). Alles auf Deutsch, als installierbare Web-App (PWA, auch offline nutzbar).

## Tech-Stack
- React 19, TypeScript (strict), Vite, Tailwind CSS 3, React Router
- Supabase: Auth, PostgreSQL mit Row Level Security, RPC-Funktionen, Realtime, Edge Functions (`supabase/functions/ai`, `push`)
- Three.js (3D-Welt, Editor), Tesseract.js (OCR, Sprachdaten in `public/tessdata`)
- Tests: Vitest (Lernlogik als reine Funktionen)
- Hosting: GitHub Pages über `.github/workflows/deploy.yml`

## Schnellstart
```bash
npm ci
cp .env.example .env        # Supabase-URL und Publishable Key eintragen
npm run dev                 # lokaler Server
npm test                    # alle Tests (dauert ca. 1–2 Minuten)
npm run build               # Typprüfung + Produktions-Build
```
Im Frontend gehört **nur** der Publishable Key (`sb_publishable_…`) hinein – niemals der Secret-/`service_role`-Key. Die `.env` ist nicht im Repository (steht in `.gitignore`).

## Datenbank
SQL-Migrationen liegen nummeriert in `supabase/migrations/` und werden in aufsteigender Reihenfolge im Supabase-SQL-Editor ausgeführt. Sie sind wiederholbar (`create or replace`, `if not exists`). Neue Migration = nächste freie Nummer.

## Konfiguration des Backends
Reihenfolge: Browser-Einstellung (Admin → Umzug) → `public/backend.json` → Build-Variablen `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` (GitHub: Settings → Variables). Details: `src/lib/backendConfig.ts`, `UMZUG_ANLEITUNG.md`.
**Achtung:** Eine vorhandene `public/backend.json` überschreibt die Build-Variablen. Soll die Testseite ihr eigenes Projekt nutzen, darf diese Datei dort nicht auf das echte Projekt zeigen.

## Projektstruktur
| Pfad | Inhalt |
|---|---|
| `src/pages` | Seiten (Routen in `src/App.tsx`) |
| `src/features` | Logik je Bereich (learning, books, cars, parkour, gambling, …) |
| `src/components` | UI-Bausteine, Charts, Quiz, Admin |
| `src/services` | dünne Wrapper um Supabase/RPC (`rpc.ts` begrenzt Last, cached offline) |
| `src/bau` | Karten- und Auto-Editor (`editor.html`, Build: `npm run build:editor`) |
| `supabase` | Migrationen, Edge Functions, Umzugs-Teile |
| `public` | PWA (`sw.js`, Manifest), Welt-Daten, OCR-Sprachdaten, `rechtliches.txt` |

## Dokumentation
| Datei | Zweck |
|---|---|
| `ARCHITEKTUR.md` | ausführliche technische Doku und Update-Historie |
| `SPIELE_SCHNITTSTELLE.md` | Trennung Vokabel-Teil / Spiele (`vocabApi.ts`, geprüft durch `boundary.test.ts`) |
| `TESTVERSION.md` | zweite Kopie (Test-Supabase + Test-Pages) einrichten |
| `UMZUG_ANLEITUNG.md` | Umzug in ein neues Supabase-Projekt |
| `UEBERGABE_FUER_CLAUDE.md` | Arbeitsweise und Stand für neue KI-Chats |

## Rechtliches
Impressum/Datenschutz werden aus `public/rechtliches.txt` erzeugt. Dort müssen **echte Angaben** stehen (aktuell Platzhalter-Werte); leere Felder werden rot angezeigt.
