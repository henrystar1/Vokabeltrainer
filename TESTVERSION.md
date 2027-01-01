# Testversion einrichten

Ziel: Neue Updates zuerst in einer **zweiten Kopie** ausprobieren (eigene Datenbank, eigene Webseite). Geht dort etwas schief, bleibt die echte Seite unberührt. Erst wenn alles klappt, lädst du dasselbe Update in die echte Seite.

Die App ist schon dafür vorbereitet: Der Pfad der Webseite richtet sich nach dem Namen des GitHub-Repositorys, und die Supabase-Adresse kann über „Variables“ im Repository ersetzt werden. Es muss kein Code geändert werden.

## 1. Zweites Supabase-Projekt

1. supabase.com → **New project** (z. B. Name `vokabeltrainer-test`), Region wie beim echten Projekt.
2. Warten, bis es bereit ist.
3. **SQL Editor → New query**. Nacheinander (in dieser Reihenfolge, jede Datei komplett einfügen und **Run** drücken):
   `0001_schema.sql`, `0002_functions.sql`, `0003_german_alts.sql`, `0004_roles_public_books.sql`, `0005_koins_shop.sql`, `0006_presence_messages_tags.sql`, `0007_league_quests_sprint_duels.sql`, `0008_chat.sql`, `0009_coins_pay_rules.sql`, `0010_sprint_coins_games_piano.sql`, `0011_alphamod_gambling_highscores.sql`, `0012_mod_rights_tags_gifts.sql`, `0013_per_staff_rights.sql`, `0014_shop_editor_board_presence.sql`, `0015_locks_gambling_stats_limits.sql`, `0016_accounts_copy_items.sql`, `0017_big_coins_wave.sql`, `0018_print_shop.sql`, `0019_board_mods_repeat_learn_coins.sql`, `0020_notifications.sql`, `0021_plus_ai.sql`, `0022_coin_cap_rewards.sql`, `0023_print_lock_coin_lock.sql`, `0024_plus_coins_perks.sql`, `0025_web_push.sql`, `0026_push_online.sql`, `0027_math_league_admin.sql`, `0028_languages_la_es.sql`, `0029_hide_published_book.sql`, `0030_sprint_bonus_jump.sql`, `0031_duel_tie_games.sql`, `0032_fair_games_gambling_board.sql`, `0033_theme_football.sql`, `0034_gambling_house_edge.sql`, `0035_learning_pool_library.sql`, `0036_theme_food.sql`, `0037_avatar_bg.sql`, `0038_gambling_tighter.sql`, `0039_blackjack.sql`, `0040_gambling_settings_guard.sql`, `0041_gambling_bigint.sql`, `0042_live_duel_presence_rename.sql`, `0043_class_battle.sql`, `0044_team_parcours_rewards.sql`, `0045_parkour_levels_scores.sql`, `0046_parkour_endless.sql`, `0047_parkour_shop.sql`, `0048_parkour_group.sql`, `0049_deathrun.sql`, `0050_open_deathrun.sql`, `0051_master_bot.sql`, `0052_versus.sql`, `0053_parkour_learn.sql`, `0054_mod_spectate_irregular.sql`, `0055_entrances.sql`, `0056_bot_teams.sql`, `0057_look_guitar.sql`, `0058_parkour_limit_jumps.sql`, `0059_parkour_month_budget.sql`, `0060_homework_sites.sql`, `0061_signup_approval.sql`, `0062_memo_scores.sql`, `0063_chat_everyone_random.sql`, `0064_memo_rewards.sql`, `0065_advent_calendar.sql`, `0066_gambling_bank_reset.sql`, `0067_parkour_two_projects.sql`, `0068_game_dbs.sql`, `0069_locks_all_heal_right.sql`, `0070_advent_settings.sql`, `0071_league_better.sql`, `0072_pi_anticheat.sql`, `0073_pro.sql`, `0074_lootdrop.sql`, `0075_ocr_grant.sql`, `0076_advent_fix.sql`, `0077_activity_feed.sql`, `0078_points_snapshot.sql`, `0079_online_games.sql`, `0080_quest_banner_fix.sql`, `0081_language_defaults, 0082_update100.sql, 0083_u100_limit_guard.sql, 0084_limited_trade.sql, 0085_shooter.sql, 0086_more_limited.sql, 0087_boardgames.sql, 0088_stocks.sql, 0089_stocks_sim.sql, 0090_cars.sql, 0091_gambling_overflow_fix.sql, 0092_stocks_trend.sql, 0093_backup.sql, 0094_migration_tools.sql, 0095_race.sql, 0096_cars_stocks_drivers.sql`, `0097_chips.sql`, `0098_race_plus.sql`, `0099_tuning_fly_bikes.sql`, `0100_race_coins_hyperbikes.sql`, `0101_fly_settings.sql`, `0102_drift_tracks.sql`, `0103_track_limits.sql`, `0104_admin_chips.sql`, `0105_chip_board_payout_stock_tune.sql`, `0106_admin_stock_holdings.sql`, `0107_super_assist_grant.sql`, `0108_chase_coins.sql`, `0109_custom_cars.sql`, `0110_car_seats.sql`, … bis `0146_ruf_an_alle.sql`, `0147_bohrfix_auto.sql`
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
