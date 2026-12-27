-- ============================================================================
-- 0140: Waffenladen – Jagdgewehr und schweres Scharfschützengewehr (Update 216). Wiederholbar. Nach 0136 ausführen (ersetzt auch 0134 und 0136).
-- ============================================================================
create or replace function public.race_gear_buy(p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check(); v_price bigint; v_bal bigint;
begin
  perform public._feature_guard('cars');
  v_price := case p_item
    when 'vest' then 400 when 'helmet' then 300 when 'baton' then 250 when 'pistol' then 600
    when 'revolver' then 900 when 'smg' then 1400 when 'shotgun' then 1600 when 'rifle' then 2200 when 'sniper' then 2800
    when 'rocket' then 5000 when 'scout' then 1800 when 'heavy' then 6500
    else null end;
  if v_price is null then raise exception 'Unbekannter Artikel.' using errcode = '22023'; end if;
  if exists (select 1 from public.race_gear where user_id = v_me and item = p_item) then
    raise exception 'Das hast du schon.' using errcode = '22023';
  end if;
  if public.is_admin() then
    v_bal := coalesce((select balance from public.koin_wallets where user_id = v_me), 0);
  else
    v_bal := public._grant_koins(v_me, -v_price, 'shop', 'gear_' || p_item);
  end if;
  insert into public.race_gear (user_id, item) values (v_me, p_item);
  return jsonb_build_object('item', p_item, 'koins', v_bal);
end;
$$;
revoke all on function public.race_gear_buy(text) from public, anon;
grant execute on function public.race_gear_buy(text) to authenticated;
