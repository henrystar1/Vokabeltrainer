-- ============================================================================
-- 0132: Privates Raumschiff auf dem Dach des eigenen Hauses (10 Mio. Coins). Wiederholbar.
-- ============================================================================
create table if not exists public.race_ships (
  user_id uuid primary key,
  bld int not null,
  bought_at timestamptz not null default now()
);
alter table public.race_ships enable row level security;

create or replace function public.race_ship_get()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  return coalesce((select jsonb_build_object('bld', bld) from public.race_ships where user_id = v_me), 'null'::jsonb);
end;
$$;

-- Kauf: nur für ein eigenes Haus, nur ein Raumschiff pro Person. Preis muss gleich SHIP_PRICE in space.ts sein.
create or replace function public.race_ship_buy(p_bld int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); v_bal bigint; v_price constant bigint := 10000000;
begin
  perform public._feature_guard('cars');
  if not exists (select 1 from public.race_houses where user_id = v_me and bld = p_bld) then
    raise exception 'Das Raumschiff braucht ein eigenes Haus.' using errcode = '22023';
  end if;
  if exists (select 1 from public.race_ships where user_id = v_me) then
    raise exception 'Du hast schon ein Raumschiff.' using errcode = '22023';
  end if;
  if public.is_admin() then
    v_bal := coalesce((select balance from public.koin_wallets where user_id = v_me), 0);
  else
    v_bal := public._grant_koins(v_me, -v_price, 'shop', 'ship_' || p_bld);
  end if;
  insert into public.race_ships (user_id, bld) values (v_me, p_bld);
  return jsonb_build_object('bld', p_bld, 'koins', v_bal);
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('race_ship_get', 'race_ship_buy') loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
