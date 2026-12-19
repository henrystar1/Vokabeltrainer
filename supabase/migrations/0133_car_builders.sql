-- 0133: Der Admin kann Nutzern erlauben, eigene Autos zu bauen (hinzufügen, bearbeiten, löschen). Wiederholbar.
-- Bauer dürfen nur Autos ändern/löschen, die sie selbst angelegt haben. Admins dürfen weiterhin alles.
create table if not exists public.car_builders (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.car_builders enable row level security;
revoke all on public.car_builders from anon, authenticated;

alter table public.cars add column if not exists created_by uuid references auth.users(id) on delete set null;

create or replace function public._can_build_cars()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.car_builders where user_id = auth.uid());
$$;

create or replace function public.car_builder_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  perform public._og_check();
  return public._can_build_cars();
end;
$$;

create or replace function public.admin_car_builder_get(p_user uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return exists (select 1 from public.car_builders where user_id = p_user);
end;
$$;

create or replace function public.admin_car_builder_set(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Unbekannte Person.' using errcode = '22023'; end if;
  if coalesce(p_on, false) then
    insert into public.car_builders (user_id) values (p_user) on conflict do nothing;
  else
    delete from public.car_builders where user_id = p_user;
  end if;
end;
$$;

drop function if exists public.car_list();
create or replace function public.car_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'kind', c.kind, 'color', c.color, 'price', c.price, 'active', c.active, 'owned', o.user_id is not null, 'top_kmh', c.top_kmh, 'spec', c.spec, 'mine', c.created_by is not distinct from v_me and c.created_by is not null) order by c.price, c.sort)
    from public.cars c left join public.car_owned o on o.car_id = c.id and o.user_id = v_me
    where c.active or o.user_id is not null or c.created_by = v_me), '[]'::jsonb);
end;
$$;

drop function if exists public.admin_car_custom_save(text, text, bigint, integer, text, jsonb);
create or replace function public.admin_car_custom_save(p_id text, p_name text, p_price bigint, p_top integer, p_color text, p_spec jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_admin boolean := public.is_admin();
begin
  if not public._can_build_cars() then raise exception 'Du darfst keine Autos bauen.' using errcode = '42501'; end if;
  if p_id is null or p_id !~ '^[a-z0-9_]{2,26}$' then raise exception 'Ungültige ID (a–z, 0–9, _).' using errcode = '22023'; end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 40 then raise exception 'Ungültiger Name.' using errcode = '22023'; end if;
  if p_price is null or p_price < 0 or p_price > 1000000000 then raise exception 'Ungültiger Preis.' using errcode = '22023'; end if;
  if p_top is null or p_top < 50 or p_top > 400 then raise exception 'Tempo: 50 bis 400 km/h.' using errcode = '22023'; end if;
  if p_spec is null or jsonb_typeof(p_spec) <> 'object' or jsonb_typeof(p_spec -> 'parts') <> 'array' or jsonb_array_length(p_spec -> 'parts') not between 1 and 160 then raise exception 'Ungültiger Bauplan.' using errcode = '22023'; end if;
  if pg_column_size(p_spec) >= 60000 then raise exception 'Bauplan zu groß.' using errcode = '22023'; end if;
  if coalesce(p_color, '') !~ '^#[0-9a-fA-F]{6}$' then p_color := '#ef4444'; end if;
  insert into public.cars (id, name, kind, color, price, top_kmh, spec, sort, active, created_by)
  values (p_id, btrim(p_name), 'c_' || p_id, p_color, p_price, p_top, p_spec, 100, true, auth.uid())
  on conflict (id) do update set name = excluded.name, price = excluded.price, top_kmh = excluded.top_kmh, color = excluded.color, spec = excluded.spec, active = true
  where public.cars.kind = 'c_' || p_id and (v_admin or public.cars.created_by = auth.uid());
  if not found then raise exception 'Diese ID ist schon vergeben (festes Auto oder Auto einer anderen Person).' using errcode = '23505'; end if;
end;
$$;

create or replace function public.admin_car_delete(p_id text)
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  if not public._can_build_cars() then raise exception 'Du darfst keine Autos löschen.' using errcode = '42501'; end if;
  if not exists (select 1 from public.cars where id = p_id and kind = 'c_' || p_id) then
    raise exception 'Nur selbst gebaute Autos können gelöscht werden (feste Autos bitte auf inaktiv stellen).' using errcode = '22023';
  end if;
  if not public.is_admin() and not exists (select 1 from public.cars where id = p_id and created_by = auth.uid()) then
    raise exception 'Du kannst nur deine eigenen Autos löschen.' using errcode = '42501';
  end if;
  for r in select user_id, paid from public.car_owned where car_id = p_id loop
    if r.paid > 0 then perform public._grant_koins(r.user_id, least(r.paid, 1000000000)::integer, 'shop', 'car-deleted:' || p_id); end if;
    n := n + 1;
  end loop;
  delete from public.cars where id = p_id and kind = 'c_' || p_id;
  return n;
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('car_list', 'admin_car_custom_save', 'admin_car_delete', 'car_builder_ok', 'admin_car_builder_get', 'admin_car_builder_set', '_can_build_cars') loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
