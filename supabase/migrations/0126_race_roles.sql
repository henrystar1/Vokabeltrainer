-- 0126: KSK und Iron Man dauerhaft pro Nutzer. Der Admin vergibt sie im Nutzer-Fenster (nicht mehr im Spiel); sie bleiben, bis der Admin sie nimmt.
create table if not exists public.race_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ksk boolean not null default false,
  iron boolean not null default false
);
alter table public.race_roles enable row level security;
revoke all on public.race_roles from anon, authenticated;

create or replace function public.race_my_roles()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check(); r record;
begin
  perform public._feature_guard('cars');
  select ksk, iron into r from public.race_roles where user_id = v_me;
  return jsonb_build_object('ksk', coalesce(r.ksk, false), 'iron', coalesce(r.iron, false));
end;
$$;

create or replace function public.admin_race_roles_get(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  perform public._require_admin();
  select ksk, iron into r from public.race_roles where user_id = p_user;
  return jsonb_build_object('ksk', coalesce(r.ksk, false), 'iron', coalesce(r.iron, false));
end;
$$;

create or replace function public.admin_race_roles_set(p_user uuid, p_ksk boolean, p_iron boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Unbekannte Person.' using errcode = '22023'; end if;
  insert into public.race_roles (user_id, ksk, iron) values (p_user, coalesce(p_ksk, false), coalesce(p_iron, false))
  on conflict (user_id) do update set ksk = excluded.ksk, iron = excluded.iron;
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('race_my_roles', 'admin_race_roles_get', 'admin_race_roles_set') loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
