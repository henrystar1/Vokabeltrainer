/** Scharfschütze im Hubschrauber (ab 5 Sternen): zielt sichtbar mit Laser, schießt dann genau. Bewegung und Häuser schützen. */
export interface Sniper { /** 0–1: wie weit gezielt */ aim: number; /** Nachladen (s) */ cd: number; /** letzte ruhige Sekunde vor dem Schuss */ lock: number }
export const SNIPE = { from: 5, two: 8, ring: 58, range: 170, /** Zielen (s) */ aimS: 2.6, lockS: 0.3, cd: 4.2, /** Ein Treffer reicht, zu Fuß und durch die Scheibe */ foot: 9999, /** Schaden an gepanzerten Fahrzeugen */ armor: 15 }
export function stepSniper(s: Sniper, sees: boolean, dt: number): 'schuss' | null {
  s.cd -= dt
  if (!sees || s.cd > 0) { s.aim = Math.max(0, s.aim - dt * 0.8); s.lock = 0; return null }
  s.aim = Math.min(1, s.aim + dt / SNIPE.aimS); if (s.aim < 1) return null
  s.lock += dt; if (s.lock < SNIPE.lockS) return null
  s.aim = 0; s.lock = 0; s.cd = SNIPE.cd; return 'schuss'
}
/** Trefferchance nach Tempo (m/s) */
export const sniperHit = (v: number, foot: boolean, jump = false): number => (foot ? (jump ? 0.35 : v > 5.8 ? 0.55 : v > 1 ? 0.75 : 0.95) : v > 38 ? 0.12 : v > 22 ? 0.32 : v > 8 ? 0.6 : 0.92)
