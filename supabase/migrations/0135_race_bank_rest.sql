-- ============================================================================
-- 0135: Bankraub (Update 189). Wiederholbar. Nach 0134 ausführen.
--  * Die Bank ruht nach einem Raub nur noch 2 Minuten (vorher 16 Minuten ab Beginn).
--    Während ein Raub läuft, ist sie höchstens 8 Minuten gesperrt; race_bank_end() (entkommen oder erwischt) startet die 2 Minuten.
--  * Die Beute (1000 Coins, geteilt) gibt es schon ab 40 Sekunden nach dem Start (vorher erst nach 350 Sekunden).
-- ============================================================================
create or replace function public.race_bank_claim()
returns integer language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); b public.race_bank;
begin
  perform public._feature_guard('cars');
  select * into b from public.race_bank where id = 1 for update;
  if b.next_at > now() then
    if b.heist_at is not null and b.heist_at > now() - interval '40 seconds' and cardinality(b.robbers) < 4 then
      if not (v_me = any(b.robbers)) then update public.race_bank set robbers = robbers || v_me where id = 1; end if;
      return cardinality(b.robbers) + case when v_me = any(b.robbers) then 0 else 1 end;
    end if;
    raise exception 'Die Bank ruht noch % Sekunden.', ceil(extract(epoch from b.next_at - now()))::integer using errcode = '55000';
  end if;
  update public.race_bank set heist_at = now(), next_at = now() + interval '8 minutes', robbers = array[v_me], paid = '{}' where id = 1;
  return 1;
end;
$$;

create or replace function public.race_bank_end()
returns integer language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); b public.race_bank;
begin
  select * into b from public.race_bank where id = 1 for update;
  if v_me = any(b.robbers) and b.next_at > now() + interval '2 minutes' then
    update public.race_bank set next_at = now() + interval '2 minutes' where id = 1;
    return 120;
  end if;
  return greatest(0, ceil(extract(epoch from b.next_at - now())))::integer;
end;
$$;

create or replace function public.race_bank_pay()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); b public.race_bank; v_amt bigint; v_bal bigint;
begin
  perform public._feature_guard('cars');
  select * into b from public.race_bank where id = 1 for update;
  if b.heist_at is null or not (v_me = any(b.robbers)) or v_me = any(b.paid) or now() - b.heist_at < interval '40 seconds' or now() - b.heist_at > interval '20 minutes' then
    return jsonb_build_object('coins', 0, 'koins', null);
  end if;
  v_amt := 1000 / greatest(1, cardinality(b.robbers));
  v_bal := public._grant_koins(v_me, v_amt, 'bank_heist', null);
  update public.race_bank set paid = paid || v_me where id = 1;
  return jsonb_build_object('coins', v_amt, 'koins', v_bal);
end;
$$;

revoke all on function public.race_bank_claim() from public, anon;
revoke all on function public.race_bank_end() from public, anon;
revoke all on function public.race_bank_pay() from public, anon;
grant execute on function public.race_bank_claim() to authenticated;
grant execute on function public.race_bank_end() to authenticated;
grant execute on function public.race_bank_pay() to authenticated;
