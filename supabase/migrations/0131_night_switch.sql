-- ============================================================================
-- 0131: Admin schaltet die Nacht in der Offenen Stadt an/aus. Wiederholbar. Nach 0130 ausführen.
--  * Einstellung night_off (1 = immer Tag); ohne Eintrag ist die Nacht an
--  * admin_night_set(on): nur Admin
--  * race_super_info() liefert zusätzlich night = true/false
-- ============================================================================
drop function if exists public.race_super_info();
create or replace function public.race_super_info()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  return jsonb_build_object(
    'ok', public._race_super(v_me),
    'kmh', public._race_super_kmh(v_me),
    'assist', public._race_assist(v_me),
    'seats', public.setting('car_seats'),
    'walk', public.setting('walk_speed') / 10.0,
    'run', public.setting('run_speed') / 10.0,
    'fly', jsonb_build_object('sec', public.setting('fly_seconds'), 'cool', public.setting('fly_cooldown'), 'roll', public.setting('fly_roll') > 0),
    'night', coalesce((select value from public.app_settings where key = 'night_off'), 0) = 0,
    'dmg', (select coalesce(jsonb_object_agg(substr(key, 5), value), '{}'::jsonb) from public.app_settings where key like 'dmg\_%' escape '\' and value > 0));
end;
$$;

drop function if exists public.admin_night_set(boolean);
create or replace function public.admin_night_set(p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  insert into public.app_settings (key, value, mod_editable) values ('night_off', case when p_on then 0 else 1 end, false)
  on conflict (key) do update set value = excluded.value;
end;
$$;

grant execute on function public.race_super_info() to authenticated;
grant execute on function public.admin_night_set(boolean) to authenticated;
revoke all on function public.admin_night_set(boolean) from public, anon;
