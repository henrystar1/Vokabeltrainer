-- ============================================================================
-- 0141: Update 218. Wiederholbar. Nach 0138 ausführen.
--  * race_loot_pay() kennt jetzt auch das Stadtmuseum: 100 bis 2000 Coins je nach Beute,
--    höchstens alle 12 Minuten und 5-mal am Tag. Alles andere bleibt gleich.
-- ============================================================================
create or replace function public._race_loot_rule(p_kind text, out v_min integer, out v_max integer, out v_wait interval, out v_day integer)
language sql immutable as $$
  select r.a, r.b, r.w, r.d from (values
    ('konvoi', 250, 500, interval '6 minutes', 20),
    ('hehler', 100, 600, interval '45 seconds', 15),
    ('casino', 100, 3000, interval '15 minutes', 4),
    ('museum', 100, 2000, interval '12 minutes', 5)
  ) as r(k, a, b, w, d) where r.k = p_kind;
$$;
