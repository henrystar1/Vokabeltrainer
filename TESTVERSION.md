# Testversion einrichten

Ziel: Neue Updates zuerst in einer **zweiten Kopie** ausprobieren (eigene Datenbank, eigene Webseite). Geht dort etwas schief, bleibt die echte Seite unberührt. Erst wenn alles klappt, lädst du dasselbe Update in die echte Seite.

Die App ist schon dafür vorbereitet: Der Pfad der Webseite richtet sich nach dem Namen des GitHub-Repositorys, und die Supabase-Adresse kann über „Variables“ im Repository ersetzt werden. Es muss kein Code geändert werden.

## 1. Zweites Supabase-Projekt

1. supabase.com → **New project** (z. B. Name `vokabeltrainer-test`), Region wie beim echten Projekt.
2. Warten, bis es bereit ist.
3. **SQL Editor → New query**. Alle Dateien aus `supabase/migrations/` **in aufsteigender Nummer** ausführen (`0001_schema.sql` bis zur höchsten Nummer, derzeit `0133_car_builders.sql`). Jede Datei komplett einfügen und **Run** drücken. Die Liste wird hier nicht mehr von Hand gepflegt, damit sie nicht veraltet: der Ordner ist die einzige Quelle. Für große Datenbanken gibt es außerdem `supabase/ALLE_MIGRATIONEN_in_einem.sql` (für den Editor evtl. zu groß, dann `supabase/umzug_teile/`).
   (Die Dateien liegen im Ordner `supabase/migrations`. Alle sind wiederholbar – doppeltes Ausführen schadet nicht.)
4. **Project Settings → API**: Notiere die **Project URL** und den **Publishable key** (`sb_publishable_…`). Niemals den Secret-Key verwenden.

## 2. Zweites GitHub-Repository

1. Neues Repository, z. B. `Vokabeltrainer-test`, öffentlich (für kostenlose Pages).
2. Dieselben Dateien hochladen wie beim echten (ohne `.env`, `node_modules`, `dist`).
3. **Settings → Pages → Source: GitHub Actions**.
4. **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   - `VITE_SUPABASE_URL` = Project URL des **Test**-Projekts
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable key des **Test**-Projekts
5. Unter **Actions** den Workflow „Deploy to GitHub Pages“ starten (oder einen Commit machen). Danach läuft die Testseite unter `https://henrystar1.github.io/Vokabeltrainer-test/`.

## 3. Anmeldung in der Testversion erlauben

Im Test-Supabase: **Authentication → URL Configuration**
- **Site URL**: `https://henrystar1.github.io/Vokabeltrainer-test/`
- **Redirect URLs**: dieselbe Adresse mit `**` am Ende hinzufügen (`https://henrystar1.github.io/Vokabeltrainer-test/**`).

(Ohne das führen E-Mail-Links für Bestätigung und Passwort-Zurücksetzen auf die falsche Seite.) Optional: unter **Authentication → Providers → Email** „Confirm email“ ausschalten, dann geht die Registrierung zum Testen sofort.

## 4. Dich selbst zum Admin machen (Testdatenbank ist leer)

Registriere dich auf der Testseite. Dann im SQL Editor des Test-Projekts:

```sql
update public.profiles set role = 'admin'
 where id = (select id from auth.users where email = 'DEINE@EMAIL');
```

## 5. Arbeitsablauf für jedes neue Update

1. Update-Zip entpacken → Dateien ins **Test-Repository** hochladen.
2. Neue SQL-Datei(en) im **Test-Supabase** ausführen.
3. Testseite ausprobieren (nach dem Deploy ca. 1–2 Minuten; Seite ggf. mit Strg+F5 neu laden).
4. Wenn alles passt: dieselben Dateien ins **echte Repository** hochladen und dieselbe SQL im **echten Supabase** ausführen.

Hinweis: Die Testseite hat eigene Konten, eigene Coins und eigene Bücher – nichts davon vermischt sich mit der echten Seite.
