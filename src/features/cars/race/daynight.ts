/** Tag-Nacht-Takt: 400 s Tag, 200 s Nacht (Nacht ist kürzer als der Tag), mit je ca. 16 s Übergang. Gemeinsame Uhr (UTC-Sekunden) für alle Spieler. */
export const CYCLE_SEC = 600
/** Sekunde im Zyklus, in der die Dämmerung beginnt (Nacht dauert von hier bis zum Zyklusende) */
export const DUSK_SEC = 400
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 0 = Tag, 1 = Nacht */
export function nightness(sec: number): number {
  const x = ((sec % CYCLE_SEC) + CYCLE_SEC) % CYCLE_SEC
  if (x < CYCLE_SEC / 2) return 1 - smooth(-8, 8, x)
  if (x < (DUSK_SEC + CYCLE_SEC) / 2) return smooth(-8, 8, x - DUSK_SEC)
  return 1 - smooth(-8, 8, x - CYCLE_SEC)
}
/** Sekunden, um die die Uhr vorgestellt wird, damit aus der Nacht der Morgen wird (Nacht wird übersprungen, wenn über die Hälfte schläft). */
export function dawnDelta(sec: number): number {
  const x = ((sec % CYCLE_SEC) + CYCLE_SEC) % CYCLE_SEC
  return (CYCLE_SEC + 8 - x) % CYCLE_SEC
}
