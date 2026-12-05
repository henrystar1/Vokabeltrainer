-- 0129: Admin kann eigene Autos (kind 'c_…') löschen. Besitzer bekommen den bezahlten Preis zurück. Wiederholbar.
create or replace function public.admin_car_delete(p_id text)
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  perform public._require_admin();
  if not exists (select 1 from public.cars where id = p_id and kind = 'c_' || p_id) then
    raise exception 'Nur selbst gebaute Autos können gelöscht werden (feste Autos bitte auf inaktiv stellen).' using errcode = '22023';
  end if;
  for r in select user_id, paid from public.car_owned where car_id = p_id loop
    if r.paid > 0 then perform public._grant_koins(r.user_id, least(r.paid, 1000000000)::integer, 'shop', 'car-deleted:' || p_id); end if;
    n := n + 1;
  end loop;
  delete from public.cars where id = p_id and kind = 'c_' || p_id; -- Besitz und Upgrades fallen per Cascade weg
  return n;
end;
$$;
revoke all on function public.admin_car_delete(text) from public, anon, authenticated;
grant execute on function public.admin_car_delete(text) to authenticated;
