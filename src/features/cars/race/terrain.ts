import { BURG, BURGWEG, burgFels } from './bauwerk'
import { AIRPORT } from './airport'
import { BAD } from './freibad'
import { FARM } from './farm'
import { PAD } from './space'
import { SEA, coastX } from './lake'
import { SCHOOL_AREA } from './school'
import { VILLA, ZUFAHRT } from './villa'
import { HOF } from './autohof'
import { strassenHoehe } from './landstrassen'

/** Sanfte Hügel rund um die Stadt. Reine Daten: ein Höhenraster (20 m), das Physik und Zeichnung gemeinsam benutzen –
 *  so stehen Räder und Füße genau auf der gezeichneten Fläche. Stadt, Rennstrecke, Gleise, Hof, Schule, Flughafen und Startrampe bleiben eben. */
export const TERRAIN = { x0: -1700, z0: -2200, cell: 20, nx: 170, nz: 250 }
/** Ab hier steigt das Gelände zu Randbergen an (statt einer sichtbaren Sperre) */
export const RIM = { x0: -1230, z0: -1730, z1: 2330, w: 300, h: 150 }

const sm = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }
/** Abstand eines Punkts zu einem Rechteck (0 = drin) */
const rectDist = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))
const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
/** Wertrauschen 0–1 */
export function noise2(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = sm(x - i), v = sm(z - j)
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** 0 = hier bleibt es eben, 1 = volle Hügel */
function hillMask(x: number, z: number): number {
  const a = AIRPORT.area, f = FARM.area, s = SCHOOL_AREA
  let m = sm(rectDist(x, z, -905, 860, -905, 850) / 90)
  m = Math.min(m, sm(rectDist(x, z, a.x0 - 25, a.x1 + 25, a.z0 - 25, a.z1 + 25) / 90), sm(rectDist(x, z, f.x0 - 30, f.x1 + 30, f.z0 - 30, f.z1 + 30) / 70), sm(rectDist(x, z, s.x0 - 15, s.x1 + 15, s.z0 - 15, s.z1 + 15) / 80))
  m = Math.min(m, sm((Math.hypot(x - PAD.x, z - PAD.z) - PAD.r - 14) / 70))
  m = Math.min(m, sm((rectDist(x, z, BAD.cx - 90, BAD.cx + 90, BAD.cz - 70, BAD.cz + 70) - 21) / 70)) // Freibad
  m = Math.min(m, sm((rectDist(x, z, VILLA.x0, VILLA.x1, VILLA.z0, VILLA.z1) - 24) / 70), sm((rectDist(x, z, ZUFAHRT.x0, ZUFAHRT.x1, ZUFAHRT.z0, ZUFAHRT.z1) - 24) / 70), sm((rectDist(x, z, HOF.x0, HOF.x1, HOF.z0, HOF.z1) - 24) / 70)) // Admin-Villa und Autohaus daneben
  m = Math.min(m, sm((rectDist(x, z, BURG.x - 110, BURG.x + 100, BURG.z - 70, BURG.z + 70) - 24) / 70), sm((rectDist(x, z, BURGWEG.x0, BURGWEG.x1, BURGWEG.z0, BURGWEG.z1) - 24) / 70)) // Schloss
  m = Math.min(m, sm((Math.hypot(x - 90, z - 1400) - 45) / 60)) // Eingang des KSK-Bunkers
  // Fuß der drei großen Berge (mountains.ts): dort übernimmt deren eigenes Gelände
  for (const [mx, mz] of [[-480, 1250], [480, 1250], [0, 1750]]) m = Math.min(m, sm((Math.hypot(x - mx, z - mz) - 350) / 90))
  return m
}
/** Raster mit Landstraßen: Wo das Gelände eben bleiben muss (Stadt, Villa, Flughafen …), ändert die Straße nichts */
function nodeH(x: number, z: number): number {
  const h = rohH(x, z); if (x > coastX(z) - 100 || hillMask(x, z) < 0.001 || (x < -960 && x > -1220 && z < -300 && z > -500)) return h
  return strassenHoehe(x, z, h, rohH)
}
function rohH(x: number, z: number): number {
  const roll = 3 + 17 * noise2(x / 210 + 3.7, z / 210 + 9.1) + 6 * noise2(x / 85 + 41, z / 85 + 17) - 6
  // weiter draußen werden die Hügel deutlich höher
  let h = Math.max(0, roll) * hillMask(x, z) * (1 + 1.1 * sm((rectDist(x, z, -905, 860, -905, 850) - 90) / 170) * (z > 800 && z < 1450 ? sm((Math.abs(x) - 60) / 90) : 1))
  const d = Math.max(RIM.x0 - x, z - RIM.z1, RIM.z0 - z)
  if (d > 0) h += sm(d / RIM.w) * RIM.h * (0.55 + 0.9 * noise2(x / 130 + 5, z / 130 + 5))
  if (x < -890 && x > -1220 && z < -300 && z > -500) h = Math.max(h, burgFels(x, z)) // Felsen unter dem Schloss
  // Küste: flacher Strand, der ins Meer abfällt
  const c = coastX(z)
  if (x > c - 160) h *= sm((c - x) / 160)
  if (x > c) h = -Math.min(11, (x - c) * (Math.abs(z) < SEA.z1 ? 1 : 0.06) /* am Ende der Kaimauer beginnt der Strand, sonst klafft dort ein Loch */)
  return h
}

let grid: Float32Array | null = null
export function terrainGrid(): Float32Array {
  if (grid) return grid
  const { x0, z0, cell, nx, nz } = TERRAIN, g = new Float32Array((nx + 1) * (nz + 1))
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) g[j * (nx + 1) + i] = nodeH(x0 + i * cell, z0 + j * cell)
  grid = g
  return g
}
/** Geländehöhe der Hügel bei (x, z), genau auf den gezeichneten Dreiecken (Diagonale von links oben nach rechts unten) */
export function rollH(x: number, z: number): number {
  if (x > -905 && x < 820 && z > -880 && z < 800) return 0
  // Hafenkai: eben bis zur Kaimauer (das 20-m-Raster fiele sonst schon 10 m vorher ins Meer ab und man versänke im Beton)
  if (x >= 820 && x < SEA.x0 && Math.abs(z) <= SEA.z1) return 0
  const { x0, z0, cell, nx, nz } = TERRAIN
  const fx = Math.max(0, Math.min(nx - 1e-6, (x - x0) / cell)), fz = Math.max(0, Math.min(nz - 1e-6, (z - z0) / cell))
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, g = terrainGrid(), k = j * (nx + 1) + i
  const a = g[k], b = g[k + 1], c = g[k + nx + 1], d = g[k + nx + 2]
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
}
