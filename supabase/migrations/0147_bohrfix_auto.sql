-- ============================================================================
-- 0147: Update 269. Wiederholbar. Nach 0146 ausführen.
--  * Bohrfix-Kombi: Belohnung für 100 überholte Autos auf der Autobahn. Nicht käuflich (active = false), gilt mit diesem SQL auf allen Geräten.
-- ============================================================================
insert into public.cars (id, name, kind, color, price, sort, active) values ('bohrfix', 'Bohrfix-Kombi', 'bohrfix', '#cf1019', 100000, 301, false)
on conflict (id) do update set name = excluded.name, kind = excluded.kind;
update public.cars set top_kmh = 360, active = false where id = 'bohrfix';

create or replace function public.bohrfix_auto()
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  insert into public.car_owned (user_id, car_id, paid) values (v_me, 'bohrfix', 0) on conflict do nothing;
end;
$$;

revoke all on function public.bohrfix_auto() from public, anon, authenticated;
grant execute on function public.bohrfix_auto() to authenticated;
