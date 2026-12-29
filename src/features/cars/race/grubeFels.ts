import { AIR, FEST, GR, MUND, PFEILER, artBild as art, pfeiler, rausch } from './grube'
/** Aus den gegrabenen Zellen wird runder, rauer Fels: Die Oberfläche liegt immer etwas im Gestein (nie im begehbaren Raum), mal tief ausgebrochen, mal knapp. Der Boden bleibt flach. Reine Rechnung (Surface Nets). */
export const S = 4, H = GR.c / S, X0 = GR.x0, Y0 = -GR.b0 * GR.c, Z0 = GR.z - (GR.nz * GR.c) / 2, C = GR.c
const NX = GR.nx * S + 1, NY = GR.ny * S + 1, NZ = GR.nz * S + 1
/** angefangenes Loch im Fels: wächst beim Graben */
export interface Kerbe { x: number; y: number; z: number; r: number }
export const kerben = new Map<number, Kerbe>()
let kBild: Kerbe[] | null = null
/** Angefangene Löcher festhalten (zusammen mit halteFest in grube.ts) */
export const halteKerben = (): void => { kBild = [...kerben.values()].map((q) => ({ ...q })) }
let cache: Float32Array = new Float32Array(0)
/** Wie weit der Fels an dieser Stelle ausgebrochen ist: [Wände und Decke, Boden] */
function tiefe(i: number, j: number, k: number): number { if (!cache.length) cache = new Float32Array(NX * NY * NZ * 2).fill(NaN); const n = (i + NX * (j + NY * k)) * 2; if (Number.isNaN(cache[n])) { const x = i * H, y = j * H, z = k * H, a = rausch(x * 0.42 + 9, y * 0.42, z * 0.42), b = rausch(x * 1.25, y * 1.25 + 30, z * 1.25), m = Math.min(1, x / 1.4); cache[n] = Math.min(0.98, 0.06 + 1.05 * a ** 1.7 + 0.32 * b * a) * (0.05 + 0.95 * m); cache[n + 1] = 0.015 + 0.05 * b } return n }
/** Feld: < 0 frei, > 0 Fels */
export function feld(i: number, j: number, k: number): number {
  // Vordere Wand: Vor der ersten Zelle ist überall Fels, nur das Mundloch bleibt offen
  if (i < 0) return j * H > GR.b0 * C + 0.01 && j * H < GR.b0 * C + MUND - 0.01 && Math.abs(Z0 + k * H - GR.z) < 3.59 ? -0.3 : 1
  i = Math.min(NX - 1, i); if (j < 0 || k < 0 || j >= NY || k >= NZ) return 1
  const x = i * H, y = j * H, z = k * H, R = 1.05, a0 = Math.max(0, Math.floor((x - R) / C)), a1 = Math.floor((x + R) / C), b0 = Math.floor((y - R) / C), b1 = Math.floor((y + R) / C), c0 = Math.floor((z - R) / C), c1 = Math.floor((z + R) / C); let best = 1e9, vy = 0
  for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { if (art(a, b, c) !== AIR) continue; const dx = Math.max(a * C - x, 0, x - (a + 1) * C), dy = Math.max(b * C - y, 0, y - (b + 1) * C), dz = Math.max(c * C - z, 0, z - (c + 1) * C), d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; vy = y < b * C ? dy : 0 } }
  const pf = best < 4 ? pfeiler(X0 + x, Y0 + y, Z0 + z, art) : 9; let f = 1; if (best < 4) { const d = Math.sqrt(best), n = tiefe(i, j, k), u = d > 0 ? vy / d : y / C === Math.round(y / C) && boden(x, y, z) ? 1 : 0; f = d - (cache[n] * (1 - u) + cache[n + 1] * u) * Math.min(1, Math.max(0.03, (pf - 0.6) / 1.4)) }
  for (const q of kBild ?? kerben.values()) { const e = Math.hypot(q.x - X0 - x, q.y - Y0 - y, q.z - Z0 - z) - q.r; if (e < f) f = e }
  if (pf < PFEILER) f = Math.max(f, PFEILER - pf)
  return f
}
/** Punkt genau auf einer Bodenkante: darunter Fels, darüber Luft */
const boden = (x: number, y: number, z: number): boolean => { let da = false; const j = Math.round(y / C); for (const a of [-0.01, 0.01]) for (const b of [-0.01, 0.01]) { const i = Math.floor((x + a) / C), k = Math.floor((z + b) / C); if (art(i, j, k) === AIR && art(i, j - 1, k) === AIR) return false; if (art(i, j, k) === AIR) da = true } return da }
export interface Haut { p: number[]; n: number[]; ix: number[] }
/** Oberfläche eines Stücks (Zellen a·CH … (a+1)·CH) */
export function haut(a: number, b: number, c: number, CH: number): Haut | null {
  let luft = (kBild ? kBild.length : kerben.size) > 0; for (let k = c * CH - 1; !luft && k <= (c + 1) * CH; k++) for (let j = b * CH - 1; !luft && j <= (b + 1) * CH; j++) for (let i = a * CH - 1; i <= (a + 1) * CH; i++) if (i >= 0 && art(i, j, k) === AIR) { luft = true; break } if (!luft) return null
  const n = CH * S, si = a * n - 1, sj = b * n - 1, sk = c * n - 1, M = n + 2, F = new Float32Array(M * M * M), id = new Int32Array(M * M * M).fill(-1), at = (i: number, j: number, k: number) => i + M * (j + M * k), p: number[] = [], nn: number[] = [], ix: number[] = []
  for (let k = 0; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) F[at(i, j, k)] = feld(si + i, sj + j, sk + k)
  const kante = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const, v = new Float32Array(8)
  for (let k = 0; k < M - 1; k++) for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { v[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (v[q] > 0) m |= 1 << q } if (m === 0 || m === 255) continue
    let x = 0, y = 0, z = 0, e = 0; for (const [s, t] of kante) { if (v[s] > 0 === v[t] > 0) continue; const u = v[s] / (v[s] - v[t]); x += (s & 1) + ((t & 1) - (s & 1)) * u; y += ((s >> 1) & 1) + (((t >> 1) & 1) - ((s >> 1) & 1)) * u; z += (s >> 2) + ((t >> 2) - (s >> 2)) * u; e++ }
    const gx = v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6], gy = v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5], gz = v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3], l = Math.hypot(gx, gy, gz) || 1
    id[at(i, j, k)] = p.length / 3; p.push(X0 + (si + i + x / e) * H, Y0 + (sj + j + y / e) * H, Z0 + (sk + k + z / e) * H); nn.push(-gx / l, -gy / l, -gz / l)
  }
  for (let k = 1; k < M - 1; k++) for (let j = 1; j < M - 1; j++) for (let i = a ? 1 : 0; i < M - 1; i++) { const o = F[at(i, j, k)] > 0; for (let d = 0; d < (i ? 3 : 1); d++) { if (o === F[at(i + (d === 0 ? 1 : 0), j + (d === 1 ? 1 : 0), k + (d === 2 ? 1 : 0))] > 0) continue; const w = (u: number, t: number) => id[d === 0 ? at(i, j - u, k - t) : d === 1 ? at(i - t, j, k - u) : at(i - u, j - t, k)], A = w(0, 0), B = w(1, 0), D = w(1, 1), E = w(0, 1); if (A < 0 || B < 0 || D < 0 || E < 0) continue; if (o) ix.push(A, B, D, A, D, E); else ix.push(A, D, B, A, E, D) } }
  return ix.length ? { p, n: nn, ix } : null
}
/** Gestein an einem Punkt der Oberfläche (n zeigt in den Raum) */
export function gesteinAn(x: number, y: number, z: number, nx: number, ny: number, nz: number): number { for (const e of [0.12, 0.45, 0.9]) { const t = art(Math.floor((x - nx * e - X0) / C), Math.floor((y - ny * e - Y0) / C), Math.floor((z - nz * e - Z0) / C)); if (t !== AIR && t !== -1) return t } return FEST }
/** Wandpunkt der Zelle nach außen auf die sichtbare Felsfläche schieben */
export function aufFels(x: number, y: number, z: number, nx: number, ny: number, nz: number): [number, number, number] { const f = (e: number) => { const i = (x + nx * e - X0) / H, j = (y + ny * e - Y0) / H, k = (z + nz * e - Z0) / H, a = Math.floor(i), b = Math.floor(j), c = Math.floor(k), u = i - a, v = j - b, w = k - c, m = (p: number, q: number, t: number) => p + (q - p) * t; return m(m(m(feld(a, b, c), feld(a + 1, b, c), u), m(feld(a, b + 1, c), feld(a + 1, b + 1, c), u), v), m(m(feld(a, b, c + 1), feld(a + 1, b, c + 1), u), m(feld(a, b + 1, c + 1), feld(a + 1, b + 1, c + 1), u), v), w) }; let e = 0; while (e < 1 && f(e) < 0) e += 0.1; return [x + nx * e, y + ny * e, z + nz * e] }
