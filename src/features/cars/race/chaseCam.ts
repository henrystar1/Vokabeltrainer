import { city, tunnelClamp, tunnelD } from './city'
import { PARK, inParkXZ, parkSurfaces } from './parkhaus'

/** Verfolgerkamera der Stadt: weicht Häusern aus, statt aufs Dach zu springen, und bleibt in Tunnel und Parkhaus hinter dem Auto. */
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
/** Übergang zwischen freier Kamera (0) und Röhren-Kamera (1) */
export const easeTube = (k: number, on: boolean, dt: number): number => Math.max(0, Math.min(1, k + (on ? 1 : -1) * dt * 1.7))
/** Ist man mit dem Auto in einer Röhre oder unter dem Dach des Parkhauses? */
export const enclosed = (c: { x: number; z: number; y?: number; lvl?: number }): boolean => (c.lvl ?? 0) === -1 || ((c.lvl ?? 0) === 0 && inParkXZ(c.x, c.z) && (c.y ?? 0) < PARK.floorH * PARK.floors - 0.8)
/** Kameraplatz in Röhre oder Parkhaus: nah hinter dem Auto, zwischen den Wänden und unter der Decke. `y` = gezeichnete Höhe des Autos. */
export function tubeCam(c: { x: number; z: number }, y: number, h: number): P3 {
  let x = c.x - Math.sin(h) * 6.2, z = c.z - Math.cos(h) * 6.2
  if (inParkXZ(c.x, c.z)) {
    x = Math.max(PARK.x0 + 0.8, Math.min(PARK.x1 - 0.8, x)); z = Math.max(Math.abs(y) < 1.5 ? -1e9 : PARK.z0 + 0.8, // unten ist die Südseite offen (Einfahrt)
       Math.min(PARK.z1 - 0.8, z))
    let ceil = Infinity, floor = -Infinity; for (const [px, pz] of [[c.x, c.z], [x, z]]) for (const s of parkSurfaces(px, pz)) if (s > y + 1.4) ceil = Math.min(ceil, s)
    for (const s of parkSurfaces(x, z)) if (s <= y + 1.4) floor = Math.max(floor, s)
    return { x, y: Math.max(floor + 0.8, Math.min(y + 2.3, ceil - 0.5)), z }
  }
  const q = tunnelClamp(x, z); if (q) { x = q.x; z = q.z }
  return { x, y: Math.max(y + 2.2, -tunnelD(x, z) + 1.4), z }
}
