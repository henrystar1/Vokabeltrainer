-- ============================================================================
-- 0145: Push ohne Eintragen von PUSH_SECRET (Update 264). Wiederholbar. Nach 0144 ausführen.
--  * Die Datenbank denkt sich das Kennwort selbst aus, die Edge Function liest es dort nach. Niemand muss es sehen oder eintragen.
--  * Behebt „DELETE requires a WHERE clause“ beim Prüfen.
-- ============================================================================
insert into public.push_config (key, value)
select 'secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
 where not exists (select 1 from public.push_config where key = 'secret' and btrim(value) <> '')
on conflict (key) do update set value = excluded.value;

grant select on public.push_config to service_role;
grant select, delete, update on public.push_subscriptions to service_role;

-- Adresse merken und die Edge Function fragen, ob alles da ist. Die Antwort holt admin_push_answer.
create or replace function public.admin_push_start(p_url text)
returns bigint language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if btrim(coalesce(p_url, '')) !~ '^https://[A-Za-z0-9.-]+/functions/v1/push$' then raise exception 'Die Adresse der Function stimmt nicht.' using errcode = '22023'; end if;
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then raise exception 'Die Erweiterung pg_net ist aus.' using errcode = '22023'; end if;
  insert into public.push_config (key, value) values ('url', btrim(p_url)) on conflict (key) do update set value = excluded.value;
  return public._push_post('{"check": true}'::jsonb);
end;
$$;

create or replace function public.admin_push_answer(p_req bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb; v_body jsonb; v_key text; v_alt text := public._push_cfg('public_key');
begin
  perform public._require_admin();
  v := public._push_antwort(p_req);
  if v is null then return null; end if;
  begin v_body := (v->>'text')::jsonb; exception when others then v_body := null; end;
  v_key := v_body->>'public_key';
  if v->>'code' = '200' and v_body->>'ok' = 'true' and v_key ~ '^[A-Za-z0-9_-]{80,100}=*$' and v_key is distinct from v_alt then
    insert into public.push_config (key, value) values ('public_key', v_key) on conflict (key) do update set value = excluded.value;
    -- Anmeldungen mit dem alten Schlüssel sind wertlos
    delete from public.push_subscriptions where id is not null;
    v := v || '{"neu": true}'::jsonb;
  end if;
  return v;
end;
$$;

revoke all on function public.admin_push_start(text) from public, anon, authenticated;
grant execute on function public.admin_push_start(text) to authenticated;
revoke all on function public.admin_push_answer(bigint) from public, anon, authenticated;
grant execute on function public.admin_push_answer(bigint) to authenticated;
-- Woran die App erkennt, dass dieses SQL gelaufen ist
create or replace function public.push_stand() returns int language sql immutable set search_path = public as $$ select 2 $$;
revoke all on function public.push_stand() from public, anon;
grant execute on function public.push_stand() to authenticated;
-- damit die App die neuen Funktionen sofort findet
notify pgrst, 'reload schema';
