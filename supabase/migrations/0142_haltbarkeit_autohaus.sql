-- ============================================================================
-- 0142: Update 258. Wiederholbar. Nach 0141 ausführen.
--  * Tuning: viertes Teil „Karosserie“ (panzer, Stufe 0–5) kostet Coins wie die anderen und gilt auf allen Geräten.
--  * Autohaus an der Villa: Der Besitzer speichert selbst, wer hinein darf und welche Autos dort stehen.
-- ============================================================================
alter table public.car_upgrades add column if not exists panzer integer not null default 0;
alter table public.car_upgrades drop constraint if exists car_upgrades_panzer_check;
alter table public.car_upgrades add constraint car_upgrades_panzer_check check (panzer between 0 and 5);

create or replace function public.car_panzer_ok()
returns boolean language sql immutable as $$ select true $$;

create or replace function public.car_upgrades()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  return coalesce((select jsonb_agg(jsonb_build_object('car_id', u.car_id, 'motor', u.motor, 'reifen', u.reifen, 'bremse', u.bremse, 'panzer', u.panzer)) from public.car_upgrades u where u.user_id = v_me), '[]'::jsonb);
end;
$$;

create or replace function public.car_upgrade(p_car text, p_part text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := public._og_check();
  c public.cars;
  u public.car_upgrades;
  v_lvl integer; v_price bigint; v_bal bigint;
begin
  perform public._feature_guard('cars');
  if p_part not in ('motor', 'reifen', 'bremse', 'panzer') then raise exception 'Unbekanntes Teil.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('car:' || v_me::text));
  select cc.* into c from public.cars cc join public.car_owned o on o.car_id = cc.id and o.user_id = v_me where cc.id = p_car;
  if c.id is null then raise exception 'Dieses Auto gehört dir nicht.' using errcode = '42501'; end if;
  insert into public.car_upgrades (user_id, car_id) values (v_me, c.id) on conflict do nothing;
  select * into u from public.car_upgrades where user_id = v_me and car_id = c.id;
  v_lvl := case p_part when 'motor' then u.motor when 'reifen' then u.reifen when 'panzer' then u.panzer else u.bremse end;
  if v_lvl >= 5 then raise exception 'Das ist schon auf der höchsten Stufe.' using errcode = '22023'; end if;
  v_price := public._car_up_price(c.price, v_lvl);
  v_bal := public._grant_koins(v_me, -v_price, 'shop', 'upg:' || c.id || ':' || p_part);
  update public.car_upgrades set motor = motor + (p_part = 'motor')::int, reifen = reifen + (p_part = 'reifen')::int, bremse = bremse + (p_part = 'bremse')::int, panzer = panzer + (p_part = 'panzer')::int where user_id = v_me and car_id = c.id;
  select * into u from public.car_upgrades where user_id = v_me and car_id = c.id;
  return jsonb_build_object('koins', v_bal, 'car_id', c.id, 'motor', u.motor, 'reifen', u.reifen, 'bremse', u.bremse, 'panzer', u.panzer);
end;
$$;

-- Nur der eingetragene Besitzer; geändert werden nur Einlass (d) und ausgestellte Autos (c), nie der Besitzer selbst.
create or replace function public.autohof_rechte(p_d jsonb, p_c jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  if jsonb_typeof(p_d) is distinct from 'object' or jsonb_typeof(p_c) is distinct from 'array' or jsonb_array_length(p_c) > 20 or pg_column_size(p_d) > 8000 or pg_column_size(p_c) > 8000 then
    raise exception 'Ungültige Angaben.' using errcode = '22023';
  end if;
  update public.cars set spec = jsonb_set(jsonb_set(spec, '{hof,d}', p_d, true), '{hof,c}', p_c, true)
   where id = 'autohof_besitz' and spec -> 'hof' ->> 'u' = v_me::text;
  if not found then raise exception 'Das Autohaus gehört dir nicht.' using errcode = '42501'; end if;
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('car_panzer_ok', 'car_upgrades', 'car_upgrade', 'autohof_rechte') loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
