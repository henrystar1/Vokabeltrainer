/** Freibad (Update 211, seit 213 groß am Stadtrand): reine Daten und Formeln (ohne three). u = x − cx, v = z − cz, Eingang zur Stadt hin (−v). */
export const BAD = { cx: -150, cz: 890, /** halbe Länge in u und v (Zaun) */ hu: 89.5, hv: 69.5, /** Halbe Breite des Eingangs */ gate: 5, /** Wasserspiegel (gerechnet mit Boden 0) */ water: -0.06 }
export interface Rect { u0: number; u1: number; v0: number; v1: number }
/** Becken: 50-Meter-Bahnen, Springer, Spaßbecken, Rutschenbecken, Wellenbad (am Rand v1 läuft man hinein wie am Strand) */
export const POOLS: ReadonlyArray<Rect & { id: 'bahnen' | 'sprung' | 'spass' | 'rutschen' | 'wellen'; deep: number }> = [
  { id: 'bahnen', u0: -82, u1: -32, v0: -26, v1: -1, deep: 2.2 }, { id: 'sprung', u0: -82, u1: -58, v0: 14, v1: 40, deep: 5 },
  { id: 'spass', u0: -18, u1: 20, v0: -30, v1: -6, deep: 1.6 }, { id: 'rutschen', u0: -24, u1: 14, v0: 10, v1: 32, deep: 1.7 }, { id: 'wellen', u0: 36, u1: 82, v0: -28, v1: 8, deep: 2.6 },
]
/** Planschbecken: niedrige Umrandung, man watet hindurch */
export const KIDS: Rect = { u0: 44, u1: 62, v0: 20, v1: 31 }
const on = (r: Rect, u: number, v: number, m = 0) => u > r.u0 + m && u < r.u1 - m && v > r.v0 + m && v < r.v1 - m
/** Liegt der Punkt auf dem Gelände? */
export const inBad = (x: number, z: number, m = 0): boolean => Math.abs(x - BAD.cx) < BAD.hu + m && Math.abs(z - BAD.cz) < BAD.hv + m
/** Tiefe des Beckens an dieser Stelle (0 = kein Becken); das Wellenbad fällt vom Strand her ab */
export function badDepth(x: number, z: number): number {
  const u = x - BAD.cx, v = z - BAD.cz; if (Math.abs(u) > 88 || Math.abs(v) > 60) return 0
  for (const p of POOLS) if (on(p, u, v)) return p.id === 'wellen' ? Math.min(p.deep, ((p.v1 - v) / 22) * p.deep) : p.deep
  return 0
}
/** Ab hier schwimmt man; flacher watet man */
export const SWIM_DEPTH = 1.05
export const inBath = (x: number, z: number): boolean => badDepth(x, z) > SWIM_DEPTH
/** Wellen im Wellenbad (m über dem Spiegel): laufen vom tiefen Ende zum Strand, für alle gleich (`sec` = Uhrzeit). Immer 40 s Wellen, 20 s Pause. */
export function waveAt(x: number, z: number, sec: number): number {
  const p = POOLS[4], u = x - BAD.cx, v = z - BAD.cz; if (!on(p, u, v)) return 0
  const t = sec % 60, on0 = Math.min(1, t / 4, Math.max(0, (40 - t) / 4)); if (on0 <= 0) return 0
  const k = (v - p.v0) / (p.v1 - p.v0); return on0 * 0.42 * (1 - k * 0.75) * Math.sin(sec * 2.1 - (v - p.v0) * 0.42 + Math.sin(u * 0.12) * 0.4)
}

/** Sprungturm, Rutschenturm: ebene Platten und schräge Treppen (y0 am Anfang, y1 am Ende der Achse) */
export interface Deck extends Rect { y0: number; y1: number; axis: 'u' | 'v'; kind: 'platte' | 'treppe' | 'brett' }
const dk = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, axis: 'u' | 'v', kind: Deck['kind']): Deck => ({ u0, u1, v0, v1, y0, y1, axis, kind })
export const DECKS: ReadonlyArray<Deck> = [
  // zwei federnde Einmeterbretter
  dk(-55, -52.6, 23.4, 24.2, 1, 0, 'u', 'treppe'), dk(-62, -55, 23.4, 24.2, 1, 1, 'u', 'brett'), dk(-55, -52.6, 26.4, 27.2, 1, 0, 'u', 'treppe'), dk(-62, -55, 26.4, 27.2, 1, 1, 'u', 'brett'),
  // Turm mit 3, 5, 7,5 und 10 Metern: Treppen im Zickzack
  dk(-48.4, -46.8, 20, 30, 0, 3, 'v', 'treppe'), dk(-60.6, -46.8, 30, 33.4, 3, 3, 'v', 'platte'), dk(-50, -48.4, 20, 30, 5, 3, 'v', 'treppe'), dk(-61, -46.8, 16.6, 20, 5, 5, 'v', 'platte'),
  dk(-48.4, -46.8, 20, 30, 5, 7.5, 'v', 'treppe'), dk(-62.2, -46.8, 30, 33.4, 7.5, 7.5, 'v', 'platte'), dk(-50, -48.4, 20, 30, 10, 7.5, 'v', 'treppe'), dk(-63.4, -46.8, 16.6, 20, 10, 10, 'v', 'platte'),
  // Rutschenturm mit 7 und 14 Metern
  dk(18, 32, 50.6, 52.2, 0, 3.5, 'u', 'treppe'), dk(32, 34, 50.6, 53.8, 3.5, 3.5, 'u', 'platte'), dk(18, 32, 52.2, 53.8, 7, 3.5, 'u', 'treppe'), dk(-16, 18, 50, 57, 7, 7, 'u', 'platte'),
  dk(18, 32, 50.6, 52.2, 7, 10.5, 'u', 'treppe'), dk(32, 34, 50.6, 53.8, 10.5, 10.5, 'u', 'platte'), dk(18, 32, 52.2, 53.8, 14, 10.5, 'u', 'treppe'), dk(8, 18, 50, 57, 14, 14, 'u', 'platte'),
]
const deckY = (d: Deck, u: number, v: number) => { const t = d.axis === 'u' ? (u - d.u0) / (d.u1 - d.u0) : (v - d.v0) / (d.v1 - d.v0); return d.y0 + (d.y1 - d.y0) * Math.max(0, Math.min(1, t)) }
/** Boden auf Türmen und Brettern unter den Füßen (−Infinity = keiner) */
export function badTop(x: number, z: number, y: number): number {
  const u = x - BAD.cx, v = z - BAD.cz; if (Math.abs(u) > 88 || Math.abs(v) > 60) return -Infinity
  let g = -Infinity; for (const d of DECKS) if (on(d, u, v)) { const h = deckY(d, u, v); if (h <= y + 0.6 && h > g) g = h } return g
}
/** Steht man vorn auf einem federnden Brett? */
export const onBoard = (x: number, z: number, y: number): boolean => { const u = x - BAD.cx, v = z - BAD.cz; return y > 0.8 && y < 1.6 && u < -58.5 && DECKS.some((d) => d.kind === 'brett' && on(d, u, v)) }
/** Runde Hindernisse: Bäume, Rettungsschwimmer-Stuhl, Wasserpilz, Stützen */
export const POSTS: ReadonlyArray<{ u: number; v: number; r: number; kind: 'baum' | 'stuhl' | 'pilz' | 'mast'; h?: number }> = [
  ...[[-84, -46], [-62, -44], [-40, -48], [-18, -44], [34, -46], [84, -44], [-84, 50], [-66, 56], [-44, 60], [-26, 62], [44, 60], [62, 56], [82, 62], [84, 34], [70, 40], [26, 2]].map(([u, v]) => ({ u, v, r: 0.45, kind: 'baum' as const })),
  { u: -29.6, v: -13.5, r: 0.8, kind: 'stuhl' }, { u: 53, v: 25.5, r: 0.35, kind: 'pilz' },
  ...[[-54.5, 18.3, 9.8], [-54.5, 31.7, 7.3], [-12, 53.5, 6.8], [0, 53.5, 6.8], [9.5, 55.5, 13.8], [16.5, 55.5, 13.8]].map(([u, v, h]) => ({ u, v, h, r: 0.32, kind: 'mast' as const })),
]
export function badPush(x: number, z: number, y: number): { nx: number; nz: number; depth: number } | null {
  const u = x - BAD.cx, v = z - BAD.cz; if (Math.abs(u) > 89 || Math.abs(v) > 69 || y > 2.4) return null
  for (const p of POSTS) { const du = u - p.u, dv = v - p.v, d = Math.hypot(du, dv); if (d < p.r) return { nx: d > 1e-6 ? du / d : 1, nz: d > 1e-6 ? dv / d : 0, depth: p.r - d } }
  return null
}
/** Feste Bauten [Mitte u, v, Breite, Tiefe, Höhe]: Kasse, Umkleiden, Kiosk */
export const HOUSES = { kasse: [12, -64, 9, 6, 3.4], umkleide: [-45, -65, 60, 6, 3.3], kiosk: [52, -64, 22, 6, 3.2] } as const
export const FENCE = 2.2
export function badBoxes(): Array<{ x: number; z: number; w: number; d: number; h: number }> {
  const U = BAD.hu, V = BAD.hv, G = BAD.gate, w = U - G, out: Array<[number, number, number, number, number]> = [[0, V, 2 * U, 0.4, FENCE], [-U, 0, 0.4, 2 * V, FENCE], [U, 0, 0.4, 2 * V, FENCE], [-(U + G) / 2, -V, w, 0.4, FENCE], [(U + G) / 2, -V, w, 0.4, FENCE], ...Object.values(HOUSES).map((q): [number, number, number, number, number] => [...q]), ...GATES.map((u): [number, number, number, number, number] => [u, -V, 0.5, 1.5, 1.1])]
  return out.map(([u, v, a, b, h]) => ({ x: BAD.cx + u, z: BAD.cz + v, w: a, d: b, h }))
}
/** Pfosten der Drehkreuze */
export const GATES = [-4, -2, 0, 2, 4] as const

// ── Rutschen ──
export type SlideId = 'kurve' | 'roehre' | 'welle' | 'freifall' | 'turbo'
export interface SlideDef { id: SlideId; name: string; /** Stützpunkte [u, y, v] */ pts: ReadonlyArray<readonly [number, number, number]>; /** Halber Durchmesser */ r: number; form: 'rinne' | 'rohr' | 'breit'; col: [number, number]; /** Reibung (Anteil der Schwerkraft), Luft- und Wasserwiderstand je m */ mu: number; drag: number; /** Ausrutschen vor dem Ende (m) */ brake: number }
export const SLIDES: ReadonlyArray<SlideDef> = [
  { id: 'kurve', name: 'Kurvenrutsche', r: 0.72, form: 'rinne', col: [0x16a8b8, 0xff8a1f], mu: 0.045, drag: 0.018, brake: 3, pts: [[-13, 7.05, 51], [-13.2, 6.7, 48], [-17, 6.2, 45.4], [-23, 5.65, 45.6], [-28.4, 5.05, 43.4], [-30.4, 4.45, 38.6], [-27.6, 3.85, 34.6], [-23, 3.35, 35.8], [-21, 2.85, 40], [-17.4, 2.25, 41.6], [-14.8, 1.65, 38.4], [-14.6, 1.05, 34.4], [-14.8, 0.55, 31], [-15, 0.3, 28.6]] },
  { id: 'roehre', name: 'Schwarzes Loch', r: 0.82, form: 'rohr', col: [0x3b1d6e, 0x7c3aed], mu: 0.05, drag: 0.018, brake: 3, pts: [[-7, 7.1, 51], [-7, 6.75, 48], [-5.4, 6.3, 45.2], [-2.2, 5.75, 43.8], [-1, 5.1, 41], [-2.2, 4.45, 38.2], [-5, 3.8, 37], [-7.8, 3.2, 38.2], [-9, 2.75, 41], [-7.8, 2.35, 43.6], [-4.8, 1.95, 44.4], [-1.9, 1.6, 42.8], [-1, 1.2, 39.6], [-1.1, 0.8, 35.4], [-1.2, 0.45, 31.4], [-1.2, 0.3, 28.6]] },
  { id: 'welle', name: 'Wellenrutsche', r: 2.1, form: 'breit', col: [0xffc62e, 0xe0392f], mu: 0.05, drag: 0.018, brake: 3, pts: [[4.5, 7.05, 51], [4.5, 6.85, 49.4], [4.5, 5.2, 46], [4.5, 4.7, 43.6], [4.5, 3.1, 40.6], [4.5, 2.7, 38.2], [4.5, 1.2, 35], [4.5, 0.6, 32.4], [4.5, 0.3, 29.4]] },
  { id: 'freifall', name: 'Freifall', r: 0.62, form: 'rinne', col: [0xe0392f, 0xffffff], mu: 0.03, drag: 0.012, brake: 13, pts: [[11, 14.05, 51], [11, 13.95, 49.5], [11, 12.4, 48.2], [11, 8.8, 47.3], [11, 5.2, 46.3], [11, 2.4, 44.6], [11, 1.15, 41.6], [11, 0.8, 37], [11, 0.55, 33], [11, 0.3, 28.8]] },
  { id: 'turbo', name: 'Adler-Rutsche', r: 0.8, form: 'rinne', col: [0x1f78c8, 0x9be15d], mu: 0.06, drag: 0.016, brake: 3, pts: [[15.5, 14.05, 51], [15.5, 13.6, 48], [18.4, 12.8, 44.4], [24.4, 11.8, 42.6], [30, 10.7, 38.8], [31.6, 9.6, 32.4], [28.4, 8.5, 27.2], [22.2, 7.5, 27], [18.6, 6.5, 31.6], [20, 5.5, 37], [24.6, 4.5, 38.6], [28, 3.5, 35], [27.4, 2.6, 29.4], [23.6, 1.7, 25], [18.4, 0.85, 22], [14.8, 0.4, 20.6], [11.8, 0.3, 19.8]] },
]
const def = (id: SlideId): SlideDef => SLIDES.find((q) => q.id === id)!
const curve = (S: SlideDef['pts'], t: number, k: 0 | 1 | 2): number => { const n = S.length - 1, q = Math.max(0, Math.min(0.99999, t)) * n, i = Math.floor(q), f = q - i, g = (j: number) => S[Math.max(0, Math.min(n, j))][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f) }
/** Rutsche nach Länge abgetastet: alle 1/600 ein Punkt mit Weg seit dem Start */
const tabs = new Map<SlideId, { len: number; at: Float32Array }>()
const N = 600
function table(id: SlideId): { len: number; at: Float32Array } {
  const e = tabs.get(id); if (e) return e
  const P = def(id).pts, at = new Float32Array(N + 1); let l = 0, x = P[0][0], y = P[0][1], z = P[0][2]
  for (let i = 1; i <= N; i++) { const a = curve(P, i / N, 0), b = curve(P, i / N, 1), c = curve(P, i / N, 2); l += Math.hypot(a - x, b - y, c - z); at[i] = l; x = a; y = b; z = c }
  const t = { len: l, at }; tabs.set(id, t); return t
}
export const slideLen = (id: SlideId): number => table(id).len
/** Punkt der Rutsche nach `m` Metern: Ort, Richtung und Gefälle (`p` = Neigung nach unten in rad) */
export function slideAt(id: SlideId, m: number): { x: number; y: number; z: number; h: number; p: number } {
  const { at, len } = table(id), s = Math.max(0, Math.min(len, m)); let a = 0, b = N; while (b - a > 1) { const q = (a + b) >> 1; if (at[q] <= s) a = q; else b = q }
  const t = (a + (s - at[a]) / Math.max(1e-6, at[b] - at[a])) / N, P = def(id).pts, e = 0.004, t0 = Math.max(0, t - e), t1 = Math.min(1, t + e), du = curve(P, t1, 0) - curve(P, t0, 0), dy = curve(P, t1, 1) - curve(P, t0, 1), dv = curve(P, t1, 2) - curve(P, t0, 2)
  return { x: BAD.cx + curve(P, t, 0), y: curve(P, t, 1), z: BAD.cz + curve(P, t, 2), h: Math.atan2(du, dv), p: Math.atan2(-dy, Math.hypot(du, dv)) }
}
/** Ein Schritt auf der Rutsche mit echter Physik: Hangabtrieb gegen Reibung und Widerstand, am Auslauf bremst das Wasser */
export function slideStep(id: SlideId, m: number, v: number, dt: number): { m: number; v: number; done: boolean } {
  const d = def(id), L = slideLen(id); let mm = m, vv = v
  for (let i = 0; i < 4; i++) { const p = slideAt(id, mm).p, br = mm > L - d.brake ? 0.09 : 0; vv = Math.max(1.6, vv + (9.81 * (Math.sin(p) - d.mu * Math.cos(p)) - (d.drag + br) * vv * vv) * (dt / 4)); mm += vv * (dt / 4) }
  return { m: mm, v: vv, done: mm >= L }
}
export type BadAct = SlideId | 'kiosk'
/** Aktion an dieser Stelle (Taste G) */
export function badSpot(x: number, z: number, y: number): { a: BadAct; label: string } | null {
  const u = x - BAD.cx, v = z - BAD.cz
  if (v > 49.5 && v < 53.4) for (const s of SLIDES) { const [a, h] = s.pts[0]; if (Math.abs(u - a) < Math.max(1.6, s.r) && Math.abs(y - h) < 0.6) return { a: s.id, label: `${s.name} (G)` } }
  if (y < 0.6 && u > 42 && u < 62 && v > -61 && v < -57.5) return { a: 'kiosk', label: 'Eis und Pommes holen (G)' }
  return null
}
/** Liegen auf der Wiese [u, v, Drehung]; Nummer 1, 4 und 7 sind belegt */
export const LOUNGERS: ReadonlyArray<readonly [number, number, number]> = [
  ...[-76, -73, -70, -54, -51, -48, -32, -29, -26].map((u) => [u, -39, 0] as const), ...[24, 27, 30, 40, 43, 46, 58, 61, 64, 74, 77, 80].map((u) => [u, -39, 0] as const),
  ...[-80, -77, -74, -60, -57, -54].map((u) => [u, 48, 0] as const), ...[44, 47, 50, 66, 69, 72].map((u) => [u, 48, 0] as const), ...[-22, -18, -14].map((v) => [24.5, v, 1.57] as const),
]
