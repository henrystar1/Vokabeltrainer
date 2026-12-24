import { noise2 } from './terrain'
import { AREA_CFG, AREA_PISTE, AREA_TRAIL, distSeg, type Pt } from './skislope'

/** Die drei Berge als echtes Gelände: Grate, Rinnen und ein spitzer, versetzter Gipfel. In dieses Gelände werden Bergstraße (Serpentinen mit Kehren),
 *  Skipiste, Mountainbike-Trail und die Flächen der Seilbahnstationen eingeschnitten. Ergebnis ist ein 5-m-Höhenraster, das Physik und Zeichnung gemeinsam benutzen. */
export interface Mountain { x: number; z: number; R: number; H: number; /** Straßenseite: Richtung (rad) vom Berg zur Zufahrt */ a0: number; dir: 1 | -1; /** Anzahl der Serpentinen-Schenkel */ turns: number }
export const PEAKS: ReadonlyArray<Mountain> = [
  { x: -480, z: 1250, R: 330, H: 195, a0: Math.PI / 2, dir: 1, turns: 3 },
  { x: 480, z: 1250, R: 330, H: 235, a0: -Math.PI / 2, dir: -1, turns: 3 },
  { x: 0, z: 1750, R: 330, H: 300, a0: Math.PI * 0.62, dir: 1, turns: 3 },
]
export const GRID = { x0: -860, z0: 880, cell: 5, nx: 344, nz: 252 }
const sm = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }
/** Talseite (Seilbahn): −x, beim gespiegelten Berg +x */
const tal = (i: number) => (AREA_CFG[i].mirror ? 1 : -1)
const PEAK_OFF = 48
const prof = (t: number) => 0.6 * Math.pow(t, 1.45) + 0.4 * sm(t)
/** Anteil 0 (Fuß) … 1 (Gipfel) entlang des Strahls vom versetzten Gipfel zum Fußkreis */
function tOf(i: number, x: number, z: number): number {
  const m = PEAKS[i], px = m.x - tal(i) * PEAK_OFF, dx = x - px, dz = z - m.z, d = Math.hypot(dx, dz)
  if (d < 1e-6) return 1
  const ux = dx / d, ox = px - m.x, an = Math.atan2(dx, dz), Re = m.R * (0.9 + 0.055 * Math.sin(3 * an + i * 2.1) + 0.045 * Math.sin(5 * an + i * 4.7)), b = ox * ux, c = ox * ox - Re * Re, s = -b + Math.sqrt(Math.max(0, b * b - c))
  return Math.max(0, 1 - d / s)
}
const ridge = (x: number, z: number) => 1 - Math.abs(2 * noise2(x, z) - 1)
/** Berg ohne Wege: Grundform mit Graten, Rinnen und Fels */
export function naturalPeak(i: number, x: number, z: number): number {
  const m = PEAKS[i], t = tOf(i, x, z); if (t <= 0) return 0
  const mid = sm(t * 3.2) * (1 - 0.55 * sm((t - 0.7) / 0.3)), k = i * 37.3
  const a = Math.atan2(x - m.x + tal(i) * PEAK_OFF, z - m.z)
  const rib = Math.cos(a * 5 + k + 2.4 * noise2(x / 140 + k, z / 140)) * 0.5 + Math.cos(a * 9 + 1.7 * k) * 0.22
  let h = m.H * prof(t)
  h += m.H * mid * (0.055 * rib + 0.12 * (ridge(x / 105 + k, z / 105) - 0.55) + 0.05 * (ridge(x / 46, z / 46 + k) - 0.5))
  h += mid * (5 * (noise2(x / 21, z / 21) - 0.5) + 2.2 * (ridge(x / 11, z / 11) - 0.5))
  return Math.max(0, h)
}

const dense = (l: Pt[], step: number): Pt[] => { const o: Pt[] = []; for (let i = 0; i < l.length - 1; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]), n = Math.max(1, Math.round(L / step)); for (let k = 0; k < n; k++) o.push([l[i][0] + ((l[i + 1][0] - l[i][0]) * k) / n, l[i][1] + ((l[i + 1][1] - l[i][1]) * k) / n]) } o.push(l[l.length - 1]); return o }
/** Bergstraße: Schenkel quer zum Hang auf der Zufahrtsseite, verbunden durch Kehren; endet am Aussichtsparkplatz unter dem Gipfel */
const roads: Pt[][] = []
export function mountainRoad(i: number): Pt[] {
  if (roads[i]) return roads[i]
  const m = PEAKS[i], n = m.turns, top = [0.62, 0.56, 0.48][i], sweep = 1.3
  // Radius, bei dem die Grundform die Höhe f·H erreicht
  const rAt = (f: number) => { let a = 0, b = 1; for (let k = 0; k < 24; k++) { const c = (a + b) / 2; if (prof(c) < f) a = c; else b = c } return m.R * (1 - a) }
  const P = (a: number, r: number): Pt => [m.x + r * Math.sin(m.a0 + a), m.z + r * Math.cos(m.a0 + a)]
  const raw: Pt[] = [P(0, m.R * 1.02), P(0.02 * m.dir, m.R * 0.97)]
  for (let k = 0; k < n; k++) {
    const s = (k % 2 ? -1 : 1) * m.dir, r0 = rAt(top * (k / n) + 0.012), r1 = rAt(top * ((k + 0.72) / n) + 0.012), r2 = rAt(top * ((k + 1) / n) + 0.012), a0 = k === 0 ? 0.1 * s : -s * sweep, a1 = s * sweep
    const N = k === 0 ? 14 : 26
    for (let q = 0; q <= N; q++) { const f = q / N; raw.push(P(a0 + (a1 - a0) * f, r0 + (r1 - r0) * f)) }
    if (k < n - 1) { const rc = (r1 + r2) / 2, hr = Math.max(11, (r1 - r2) / 2); for (let q = 1; q < 8; q++) { const w = (q / 8) * Math.PI; raw.push(P(a1 + (s * hr * Math.sin(w) * 1.15) / rc, rc + hr * Math.cos(w))) } }
  }
  return (roads[i] = dense(raw, 6))
}

interface Carve { pts: Pt[]; y: number[]; half: number; k: number }
/** Weiter Hang mit Stufen: steile und flache Stücke im Wechsel, immer bergab */
function pisteHeights(i: number, pts: Pt[], waves: number, amp: number, yTop: number, yEnd: number): number[] {
  const n = pts.length, nat = pts.map(([x, z]) => naturalPeak(i, x, z)), w = Math.max(3, Math.round(n / 9))
  const lp = nat.map((_, q) => { let s = 0, c = 0; for (let k = Math.max(0, q - w); k <= Math.min(n - 1, q + w); k++) { s += nat[k]; c++ } return s / c })
  lp[0] = yTop; for (let q = 1; q < n; q++) { const f = Math.min(1, q / (w * 1.2)); lp[q] = yTop * (1 - f) + lp[q] * f }
  for (let q = 1; q < n; q++) lp[q] = Math.min(lp[q], lp[q - 1] - 0.12) // immer bergab
  const drop = Math.max(1, lp[0] - lp[n - 1]), out: number[] = [], wt: number[] = []
  // Gefälle je Abschnitt umverteilen: Steilhang – Flachstück – Steilhang
  for (let q = 1; q < n; q++) { const u = (q / n) * waves * Math.PI * 2; const v = 1 + amp * Math.sin(u) + 0.25 * amp * Math.sin(2.7 * u + 1); wt.push((lp[q - 1] - lp[q]) * (0.55 + 0.35 * v) + (drop / n) * 0.1 * v) }
  const sum = wt.reduce((a, b) => a + b, 0), f = (yTop - yEnd) / sum; let y = yTop; out.push(y); for (const v of wt) { y -= v * f; out.push(y) }
  return out
}
export const talPos = (i: number): Pt => [PEAKS[i].x + tal(i) * 320, PEAKS[i].z]
export const bergPos = (i: number): Pt => [PEAKS[i].x + tal(i) * 35, PEAKS[i].z]
/** Höhe der ebenen Flächen für Tal- und Bergstation */
export const talY = (): number => 1.2
export const bergY = (i: number): number => Math.round(PEAKS[i].H * 0.8)

let grid: Float32Array | null = null
export function peakGrid(): Float32Array {
  if (grid) return grid
  const { x0, z0, cell, nx, nz } = GRID, W = nx + 1, g = new Float32Array(W * (nz + 1))
  for (let i = 0; i < PEAKS.length; i++) {
    const m = PEAKS[i], i0 = Math.max(0, Math.floor((m.x - m.R - x0) / cell)), i1 = Math.min(nx, Math.ceil((m.x + m.R - x0) / cell)), j0 = Math.max(0, Math.floor((m.z - m.R - z0) / cell)), j1 = Math.min(nz, Math.ceil((m.z + m.R - z0) / cell)), w = i1 - i0 + 1
    const h = new Float32Array(w * (j1 - j0 + 1))
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) h[(j - j0) * w + q - i0] = naturalPeak(i, x0 + q * cell, z0 + j * cell)
    const road = mountainRoad(i), pi = dense(AREA_PISTE[i], 5), tr = dense(AREA_TRAIL[i], 5)
    const roadTop = naturalPeak(i, ...road[road.length - 1]) * 0.35 + m.H * [0.62, 0.56, 0.48][i] * 0.65
    // Höhe entlang der Straße: gleichmäßig bergauf, in den Kehren fast eben (sonst kippt die Fahrbahn zur Seite)
    const turn = road.map((_, k) => { const a = road[Math.max(0, k - 2)], b = road[k], c = road[Math.min(road.length - 1, k + 2)]; let d = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) })
    const wt = road.map((p, k) => { if (!k) return 0; let t = 0; for (let q = Math.max(0, k - 3); q <= Math.min(road.length - 1, k + 3); q++) t = Math.max(t, turn[q]); return Math.hypot(p[0] - road[k - 1][0], p[1] - road[k - 1][1]) * (k < 3 ? 0 : 1 - 0.92 * sm((t - 0.25) / 0.35)) })
    const sumW = wt.reduce((a, b) => a + b, 0); let acc = 0; const ry = wt.map((w) => (acc += w) * (roadTop / sumW))
    const lines: Carve[] = [
      { pts: tr, y: pisteHeights(i, tr, 7, 0.75, naturalPeak(i, ...tr[0]), 1), half: 4.5, k: 0.85 },
      { pts: pi, y: pisteHeights(i, pi, i === 2 ? 6 : 4.5, 0.85, bergY(i), talY()), half: 11, k: 0.6 },
      { pts: road, y: ry, half: 11.5, k: 0.95 },
    ]
    // Wege einschneiden: auf der Trasse eben, daneben Böschung mit begrenzter Neigung (Einschnitt bzw. Damm)
    const lane = new Float32Array(h.length).fill(1e9) // Abstand zum nächsten Weg
    for (const l of lines) {
      const reach = 36, best = new Float32Array(h.length).fill(1e9), ty = new Float32Array(h.length), sw = new Float64Array(h.length), sy = new Float64Array(h.length)
      for (let s = 0; s < l.pts.length - 1; s++) {
        const a = l.pts[s], b = l.pts[s + 1], q0 = Math.max(i0, Math.floor((Math.min(a[0], b[0]) - reach - x0) / cell)), q1 = Math.min(i1, Math.ceil((Math.max(a[0], b[0]) + reach - x0) / cell)), k0 = Math.max(j0, Math.floor((Math.min(a[1], b[1]) - reach - z0) / cell)), k1 = Math.min(j1, Math.ceil((Math.max(a[1], b[1]) + reach - z0) / cell))
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1
        for (let j = k0; j <= k1; j++) for (let q = q0; q <= q1; q++) {
          const x = x0 + q * cell, z = z0 + j * cell, d = distSeg(x, z, a, b), k = (j - j0) * w + q - i0, f0 = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), g0 = Math.exp((-d * d) / 60)
          sw[k] += g0; sy[k] += g0 * (l.y[s] + (l.y[s + 1] - l.y[s]) * f0) // nah beieinander liegende Schenkel gehen weich ineinander über
          if (d < best[k]) { best[k] = d; const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); ty[k] = l.y[s] + (l.y[s + 1] - l.y[s]) * f }
        }
      }
      for (let k = 0; k < h.length; k++) { const d = best[k]; if (d < l.half + 4 && sw[k] > 1e-6) ty[k] = sy[k] / sw[k]; lane[k] = Math.min(lane[k], d - l.half); if (d > reach) continue; const lim = Math.max(0, d - l.half) * l.k; const f = sm((reach - d) / 14); const v = Math.max(ty[k] - lim, Math.min(ty[k] + lim, h[k])); h[k] = h[k] + (v - h[k]) * f }
    }
    // Böschungen glätten (nur neben den Trassen): keine gezackten Wände
    for (let it = 0; it < 9; it++) { const o = h.slice(); for (let j = 1; j < j1 - j0; j++) for (let q = 1; q < w - 1; q++) { const k = j * w + q, la = lane[k]; if (la < -2.5 || la > 24) continue; const m2 = 0.62 * sm((la + 2.5) / 3), g2 = (o[k - 1] + o[k + 1] + o[k - w] + o[k + w]) * 0.17 + (o[k - w - 1] + o[k - w + 1] + o[k + w - 1] + o[k + w + 1]) * 0.08; h[k] = o[k] + (g2 - o[k]) * m2 } }
    // Zerklüfteter Fels abseits der Wege: Kanten, Rippen und Absätze an steilen Stellen
    { const o = h.slice(); for (let j = 1; j < j1 - j0; j++) for (let q = 1; q < w - 1; q++) {
      const k = j * w + q, x = x0 + (i0 + q) * cell, z = z0 + (j0 + j) * cell, st = Math.hypot(o[k + 1] - o[k - 1], o[k + w] - o[k - w]) / (2 * cell), f = sm(lane[k] / 13) * sm((st - 0.25) * 1.8) * sm(o[k] / 40)
      if (f <= 0) continue
      const c = 15 * (ridge(x / 37 + 5, z / 37) - 0.55) + 8 * (ridge(x / 17, z / 17 + 3) - 0.5) + 3.5 * (noise2(x / 6, z / 6) - 0.5), y = o[k] + c, ledge = 13, u = y / ledge + 0.7 * noise2(x / 60, z / 60), fl = Math.floor(u)
      h[k] = o[k] + (c + (fl + sm((u - fl - 0.25) * 1.7) - u) * ledge * 0.55) * f
    } }
    // Stationsflächen
    for (const [[cx, cz], y, r] of [[[bergPos(i)[0] - tal(i) * 10, m.z] as Pt, bergY(i), 27], [[talPos(i)[0] + tal(i) * 8, m.z] as Pt, talY(), 27]] as const)
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const k = (j - j0) * w + q - i0, d = Math.hypot(x0 + q * cell - cx, z0 + j * cell - cz); if (d > r + 60) continue; const lim = Math.max(0, d - r) * 0.8, v = Math.max(y - lim, Math.min(y + lim, h[k])); h[k] += (v - h[k]) * sm((r + 60 - d) / 25) }
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const x = x0 + q * cell, z = z0 + j * cell, d = Math.hypot(x - m.x, z - m.z), k = j * W + q; if (d < m.R) g[k] = Math.max(g[k], h[(j - j0) * w + q - i0] * sm((m.R - d) / 9)) }
  }
  grid = g
  return g
}
/** Höhe der Berge bei (x, z), auf den gezeichneten Dreiecken */
export function peakH(x: number, z: number): number {
  const { x0, z0, cell, nx, nz } = GRID, fx = (x - x0) / cell, fz = (z - z0) / cell
  if (fx < 0 || fz < 0 || fx >= nx || fz >= nz) return 0
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, g = peakGrid(), k = j * (nx + 1) + i, a = g[k], b = g[k + 1], c = g[k + nx + 1], d = g[k + nx + 2]
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
}
