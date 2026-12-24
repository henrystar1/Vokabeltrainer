import { customGround, customOn } from './customData'
import { CITY } from './city'
import { WORLD_SOUTH } from './school'
import { bumpH, pruneBumps } from './skislope'
import { rollH } from './terrain'

/** Gelände hinter der Stadt: Außenbereich nördlich der Stadtmauer (Tor in der Mitte) mit drei Bergen und Straßen darüber. */
export const OUT = { x0: -1400, x1: 3400, z0: CITY.half, z1: 2500 }
/** Halbe Breite der Toröffnung in der Stadtmauer (Nordseite, Straße x = 0). */
export const GATE = 14
/** Rennstrecke rund um die Stadt: Quadrat mit Mittellinie |x|,|z| = RING.h, abgerundete Ecken, Breite ±RING.w. */
export const RING = { h: 800, w: 15, r: 70 }
/** Geschlossene Mittellinie der Rennstrecke (Start/Ziel bei (0, -h), Fahrtrichtung gegen den Uhrzeigersinn von oben gesehen). */
export function ringPath(step = 12): Pt[] {
  const { h, r } = RING, c = h - r, pts: Pt[] = []
  const side = (a: Pt, b: Pt) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 0; i < n; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]) }
  const arc = (cx: number, cz: number, a0: number) => { const n = 8; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * (Math.PI / 2); pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]) } }
  side([-c, -h], [c, -h]); arc(c, -c, -Math.PI / 2)
  side([h, -c], [h, c]); arc(c, c, 0)
  side([c, h], [-c, h]); arc(-c, c, Math.PI / 2)
  side([-h, c], [-h, -c]); arc(-c, -c, Math.PI)
  pts.push(pts[0])
  return pts
}
/** Eckpunkte der Rennstrecke (für die Bot-Navigation um die Stadtmauer). */
export const RING_CORNERS: ReadonlyArray<Pt> = [[RING.h, RING.h], [-RING.h, RING.h], [-RING.h, -RING.h], [RING.h, -RING.h]]
/** Gesamte Spielwelt (für die Karte): Stadt plus Außenbereich. */
export const WORLD = { x0: -1400, x1: 1700, z0: WORLD_SOUTH, z1: OUT.z1 }

export type Pt = [number, number]
export interface Mountain { x: number; z: number; R: number; H: number; a0: number; dir: 1 | -1; turns: number }
/** Winkel a: Punkt = (x + r·sin a, z + r·cos a). Die Serpentine beginnt am Fuß auf der Seite der Hauptstraße. */
export const MOUNTAINS: ReadonlyArray<Mountain> = [
  { x: -480, z: 1250, R: 330, H: 190, a0: Math.PI / 2, dir: -1, turns: 3.0 },
  { x: 480, z: 1250, R: 330, H: 230, a0: -Math.PI / 2, dir: 1, turns: 3.75 },
  { x: 0, z: 1750, R: 330, H: 400, a0: Math.PI, dir: 1, turns: 6.6 },
]
const sm = (t: number) => t * t * (3 - 2 * t)
/** Grundform des Geländes (ohne Schanzen und Buckel): die Stadt ist eben, ringsum sanfte Hügel (terrain.ts), dazu die drei Berge (glatte Kuppen, oben fast flach). */
export function baseHillH(x: number, z: number): number {
  let h = rollH(x, z)
  if (z < OUT.z0) return h
  for (const m of MOUNTAINS) {
    const r = Math.hypot(x - m.x, z - m.z)
    if (r < m.R) h = Math.max(h, roadCut(m, x - m.x, z - m.z, r, m.H * sm(1 - r / m.R)))
  }
  return h
}
/** Straßenterrasse: die Serpentine läuft quer zum Hang, deshalb wird das Gelände auf ihrer Breite auf Höhe der Mittellinie eingeebnet (Böschung davor/dahinter), die Straße liegt also eben und nicht schräg. */
const ROAD_HALF = 9, ROAD_BLEND = 16
function roadCut(m: Mountain, dx: number, dz: number, r: number, hTerrain: number): number {
  if (r > m.R * 0.97 + ROAD_HALF + ROAD_BLEND || r < m.R * 0.12 - ROAD_HALF) return hTerrain
  const u = ((Math.atan2(dx, dz) - m.a0) * m.dir) / (Math.PI * 2)
  let best = Infinity, rk = 0
  for (let k = Math.ceil(-u - 0.001); k <= Math.floor(m.turns - u + 0.001); k++) {
    const t = Math.max(0, Math.min(1, (u + k) / m.turns)), rr = m.R * (0.96 - 0.84 * t), d = Math.abs(r - rr)
    if (d < best) { best = d; rk = rr }
  }
  // Abstand zweier Windungen: die Böschungen dürfen sich nicht überlappen (sonst Klippen); sehr eng gewickelte Straßen werden nur teilweise eingeebnet
  const gap = (0.84 * m.R) / m.turns, blend = Math.max(4, Math.min(ROAD_BLEND, gap / 2 - ROAD_HALF)), F = Math.min(1, gap / 80)
  if (best >= ROAD_HALF + blend) return hTerrain
  const w = (best <= ROAD_HALF ? 1 : 1 - sm((best - ROAD_HALF) / blend)) * F
  return hTerrain * (1 - w) + m.H * sm(1 - rk / m.R) * w
}
/** Höhe des Geländes bei (x, z) samt Schanzen und Buckeln auf Skipiste und Trail. */
export function hillH(x: number, z: number): number {
  const h = baseHillH(x, z) + bumpH(x, z)
  return customOn ? Math.max(h, customGround(x, z)) : h
}
/** Steigung (Höhe pro Meter) in Blickrichtung h. */
export function hillSlope(x: number, z: number, h: number): number {
  const d = 2.2
  return (hillH(x + Math.sin(h) * d, z + Math.cos(h) * d) - hillH(x - Math.sin(h) * d, z - Math.cos(h) * d)) / (2 * d)
}
/** Serpentinenstraße eines Berges von unten nach oben. */
export function spiral(m: Mountain, step = 6): Pt[] {
  const pts: Pt[] = []
  const rOf = (t: number) => m.R * (0.96 - 0.84 * t)
  const len = Math.PI * 2 * m.turns * m.R * 0.5
  const n = Math.ceil(len / step)
  for (let i = 0; i <= n; i++) { const t = i / n, a = m.a0 + m.dir * m.turns * Math.PI * 2 * t, r = rOf(t); pts.push([m.x + r * Math.sin(a), m.z + r * Math.cos(a)]) }
  return pts
}
/** Alle Straßen im Außenbereich: Hauptstraße vom Tor, Abzweige zu den Bergen und die Serpentinen. */
export function outRoads(): Pt[][] {
  const line = (a: Pt, b: Pt): Pt[] => { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Pt) }
  const roads: Pt[][] = [line([0, CITY.half], [0, 1750 - 0.96 * 330])]
  for (const m of MOUNTAINS) {
    const s = spiral(m)
    if (m.z === 1250) roads.push(line([0, 1250], s[0]))
    roads.push(s)
  }
  roads.push(ringPath())
  return roads
}
/** Liegt der Punkt im Außenbereich (hinter dem Tor/der Mauer)? */
export const inOutland = (x: number, z: number): boolean => z > OUT.z0 && z <= OUT.z1 && x >= OUT.x0 && x <= OUT.x1

// Schanzen/Buckel nie auf der Bergstraße des Skibergs
for (const m of MOUNTAINS) pruneBumps(spiral(m))
