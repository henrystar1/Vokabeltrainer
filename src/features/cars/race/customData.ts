import { surfaceHeight, type Piece, type Surface } from './bau'
/** Eigene Welt-Teile (aus public/welt/*.glb): Hitboxen (`hit_*`), Boden-Netze (`boden_*`) und Lernplätze (`lern_*`). Reine Daten und Abfragen – das Laden steht in customWorld.ts. */
export interface HitBox { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; /** Decke oder Wandstück über Kopf: schiebt niemanden weg, der darunter springt */ oben?: boolean }
interface Ground { x0: number; z0: number; cell: number; nx: number; nz: number; h: Float32Array }
export interface LernSpot { x: number; z: number; y: number; name: string }

const CELL = 32
let hits: HitBox[] = []
/** fest eingebaute Kästen (Autohaus an der Villa), bleiben auch ohne eigene Welt-Teile */
let statisch: HitBox[] = [], geladen: HitBox[] = []
const quellen = new Map<string, HitBox[]>()
export const setStatisch = (l: HitBox[], wer = 'hof'): void => { quellen.set(wer, l); statisch = [...quellen.values()].flat(); setHits(geladen) }
let hitGrid = new Map<string, number[]>()
let grounds: Ground[] = []
let lern: LernSpot[] = []
let obbs: Piece[] = []
let obbGrid = new Map<string, number[]>()
let surfs: Surface[] = []
let surfGrid = new Map<string, number[]>()
/** Welche Code-Hitboxen sind abgeschaltet (Teil wurde durch ein eigenes Modell ersetzt)? */
export const codeOff = { school: false, airport: false, farm: false }
/** schnelle Abfrage: überhaupt etwas geladen? */
export let customOn = false

const key = (gx: number, gz: number) => `${gx},${gz}`
export function setHits(neu: HitBox[]): void {
  geladen = neu; const list = statisch.length ? [...statisch, ...neu] : neu; hits = list; hitGrid = new Map()
  list.forEach((b, i) => { for (let gx = Math.floor((b.x0 - 3) / CELL); gx <= Math.floor((b.x1 + 3) / CELL); gx++) for (let gz = Math.floor((b.z0 - 3) / CELL); gz <= Math.floor((b.z1 + 3) / CELL); gz++) { const k = key(gx, gz); const a = hitGrid.get(k); if (a) a.push(i); else hitGrid.set(k, [i]) } })
  customOn = hits.length > 0 || grounds.length > 0 || obbs.length > 0 || surfs.length > 0
}
function indexInto(grid: Map<string, number[]>, i: number, x0: number, x1: number, z0: number, z1: number): void {
  for (let gx = Math.floor((x0 - 3) / CELL); gx <= Math.floor((x1 + 3) / CELL); gx++) for (let gz = Math.floor((z0 - 3) / CELL); gz <= Math.floor((z1 + 3) / CELL); gz++) { const k = key(gx, gz); const a = grid.get(k); if (a) a.push(i); else grid.set(k, [i]) }
}
/** Schräge Wandstücke (orientierte Quader) */
export function setObbs(list: Piece[]): void {
  obbs = list; obbGrid = new Map()
  list.forEach((p, i) => { const ex = Math.abs(p.ux) * p.hx + Math.abs(p.uz) * p.hz, ez = Math.abs(p.uz) * p.hx + Math.abs(p.ux) * p.hz; indexInto(obbGrid, i, p.cx - ex, p.cx + ex, p.cz - ez, p.cz + ez) })
  customOn = hits.length > 0 || grounds.length > 0 || obbs.length > 0 || surfs.length > 0
}
/** Begehbare Flächen (Böden, Decken, Treppen) */
export function setSurfaces(list: Surface[]): void {
  surfs = list; surfGrid = new Map()
  list.forEach((q, i) => indexInto(surfGrid, i, q.x0, q.x1, q.z0, q.z1))
  customOn = hits.length > 0 || grounds.length > 0 || obbs.length > 0 || surfs.length > 0
}
export function setLern(list: LernSpot[]): void { lern = list }
export function resetCustom(): void { grounds = []; lern = []; obbs = []; obbGrid = new Map(); surfs = []; surfGrid = new Map(); codeOff.school = codeOff.airport = codeOff.farm = false; customOn = false; setHits([]) }

/** Dreiecke (Weltkoordinaten, flach: x,y,z,…) in ein Höhenraster legen (höchster Punkt je Zelle). */
export function addGround(tris: ArrayLike<number>, cell = 1.5): void {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < tris.length; i += 3) { x0 = Math.min(x0, tris[i]); x1 = Math.max(x1, tris[i]); z0 = Math.min(z0, tris[i + 2]); z1 = Math.max(z1, tris[i + 2]) }
  if (!isFinite(x0)) return
  const nx = Math.min(1500, Math.ceil((x1 - x0) / cell) + 1), nz = Math.min(1500, Math.ceil((z1 - z0) / cell) + 1)
  const g: Ground = { x0, z0, cell, nx, nz, h: new Float32Array(nx * nz).fill(-1e9) }
  for (let t = 0; t + 8 < tris.length; t += 9) {
    const ax = tris[t], ay = tris[t + 1], az = tris[t + 2], bx = tris[t + 3], by = tris[t + 4], bz = tris[t + 5], cx = tris[t + 6], cy = tris[t + 7], cz = tris[t + 8]
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    if (Math.abs(den) < 1e-9) continue
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell) - 1), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell) + 1)
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / cell) - 1), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) - z0) / cell) + 1)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * cell, pz = z0 + j * cell
      const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / den, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / den, l3 = 1 - l1 - l2
      const e = 0.02
      if (l1 < -e || l2 < -e || l3 < -e) continue
      const h = l1 * ay + l2 * by + l3 * cy
      if (h > g.h[j * nx + i]) g.h[j * nx + i] = h
    }
  }
  grounds.push(g); customOn = true
}
/** Höhe des eigenen Bodens bei (x, z) (bilinear) oder −Infinity */
export function customGround(x: number, z: number): number {
  let best = -Infinity
  for (const g of grounds) {
    const fx = (x - g.x0) / g.cell, fz = (z - g.z0) / g.cell
    if (fx < 0 || fz < 0 || fx > g.nx - 1 || fz > g.nz - 1) continue
    const i = Math.min(g.nx - 2, Math.floor(fx)), j = Math.min(g.nz - 2, Math.floor(fz)), u = fx - i, v = fz - j
    const a = g.h[j * g.nx + i], b = g.h[j * g.nx + i + 1], c = g.h[(j + 1) * g.nx + i], d = g.h[(j + 1) * g.nx + i + 1]
    if (a < -1e8 || b < -1e8 || c < -1e8 || d < -1e8) continue
    best = Math.max(best, a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v)
  }
  return best
}
/** Oberkante einer Hitbox, auf der man steht (Füße höchstens 0,6 m darunter) */
export function customTop(x: number, z: number, y: number): number {
  if (!hits.length && !surfs.length) return -Infinity
  let top = -Infinity
  const sids = surfs.length ? surfGrid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) : undefined
  if (sids) for (const i of sids) { const h = surfaceHeight(surfs[i], x, z); if (h <= y + 0.6) top = Math.max(top, h) }
  const ids = hits.length ? hitGrid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) : undefined
  if (ids) for (const i of ids) { const b = hits[i]; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= y + 0.6) top = Math.max(top, b.y1) }
  return top
}
/** Rückschub: y ≤ −90 bedeutet Auto (immer fest, solange der Wagen nicht über der Box ist) */
export function customPush(x: number, z: number, y: number, r = 0.6): { nx: number; nz: number; depth: number } | null {
  if (!hits.length && !obbs.length) return null
  const car = y <= -90
  const oids = obbs.length ? obbGrid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) : undefined
  if (oids) for (const i of oids) {
    const p = obbs[i]
    if (car ? p.y0 > 1.5 : y >= p.y1 - 0.35 || y + 1.8 <= p.y0) continue
    const dx = x - p.cx, dz = z - p.cz, lx = dx * p.ux + dz * p.uz, lz = -dx * p.uz + dz * p.ux
    const d = [lx + p.hx + r, p.hx + r - lx, lz + p.hz + r, p.hz + r - lz]
    if (d.some((v) => v <= 0)) continue
    let k = 0; for (let q = 1; q < 4; q++) if (d[q] < d[k]) k = q
    const sgn = k % 2 === 0 ? -1 : 1
    return k < 2 ? { nx: sgn * p.ux, nz: sgn * p.uz, depth: d[k] } : { nx: sgn * -p.uz, nz: sgn * p.ux, depth: d[k] }
  }
  const ids = hitGrid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))
  if (!ids) return null
  for (const i of ids) {
    const b = hits[i]
    if (car ? b.oben && b.y0 > 1.5 : y >= b.y1 - 0.35 || y + 1.8 <= b.y0 || (b.oben && y < b.y0 - 0.2)) continue
    const d = [x - (b.x0 - r), b.x1 + r - x, z - (b.z0 - r), b.z1 + r - z]
    if (d.some((v) => v <= 0)) continue
    let k = 0; for (let q = 1; q < 4; q++) if (d[q] < d[k]) k = q
    return { nx: k === 0 ? -1 : k === 1 ? 1 : 0, nz: k === 2 ? -1 : k === 3 ? 1 : 0, depth: d[k] }
  }
  return null
}
export function lernSpotNear(x: number, z: number, y: number): LernSpot | null {
  for (const s of lern) if (Math.hypot(s.x - x, s.z - z) < 3.5 && Math.abs(s.y - y) < 3) return s
  return null
}

/** Grundriss der eigenen Welt-Teile für die Karten (Wände und Flächen); `v` ändert sich nach jedem Laden */
export const customPlan = (): { walls: Piece[]; floors: Surface[] } => ({ walls: obbs, floors: surfs })
