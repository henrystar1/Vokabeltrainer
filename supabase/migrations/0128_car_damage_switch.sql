-- ============================================================================
-- 0128: Admin schaltet je Autotyp Aufprallschaden / Schussschaden aus (Update 178). Wiederholbar. Nach 0127 ausführen.
--  * Einstellungen dmg_<autotyp> (Bit 1 = kein Aufprallschaden, Bit 2 = kein Schussschaden); ohne Eintrag ist beides an
--  * admin_car_dmg_set(kind, crash, shot): nur Admin
--  * race_super_info() liefert zusätzlich dmg = { autotyp: bits }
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
    'dmg', (select coalesce(jsonb_object_agg(substr(key, 5), value), '{}'::jsonb) from public.app_settings where key like 'dmg\_%' escape '\' and value > 0));
end;
$$;

drop function if exists public.admin_car_dmg_set(text, boolean, boolean);
create or replace function public.admin_car_dmg_set(p_kind text, p_crash boolean, p_shot boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_bits integer := (case when p_crash then 0 else 1 end) + (case when p_shot then 0 else 2 end);
begin
  perform public._require_admin();
  if p_kind is null or p_kind !~ '^[a-z0-9_]{1,40}$' then raise exception 'Ungültiger Autotyp.' using errcode = '22023'; end if;
  insert into public.app_settings (key, value, mod_editable) values ('dmg_' || p_kind, v_bits, false) on conflict (key) do update set value = excluded.value;
end;
$$;

grant execute on function public.race_super_info() to authenticated;
grant execute on function public.admin_car_dmg_set(text, boolean, boolean) to authenticated;
revoke all on function public.admin_car_dmg_set(text, boolean, boolean) from public, anon;
