# Edge Function „push“ – Mitteilungen aufs iPad (auch bei geschlossener App)

Die App schickt Mitteilungen über **Web Push**. Dafür brauchst du einmalig drei Dinge: ein Schlüsselpaar (VAPID), diese Edge Function und drei Zeilen in der Datenbank.

## Einrichten

Am einfachsten in der App: **Verwaltung → Regeln & Wirtschaft → Mitteilungen**. Dort gibt es SQL, Function-Code und Secrets zum Kopieren und einen Prüfknopf, der sagt, was noch fehlt.

1. SQL `0144_push_verwaltung.sql` und `0145_push_ohne_secret.sql` ausführen (nach 0025 und 0026).
2. Edge Function mit dem Namen `push` anlegen, Code aus `index.ts` einfügen, **Verify JWT ausschalten**. Mit der CLI: `supabase functions deploy push --no-verify-jwt`.
3. Drei Secrets eintragen: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (deine E-Mail).
4. In der Verwaltung „Jetzt prüfen“ drücken. Das Kennwort zwischen Datenbank und Function erzeugt das SQL selbst.

Secrets gehören nie ins Repo.

## Auf dem iPad

1. Die Seite in **Safari** öffnen, **Teilen** → **Zum Home-Bildschirm**. (iPadOS 16.4 oder neuer. Ohne diesen Schritt erlaubt Apple keine Push-Nachrichten.)
2. Die App **vom Home-Bildschirm** öffnen und anmelden.
3. *Einstellungen → Hinweise → „Auf diesem Gerät einschalten“*, Erlaubnis bestätigen.
4. *Test-Nachricht senden*, die App schließen. Nach wenigen Sekunden kommt die Mitteilung.

## Wann wird gesendet?

- jemand erwähnt dich mit `@Name` im Chat, oder flüstert dir zu
- eine Nachricht vom Team
- dein 3D-Druck ist fertig
- optional jede Chat-Nachricht (Schalter „Bei jeder neuen Chat-Nachricht“)
- optional wenn jemand online kommt (Einstellung „Wenn jemand online kommt“, nicht öfter als alle 10 Minuten pro Person; ab Migration 0026)

Es gelten die Schalter in den Einstellungen, auch wenn die App gerade offen ist (ab Migration 0026).

## Fehlersuche

```sql
select * from public.push_log order by id desc limit 20;      -- was wurde angestoßen, mit Status
select * from public.admin_push_overview();                    -- als Admin in der App; zeigt, was fehlt
```

- Status `kein pg_net`: Erweiterung pg_net einschalten.
- Status `gesendet`, aber nichts kommt an: *Edge Functions → push → Logs* ansehen (Schlüssel vertauscht?).
- Auf dem iPad kommt nichts: App wirklich vom Home-Bildschirm geöffnet? Mitteilungen für die App in den iPad-Einstellungen erlaubt? Fokus/„Nicht stören“ aus?
- Wenn du die Schlüssel änderst, melden sich die Geräte beim nächsten Öffnen der App selbst neu an.
