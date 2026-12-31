-- ============================================================================
-- 0143: Update 260. Wiederholbar. Nach 0142 ausführen.
--  * Kristall 300: Belohnung für alle fünf Kristalle im Versteck. Nicht käuflich (active = false), gilt mit diesem SQL auf allen Geräten.
-- ============================================================================
insert into public.cars (id, name, kind, color, price, sort, active) values ('kristall300', 'Kristall 300', 'kristall', '#7c5cff', 100000, 300, false)
on conflict (id) do update set name = excluded.name, kind = excluded.kind;
update public.cars set top_kmh = 460, active = false where id = 'kristall300';

create or replace function public.kristall_auto()
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  insert into public.car_owned (user_id, car_id, paid) values (v_me, 'kristall300', 0) on conflict do nothing;
end;
$$;

revoke all on function public.kristall_auto() from public, anon, authenticated;
grant execute on function public.kristall_auto() to authenticated;
