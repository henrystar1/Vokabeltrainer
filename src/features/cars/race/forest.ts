import { BUNKER } from './bunker'
import { farmClear, farmPush } from './farm'
import { startplatzPush } from './space'
import { airportClear, airportPush } from './airport'
import { inBad } from './freibad'
import { skiClear } from './skiarea'
import { coastX } from './lake'
import { inSchoolArea } from './school'
import { PAD } from './space'
import { villaFrei } from './villa'
import { inHof } from './autohof'
import { mineFrei } from './mine'
import { grubeFrei } from './grube'
import { lukeFrei } from './keller'
import { huetteFrei } from './huette'
import { noise2 } from './terrain'
import { GR } from './grube'
import { burgFrei } from './bauwerk'
import { MOUNTAINS, OUT, RING, hillH, outRoads, type Pt } from './mountains'

/** Wald an und um die Berge: feste (deterministische) Baumpositionen, abseits der Straßen. */
export interface Tree { x: number; z: number; s: number }
/** Stammradius für die Kollision (Meter). */
export const TREE_R = 1.1

let cache: Tree[] | null = null
let grid: Map<string, Tree[]> | null = null
const CELL = 24

/** Straßenpunkte (alle 6 m) in einem groben Raster: schnelle Abfrage „ist eine Straße in der Nähe?“ */
function roadIndex(roads: Pt[][]): (x: number, z: number, lim: number) => boolean {
  const S = 24, m = new Map<number, number[]>(), key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096
  for (const r of roads) for (let i = 0; i < r.length - 1; i++) { const l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]), n = Math.max(1, Math.ceil(l / 6)); for (let k = 0; k < n; k++) { const x = r[i][0] + ((r[i + 1][0] - r[i][0]) * k) / n, z = r[i][1] + ((r[i + 1][1] - r[i][1]) * k) / n, q = key(Math.floor(x / S), Math.floor(z / S)), e = m.get(q); if (e) e.push(x, z); else m.set(q, [x, z]) } }
  return (x, z, lim) => { const a = Math.floor(x / S), b = Math.floor(z / S), d2 = (lim + 1) ** 2; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const e = m.get(key(i, j)); if (e) for (let k = 0; k < e.length; k += 2) if ((e[k] - x) ** 2 + (e[k + 1] - z) ** 2 < d2) return true } return false }
}

/** Am Steilhang über der Erzgrube ragen tiefe Äste in den Berg: Diese Bäume würden unten durch die Decke schauen */
export const durchDecke = (t: Tree): boolean => {
  if (t.x < GR.x0 - 4 || t.x > GR.x0 + GR.nx * GR.c + 4 || Math.abs(t.z - GR.z) > (GR.nz * GR.c) / 2 + 4) return false
  const y = hillH(t.x, t.z) + 0.5 * t.s; for (let a = 0; a < 6.28; a += 0.52) for (const r of [1.8, 3.4]) if (hillH(t.x + Math.sin(a) * r * t.s, t.z + Math.cos(a) * r * t.s) - y > 1) return true
  return false
}
export function trees(): Tree[] {
  if (cache) return cache
  let seed = 90210
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const near = roadIndex(outRoads())
  const out: Tree[] = []
  for (const m of MOUNTAINS) {
    const reach = m.R * 1.35, n = 9000
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * reach
      const x = m.x + r * Math.sin(a), z = m.z + r * Math.cos(a)
      if (x < OUT.x0 + 12 || x > OUT.x1 - 12 || z > OUT.z1 - 12 || z < RING.h + RING.w + 40) continue
      if (near(x, z, 15)) continue
      const y = hillH(x, z), n1 = noise2(x / 38, z / 38), n2 = noise2(x / 150 + 9, z / 150)
      if (y > m.H * (0.44 + 0.3 * n2)) continue           // Baumgrenze: Gipfel bleiben kahl
      if (n1 * 0.6 + n2 * 0.6 < 0.42 + rnd() * 0.3) continue // Wald in Gruppen mit Lichtungen
      if (y > 1 && Math.hypot(hillH(x + 5, z) - y, hillH(x, z + 5) - y) > 5.5) continue // keine Bäume in der Felswand
      if (Math.abs(x) < 24) continue                      // Hauptstraße
      if (Math.hypot(x - BUNKER.ex, z - BUNKER.ez) < 26) continue // Bunker-Eingang bleibt frei
      if (farmClear(x, z, 14) || airportClear(x, z, 14)) continue // Martinshof und Flughafen
      if (inBad(x, z, 8)) continue // Freibad
      if (skiClear(x, z)) continue                       // Skigebiet bleibt frei
      out.push({ x, z, s: 0.8 + rnd() * 0.9 })
    }
  }
  // Lockere Wäldchen auf den Hügeln rund um die Stadt
  for (let i = 0; i < 5200; i++) {
    const west = i % 3 !== 0
    const x = west ? -1390 + rnd() * 470 : -1390 + rnd() * 2100, z = west ? -1800 + rnd() * 4100 : rnd() < 0.55 ? -1860 + rnd() * 940 : 2120 + rnd() * 340
    if (noise2(x / 120, z / 120) < 0.52) continue
    if (x > coastX(z) - 40 || Math.abs(x) < 30 || inSchoolArea(x, z, 16) || airportClear(x, z, 20) || farmClear(x, z, 14) || villaFrei(x, z, 9) || inHof(x, z, 7)) continue
    if (Math.hypot(x - PAD.x, z - PAD.z) < PAD.r + 30 || (z > -920 && z < RING.h && x > -915)) continue
    if (MOUNTAINS.some((m) => Math.hypot(x - m.x, z - m.z) < m.R * 1.36) || near(x, z, 15)) continue
    out.push({ x, z, s: 0.8 + rnd() * 1.1 })
  }
  cache = out.filter((t) => !startplatzPush(t.x, t.z, 4) && t.x < coastX(t.z) - 30 && !mineFrei(t.x, t.z) && !grubeFrei(t.x, t.z) && !durchDecke(t) && !burgFrei(t.x, t.z, 4) && !lukeFrei(t.x, t.z) && !huetteFrei(t.x, t.z))
  return cache
}

function gridOf(): Map<string, Tree[]> {
  if (grid) return grid
  const g = new Map<string, Tree[]>()
  for (const t of trees()) { const k = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`; const l = g.get(k); if (l) l.push(t); else g.set(k, [t]) }
  grid = g
  return g
}

/** Stößt ein Punkt gegen einen Baumstamm? Gibt die Richtung weg vom Stamm und die Eindringtiefe zurück. */
export function treePush(x: number, z: number): { nx: number; nz: number; depth: number } | null {
  if (z < RING.h && z > -880 && x > -900) return null
  const fp = farmPush(x, z) ?? airportPush(x, z) ?? startplatzPush(x, z, 1); if (fp) return fp
  const g = gridOf(), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
  let best: { nx: number; nz: number; depth: number } | null = null
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const l = g.get(`${i},${j}`)
    if (!l) continue
    for (const t of l) {
      const dx = x - t.x, dz = z - t.z, rr = TREE_R * t.s, d = Math.hypot(dx, dz)
      if (d < rr && (!best || rr - d > best.depth)) best = { nx: d > 1e-6 ? dx / d : 1, nz: d > 1e-6 ? dz / d : 0, depth: rr - d }
    }
  }
  return best
}
