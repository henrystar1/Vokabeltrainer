-- ============================================================================
-- 0122: Mehr Geld pro Spieler. Das Guthaben besteht aus zwei Zahlen:
--         Gesamt = blocks × 4,5 Billiarden + balance
--       `balance` bleibt immer unter 9 Billiarden (alle bisherigen Funktionen rechnen unverändert damit);
--       läuft es darüber, wandern volle 4,5-Billiarden-Blöcke nach `blocks` (und kommen beim Ausgeben zurück).
--       Bei Reichen bleibt `balance` dabei immer zwischen 4,5 und 9 Billiarden. Obergrenze: 10^9 Blöcke.
-- Wiederholbar. Nach 0121 ausführen.
-- ============================================================================

alter table public.koin_wallets add column if not exists blocks bigint not null default 0 check (blocks >= 0);

create or replace function public._grant_koins(p_user uuid, p_amount bigint, p_reason text, p_ref text default null)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  c_unit constant bigint := 4500000000000000;
  c_blocks_max constant bigint := 1000000000;
  v_bal bigint;
  v_blk bigint;
  v_total numeric;
  v_amount bigint := p_amount;
  v_strict boolean := p_reason in ('admin', 'pay_in', 'print_refund', 'plus_refund');
begin
  if p_amount = 0 then
    return coalesce((select balance from public.koin_wallets where user_id = p_user), 0);
  end if;
  -- Gesperrte Personen dürfen nur noch für Gambling und Spiele zahlen.
  if p_amount < 0 and p_reason not in ('gambling_bet', 'game_fee', 'admin')
     and exists (select 1 from public.profiles where id = p_user and coins_locked_at is not null) then
    raise exception 'Dein Guthaben ist vom Admin gesperrt. Du kannst nur noch spielen und gamblen.' using errcode = '55000';
  end if;
  insert into public.koin_wallets (user_id) values (p_user) on conflict do nothing;

  if v_amount > 0 and not v_strict then
    -- Plus-Bonus (nicht bei Gambling-Gewinnen)
    if p_reason <> 'gambling_win' and public._plus_active(p_user) then
      v_amount := least(round(v_amount::numeric * greatest(public._pls('plus_coin_mult'), 1)), 9000000000000000)::bigint;
    end if;
  end if;

  select balance, blocks into v_bal, v_blk from public.koin_wallets where user_id = p_user for update;
  v_total := v_blk::numeric * c_unit + v_bal + v_amount;
  if v_total < 0 then
    raise exception 'Nicht genug Coins.' using errcode = '23514';
  end if;
  if v_total >= 2 * c_unit then
    v_blk := floor(v_total / c_unit)::bigint - 1;
    if v_blk > c_blocks_max then
      raise exception 'Das Guthaben hat sein Maximum erreicht.' using errcode = '22023';
    end if;
    v_bal := (v_total - v_blk::numeric * c_unit)::bigint;
  else
    v_blk := 0;
    v_bal := v_total::bigint;
  end if;
  update public.koin_wallets set balance = v_bal, blocks = v_blk where user_id = p_user;
  insert into public.koin_ledger (user_id, amount, reason, ref) values (p_user, v_amount, p_reason, p_ref);
  return v_bal;
end;
$$;

-- Beide Zahlen fürs Frontend (die Anzeige setzt sie zusammen)
create or replace function public.get_wallet_full()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when public.is_blocked() then jsonb_build_object('balance', 0, 'blocks', 0)
              else coalesce((select jsonb_build_object('balance', balance, 'blocks', blocks) from public.koin_wallets where user_id = (select auth.uid())),
                            jsonb_build_object('balance', 0, 'blocks', 0)) end;
$$;

-- Rangliste nach Gesamtvermögen; zusätzlich `blocks`, damit die Anzeige das Gesamt bilden kann
drop function if exists public.get_coin_leaderboard();
create or replace function public.get_coin_leaderboard()
returns table (rank integer, user_id uuid, display_name text, avatar_id text, color_id text, effect_id text, role text,
               tag_id text, theme_id text, koins bigint, blocks bigint)
language sql
stable
security definer
set search_path = public
as $$
  select (row_number() over (order by (w.blocks::numeric * 4500000000000000 + w.balance) desc, p.display_name))::integer,
         p.id, p.display_name, p.avatar_id, p.color_id, p.effect_id,
         case when p.tags_hidden then 'user' else p.role end,
         case when p.tags_hidden then null else p.tag_id end,
         p.theme_id, w.balance, w.blocks
    from public.koin_wallets w
    join public.profiles p on p.id = w.user_id
   where (select auth.uid()) is not null and not public.is_blocked() and not p.blocked and w.balance > 0
   order by (w.blocks::numeric * 4500000000000000 + w.balance) desc, p.display_name
   limit 50;
$$;

create or replace function public.get_my_coin_rank()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select (select count(*) + 1
            from public.koin_wallets w join public.profiles p on p.id = w.user_id
           where not p.blocked
             and (w.blocks::numeric * 4500000000000000 + w.balance) >
                 coalesce((select blocks::numeric * 4500000000000000 + balance from public.koin_wallets where user_id = (select auth.uid())), 0))::integer;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('get_wallet_full', 'get_coin_leaderboard', 'get_my_coin_rank') loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;

-- Admin darf auf einmal mehr überweisen/buchen: bis 4,5 Billiarden (vorher 1 Billiarde)
do $$
declare r record; v_def text; v_new text;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_grant_koins', 'post_chat') loop
    v_def := pg_get_functiondef(r.oid);
    v_new := replace(replace(replace(v_def, '1000000000000000', '4500000000000000'), '1.000.000.000.000.000', '4.500.000.000.000.000'), '1000000000000000', '4500000000000000');
    if v_new <> v_def then execute v_new; end if;
  end loop;
end $$;
