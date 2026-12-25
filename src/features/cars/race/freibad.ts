/** Freibad (Update 211) auf einem ehemaligen Park: reine Daten und Formeln (ohne three). u = x − cx, v = z − cz, Eingang im Süden (−v). */
export const BAD = { cx: 180, cz: 420, half: 42.5, /** Halbe Breite des Eingangs */ gate: 4, /** Wasserspiegel (gerechnet mit Boden 0) */ water: 0 }
export interface Rect { u0: number; u1: number; v0: number; v1: number }
/** Becken: Schwimmer (sechs Bahnen), Springer, Spaßbecken mit Rutsche */
export const POOLS: ReadonlyArray<Rect & { id: 'bahnen' | 'sprung' | 'spass'; deep: number }> = [
  { id: 'bahnen', u0: -38, u1: -13, v0: 3, v1: 18, deep: 1.9 }, { id: 'sprung', u0: -38, u1: -23, v0: 24, v1: 38.5, deep: 3.8 }, { id: 'spass', u0: 2, u1: 35, v0: 5, v1: 26, deep: 1.5 },
]
/** Planschbecken: niedrige Umrandung, man watet hindurch */
export const KIDS: Rect = { u0: 15, u1: 29, v0: -15.5, v1: -6 }
const on = (r: Rect, u: number, v: number, m = 0) => u > r.u0 + m && u < r.u1 - m && v > r.v0 + m && v < r.v1 - m
export const inBath = (x: number, z: number): boolean => { const u = x - BAD.cx, v = z - BAD.cz; return Math.abs(u) < 40 && Math.abs(v) < 40 && POOLS.some((p) => on(p, u, v)) }
export const inBad = (x: number, z: number): boolean => Math.abs(x - BAD.cx) < BAD.half && Math.abs(z - BAD.cz) < BAD.half

/** Sprungturm, Rutschenturm: ebene Platten und schräge Treppen (y0 am Anfang, y1 am Ende der Achse) */
export interface Deck extends Rect { y0: number; y1: number; axis: 'u' | 'v'; kind: 'platte' | 'treppe' | 'brett' }
export const DECKS: ReadonlyArray<Deck> = [
  { u0: -21.6, u1: -19.4, v0: 26, v1: 26.8, y0: 1, y1: 0.26, axis: 'u', kind: 'treppe' }, { u0: -26, u1: -21.6, v0: 26, v1: 26.8, y0: 1, y1: 1, axis: 'u', kind: 'brett' },
  { u0: -19.4, u1: -17.8, v0: 23.4, v1: 28.4, y0: 0.26, y1: 3, axis: 'v', kind: 'treppe' }, { u0: -26, u1: -17.8, v0: 28.4, v1: 30.8, y0: 3, y1: 3, axis: 'v', kind: 'platte' },
  { u0: -19.4, u1: -17.8, v0: 30.8, v1: 34.4, y0: 3, y1: 5, axis: 'v', kind: 'treppe' }, { u0: -26.5, u1: -17.8, v0: 34.4, v1: 37, y0: 5, y1: 5, axis: 'v', kind: 'platte' },
  { u0: 14, u1: 25.5, v0: 36, v1: 38, y0: 0.26, y1: 6, axis: 'u', kind: 'treppe' }, { u0: 25.5, u1: 30, v0: 34.6, v1: 38.6, y0: 6, y1: 6, axis: 'u', kind: 'platte' },
]
const deckY = (d: Deck, u: number, v: number) => { const t = d.axis === 'u' ? (u - d.u0) / (d.u1 - d.u0) : (v - d.v0) / (d.v1 - d.v0); return d.y0 + (d.y1 - d.y0) * Math.max(0, Math.min(1, t)) }
/** Boden auf Türmen und Brettern unter den Füßen (−Infinity = keiner) */
export function badTop(x: number, z: number, y: number): number {
  const u = x - BAD.cx, v = z - BAD.cz; if (Math.abs(u) > 40 || Math.abs(v) > 40) return -Infinity
  let g = -Infinity; for (const d of DECKS) if (on(d, u, v)) { const h = deckY(d, u, v); if (h <= y + 0.6 && h > g) g = h } return g
}
/** Runde Hindernisse: Bäume, Rettungsschwimmer-Stuhl, Wasserpilz, Stützen */
export const POSTS: ReadonlyArray<{ u: number; v: number; r: number; kind: 'baum' | 'stuhl' | 'pilz' | 'mast' }> = [
  { u: -36, v: -28, r: 0.45, kind: 'baum' }, { u: -22, v: -30, r: 0.45, kind: 'baum' }, { u: -37, v: -8, r: 0.45, kind: 'baum' }, { u: -6, v: -20, r: 0.45, kind: 'baum' }, { u: 38, v: -20, r: 0.45, kind: 'baum' }, { u: 38.5, v: 2, r: 0.45, kind: 'baum' }, { u: -8, v: 38, r: 0.45, kind: 'baum' }, { u: 6, v: 38.5, r: 0.45, kind: 'baum' },
  { u: -10.6, v: 10.5, r: 0.8, kind: 'stuhl' }, { u: 22, v: -10.8, r: 0.35, kind: 'pilz' }, { u: -18.6, v: 29.6, r: 0.3, kind: 'mast' }, { u: -18.6, v: 35.7, r: 0.3, kind: 'mast' }, { u: 27.8, v: 36.6, r: 0.4, kind: 'mast' },
]
export function badPush(x: number, z: number, y: number): { nx: number; nz: number; depth: number } | null {
  const u = x - BAD.cx, v = z - BAD.cz; if (Math.abs(u) > 41 || Math.abs(v) > 41 || y > 2.4) return null
  for (const p of POSTS) { const du = u - p.u, dv = v - p.v, d = Math.hypot(du, dv); if (d < p.r) return { nx: d > 1e-6 ? du / d : 1, nz: d > 1e-6 ? dv / d : 0, depth: p.r - d } }
  return null
}
/** Feste Bauten [Mitte u, v, Breite, Tiefe, Höhe]: Zaun, Kasse, Umkleiden, Kiosk, Drehkreuze */
export const HOUSES = { kasse: [10.5, -38, 9, 6, 3.4], umkleide: [-22, -38.4, 26, 6, 3.3], kiosk: [32, -36, 11, 6, 3.2] } as const
export const FENCE = 2.2
export function badBoxes(): Array<{ x: number; z: number; w: number; d: number; h: number }> {
  const H = BAD.half, G = BAD.gate, w = (H - G) / 1, out: Array<[number, number, number, number, number]> = [[0, H, 2 * H, 0.4, FENCE], [-H, 0, 0.4, 2 * H, FENCE], [H, 0, 0.4, 2 * H, FENCE], [-(H + G) / 2, -H, w, 0.4, FENCE], [(H + G) / 2, -H, w, 0.4, FENCE], ...Object.values(HOUSES).map((q): [number, number, number, number, number] => [...q]), ...[-3, -1, 1, 3].map((u): [number, number, number, number, number] => [u, -H, 0.5, 1.5, 1.1])]
  return out.map(([u, v, a, b, h]) => ({ x: BAD.cx + u, z: BAD.cz + v, w: a, d: b, h }))
}

/** Rutsche: Stützpunkte [u, y, v] vom Turm in zwei Kurven ins Spaßbecken */
export const SLIDE: ReadonlyArray<readonly [number, number, number]> = [[29.4, 6.05, 36.6], [33.5, 5.75, 36.2], [37.6, 5.3, 33.4], [38.6, 4.75, 28.5], [35.8, 4.2, 24.8], [31.4, 3.7, 25.2], [29.4, 3.2, 28.8], [31.2, 2.75, 32.2], [35, 2.3, 32], [36.6, 1.85, 28], [34.6, 1.4, 23.6], [30, 0.95, 21], [25, 0.55, 19.4], [21.5, 0.35, 18.6]]
/** Punkt der Rutsche (Catmull-Rom), s = 0–1 */
export function slideAt(s: number): { x: number; y: number; z: number; h: number } {
  const P = (t: number, k: 0 | 1 | 2): number => { const n = SLIDE.length - 1, q = Math.max(0, Math.min(0.99999, t)) * n, i = Math.floor(q), f = q - i, g = (j: number) => SLIDE[Math.max(0, Math.min(n, j))][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f) }
  const e = 0.004, h = Math.atan2(P(s + e, 0) - P(s - e, 0), P(s + e, 2) - P(s - e, 2)); return { x: BAD.cx + P(s, 0), y: P(s, 1), z: BAD.cz + P(s, 2), h }
}
export const SLIDE_S = 6.2
/** Fortschritt nach t Sekunden: erst langsam, dann immer schneller */
export const slideK = (t: number): number => { const q = Math.max(0, Math.min(1, t / SLIDE_S)); return 0.35 * q + 0.65 * q * q }
export type BadAct = 'rutsche' | 'kiosk'
/** Aktion an dieser Stelle (Taste G) */
export function badSpot(x: number, z: number, y: number): { a: BadAct; label: string } | null {
  const u = x - BAD.cx, v = z - BAD.cz
  if (y > 5.5 && y < 7 && u > 26.5 && u < 30.6 && v > 34.4 && v < 38.8) return { a: 'rutsche', label: 'Rutschen (G)' }
  if (y < 0.6 && u > 27 && u < 37 && v > -33 && v < -30) return { a: 'kiosk', label: 'Eis und Pommes holen (G)' }
  return null
}
/** Liegen auf der Wiese [u, v, Drehung], Liege mit Gast = Nummer 0–2 */
export const LOUNGERS: ReadonlyArray<readonly [number, number, number]> = [[-32, -22, 0], [-29, -22, 0], [-26, -22, 0], [-14, -24, 0], [-11, -24, 0], [-33, -11, 0], [-30, -11, 0], [-27, -11, 0], [-20, -12, 0], [-17, -12, 0], [38.6, 10, 1.57], [38.6, 13, 1.57], [38.6, 16, 1.57], [33, -12, 0], [35.6, -12, 0]]
