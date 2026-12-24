-- ============================================================================
-- 0137: Verbindung im Auto-Spiel umschaltbar (Update 195). Wiederholbar.
--  * Einstellung race_net: 0 = Supabase, 1 = direkt von Gerät zu Gerät (PeerJS)
--  * Ändern darf sie nur der Admin (admin_set_setting), lesen dürfen sie alle Angemeldeten.
-- ============================================================================
insert into public.app_settings (key, value, mod_editable) values ('race_net', 0, false)
on conflict (key) do nothing;
