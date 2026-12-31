import { hillH } from './mountains'
/** Steigfähigkeit: Kraft plus Reifen und Antrieb. Werte sind Steigungen (0,3 = 30 %). Bergstraßen haben höchstens 13 %, die Felswände 60 % und mehr. */
const GRIP: Record<string, number> = {
  monstertruck: 0.34, tank: 0.5, quad: 0.45, crossbike: 0.42, buggy: 0.2, armycar: 0.2, suv: 0.14, pickup: 0.13, servicewagen: 0.08, swat: 0.12, rallye: 0.08, hardtail: 0.16, fully: 0.18, gravel: 0.08, rennrad: 0,
  bus: -0.06, firetruck: -0.02, lkw: -0.04, sportwagen: -0.04, gt: -0.05, hypercar: -0.08, rennwagen: -0.16, supercar: -0.06, roadster: -0.06, hyperbike: -0.1, sportbike: -0.04, ski: -0.15, heli: 9,
}
export const climbOf = (kind: string, acc: number): number => Math.max(0.08, 0.2 + acc * 0.006 + (GRIP[kind] ?? 0))
/** Gefälle des Geländes (Höhe je Meter in x und z) */
export function grade(x: number, z: number): { gx: number; gz: number; s: number } {
  const d = 2.2, gx = (hillH(x + d, z) - hillH(x - d, z)) / (2 * d), gz = (hillH(x, z + d) - hillH(x, z - d)) / (2 * d)
  return { gx, gz, s: Math.hypot(gx, gz) }
}
/** Zu steil: Schwung ist schnell weg, die Räder drehen durch, dann rutscht man zurück. `slope` = Steigung in Fahrzeugrichtung, `drive` = Antriebskraft (m/s²), die in diesem Schritt schon wirkte */
export function climbStep(v: number, slope: number, cap: number, drive: number, dt: number): number {
  const dir = Math.abs(v) > 0.05 ? Math.sign(v) : Math.sign(drive) || -Math.sign(slope), up = slope * dir, over = up - cap
  if (over <= 0) return v
  const push = drive * dir > 0 ? Math.abs(drive) * Math.min(1, over / 0.05) : 0
  const n = Math.abs(v) - (push + 9.8 * over + 3 + Math.abs(v) * Math.min(4, over * 9)) * dt
  return n > 0 ? dir * n : dir * Math.max(-3.5 * dt * 9.8 * up, n)
}
/** Quer am Steilhang findet man keinen Halt und rutscht hinunter (m/s in x und z) */
export function sideSlide(x: number, z: number, cap: number): { x: number; z: number } | null {
  const g = grade(x, z), hold = Math.max(0.55, cap + 0.18); if (g.s <= hold) return null
  const v = Math.min(9, (g.s - hold) * 16); return { x: (-g.gx / g.s) * v, z: (-g.gz / g.s) * v }
}
