-- ============================================================================
-- 0144: Push-Mitteilungen in der Verwaltung einrichten und prüfen (Update 262). Wiederholbar. Nach 0026 ausführen.
--  * Adresse und PUSH_SECRET trägt der Admin in der App ein, den öffentlichen Schlüssel meldet die Edge Function selbst.
--  * Das Protokoll merkt sich die Anfrage und zeigt, was die Edge Function geantwortet hat.
--  * Geräte ansehen, testen und entfernen. Nach einem Schlüsselwechsel werden alte Anmeldungen gelöscht; die Geräte melden sich selbst neu an.
-- ============================================================================
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net bitte unter Database → Extensions einschalten: %', sqlerrm; end $$;

alter table public.push_log add column if not exists req bigint;

-- Anfrage an die Edge Function; gibt die Nummer der Anfrage zurück
create or replace function public._push_post(p_body jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_req bigint;
begin
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 10000)' into v_req
    using public._push_cfg('url'), p_body, jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', public._push_cfg('secret'));
  return v_req;
end;
$$;

-- Antwort zu einer Anfrage (pg_net hebt sie einige Stunden auf), sonst null
create or replace function public._push_antwort(p_req bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if p_req is null then return null; end if;
  execute 'select jsonb_build_object(''code'', status_code, ''text'', left(content, 600), ''fehler'', case when timed_out then ''Zeit abgelaufen'' else error_msg end) from net._http_response where id = $1' into v using p_req;
  return v;
exception when others then
  return null;
end;
$$;

create or replace function public._push_send(p_user uuid, p_title text, p_body text, p_url text default '/', p_tag text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_log bigint; v_req bigint;
begin
  if p_user is null or public._push_cfg('url') is null or public._push_cfg('secret') is null then return false; end if;
  if not exists (select 1 from public.push_subscriptions where user_id = p_user) then return false; end if;
  insert into public.push_log (user_id, title, body, url, status)
  values (p_user, left(p_title, 80), left(p_body, 200), left(coalesce(p_url, '/'), 200), 'queued') returning id into v_log;
  delete from public.push_log where created_at < now() - interval '7 days' and id % 20 = v_log % 20;
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    update public.push_log set status = 'kein pg_net' where id = v_log; return false;
  end if;
  begin
    v_req := public._push_post(jsonb_build_object('user_id', p_user, 'title', left(p_title, 80), 'body', left(p_body, 200), 'url', coalesce(p_url, '/'), 'tag', p_tag));
    update public.push_log set status = 'gesendet', req = v_req where id = v_log;
    return true;
  exception when others then
    update public.push_log set status = left('Fehler: ' || sqlerrm, 120) where id = v_log; return false;
  end;
end;
$$;

-- Kennt der Server dieses Gerät (für diese Person)?
create or replace function public.push_known(p_endpoint text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.push_subscriptions where user_id = (select auth.uid()) and endpoint = p_endpoint);
$$;

create or replace function public.admin_push_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'url', public._push_cfg('url') is not null, 'public_key', public._push_cfg('public_key') is not null, 'secret', public._push_cfg('secret') is not null,
    'adresse', public._push_cfg('url'),
    'pg_net', to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null,
    'devices', (select count(*) from public.push_subscriptions), 'users', (select count(distinct user_id) from public.push_subscriptions),
    'geraete', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'user_id', s.user_id, 'name', p.display_name, 'ua', s.user_agent, 'seit', s.created_at, 'ok', s.last_ok_at) order by p.display_name, s.created_at)
                           from (select * from public.push_subscriptions order by created_at desc limit 300) s left join public.profiles p on p.id = s.user_id), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('title', l.title, 'status', l.status, 'created_at', l.created_at, 'name', (select display_name from public.profiles where id = l.user_id), 'antwort', public._push_antwort(l.req)) order by l.id desc)
                       from (select * from public.push_log order by id desc limit 15) l), '[]'::jsonb));
end;
$$;

-- Adresse der Edge Function und PUSH_SECRET speichern (leeres Secret = das alte behalten)
create or replace function public.admin_push_save(p_url text, p_secret text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if btrim(coalesce(p_url, '')) !~ '^https://[A-Za-z0-9.-]+/functions/v1/push$' then raise exception 'Die Adresse muss auf /functions/v1/push enden.' using errcode = '22023'; end if;
  insert into public.push_config (key, value) values ('url', btrim(p_url)) on conflict (key) do update set value = excluded.value;
  if btrim(coalesce(p_secret, '')) <> '' then
    if char_length(btrim(p_secret)) < 20 then raise exception 'PUSH_SECRET ist zu kurz (mindestens 20 Zeichen).' using errcode = '22023'; end if;
    insert into public.push_config (key, value) values ('secret', btrim(p_secret)) on conflict (key) do update set value = excluded.value;
  end if;
end;
$$;

-- Prüfung starten: fragt die Edge Function, ob alles da ist. Die Antwort holt admin_push_answer.
create or replace function public.admin_push_check()
returns bigint language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if public._push_cfg('url') is null or public._push_cfg('secret') is null then raise exception 'Adresse oder PUSH_SECRET fehlt.' using errcode = '22023'; end if;
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then raise exception 'Die Erweiterung pg_net ist aus.' using errcode = '22023'; end if;
  return public._push_post('{"check": true}'::jsonb);
end;
$$;

-- Antwort abholen (null = noch keine). Hat alles geklappt, wird der öffentliche Schlüssel übernommen.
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

create or replace function public.admin_push_test(p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  return public._push_send(p_user, 'Test-Nachricht', 'Wenn du das siehst, funktionieren Mitteilungen auf diesem Gerät.', '/', 'test');
end;
$$;

create or replace function public.admin_push_remove(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  delete from public.push_subscriptions where id = p_id;
end;
$$;

grant select, delete, update on public.push_subscriptions to service_role;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('_push_post', '_push_antwort', '_push_send', 'push_known', 'admin_push_overview', 'admin_push_save', 'admin_push_check', 'admin_push_answer', 'admin_push_test', 'admin_push_remove')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    if left(r.proname, 1) <> '_' then execute format('grant execute on function %s to authenticated', r.sig); end if;
  end loop;
end;
$$;
