import { city } from './city'
import { PARK, inParkXZ } from './parkhaus'

/** Verfolgerkamera der Stadt: weicht Häusern aus, statt aufs Dach zu springen. */
type P3 = { x: number; y: number; z: number }
/** Steckt der Punkt in einem Haus? Durchfahrten (`lo`) sind darunter frei. */
export function inHouse(x: number, y: number, z: number, m = 0.35): boolean {
  for (const b of near(x, z)) if (y < b.h + 0.3 && (b.lo === undefined || y > b.lo - 0.3) && Math.abs(x - b.x) < b.w / 2 + m && Math.abs(z - b.z) < b.d / 2 + m) return true
  return false
}
const CELL = 40, index = new Map<number, ReturnType<typeof city>['buildings']>(); let built = false
const key = (i: number, j: number) => (i + 512) * 1024 + j + 512
function near(x: number, z: number): ReturnType<typeof city>['buildings'] {
  if (!built) { built = true; for (const b of city().buildings) for (let i = Math.floor((b.x - b.w / 2 - 1) / CELL); i <= Math.floor((b.x + b.w / 2 + 1) / CELL); i++) for (let j = Math.floor((b.z - b.d / 2 - 1) / CELL); j <= Math.floor((b.z + b.d / 2 + 1) / CELL); j++) { const k = key(i, j), l = index.get(k); if (l) l.push(b); else index.set(k, [b]) } }
  return index.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []
}
/** Wie weit (0–1) kann die Kamera vom Auto `a` zur Wunschstelle `b` zurück, ohne in ein Haus zu geraten? Steht das Auto selbst in einem Haus, wird nicht gekürzt. */
export function freeBack(a: P3, b: P3): number {
  if (inHouse(a.x, a.y, a.z, 0)) return 1
  const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.4))
  for (let i = 1; i <= n; i++) { const t = i / n; if (inHouse(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)) return Math.max(Math.min(1, 2.4 / d), (i - 1) / n) }
  return 1
}
/** Kürzung über die Zeit: sofort heran, langsam wieder zurück (kein Pumpen) */
export const easeBack = (now: number, want: number, dt: number): number => (want < now ? now + (want - now) * Math.min(1, dt * 15) : Math.min(want, now + dt * 0.9))
/** Ist man mit dem Auto in einer Röhre oder unter dem Dach des Parkhauses? */
export const enclosed = (c: { x: number; z: number; y?: number; lvl?: number }): boolean => (c.lvl ?? 0) === -1 || ((c.lvl ?? 0) === 0 && inParkXZ(c.x, c.z) && (c.y ?? 0) < PARK.floorH * PARK.floors - 0.8)
/** Höchste Kamerahöhe vor und unter einer Brücke (Fahrbahn auf Höhe `deck`): `gap` = Meter bis zur Kante (≤ 0 = darunter). Sinkt über 40 m weich ab, damit das Bild nicht springt; 99 = frei. */
export function duckUnder(gap: number, deck: number): number {
  if (deck <= 3 || gap >= 40) return 99
  const t = Math.max(0, gap) / 40; return deck - 1.6 + t * t * 5
}
