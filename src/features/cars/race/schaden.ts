import { city, type Bld } from './city'

/** Kaputte Häuser: Explosionen reißen kugelförmige Löcher in Wände, Decken und Zimmer. Ist ein Geschoss rundum zu stark getroffen, stürzt alles darüber ein.
 *  Reine Daten; jedes Gerät rechnet dasselbe aus demselben Einschlag. Außerhalb der wenigen kaputten Häuser kostet das nichts. */
export interface Loch { x: number; y: number; z: number; r: number }
export interface Ruine { b: Bld; /** echte Höhe */ h0: number; l: Loch[]; /** alles darüber ist eingestürzt */ kappe: number | null; auftrag?: boolean; /** wieder zugemauert: man kommt nicht mehr durch */ zu?: boolean; t: number }
export const RUINEN_MAX = 5, LOECHER_MAX = 18, GESCHOSS = 3.6
export const ruinen = new Map<Bld, Ruine>()
const kl = (v: number, a: number, c: number) => Math.max(a, Math.min(c, v)), rd = (v: number) => Math.round(v * 4) / 4
/** Häuser, die kaputtgehen können: normale Wohn- und Geschäftshäuser ohne eigenes Modell */
export const zerstoerbar = (b: Bld): boolean => !b.hid && !b.kind && b.col === undefined && b.lo === undefined && b.w > 9 && b.d > 9 && (ruinen.get(b)?.h0 ?? b.h) > 6
/** Trifft die Explosion ein Haus? `s` = Stärke (1 = Rakete, 2 = Riesenrakete, 3 = Absturz) */
export function einschlag(x0: number, y0: number, z0: number, s: number): { b: Bld; l: Loch } | null {
  const x = rd(x0), y = rd(y0), z = rd(z0), R = 2 + s * 1.1; let best: Bld | null = null, bd = R
  for (const b of city().buildings) {
    if (Math.abs(x - b.x) > b.w / 2 + R || Math.abs(z - b.z) > b.d / 2 + R || y > b.h + R || y < -1 || !zerstoerbar(b)) continue
    const d = Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2), Math.max(0, y - b.h)); if (d < bd) { bd = d; best = b }
  }
  if (!best) return null
  // Mitte ein Stück ins Haus gezogen, damit Zimmer und Decken mit aufgerissen werden
  const r = kl(2.2 + s * 1.05, 2.4, 6.5), i = 0.35 * r, hx = best.w / 2 - i, hz = best.d / 2 - i
  return { b: best, l: { x: rd(best.x + kl(x - best.x, -hx, hx)), y: rd(kl(y, 1.5, Math.max(1.6, best.h - 0.4))), z: rd(best.z + kl(z - best.z, -hz, hz)), r } }
}
/** Loch eintragen: ganz nahe Treffer vergrößern ein altes */
export function lochDazu(b: Bld, n: Loch, t = 0): Ruine {
  let q = ruinen.get(b); if (!q) ruinen.set(b, (q = { b, h0: b.h, l: [], kappe: null, t })); q.t = t; q.zu = false
  let o: Loch | null = null, od = 1e9; for (const l of q.l) { const d = Math.hypot(l.x - n.x, l.y - n.y, l.z - n.z); if (d < od) { od = d; o = l } }
  if (o && (od < 0.45 * o.r || q.l.length >= LOECHER_MAX)) o.r = Math.min(7.5, Math.max(o.r + 0.55, n.r)); else q.l.push({ ...n }); return q
}
export const imLoch = (l: Loch, x: number, y: number, z: number, k = 0.85): boolean => (x - l.x) ** 2 + (y - l.y) ** 2 * 1.2 + (z - l.z) ** 2 < (l.r * k) ** 2
/** Wie viel vom Umfang eines Geschosses fehlt (0–1)? */
export function fehlt(q: Ruine, k: number): number {
  const { b } = q, y = k * GESCHOSS + 1.7; let n = 0, w = 0
  for (const s of [-1, 1]) { for (let u = -b.w / 2 + 0.5; u < b.w / 2; u++) { n++; if (q.l.some((l) => imLoch(l, b.x + u, y, b.z + (s * b.d) / 2, 1))) w++ } for (let u = -b.d / 2 + 0.5; u < b.d / 2; u++) { n++; if (q.l.some((l) => imLoch(l, b.x + (s * b.w) / 2, y, b.z + u, 1))) w++ } }
  return w / n
}
/** Einsturz: Höhe, auf die das Haus zusammenfällt, oder null. Es bleibt immer ein Stumpf stehen. */
export function einsturz(q: Ruine): number | null {
  const F = Math.max(1, Math.floor((q.kappe ?? q.h0) / GESCHOSS)); for (let k = 0; k < F; k++) if (fehlt(q, k) >= 0.3) { const c = Math.max(2.4, k * GESCHOSS + 1.6); if (c < (q.kappe ?? q.h0) - 1.5) return c } return null
}
/** Kappe setzen: Kollision, Dach und Schüsse richten sich nach `b.h` */
export function kappen(q: Ruine, c: number | null): void { q.kappe = c; q.b.h = c ?? q.h0 }
export function heil(b: Bld): void { const q = ruinen.get(b); if (q) { kappen(q, null); ruinen.delete(b) } }
/** Kommt man hier durch die Wand? Füße auf Höhe y */
export function durchLoch(b: Bld, x: number, y: number, z: number): boolean {
  const q = ruinen.get(b); if (!q || q.zu) return false
  for (const l of q.l) { const dh = Math.hypot(x - l.x, z - l.z), r = l.r * 0.92; if (dh >= r) continue; const v = Math.sqrt(r * r - dh * dh) / 1.095; if (l.y - v < y + 0.85 && l.y + v > y + 1.45) return true } return false
}
/** Fehlt an dieser Stelle die Wand oder Decke (Kugeln, Böden)? */
export function offen(b: Bld, x: number, y: number, z: number): boolean { const q = ruinen.get(b); return !!q && !q.zu && (q.l.some((l) => imLoch(l, x, y, z)) || (q.kappe !== null && y > q.kappe - 0.2)) }
/** Kein Dach mehr? */
export const dachWeg = (b: Bld): boolean => { const q = ruinen.get(b); return !!q && q.kappe !== null }

/** Auftrag: ein Haus in der Nähe mit einem Loch zur Straße hin */
export function auftragsWand(x: number, z: number, zufall: () => number): { b: Bld; l: Loch } | null {
  const l = city().buildings.filter((b) => { const d = Math.hypot(b.x - x, b.z - z); return zerstoerbar(b) && b.w > 18 && b.d > 18 && !ruinen.has(b) && d > 45 && d < 320 }); if (!l.length) return null
  const b = l[Math.floor(zufall() * l.length)], bx = Math.floor(b.x / 120) * 120 + 60, bz = Math.floor(b.z / 120) * 120 + 60, ax = Math.abs(b.x - bx) + b.w / 2, az = Math.abs(b.z - bz) + b.d / 2, quer = ax >= az, y = 3 + zufall() * 2, r = 2.7, u = (zufall() - 0.5) * 0.5
  return { b, l: quer ? { x: b.x + (b.x < bx ? -1 : 1) * (b.w / 2 - 0.9), y, z: b.z + u * b.d, r } : { x: b.x + u * b.w, y, z: b.z + (b.z < bz ? -1 : 1) * (b.d / 2 - 0.9), r } }
}
/** Arbeitsstelle: das Loch, das man am besten erreicht, mit Blick nach außen */
export function stelle(q: Ruine): { x: number; y: number; z: number; r: number; nx: number; nz: number } {
  const { b } = q, l = [...q.l].sort((a, c) => a.y - a.r * 0.5 - (c.y - c.r * 0.5))[0] ?? { x: b.x, y: 3, z: b.z - b.d / 2, r: 2.5 }, dx = l.x - b.x, dz = l.z - b.z, px = b.w / 2 - Math.abs(dx), pz = b.d / 2 - Math.abs(dz), r = Math.min(3, l.r), y = Math.min(6.2, Math.max(r * 0.8 + 0.3, l.y))
  return px < pz ? { x: b.x + (dx < 0 ? -1 : 1) * (b.w / 2), y, z: kl(l.z, b.z - b.d / 2 + 4.5, b.z + b.d / 2 - 4.5), r, nx: dx < 0 ? -1 : 1, nz: 0 } : { x: kl(l.x, b.x - b.w / 2 + 4.5, b.x + b.w / 2 - 4.5), y, z: b.z + (dz < 0 ? -1 : 1) * (b.d / 2), r, nx: 0, nz: dz < 0 ? -1 : 1 }
}
export const buehne = (l: { y: number }): number => Math.max(1, Math.round((l.y - 1.15) / 2)) * 2
export const REIHEN = 8, SPALTEN = 5
