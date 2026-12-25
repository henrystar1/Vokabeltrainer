-- ============================================================================
-- 0138: Update 200. Wiederholbar. Nach 0137 ausführen.
--  * Bankraub: bis 2500 Coins je nach Beute (vorher immer 1000), bei mehreren Räubern geteilt.
--  * race_loot_pay(): Geldtransporter (250 je Tasche), Hehler (100–600 je Auto), Casino (bis 3000).
--    Der Server deckelt jeden Betrag, die Wartezeit und die Anzahl am Tag.
--  * 200 goldene Münzen in der Stadt: Fortschritt je Person und Belohnungen bei 50, 100 und 200.
--  * Jubiläums-Auto „Zweihundert“ (gratis für alle) und die goldene Version für die ersten 10, die alle Münzen haben.
-- ============================================================================

insert into public.cars (id, name, kind, color, price, top_kmh, sort) values
  ('zweihundert', 'Zweihundert', 'zweihundert', '#0b0b0d', 0, 330, 1),
  ('zweigold', 'Zweihundert Gold', 'zweigold', '#d9a520', 100000, 340, 2)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, top_kmh = excluded.top_kmh, sort = excluded.sort;
-- Die goldene Version kann man nicht kaufen, nur gewinnen
update public.cars set active = false where id = 'zweigold';

insert into public.shop_items (id, kind, name, price, sort, active, claim_only, source) values
  ('tag_u200', 'tag', 'Goldjäger', 1, 9010, true, true, 'shop')
on conflict (id) do update set name = excluded.name, claim_only = true, source = excluded.source;

-- ── Bank ──
drop function if exists public.race_bank_pay();
create or replace function public.race_bank_pay(p_amount integer default 1000)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); b public.race_bank; v_amt bigint; v_bal bigint;
begin
  perform public._feature_guard('cars');
  select * into b from public.race_bank where id = 1 for update;
  if b.heist_at is null or not (v_me = any(b.robbers)) or v_me = any(b.paid) or now() - b.heist_at < interval '40 seconds' or now() - b.heist_at > interval '20 minutes' then
    return jsonb_build_object('coins', 0, 'koins', null);
  end if;
  v_amt := least(greatest(coalesce(p_amount, 0), 0), 2500 / greatest(1, cardinality(b.robbers)));
  if v_amt = 0 then return jsonb_build_object('coins', 0, 'koins', null); end if;
  v_bal := public._grant_koins(v_me, v_amt, 'bank_heist', null);
  update public.race_bank set paid = paid || v_me where id = 1;
  return jsonb_build_object('coins', v_amt, 'koins', v_bal);
end;
$$;

-- ── Beute außerhalb der Bank ──
create table if not exists public.race_loot (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  last_at timestamptz not null default now() - interval '1 day',
  day date not null default current_date,
  n integer not null default 0,
  primary key (user_id, kind)
);
alter table public.race_loot enable row level security;
revoke all on public.race_loot from anon, authenticated;

create or replace function public._race_loot_rule(p_kind text, out v_min integer, out v_max integer, out v_wait interval, out v_day integer)
language sql immutable as $$
  select r.a, r.b, r.w, r.d from (values
    ('konvoi', 250, 500, interval '6 minutes', 20),
    ('hehler', 100, 600, interval '45 seconds', 15),
    ('casino', 100, 3000, interval '15 minutes', 4)
  ) as r(k, a, b, w, d) where r.k = p_kind;
$$;

-- Zahlt die Beute aus. `wait`: Sekunden, bis es wieder etwas gibt (0 = bezahlt), `full`: Tagesgrenze erreicht.
create or replace function public.race_loot_pay(p_kind text, p_amount integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); q record; l public.race_loot; v_amt bigint; v_bal bigint;
begin
  perform public._feature_guard('cars');
  select * into q from public._race_loot_rule(p_kind);
  if q.v_max is null then raise exception 'Unbekannte Beute.' using errcode = '22023'; end if;
  insert into public.race_loot (user_id, kind) values (v_me, p_kind) on conflict do nothing;
  select * into l from public.race_loot where user_id = v_me and kind = p_kind for update;
  if l.day <> current_date then l.n := 0; end if;
  if l.last_at + q.v_wait > now() then
    return jsonb_build_object('coins', 0, 'koins', null, 'wait', ceil(extract(epoch from l.last_at + q.v_wait - now()))::integer, 'full', false);
  end if;
  if l.n >= q.v_day then return jsonb_build_object('coins', 0, 'koins', null, 'wait', 0, 'full', true); end if;
  if coalesce(p_amount, 0) < q.v_min then return jsonb_build_object('coins', 0, 'koins', null, 'wait', 0, 'full', false); end if;
  v_amt := least(p_amount, q.v_max);
  update public.race_loot set last_at = now(), day = current_date, n = l.n + 1 where user_id = v_me and kind = p_kind;
  v_bal := public._grant_koins(v_me, v_amt, 'race_atm', 'loot:' || p_kind);
  return jsonb_build_object('coins', v_amt, 'koins', v_bal, 'wait', 0, 'full', false);
end;
$$;

-- ── Goldene Münzen ──
create table if not exists public.race_gold (
  user_id uuid not null references auth.users (id) on delete cascade,
  n smallint not null check (n between 0 and 199),
  at timestamptz not null default now(),
  primary key (user_id, n)
);
create table if not exists public.race_gold_prize (
  user_id uuid not null references auth.users (id) on delete cascade,
  goal smallint not null,
  at timestamptz not null default now(),
  primary key (user_id, goal)
);
alter table public.race_gold enable row level security;
alter table public.race_gold_prize enable row level security;
revoke all on public.race_gold from anon, authenticated;
revoke all on public.race_gold_prize from anon, authenticated;

-- Stand: gesammelte Nummern und wie viele goldene Autos noch frei sind
create or replace function public.race_gold_get()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  return jsonb_build_object(
    'got', coalesce((select jsonb_agg(n order by n) from public.race_gold where user_id = v_me), '[]'::jsonb),
    'cars_left', greatest(0, 10 - (select count(*) from public.car_owned where car_id = 'zweigold')));
end;
$$;

-- Einsammeln (höchstens 12 auf einmal). Liefert Gesamtzahl und, falls ein Ziel erreicht wurde, die Belohnung.
create or replace function public.race_gold_take(p_ids integer[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); v_n integer; v_goal integer; v_prize bigint; v_coins bigint := 0; v_bal bigint; v_car boolean := false; v_new integer := 0;
begin
  perform public._feature_guard('cars');
  if p_ids is null or cardinality(p_ids) not between 1 and 12 then raise exception 'Ungültige Münzen.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('gold:' || v_me::text));
  -- nicht schneller, als man laufen oder fliegen kann
  if (select count(*) from public.race_gold where user_id = v_me and at > now() - interval '1 minute') > 60 then raise exception 'Zu schnell.' using errcode = '55000'; end if;
  insert into public.race_gold (user_id, n) select v_me, x from unnest(p_ids) as x where x between 0 and 199 on conflict do nothing;
  select count(*) into v_n from public.race_gold where user_id = v_me;
  foreach v_goal in array array[50, 100, 200] loop
    continue when v_n < v_goal;
    insert into public.race_gold_prize (user_id, goal) values (v_me, v_goal) on conflict do nothing;
    if not found then continue; end if;
    v_new := v_goal; v_prize := case v_goal when 50 then 500 when 100 then 1000 else 3000 end;
    v_coins := v_coins + v_prize; v_bal := public._grant_koins(v_me, v_prize, 'race_atm', 'gold:' || v_goal);
    if v_goal = 200 then
      insert into public.user_items (user_id, item_id) values (v_me, 'tag_u200') on conflict do nothing;
      perform pg_advisory_xact_lock(hashtext('gold:car'));
      if (select count(*) from public.car_owned where car_id = 'zweigold') < 10 then
        insert into public.car_owned (user_id, car_id, paid) values (v_me, 'zweigold', 0) on conflict do nothing;
        v_car := true;
      end if;
    end if;
  end loop;
  return jsonb_build_object('n', v_n, 'goal', v_new, 'coins', v_coins, 'koins', v_bal, 'car', v_car);
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('race_bank_pay', 'race_loot_pay', '_race_loot_rule', 'race_gold_get', 'race_gold_take') loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    if r.proname <> '_race_loot_rule' then execute format('grant execute on function %s to authenticated', r.sig); end if;
  end loop;
end $$;
