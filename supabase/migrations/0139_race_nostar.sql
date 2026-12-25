-- 0139: „Keine Sterne“ pro Nutzer. Der Admin schaltet es im Nutzer-Fenster ein; die Polizei verfolgt die Person dann nicht, Raubzüge und Beute bleiben gleich.
alter table public.race_roles add column if not exists nostar boolean not null default false;

create or replace function public.race_my_roles()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check(); r record;
begin
  perform public._feature_guard('cars');
  select ksk, iron, nostar into r from public.race_roles where user_id = v_me;
  return jsonb_build_object('ksk', coalesce(r.ksk, false), 'iron', coalesce(r.iron, false), 'nostar', coalesce(r.nostar, false));
end;
$$;

create or replace function public.admin_race_roles_get(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  perform public._require_admin();
  select ksk, iron, nostar into r from public.race_roles where user_id = p_user;
  return jsonb_build_object('ksk', coalesce(r.ksk, false), 'iron', coalesce(r.iron, false), 'nostar', coalesce(r.nostar, false));
end;
$$;

create or replace function public.admin_race_nostar_set(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Unbekannte Person.' using errcode = '22023'; end if;
  insert into public.race_roles (user_id, nostar) values (p_user, coalesce(p_on, false))
  on conflict (user_id) do update set nostar = excluded.nostar;
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('race_my_roles', 'admin_race_roles_get', 'admin_race_nostar_set') loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
