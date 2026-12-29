import { hillH } from './mountains'

/** Holzhütten der Gangs auf vier Lichtungen vor der Stadt: Grundriss, Wände mit Fenstern, Sandsäcke. Reine Daten und Rechnungen (ohne three). Lokal: x = rechts, z = nach hinten, die Haustür liegt bei −z zur Straße. */
export const HUETTEN: ReadonlyArray<{ x: number; z: number; name: string }> = [{ x: -440, z: 922, name: 'Fuchsbau' }, { x: -80, z: 962, name: 'Wolfshütte' }, { x: 440, z: 922, name: 'Bärenhöhle' }, { x: 320, z: 1690, name: 'Adlerhorst' }]
/** gerodeter Umkreis */
export const LICHTUNG = 27
export const H = { hx: 7, hz: 5.5, boden: 0.45, wand: 3.2, dick: 0.22, tuer: 0.75 }
export const huetteFrei = (x: number, z: number, m = 0): boolean => HUETTEN.some((h) => Math.abs(x - h.x) < LICHTUNG + m && Math.abs(z - h.z) < LICHTUNG + m && Math.hypot(x - h.x, z - h.z) < LICHTUNG + m)
export interface Kasten { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; art: 'wand' | 'sack' | 'moebel' | 'dach' | 'pfosten' }
const F0 = 1.0, F1 = 2.05, T1 = 2.3
/** Wand entlang x oder z mit Öffnungen [Mitte, halbe Breite, unten, oben] (Höhen über dem Hüttenboden) */
function wand(l: Kasten[], laengs: 'x' | 'z', fest: number, a: number, b: number, loch: Array<[number, number, number, number]>): void {
  const D = H.dick / 2, k = (u0: number, u1: number, y0: number, y1: number) => { if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return; l.push(laengs === 'x' ? { x0: u0, x1: u1, z0: fest - D, z1: fest + D, y0, y1, art: 'wand' } : { x0: fest - D, x1: fest + D, z0: u0, z1: u1, y0, y1, art: 'wand' }) }
  let u = a; for (const [m, h, y0, y1] of [...loch].sort((p, q) => p[0] - q[0])) { k(u, m - h, 0, H.wand); k(m - h, m + h, 0, y0); k(m - h, m + h, y1, H.wand); u = m + h } k(u, b, 0, H.wand)
}
export const FENSTER: ReadonlyArray<{ laengs: 'x' | 'z'; fest: number; m: number; h: number }> = [{ laengs: 'x', fest: -H.hz, m: -4.2, h: 0.8 }, { laengs: 'x', fest: -H.hz, m: 4.2, h: 0.8 }, { laengs: 'x', fest: H.hz, m: -4.2, h: 0.8 }, { laengs: 'x', fest: H.hz, m: 4.2, h: 0.8 }, { laengs: 'z', fest: -H.hx, m: 0, h: 0.9 }, { laengs: 'z', fest: H.hx, m: 0, h: 0.9 }]
/** Einrichtung: Tisch mit Karte (Wellen starten), Liege mit Verbandszeug, Munitionskiste, Kamin, Bank */
export const PLATZ = { tisch: { x: 0.6, z: 0.4 }, liege: { x: -5.4, z: 2.6 }, kiste: { x: 5.7, z: 3.9 }, apotheke: { x: -6.2, z: -3.2 } }
const lokal: Kasten[] = (() => {
  const l: Kasten[] = [], t = H.tuer
  for (const z of [-H.hz, H.hz]) wand(l, 'x', z, -H.hx, H.hx, [[0, t, 0, T1], ...FENSTER.filter((f) => f.laengs === 'x' && f.fest === z).map((f): [number, number, number, number] => [f.m, f.h, F0, F1])])
  for (const x of [-H.hx, H.hx]) wand(l, 'z', x, -H.hz, H.hz, FENSTER.filter((f) => f.laengs === 'z' && f.fest === x).map((f): [number, number, number, number] => [f.m, f.h, F0, F1]))
  l.push({ x0: -H.hx - 0.6, x1: H.hx + 0.6, z0: -H.hz - 0.6, z1: H.hz + 0.6, y0: H.wand, y1: H.wand + 0.15, art: 'dach' })
  const M = (x: number, z: number, w: number, d: number, h: number) => l.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 0, y1: h, art: 'moebel' })
  M(PLATZ.tisch.x, PLATZ.tisch.z, 2.2, 1.2, 0.85); M(-6.1, 2.6, 1.0, 2.2, 0.6); M(6.3, 4.4, 1.2, 0.9, 0.8); M(-6.6, -3.2, 0.5, 1.2, 1.7); M(6.5, -3.2, 0.9, 2, 2.6)
  return l
})()
/** Deckung im Hof: Sandsackwälle, geduckt ist man dahinter geschützt (Höhen über dem Gelände) */
export const SAECKE: ReadonlyArray<{ x: number; z: number; w: number; d: number }> = [{ x: -6, z: -13, w: 4, d: 0.9 }, { x: 6, z: -13, w: 4, d: 0.9 }, { x: -14, z: -4, w: 0.9, d: 4 }, { x: 14, z: -4, w: 0.9, d: 4 }, { x: -6.5, z: 13, w: 4, d: 0.9 }, { x: 6.5, z: 13, w: 4, d: 0.9 }]
export const SACK_H = 1.05
const boden = HUETTEN.map(() => NaN)
/** Höhe des Hüttenbodens (Weltmaß) */
export const bodenY = (i: number): number => (Number.isNaN(boden[i]) ? (boden[i] = Math.max(...[-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => hillH(HUETTEN[i].x + a * H.hx, HUETTEN[i].z + b * H.hz)))) + H.boden) : boden[i])
export const huetteBei = (x: number, z: number, r = 30): number => (z < 880 ? -1 : HUETTEN.findIndex((h) => Math.abs(x - h.x) < r && Math.abs(z - h.z) < r))
export const drinnen = (i: number, x: number, z: number, y: number): boolean => { const h = HUETTEN[i]; return Math.abs(x - h.x) < H.hx && Math.abs(z - h.z) < H.hz && y > bodenY(i) - 0.7 && y < bodenY(i) + H.wand }
/** Boden, Veranda mit Stufen vorn und hinten, Dach, Sandsäcke */
export function huetteTop(x: number, z: number, y: number): number {
  const i = huetteBei(x, z, 20); if (i < 0) return -Infinity
  const h = HUETTEN[i], u = x - h.x, v = z - h.z, b = bodenY(i); let t = -Infinity; const n = (o: number) => { if (o <= y + 0.62 && o > t) t = o }
  if (Math.abs(u) < H.hx + 0.1 && Math.abs(v) < H.hz + 0.1) n(b)
  else if (Math.abs(u) < 2.4 && Math.abs(v) < H.hz + 1.7) n(b)
  else if (Math.abs(u) < 1.6 && Math.abs(v) < H.hz + 3.1) { const g = hillH(x, z), k = (H.hz + 3.1 - Math.abs(v)) / 1.4; n(g + Math.max(0, b - g) * Math.min(1, Math.ceil(k * 3) / 3)) }
  if (Math.abs(u) < H.hx + 0.6 && Math.abs(v) < H.hz + 0.6) n(b + H.wand + 0.15)
  for (const s of SAECKE) if (Math.abs(u - s.x) < s.w / 2 && Math.abs(v - s.z) < s.d / 2) n(hillH(x, z) + SACK_H)
  return t
}
type Stoss = { nx: number; nz: number; depth: number }
const raus = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, r: number): Stoss | null => { const d = [x - x0 + r, x1 + r - x, z - z0 + r, z1 + r - z]; if (d.some((v) => v <= 0)) return null; let k = 0; for (let i = 1; i < 4; i++) if (d[i] < d[k]) k = i; return { nx: k === 0 ? -1 : k === 1 ? 1 : 0, nz: k === 2 ? -1 : k === 3 ? 1 : 0, depth: d[k] } }
/** Rückschub an Wänden, Möbeln, Säcken. y ≤ −90: Auto */
export function huettePush(x: number, z: number, y: number, r = 0.02): Stoss | null {
  const i = huetteBei(x, z, 20); if (i < 0) return null
  const h = HUETTEN[i], u = x - h.x, v = z - h.z, auto = y <= -90, b = bodenY(i), e = y - b
  if (auto) { const s = raus(u, v, -H.hx, H.hx, -H.hz - 1.7, H.hz + 1.7, r); if (s) return s } else if (Math.abs(u) < H.hx + 1 && Math.abs(v) < H.hz + 1) for (const k of lokal) if (k.art !== 'dach' && e < k.y1 - 0.35 && e > k.y0 - 1.7) { const s = raus(u, v, k.x0, k.x1, k.z0, k.z1, r); if (s) return s }
  for (const s of SAECKE) if (auto || y < hillH(x, z) + SACK_H - 0.35) { const q = raus(u, v, s.x - s.w / 2, s.x + s.w / 2, s.z - s.d / 2, s.z + s.d / 2, r); if (q) return q }
  return null
}
/** Ist der Punkt in einem festen Teil? (Kamera) */
export function huetteIn(x: number, y: number, z: number, m = 0.12): boolean { const i = huetteBei(x, z, 20); if (i < 0) return false; const h = HUETTEN[i], u = x - h.x, v = z - h.z, e = y - bodenY(i); return lokal.some((k) => u > k.x0 - m && u < k.x1 + m && v > k.z0 - m && v < k.z1 + m && e > k.y0 - m && e < k.y1 + m) }
/** Schusslinie: erster Treffer an Wand, Dach, Möbel oder Sandsack */
export function huetteStrahl(ax: number, ay: number, az: number, bx: number, by: number, bz: number): { t: number; n: [number, number, number] } | null {
  let best: { t: number; n: [number, number, number] } | null = null
  if (Math.max(az, bz) < 880) return null
  HUETTEN.forEach((h, i) => {
    if (Math.max(ax, bx) < h.x - 20 || Math.min(ax, bx) > h.x + 20 || Math.max(az, bz) < h.z - 20 || Math.min(az, bz) > h.z + 20) return
    const b = bodenY(i), strahl = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      let a = 0, e = 1, n: [number, number, number] = [0, 1, 0]
      for (const [o, d, lo, hi, k] of [[ax, bx - ax, x0, x1, 0], [ay, by - ay, y0, y1, 1], [az, bz - az, z0, z1, 2]] as const) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return; continue } const p = (lo - o) / d, q = (hi - o) / d, m = Math.min(p, q); if (m > a) { a = m; n = [0, 0, 0]; n[k] = -Math.sign(d) } e = Math.min(e, Math.max(p, q)); if (a >= e) return }
      if (a > 1e-4 && (!best || a < best.t)) best = { t: a, n }
    }
    for (const k of lokal) strahl(h.x + k.x0, h.x + k.x1, b + k.y0, b + k.y1, h.z + k.z0, h.z + k.z1)
    for (const s of SAECKE) { const g = hillH(h.x + s.x, h.z + s.z); strahl(h.x + s.x - s.w / 2, h.x + s.x + s.w / 2, g - 0.5, g + SACK_H, h.z + s.z - s.d / 2, h.z + s.z + s.d / 2) }
  })
  return best
}
export const kaesten = (): ReadonlyArray<Kasten> => lokal
/** Tür, die dem Punkt am nächsten liegt: Stelle davor und dahinter (Weltmaß) */
export function tuerVon(i: number, x: number, z: number): { aussen: { x: number; z: number }; innen: { x: number; z: number } } { const h = HUETTEN[i], s = Math.abs(z - (h.z - H.hz)) + Math.abs(x - h.x) * 0.2 < Math.abs(z - (h.z + H.hz)) + Math.abs(x - h.x) * 0.2 ? -1 : 1; return { aussen: { x: h.x, z: h.z + s * (H.hz + 1.3) }, innen: { x: h.x + 1.9 * (s > 0 ? 1 : -1), z: h.z + s * (H.hz - 1.4) } } }
