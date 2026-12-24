import type { Bld } from './city'
import { interiorPush, layoutOf } from './interior'

/** Wegfindung in Läden und Bank: Raster um das Haus (Wände, Theken, Vitrinen), Breitensuche vom Ziel aus. So laufen Polizisten durch die Tür und um die Möbel herum. */
const C = 0.75, M = 4
interface Field { nx: number; nz: number; x0: number; z0: number; free: Uint8Array; sig: number; goal: number; dist: Int16Array }
const fields = new WeakMap<Bld, Field>()
const signature = (b: Bld): number => layoutOf(b).solids.reduce((s, q, i) => s + (q.h > 0.3 ? i + 1 : 0), 0)
function field(b: Bld): Field {
  const sig = signature(b), old = fields.get(b); if (old && old.sig === sig) return old
  const x0 = b.x - b.w / 2 - M, z0 = b.z - b.d / 2 - M, nx = Math.ceil((b.w + 2 * M) / C), nz = Math.ceil((b.d + 2 * M) / C), free = new Uint8Array(nx * nz)
  const r = 0.34
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C; let ok = 1; for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (interiorPush(b, x + dx, z + dz, 0)) { ok = 0; break } free[j * nx + i] = ok }
  const f: Field = { nx, nz, x0, z0, free, sig, goal: -1, dist: new Int16Array(nx * nz) }; fields.set(b, f); return f
}
const nearestFree = (f: Field, x: number, z: number): number => {
  const ci = Math.floor((x - f.x0) / C), cj = Math.floor((z - f.z0) / C); let best = -1, bd = 1e9
  for (let j = Math.max(0, cj - 4); j <= Math.min(f.nz - 1, cj + 4); j++) for (let i = Math.max(0, ci - 4); i <= Math.min(f.nx - 1, ci + 4); i++) { if (!f.free[j * f.nx + i]) continue; const d = Math.hypot(f.x0 + (i + 0.5) * C - x, f.z0 + (j + 0.5) * C - z); if (d < bd) { bd = d; best = j * f.nx + i } }
  return best
}
/** Nächster Wegpunkt von `from` nach `to` (beide am oder im Haus b, Erdgeschoss); null = kein Weg oder zu weit weg */
export function hallStep(b: Bld, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } | null {
  const f = field(b), within = (p: { x: number; z: number }) => p.x > f.x0 && p.x < f.x0 + f.nx * C && p.z > f.z0 && p.z < f.z0 + f.nz * C
  if (!within(from) || !within(to)) return null
  const g = nearestFree(f, to.x, to.z); let c = nearestFree(f, from.x, from.z); if (g < 0 || c < 0) return null
  if (g !== f.goal) {
    f.goal = g; f.dist.fill(-1); f.dist[g] = 0; const q = [g]
    for (let h = 0; h < q.length; h++) { const k = q[h], i = k % f.nx; for (const [n, ok] of [[k - 1, i > 0], [k + 1, i < f.nx - 1], [k - f.nx, k >= f.nx], [k + f.nx, k < f.nx * (f.nz - 1)]] as const) if (ok && f.free[n] && f.dist[n] < 0) { f.dist[n] = f.dist[k] + 1; q.push(n) } }
  }
  if (f.dist[c] < 0) return null
  if (f.dist[c] <= 2) return to
  for (let s = 0; s < 2; s++) {
    const i = c % f.nx, j = Math.floor(c / f.nx); let best = c, bd = f.dist[c]
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, e = j + dj; if (a < 0 || e < 0 || a >= f.nx || e >= f.nz) continue; const n = e * f.nx + a; if (!f.free[n] || f.dist[n] < 0 || (di && dj && (!f.free[j * f.nx + a] || !f.free[e * f.nx + i]))) continue; const d = f.dist[n] + (di && dj ? 0.2 : 0); if (d < bd) { bd = d; best = n } }
    c = best
  }
  return { x: f.x0 + ((c % f.nx) + 0.5) * C, z: f.z0 + (Math.floor(c / f.nx) + 0.5) * C }
}
