-- ============================================================================
-- 0146: Auch Leute anrufen, die die Website gerade zu haben (Update 265). Wiederholbar. Nach 0145 ausführen.
--  * Der Anruf wird als Nachricht abgelegt, das löst die Mitteilung aufs Gerät aus. Der Text steht fest, niemand kann eigenen Text mitschicken.
--  * Gegen Nerven: höchstens 3 Anrufe je Stunde an dieselbe Person und 15 je Stunde insgesamt (Admins ohne Grenze).
-- ============================================================================
create or replace function public.ruf_anmelden(p_user uuid, p_nr text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := public._og_check();
begin
  perform public._feature_guard('chat');
  if p_nr !~ '^[0-9]{4,8}$' or p_user is null or p_user = v_me then raise exception 'Ungültiger Anruf.' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user and not p.blocked) then raise exception 'Diese Person gibt es nicht mehr.' using errcode = 'P0002'; end if;
  if not public.is_admin() then
    if (select count(*) from public.user_messages m where m.from_id = v_me and m.user_id = p_user and m.body like '📞%' and m.created_at > now() - interval '1 hour') >= 3 then raise exception 'Du hast diese Person gerade schon dreimal angerufen. Versuch es später noch einmal.' using errcode = '22023'; end if;
    if (select count(*) from public.user_messages m where m.from_id = v_me and m.body like '📞%' and m.created_at > now() - interval '1 hour') >= 15 then raise exception 'Zu viele Anrufe in einer Stunde. Mach kurz Pause.' using errcode = '22023'; end if;
  end if;
  insert into public.user_messages (user_id, from_id, body) values (p_user, v_me, '📞 Anruf (Anruf ' || p_nr || ')');
end;
$$;
create index if not exists user_messages_von_idx on public.user_messages (from_id, created_at desc);
revoke all on function public.ruf_anmelden(uuid, text) from public, anon, authenticated;
grant execute on function public.ruf_anmelden(uuid, text) to authenticated;
notify pgrst, 'reload schema';
