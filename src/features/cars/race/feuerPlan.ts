import { ARTEN, istRakete, type Art, type Vorrat } from './silvester'

/** Selbst gebautes Feuerwerk: Teile frei hingestellt und mit Zündschnüren verbunden. Reine Daten, x = rechts, y = nach vorn (Meter vom Platz aus). */
export interface Teil { a: Art; x: number; y: number; /** Drehung (Grad) */ r: number; /** Neigung nach vorn (Grad, 0 = senkrecht) */ n: number }
/** Schnur zwischen zwei Teilen (−1 = Zündpunkt), brennt `s` Sekunden */
export interface Schnur { a: number; b: number; s: number }
export interface Plan { /** Zündpunkt */ z: [number, number]; t: Teil[]; k: Schnur[] }
export const FELD = 24, S_MAX = 60, MAX = 120, MAX_ADMIN = 500, NEIG_MAX = 40
export const leererPlan = (): Plan => ({ z: [0, 1.5], t: [], k: [] })
export const ort = (p: Plan, i: number): [number, number] => (i < 0 ? p.z : [p.t[i].x, p.t[i].y])
export const abstand = (p: Plan, a: number, b: number): number => { const q = ort(p, a), w = ort(p, b); return Math.hypot(q[0] - w[0], q[1] - w[1]) }
export const rund = (v: number, n = 100): number => Math.round(v * n) / n
/** übliche Schnur: so schnell brennt sie, wenn man nichts einstellt */
export const normal = (p: Plan, a: number, b: number): number => Math.max(0.2, rund(abstand(p, a, b) * 0.4, 10))
/** Wann brennt es an jedem Teil? Kürzester Weg vom Zündpunkt; null = nicht angeschlossen. `ab` = Teil, von dem die Flamme kam */
export function zeiten(p: Plan): { t: Array<number | null>; start: number } {
  const n = p.t.length, d = new Array<number>(n + 1).fill(Infinity), fertig = new Array<boolean>(n + 1).fill(false), nach: Array<Array<[number, number]>> = Array.from({ length: n + 1 }, () => []); d[0] = 0
  for (const k of p.k) if (k.a !== k.b && k.a < n && k.b < n) { nach[k.a + 1].push([k.b + 1, k.s]); nach[k.b + 1].push([k.a + 1, k.s]) }
  for (;;) { let u = -1, b = Infinity; for (let i = 0; i <= n; i++) if (!fertig[i] && d[i] < b) { b = d[i]; u = i } if (u < 0) break; fertig[u] = true; for (const [v, s] of nach[u]) if (d[u] + s < d[v]) d[v] = d[u] + s }
  return { t: d.slice(1).map((v) => (v === Infinity ? null : rund(v))), start: nach[0].length }
}
/** So lange ist ein Teil zu sehen (für die Zeitleiste) */
export const DAUER: Record<Art, number> = { erbse: 0.3, kerze: 34, boeller: 0.4, kette: 1.6, kreisel: 4.6, vulkan: 15, bat16: 14, bat49: 18, rgold: 5, rbunt: 4, rblink: 4 }
export const dauer = (p: Plan): number => { const z = zeiten(p).t; return p.t.reduce((m, q, i) => (z[i] === null ? m : Math.max(m, z[i]! + DAUER[q.a])), 0) }
export function verbrauch(p: Plan): Vorrat { const v: Vorrat = {}; for (const q of p.t) v[q.a] = (v[q.a] ?? 0) + 1; return v }
/** Teil entfernen; Schnüre daran verschwinden, die übrigen Nummern rutschen nach */
export function ohne(p: Plan, i: number): Plan { const f = (n: number) => (n > i ? n - 1 : n); return { ...p, t: p.t.filter((_, k) => k !== i), k: p.k.filter((k) => k.a !== i && k.b !== i).map((k) => ({ ...k, a: f(k.a), b: f(k.b) })) } }
/** verbinden (oder eine vorhandene Schnur behalten) */
export function verbinde(p: Plan, a: number, b: number, s?: number): Plan { if (a === b || p.k.some((k) => (k.a === a && k.b === b) || (k.a === b && k.b === a))) return p; return { ...p, k: [...p.k, { a, b, s: s ?? normal(p, a, b) }] } }
/** alles, was noch lose ist, der Reihe nach anschließen: immer das nächstgelegene Teil */
export function autoKabel(p: Plan, s: number | null): Plan {
  let q = p; const lose = new Set(zeiten(p).t.flatMap((v, i) => (v === null ? [i] : []))); let von = -1
  if (lose.size < p.t.length) { let spaet = -1; zeiten(p).t.forEach((v, i) => { if (v !== null && v > spaet) { spaet = v; von = i } }) }
  while (lose.size) { let b = -1, e = Infinity; for (const i of lose) { const l = abstand(q, von, i); if (l < e) { e = l; b = i } } q = verbinde(q, von, b, s ?? undefined); lose.delete(b); von = b }
  return q
}
const zahl = (v: unknown, a: number, b: number): number => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : a }
/** kurz fürs Netz und zum Speichern */
export const kurz = (p: Plan) => ({ z: p.z.map((v) => rund(v)), t: p.t.map((q) => [ARTEN.indexOf(q.a), rund(q.x), rund(q.y), Math.round(q.r), Math.round(q.n)]), k: p.k.map((k) => [k.a, k.b, rund(k.s, 10)]) })
export function liesPlan(x: unknown): Plan | null {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>; if (!Array.isArray(o.t) || !Array.isArray(o.k) || !Array.isArray(o.z)) return null
  const t = (o.t as unknown[]).slice(0, MAX_ADMIN).flatMap((q): Teil[] => { if (!Array.isArray(q)) return []; const a = ARTEN[Number(q[0])]; return a ? [{ a, x: zahl(q[1], -FELD / 2, FELD / 2), y: zahl(q[2], 0, FELD), r: zahl(q[3], -360, 360), n: zahl(q[4], 0, NEIG_MAX) }] : [] })
  if (t.length !== Math.min(o.t.length, MAX_ADMIN)) return null
  const k = (o.k as unknown[]).slice(0, MAX_ADMIN * 3).flatMap((q): Schnur[] => { if (!Array.isArray(q)) return []; const a = Number(q[0]), b = Number(q[1]); return Number.isInteger(a) && Number.isInteger(b) && a >= -1 && b >= -1 && a < t.length && b < t.length && a !== b ? [{ a, b, s: zahl(q[2], 0, S_MAX) }] : [] })
  return { z: [zahl(o.z[0], -FELD / 2, FELD / 2), zahl(o.z[1], 0, FELD)], t, k }
}
/** Schnur mit Durchhang: Punkte von a nach b, zusammen etwa `lang` Meter (Schlangenlinie, wenn sie länger als der Abstand ist) */
export function schlange(a: readonly [number, number], b: readonly [number, number], lang: number): Array<[number, number]> {
  const dx = b[0] - a[0], dy = b[1] - a[1], D = Math.hypot(dx, dy) || 0.01, nx = -dy / D, ny = dx / D, extra = Math.max(0, lang - D), w = Math.max(1, Math.min(12, Math.round(D / 0.55))), n = Math.max(8, w * 12)
  const bau = (A: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = i / n, s = Math.sin(t * Math.PI * 2 * w) * A * Math.min(1, t * 6, (1 - t) * 6); return [a[0] + dx * t + nx * s, a[1] + dy * t + ny * s] }), L = (p: Array<[number, number]>) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0)
  if (extra < 0.03) return bau(0); let lo = 0, hi = 1.4; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (L(bau(m)) < lang) lo = m; else hi = m } return bau(lo)
}

/* ---- Vorlagen ---- */
const reihe = (arten: Art[], pos: (i: number) => [number, number, number, number], s: (i: number) => number): Plan => { const t = arten.map((a, i): Teil => { const [x, y, r, n] = pos(i); return { a, x: rund(x), y: rund(y), r, n } }); return { z: [0, 1.5], t, k: t.map((_, i) => ({ a: i - 1, b: i, s: i ? s(i) : 4 })) } }
export const VORLAGEN: ReadonlyArray<{ name: string; bau: () => Plan }> = [
  { name: 'Reihe', bau: () => reihe(Array.from({ length: 8 }, (_, i): Art => (i % 2 ? 'boeller' : 'vulkan')), (i) => [-7 + i * 2, 9, 0, 0], () => 1) },
  { name: 'Fächer', bau: () => reihe(Array.from({ length: 9 }, (): Art => 'rbunt'), (i) => [-4 + i, 9, i < 4 ? -90 : 90, Math.abs(i - 4) * 7], () => 0.3) },
  { name: 'Kreis', bau: () => reihe(Array.from({ length: 10 }, (_, i): Art => (i % 2 ? 'bat16' : 'vulkan')), (i) => { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; return [Math.cos(a) * 6, 13 + Math.sin(a) * 6, 0, 0] }, () => 1.5) },
  { name: 'Herz', bau: () => reihe(Array.from({ length: 16 }, (): Art => 'vulkan'), (i) => { const a = Math.PI + (i / 16) * Math.PI * 2; return [16 * Math.sin(a) ** 3 * 0.42, 14 + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.42, 0, 0] }, () => 0.2) },
  { name: 'Finale', bau: () => { const p = reihe(['vulkan', 'vulkan', 'vulkan', 'bat16', 'bat16', 'rgold', 'rgold', 'rgold', 'rbunt', 'rbunt', 'bat49', 'bat49'], (i) => [[-4, 0, 4, -3, 3, -5, 0, 5, -2.5, 2.5, -2, 2][i], [6, 5, 6, 9, 9, 12, 12, 12, 14, 14, 17, 17][i], 0, 0], (i) => [0, 1, 1, 4, 2, 5, 0.8, 0.8, 2, 0.5, 3, 0.2][i]); return p } },
]
export const zuVorrat = (p: Plan, v: Vorrat): Plan => { const rest: Vorrat = { ...v }, w: number[] = []; let q = p; p.t.forEach((t, i) => { if ((rest[t.a] ?? 0) > 0) rest[t.a]!--; else w.push(i) }); for (const i of w.reverse()) q = ohne(q, i); return q }
export { istRakete }
