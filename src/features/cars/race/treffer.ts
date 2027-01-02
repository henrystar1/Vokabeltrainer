/** Wo trifft die Kugel? (Update 270) Am Auto: Reifen, Scheibe und Insasse, Motor, Tank oder nur Blech. Am Menschen: Kopf, Rumpf, Arme oder Beine.
 *  Reine Rechnung ohne 3D, in Auto-Maßen: x = links, y = hoch, z = vorn. */
export type Stelle = 'rad' | 'kopf' | 'koerper' | 'motor' | 'tank' | 'blech'
export interface AutoTreffer { ort: Stelle; /** Rad 0–3: vorn links, vorn rechts, hinten links, hinten rechts */ rad: number; /** Weg der Kugel bis zum Treffer (m) */ t: number; /** ging durch eine Scheibe */ glas: boolean }
export interface AutoMass { x: number; y: number; z: number; h: number; len: number; wid: number; /** Dachhöhe */ hoch: number }
type V = readonly [number, number, number]
const kugel = (o: V, d: V, x: number, y: number, z: number, r: number): number => { const a = x - o[0], b = y - o[1], c = z - o[2], al = a * d[0] + b * d[1] + c * d[2], q = a * a + b * b + c * c - al * al; return q > r * r || al < 0 ? -1 : al - Math.sqrt(r * r - q) }
/** Strahl (Start, Richtung mit Länge 1) gegen ein Auto; `fahrer` = es sitzt jemand am Steuer */
export function autoTreffer(a: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, c: AutoMass, fahrer: boolean): AutoTreffer | null {
  const s = Math.sin(c.h), k = Math.cos(c.h), px = a.x - c.x, pz = a.z - c.z, o: V = [px * k - pz * s, a.y - c.y, px * s + pz * k], r: V = [d.x * k - d.z * s, d.y, d.x * s + d.z * k], W = c.wid / 2, L = c.len / 2, f = Math.max(1, c.hoch / 1.45), guertel = Math.min(0.92 * f, c.hoch * 0.7)
  // Reifen: Scheibe an der Außenseite, von vorn und hinten als Kugel
  let rad = -1, rt = Infinity; for (let i = 0; i < 4; i++) { const x = (i % 2 ? -1 : 1) * W * 0.9, z = (i < 2 ? 1 : -1) * L * 0.6, R = 0.36 * Math.min(1.35, Math.sqrt(f)); if (Math.abs(r[0]) > 0.08) { const t = (Math.sign(x) * W - o[0]) / r[0]; if (t > 0 && Math.sign(-r[0]) === Math.sign(x) && Math.hypot(o[1] + r[1] * t - R, o[2] + r[2] * t - z) < R + 0.05 && t < rt) { rt = t; rad = i } } const t = kugel(o, r, x, R * 0.8, z, 0.26); if (t >= 0 && t < rt && Math.abs(r[0]) < 0.5) { rt = t; rad = i } }
  // Karosserie: unterer Kasten über die ganze Länge, darüber die Kabine
  const kasten = (y0: number, y1: number, z0: number, z1: number, w: number): { t: number; n: number } | null => { let t0 = 0, t1 = Infinity, n = -1; for (const [i, lo, hi] of [[0, -w, w], [1, y0, y1], [2, z0, z1]] as const) { if (Math.abs(r[i]) < 1e-6) { if (o[i] < lo || o[i] > hi) return null; continue } const p = (lo - o[i]) / r[i], q = (hi - o[i]) / r[i], m = Math.min(p, q); if (m > t0) { t0 = m; n = i } t1 = Math.min(t1, Math.max(p, q)) } return t0 <= t1 && t1 > 0 ? { t: t0, n } : null }
  const unten = kasten(0.15, guertel, -L, L, W), oben = kasten(guertel, c.hoch, -L * 0.62, f > 1.25 ? L * 0.95 : L * 0.42, W * 0.88), kabine = !!oben && (!unten || oben.t < unten.t + 0.02), t = Math.min(unten?.t ?? Infinity, oben?.t ?? Infinity)
  if (rad >= 0 && rt <= t + 0.25) return { ort: 'rad', rad, t: rt, glas: false }
  if (t === Infinity) return null
  const pz1 = o[2] + r[2] * t, glas = kabine && o[1] + r[1] * t < c.hoch - 0.1
  if (fahrer) {
    // Fahrer sitzt links; der Kopf ist nur durchs Glas zu treffen, den Körper schützen Motor und Kofferraum, nicht aber die Tür
    const sx = W * 0.4, sz = f > 1.25 ? L * 0.55 : -0.05, kt = kugel(o, r, sx, guertel + 0.2, sz - 0.08, 0.17), bt = kugel(o, r, sx, guertel - 0.22, sz, 0.3), seite = unten?.n === 0 && Math.abs(pz1) < L * 0.5
    if (kt >= 0 && kabine) return { ort: 'kopf', rad: -1, t: kt, glas: true }; if (bt >= 0 && (kabine || seite)) return { ort: 'koerper', rad: -1, t: bt, glas }
  }
  if (!kabine) { if (pz1 > L * 0.5 && o[1] + r[1] * t > 0.3) return { ort: 'motor', rad: -1, t, glas: false }; if (pz1 < -L * 0.42 && pz1 > -L * 0.86 && o[1] + r[1] * t < 0.72 * f && unten?.n === 0) return { ort: 'tank', rad: -1, t, glas: false }; if (unten?.n === 2 && pz1 < -L * 0.9 && o[1] + r[1] * t < 0.42 * f) return { ort: 'tank', rad: -1, t, glas: false } }
  return { ort: 'blech', rad: -1, t, glas }
}
export type Koerper = 'kopf' | 'rumpf' | 'arm' | 'bein' | 'streif'
/** Schadensfaktor je Körperteil */
export const KOERPER: Record<Koerper, { k: number; t: string }> = { kopf: { k: 2.6, t: 'Kopftreffer!' }, rumpf: { k: 1, t: '' }, arm: { k: 0.7, t: '' }, bein: { k: 0.55, t: '' }, streif: { k: 0.4, t: '' } }
/** Strahl gegen einen Menschen mit Füßen bei (x, y, z); `hoch` = 1,85 m, geduckt weniger */
export function mensch(a: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }, hoch = 1.85): { ort: Koerper; t: number } | null {
  const o: V = [a.x - p.x, a.y - p.y, a.z - p.z], r: V = [d.x, d.y, d.z], f = hoch / 1.85, kt = kugel(o, r, 0, 1.66 * f, 0, 0.17); if (kt >= 0) return { ort: 'kopf', t: kt }
  const q = r[0] * r[0] + r[2] * r[2]; if (q < 1e-6) return null; const t = -(o[0] * r[0] + o[2] * r[2]) / q; if (t < 0) return null; const y = o[1] + r[1] * t, e = Math.hypot(o[0] + r[0] * t, o[2] + r[2] * t)
  if (y < -0.05 || y > hoch || e > 0.52) return null; if (y > 1.5 * f) return e < 0.3 ? { ort: 'streif', t } : null; if (y > 0.82 * f) return { ort: e < 0.24 ? 'rumpf' : 'arm', t }; return e < 0.3 ? { ort: 'bein', t } : null
}
/** Gegner zielen auf die Mitte: zufälliges Körperteil für Treffer auf mich */
export const zufallKoerper = (r: number): Koerper => (r < 0.08 ? 'kopf' : r < 0.58 ? 'rumpf' : r < 0.74 ? 'arm' : 'bein')
