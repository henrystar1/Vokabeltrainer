-- 0124: Fahrradlädle. Vier Fahrrad-Bauarten (Hardtail, Rennrad, Gravel, Fully) in je fünf Farben als kaufbare Fahrzeuge. Wiederholbar.
-- Tempo kommt aus der Bauart (top_kmh bleibt leer), daher passt die Grenze 50..600 der Spalte nicht.

insert into public.cars (id, name, kind, color, price, sort) values
  ('bike_hardtail_rot', 'Hardtail Rot', 'hardtail', '#dc2626', 300, 100),
  ('bike_hardtail_blau', 'Hardtail Blau', 'hardtail', '#2563eb', 300, 101),
  ('bike_hardtail_gruen', 'Hardtail Grün', 'hardtail', '#16a34a', 300, 102),
  ('bike_hardtail_schwarz', 'Hardtail Schwarz', 'hardtail', '#1f2937', 300, 103),
  ('bike_hardtail_gelb', 'Hardtail Gelb', 'hardtail', '#facc15', 300, 104),
  ('bike_rennrad_rot', 'Rennrad Rot', 'rennrad', '#dc2626', 700, 110),
  ('bike_rennrad_blau', 'Rennrad Blau', 'rennrad', '#2563eb', 700, 111),
  ('bike_rennrad_gruen', 'Rennrad Grün', 'rennrad', '#16a34a', 700, 112),
  ('bike_rennrad_schwarz', 'Rennrad Schwarz', 'rennrad', '#1f2937', 700, 113),
  ('bike_rennrad_gelb', 'Rennrad Gelb', 'rennrad', '#facc15', 700, 114),
  ('bike_gravel_rot', 'Gravel Rot', 'gravel', '#dc2626', 500, 120),
  ('bike_gravel_blau', 'Gravel Blau', 'gravel', '#2563eb', 500, 121),
  ('bike_gravel_gruen', 'Gravel Grün', 'gravel', '#16a34a', 500, 122),
  ('bike_gravel_schwarz', 'Gravel Schwarz', 'gravel', '#1f2937', 500, 123),
  ('bike_gravel_gelb', 'Gravel Gelb', 'gravel', '#facc15', 500, 124),
  ('bike_fully_rot', 'Fully Rot', 'fully', '#dc2626', 1000, 130),
  ('bike_fully_blau', 'Fully Blau', 'fully', '#2563eb', 1000, 131),
  ('bike_fully_gruen', 'Fully Grün', 'fully', '#16a34a', 1000, 132),
  ('bike_fully_schwarz', 'Fully Schwarz', 'fully', '#1f2937', 1000, 133),
  ('bike_fully_gelb', 'Fully Gelb', 'fully', '#facc15', 1000, 134)
on conflict (id) do nothing;
