import { AREA_PISTE, alongLine, distSeg, lineLen } from './skislope'

/** Slalom auf jeder Piste: Tore vom Gipfel bis ins Ziel, Zeitmessung, verpasste Tore kosten Strafzeit. */
export interface Gate { x: number; z: number; /** Querrichtung (Einheitsvektor) */ nx: number; nz: number; s: number; red: boolean }
export const GATE_HALF = 4.2, GATE_PENALTY = 3
const cache: Gate[][] = []
export function skiGates(a: number): Gate[] {
  if (cache[a]) return cache[a]
  const l = AREA_PISTE[a], L = lineLen(l), out: Gate[] = []
  for (let s = 60, k = 0; s < L - 50; s += 46 + (k % 3) * 9, k++) { const p = alongLine(l, s), o = (k % 2 ? 1 : -1) * 3.6; out.push({ x: p.x - p.dz * o, z: p.z + p.dx * o, nx: -p.dz, nz: p.dx, s, red: k % 2 === 0 }) }
  return (cache[a] = out)
}
/** Fortschritt auf der Piste (Bogenlänge) und Abstand zur Mittellinie; `hint` = letzter Fortschritt */
export function pisteAt(a: number, x: number, z: number, hint = 0): { s: number; d: number } {
  const l = AREA_PISTE[a]; let acc = 0, best = { s: 0, d: 1e9 }, score = 1e9
  for (let i = 0; i < l.length - 1; i++) {
    const p = l[i], q = l[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), d = distSeg(x, z, p, q), t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (L * L))), s = acc + L * t, sc = d + Math.abs(s - hint) * 0.08
    if (sc < score) { score = sc; best = { s, d } }
    acc += L
  }
  return best
}
export interface SkiRun { a: number; t0: number; s: number; next: number; hit: number; miss: number; px: number; pz: number }
export type RunEvent = 'gate' | 'miss' | 'finish' | null
export const startRun = (a: number, x: number, z: number, now: number): SkiRun => ({ a, t0: now, s: pisteAt(a, x, z).s, next: 0, hit: 0, miss: 0, px: x, pz: z })
/** Ein Schritt; null, wenn man die Piste verlassen hat */
export function tickRun(r: SkiRun, x: number, z: number): { r: SkiRun; ev: RunEvent } | null {
  const p = pisteAt(r.a, x, z, r.s), g = skiGates(r.a), L = lineLen(AREA_PISTE[r.a])
  if (p.d > 60) return null
  const n = { ...r, s: Math.max(r.s, p.s), px: x, pz: z }; let ev: RunEvent = null
  while (n.next < g.length && p.s >= g[n.next].s) { const q = g[n.next++], off = Math.abs((x - q.x) * q.nx + (z - q.z) * q.nz); if (off < GATE_HALF) { n.hit++; ev = 'gate' } else { n.miss++; ev = 'miss' } }
  if (p.s > L - 14) ev = 'finish'
  return { r: n, ev }
}
export const runTime = (r: SkiRun, now: number): number => (now - r.t0) / 1000 + r.miss * GATE_PENALTY
