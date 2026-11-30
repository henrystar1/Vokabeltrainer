-- ============================================================================
-- 0123: Haustyp (Stadthaus / Landhaus / Glas-Villa), Möbel pro Geschoss (Update 161). Wiederholbar.
-- Die Villa dürfen nur Admins und Spieler mit mindestens 1 Billion Koins wählen.
-- ============================================================================
alter table public.race_houses add column if not exists style text not null default 'standard';
alter table public.race_houses drop constraint if exists race_houses_style_check;
alter table public.race_houses add constraint race_houses_style_check check (style in ('standard', 'landhaus', 'villa'));

create or replace function public.race_house_list()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  return coalesce((select jsonb_agg(jsonb_build_object('bld', bld, 'furniture', furniture, 'garage', garage, 'wall', wall, 'style', style)) from public.race_houses where user_id = v_me), '[]'::jsonb);
end;
$$;

drop function if exists public.race_house_save(int, jsonb, jsonb, text);
create or replace function public.race_house_save(p_bld int, p_furniture jsonb, p_garage jsonb, p_wall text default null, p_style text default 'standard')
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); v_bal bigint := 0; v_blk bigint := 0; v_old text;
begin
  perform public._feature_guard('cars');
  if jsonb_typeof(p_furniture) <> 'array' or jsonb_array_length(p_furniture) > 400 then raise exception 'Zu viele Möbel.' using errcode = '22023'; end if;
  if jsonb_typeof(p_garage) <> 'array' or jsonb_array_length(p_garage) > 6 then raise exception 'Die Garage ist voll.' using errcode = '22023'; end if;
  if p_wall is not null and p_wall !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Ungültige Farbe.' using errcode = '22023'; end if;
  if p_style not in ('standard', 'landhaus', 'villa') then raise exception 'Unbekannter Haustyp.' using errcode = '22023'; end if;
  select style into v_old from public.race_houses where user_id = v_me and bld = p_bld;
  if not found then raise exception 'Das ist nicht dein Haus.' using errcode = '22023'; end if;
  if p_style = 'villa' and v_old <> 'villa' and not public.is_admin() then
    select balance, blocks into v_bal, v_blk from public.koin_wallets where user_id = v_me;
    if coalesce(v_blk, 0) = 0 and coalesce(v_bal, 0) < 1000000000000 then raise exception 'Die Glas-Villa gibt es ab 1 Billion Koins.' using errcode = '22023'; end if;
  end if;
  update public.race_houses set furniture = p_furniture, garage = p_garage, wall = p_wall, style = p_style where user_id = v_me and bld = p_bld;
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('race_house_list', 'race_house_save') loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
