import { customGround, customOn } from './customData'
import { CITY } from './city'
import { WORLD_SOUTH } from './school'
import { bumpH, pruneBumps } from './skislope'
import { inselH } from './insel'
import { krater, kraterTief } from './krater'
import { rollH } from './terrain'
import { landWege } from './landstrassen'
import { PEAKS, mountainRoad, peakH, type Mountain } from './peaks'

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
export type { Mountain } from './peaks'
export const MOUNTAINS = PEAKS
/** Grundform des Geländes (ohne Schanzen und Buckel): Stadt und sanfte Hügel (terrain.ts), dazu die drei Berge (peaks.ts). */
export function baseHillH(x: number, z: number): number {
  const h = x > 1700 && x < 2400 ? Math.max(rollH(x, z), inselH(x, z)) : rollH(x, z)
  return z < OUT.z0 ? h : Math.max(h, peakH(x, z))
}
/** Höhe des Geländes bei (x, z) samt Schanzen und Buckeln auf Skipiste und Trail. */
export function hillH(x: number, z: number): number {
  const h = baseHillH(x, z) + bumpH(x, z) - (krater.length ? kraterTief(x, z) : 0)
  return customOn ? Math.max(h, customGround(x, z)) : h
}
/** Wie schnell kommt man zu Fuß bergauf (Faktor 0–1)? `g` = Steigung in Laufrichtung, `steep` = größte Steigung an der Stelle. Wege und flache Hänge gehen normal, steile Hänge gar nicht. */
export function climbK(g: number, steep: number): number {
  if (g <= 0.22) return 1
  if (g >= 0.7 || steep > 1.1) return 0
  return 1 - 0.8 * ((g - 0.22) / 0.48)
}
/** Gefälle ohne Buckel: Richtung bergauf (Länge 1) und Steigung */
export function gradient(x: number, z: number): { x: number; z: number; g: number } {
  const d = 1.2, gx = (baseHillH(x + d, z) - baseHillH(x - d, z)) / (2 * d), gz = (baseHillH(x, z + d) - baseHillH(x, z - d)) / (2 * d), g = Math.hypot(gx, gz)
  return g < 1e-6 ? { x: 0, z: 0, g: 0 } : { x: gx / g, z: gz / g, g }
}
/** Steigung (Höhe pro Meter) in Blickrichtung h. */
export function hillSlope(x: number, z: number, h: number): number {
  const d = 2.2
  return (hillH(x + Math.sin(h) * d, z + Math.cos(h) * d) - hillH(x - Math.sin(h) * d, z - Math.cos(h) * d)) / (2 * d)
}
/** Bergstraße (Serpentinen mit Kehren) von unten nach oben. */
export const spiral = (m: Mountain): Pt[] => mountainRoad(MOUNTAINS.indexOf(m))
/** Alle Straßen im Außenbereich: Hauptstraße vom Tor, Abzweige zu den Bergen und die Serpentinen. */
export function outRoads(): Pt[][] {
  const line = (a: Pt, b: Pt): Pt[] => { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Pt) }
  const roads: Pt[][] = [line([0, CITY.half], [0, 1385])]
  for (const m of MOUNTAINS) {
    const s = spiral(m)
    roads.push(m.z === 1250 ? line([0, 1250], s[0]) : [...line([0, 1385], [150, 1425]), ...line([150, 1425], [300, 1540]), ...line([300, 1540], s[0])])
    roads.push(s)
  }
  roads.push(...landWege())
  roads.push(ringPath()) // immer zuletzt (outlandMesh.ts, gfx/lift.ts)
  return roads
}
/** Liegt der Punkt im Außenbereich (hinter dem Tor/der Mauer)? */
export const inOutland = (x: number, z: number): boolean => z > OUT.z0 && z <= OUT.z1 && x >= OUT.x0 && x <= OUT.x1

// Schanzen/Buckel nie auf der Bergstraße des Skibergs
for (const m of MOUNTAINS) pruneBumps(spiral(m))
