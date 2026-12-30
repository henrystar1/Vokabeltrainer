import { bwStrahl } from './bauwerk'
import { hsStrahl } from './hafenstadt'
import { offen } from './schaden'
import { innerWall } from './casino'
import { bridgeH, city, onDeck, type Bld } from './city'
import { customPush, customTop } from './customData'
import { bkStrahl } from './baukasten'
import { interiorSurfaces, layoutOf } from './interior'
import { inKeller, kellerSchuss } from './keller'
import { hillH } from './mountains'
import { inParkXZ, parkSurfaces } from './parkhaus'
import { portTop } from './port'
import { huetteStrahl } from './huette'
import { stationTop } from './skiarea'
import { WIN, windowSlots, windowsWanted, type WinSlot } from './windows'

/** Wo endet ein Schuss? `t` = Weg in Metern (Infinity = frei), `n` = Fläche, auf die er trifft. */
export interface ShotHit { t: number; n: [number, number, number]; ground: boolean }
interface Rect { x0: number; x1: number; z0: number; z1: number }
const NONE: ShotHit = { t: Infinity, n: [0, 1, 0], ground: false }
/** Schnitt der Strecke mit einem Rechteck (von oben gesehen): Ein- und Austritt als Anteil 0–1, dazu die getroffene Seite */
function cut(r: Rect, ax: number, az: number, dx: number, dz: number): { a: number; b: number; nx: number; nz: number } | null {
  let a = -Infinity, b = Infinity, nx = 0, nz = 0
  if (Math.abs(dx) < 1e-9) { if (ax <= r.x0 || ax >= r.x1) return null } else { const p = (r.x0 - ax) / dx, q = (r.x1 - ax) / dx, lo = Math.min(p, q); if (lo > a) { a = lo; nx = -Math.sign(dx); nz = 0 } b = Math.min(b, Math.max(p, q)) }
  if (Math.abs(dz) < 1e-9) { if (az <= r.z0 || az >= r.z1) return null } else { const p = (r.z0 - az) / dz, q = (r.z1 - az) / dz, lo = Math.min(p, q); if (lo > a) { a = lo; nx = 0; nz = -Math.sign(dz) } b = Math.min(b, Math.max(p, q)) }
  return a < b && b > 0 && a < 1 ? { a, b, nx, nz } : null
}
/** Fensteröffnungen eines Hauses: Dort fliegt die Kugel durch die Scheibe */
const slotsOf = new WeakMap<Bld, [WinSlot[], WinSlot[]]>()
export function throughWindow(b: Bld, x: number, y: number, z: number): boolean {
  if (!(windowsWanted(b) || b.kind === 'army')) return false
  let q = slotsOf.get(b); if (!q) slotsOf.set(b, (q = [windowSlots(b, true), windowSlots(b, false)]))
  const fh = layoutOf(b).fh, f = Math.floor(y / fh); if (f < 0 || Math.abs(y - f * fh - WIN.mid) > WIN.fh / 2 - 0.12) return false
  return q[f ? 1 : 0].some((s) => Math.abs(s.nz ? x - s.x : z - s.z) < 1.02 && Math.abs(s.nz ? z - s.z : x - s.x) < 0.9)
}
const CELL = 40; let index: Map<number, Bld[]> | null = null
const key = (i: number, j: number) => (i + 512) * 1024 + j + 512
export const housesOn = (ax: number, az: number, bx: number, bz: number): Set<Bld> => along(ax, az, bx, bz)
function along(ax: number, az: number, bx: number, bz: number): Set<Bld> {
  if (!index) { index = new Map(); for (const b of city().buildings) for (let i = Math.floor((b.x - b.w / 2) / CELL); i <= Math.floor((b.x + b.w / 2) / CELL); i++) for (let j = Math.floor((b.z - b.d / 2) / CELL); j <= Math.floor((b.z + b.d / 2) / CELL); j++) { const k = key(i, j), l = index.get(k); if (l) l.push(b); else index.set(k, [b]) } }
  const out = new Set<Bld>(), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6)); let last = -1
  for (let i = 0; i <= n; i++) { const k = key(Math.floor((ax + ((bx - ax) * i) / n) / CELL), Math.floor((az + ((bz - az) * i) / n) / CELL)); if (k !== last) { last = k; for (const b of index.get(k) ?? []) out.add(b) } }
  return out
}
/** Erster Treffer der Schusslinie an Dach, Decke, Außen- oder Innenwand, Parkhaus-Ebene, Brücke oder Gelände.
 *  Türen sind offen, das Glas der Bank und der Zaun der Kaserne lassen Kugeln durch. */
export function shotHit(ax: number, ay: number, az: number, bx: number, by: number, bz: number): ShotHit {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz)
  if (inKeller(ax, ay)) { const t = kellerSchuss(ax, ay, az, bx, by, bz); return t < 1 ? { t: t * L, n: [0, 1, 0], ground: false } : NONE }
  if (L < 0.5) return NONE
  let k = 1, n: [number, number, number] = [0, 1, 0], ground = false, any = false
  const hit = (t: number, nx: number, ny: number, nz: number, g = false) => { if (t > 1e-4 && t < k) { k = t; n = [nx, ny, nz]; ground = g; any = true } }
  for (const b of along(ax, az, bx, bz)) {
    const q = cut({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 }, ax, az, dx, dz); if (!q || (b.kind === 'army' && b.w >= 80) || b.h < 1 || (b.hid && b.h < 2.3 && Math.min(b.w, b.d) < 0.45)) continue // flache Kisten und Gitterzäune halten nichts auf
    const yAt = (t: number) => ay + dy * t, inside = (t: number) => t >= q.a && t <= q.b
    // Dach bzw. Unterkante einer Durchfahrt
    const slab = (h: number) => { if (Math.abs(dy) > 1e-6) { const t = (h - ay) / dy; if (inside(t)) return t } return -1 }
    { const t = slab(b.h); if (t > 0 && !offen(b, ax + dx * t, b.h, az + dz * t)) hit(t, 0, -Math.sign(dy), 0) }
    if (b.lo !== undefined) { const t = slab(b.lo); if (t > 0) hit(t, 0, -Math.sign(dy), 0); if (q.a > 0 && yAt(q.a) > b.lo && yAt(q.a) < b.h) hit(q.a, q.nx, 0, q.nz); continue }
    const lay = layoutOf(b), wall = (r: Rect, y0: number, y1: number) => { const w = cut(r, ax, az, dx, dz); if (!w || w.a <= 0) return; const y = yAt(w.a); if (offen(b, ax + dx * w.a, y, az + dz * w.a)) return; if (y > y0 && y < y1 && y < b.h) hit(w.a, w.nx, 0, w.nz) }
    for (let f = 1; f <= lay.floors; f++) { const h = f * lay.fh; if (h >= b.h - 0.05) break; const t = slab(h); if (t > 0 && interiorSurfaces(b, ax + dx * t, az + dz * t).some((s) => Math.abs(s - h) < 0.05)) hit(t, 0, -Math.sign(dy), 0) }
    if (b.kind !== 'bank') { const up = Math.min(2.9, lay.fh); const out = (r: Rect, y0: number, y1: number) => { const w = cut(r, ax, az, dx, dz); if (w && w.a > 0 && throughWindow(b, ax + dx * w.a, yAt(w.a), az + dz * w.a)) return; wall(r, y0, y1) }; for (const r of lay.outerG) out(r, -1, up); for (const r of lay.outerUp) out(r, up, b.h) }
    for (const r of lay.inner) wall(r, -1, b.h)
    if (b.kind !== 'casino') for (const s of lay.solids) if (!s.deco && s.h > 2.2) wall(s, s.y0 ?? 0, (s.y0 ?? 0) + s.h)
    if (b.kind === 'casino') { const cu = ax - b.x, cv = az - b.z; if (Math.abs(cu) < b.w / 2 && Math.abs(cv) < b.d / 2 && Math.abs(bx - b.x) < b.w / 2 && Math.abs(bz - b.z) < b.d / 2 && innerWall(cu, cv, bx - b.x, bz - b.z)) { let t = 1; for (let i = 1; i <= 40; i++) if (innerWall(cu, cv, cu + (dx * i) / 40, cv + (dz * i) / 40)) { t = i / 40; break } hit(Math.min(0.999, t), -Math.sign(dx), 0, 0) } }
  }
  { const q = bkStrahl(ax, ay, az, bx, by, bz); if (q) hit(q.t, ...q.n) }
  { const q = bwStrahl(ax, ay, az, bx, by, bz); if (q) hit(q.t, -dx / L, 0, -dz / L) }
  { const q = huetteStrahl(ax, ay, az, bx, by, bz); if (q) hit(q.t, ...q.n) }
  { const q = hsStrahl(ax, ay, az, bx, by, bz); if (q) hit(q.t, -dx / L, 0, -dz / L) }
  // Gelände und Decken, die keine Häuser sind. Wer unter der Erde kämpft (Tunnel, Bunker, Tiefgarage), hat keinen Boden über sich.
  if (ay > -0.4) {
    const N = Math.max(2, Math.ceil((L * k) / (L > 150 ? 2 : 1))), top = k; let py = ay, pt = 0
    for (let i = 1; i <= N; i++) {
      const t = (top * i) / N, x = ax + dx * t, z = az + dz * t, y = ay + dy * t, lo = Math.min(py, y), hi = Math.max(py, y), park = inParkXZ(x, z)
      if (!park && y < hillH(x, z)) { let a = pt, b = t; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; if (ay + dy * m < hillH(ax + dx * m, az + dz * m)) b = m; else a = m } hit(b, 0, 1, 0, true); break }
      if (hi - lo > 1e-4 && hi < 80) {
        const flat = (h: number) => { if (h > lo && h < hi) hit((h - ay) / dy, 0, -Math.sign(dy), 0) }
        if (park) for (const h of parkSurfaces(x, z)) flat(h)
        if (onDeck(x, z)) flat(bridgeH(x, z))
        flat(Math.max(customTop(x, z, hi - 0.6), stationTop(x, z, hi - 0.6), portTop(x, z, hi - 0.6)))
      }
      if (customPush(x, z, y - 0.9, 0.05)) hit(t, -Math.sign(dx), 0, 0)
      if (k < t) break
      py = y; pt = t
    }
  }
  return any ? { t: k * L, n, ground } : NONE
}
/** Weglänge bis zum ersten Hindernis (Infinity = frei) */
export const shotWallT = (ax: number, ay: number, az: number, bx: number, by: number, bz: number): number => shotHit(ax, ay, az, bx, by, bz).t
/** Ist das Ziel verdeckt? Kleine Ungenauigkeiten direkt am Ziel zählen nicht. */
export const shotBlocked = (ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean => { const h = shotHit(ax, ay, az, bx, by, bz); return h.t < Math.hypot(bx - ax, by - ay, bz - az) - (h.ground ? 1 : 0.35) }

/** Wie stark verwackelt man beim Schießen zu Fuß? 0 = steht ruhig, 1 = springt */
export const shake = (w: { sp: number; air?: boolean; vy?: number }): number => (w.air || Math.abs(w.vy ?? 0) > 1.2 ? 1 : w.sp > 5 ? 0.75 : w.sp > 0.8 ? 0.4 : 0)
/** zusätzliche Streuung (rad) bei vollem Verwackeln */
export const WOBBLE = 0.085
