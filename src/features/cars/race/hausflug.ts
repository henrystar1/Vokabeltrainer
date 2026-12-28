import { interiorPush, interiorSurfaces, buildingAt } from './interior'
import { ruinen, type Loch } from './schaden'
/** Im Fluganzug durch gesprengte Häuser: Wände, Decken und Dach halten auf, die Löcher sind offen (in beide Richtungen). */
type P = { x: number; y: number; z: number; h: number }
/** Kopf bis Fuß beim Schweben */
const GROSS = 1.8
export const ruineBei = (x: number, z: number) => { const b = buildingAt(x, z); return b && ruinen.has(b) && !ruinen.get(b)!.zu ? b : null }
/** Weg von a nach b in kleinen Schritten; bleibt an Wänden hängen und rutscht daran entlang */
export function hausFlug(a: P, b: P): { p: P; stoss: boolean } {
  const n = Math.max(1, Math.min(60, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.2))), dx = (b.x - a.x) / n, dy = (b.y - a.y) / n, dz = (b.z - a.z) / n; let x = a.x, y = a.y, z = a.z, stoss = false
  for (let i = 0; i < n; i++) {
    let nx = x + dx, ny = y + dy, nz = z + dz; const h = ruineBei(nx, nz)
    if (h && ny < h.h - 0.3) {
      for (let k = 0; k < 3; k++) { const q = interiorPush(h, nx, nz, ny); if (!q) break; stoss = true; nx += q.nx * (q.depth + 0.01); nz += q.nz * (q.depth + 0.01) }
      if (interiorPush(h, nx, nz, ny)) { nx = x; nz = z }
      // Decken: von unten anstoßen, von oben aufsetzen, außer dort ist ein Loch
      const drin = ruineBei(nx, nz); if (drin) { const l = [...interiorSurfaces(drin, nx, nz)]; if (y < drin.h - 0.3 && !l.some((v) => Math.abs(v - drin.h) < 0.5) && ny + GROSS > drin.h && !dachOffen(drin, nx, nz)) l.push(drin.h); for (const s of l) { if (dy > 0 && s > y + 0.7 && ny + GROSS > s) { ny = Math.max(y, s - GROSS); stoss = true } else if (dy < 0 && s <= y + 0.05 && ny < s) { ny = s } } }
    }
    x = nx; y = ny; z = nz
  }
  return { p: { x, y, z, h: b.h }, stoss }
}
const dachOffen = (b: NonNullable<ReturnType<typeof buildingAt>>, x: number, z: number): boolean => { const q = ruinen.get(b); return !!q && (q.kappe !== null || q.l.some((l) => (x - l.x) ** 2 + (b.h - l.y) ** 2 * 1.2 + (z - l.z) ** 2 < (l.r * 0.85) ** 2)) }
/** Nächstes Loch in Flugrichtung: Der Anzug hilft beim Einfädeln und bremst vorher ab */
export function lochVoraus(p: P, vx: number, vz: number, weite = 26): { l: Loch; d: number; dy: number; quer: number } | null {
  const v = Math.hypot(vx, vz); if (v < 1 || !ruinen.size) return null; let best: { l: Loch; d: number; dy: number; quer: number } | null = null
  for (const q of ruinen.values()) { if (q.zu || Math.abs(q.b.x - p.x) > q.b.w / 2 + weite || Math.abs(q.b.z - p.z) > q.b.d / 2 + weite) continue
    for (const l of q.l) { const ax = l.x - p.x, az = l.z - p.z, vor = (ax * vx + az * vz) / v, quer = (ax * vz - az * vx) / v, dy = l.y - 1.15 - p.y; if (vor < 0.5 || vor > weite || Math.abs(quer) > Math.max(l.r, vor * 0.35) || Math.abs(dy) > l.r + vor * 0.35) continue; if (!best || vor < best.d) best = { l, d: vor, dy, quer } } }
  return best
}
