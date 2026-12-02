-- 0127: Hausbesitzer auf der Minimap: race_houses_public liefert zusätzlich Besitzer-Kennung und Anzeigenamen.
create or replace function public.race_houses_public()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('cars');
  return coalesce((select jsonb_agg(jsonb_build_object('bld', h.bld, 'furniture', h.furniture, 'wall', h.wall, 'style', h.style, 'owner_id', h.user_id, 'owner', coalesce(p.display_name, '?')))
                     from public.race_houses h left join public.profiles p on p.id = h.user_id where h.user_id <> v_me), '[]'::jsonb);
end;
$$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'race_houses_public' loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
