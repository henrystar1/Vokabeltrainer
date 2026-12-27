import type { Form, MenschDaten, P3 } from './menschDaten'
/** Formen der Figuren (reine Rechnung): Körperteile je Person, Kleidung aus den Körperflächen, Frisuren, Bärte, vereinfachte Fassungen für die Ferne. */
export interface Netz { n: number; pos: Float32Array; nor: Float32Array; uv: Float32Array; idx: Uint16Array | Uint32Array; si?: Uint8Array; sw?: Uint8Array; mask?: Float32Array; /** nur Haar: Dichte, Länge (m), Kämmrichtung */ dens?: Float32Array; len?: Float32Array; comb?: Float32Array }
export const HOEHE_AUGE = 1.682, SCHUB_Z = -0.035
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), glatt = (x: number) => { x = kl(x); return x * x * (3 - 2 * x) }
/** Körperform 0–8: 0–2 Mann, 3–5 Frau, 6–8 dazwischen */
export class Bau {
  readonly s: number; private roh = new Map<string, Netz>()
  constructor(readonly D: MenschDaten, readonly f: number, readonly kopf: number) { const y = (q: number) => D.auge(0, q).p[1]; this.s = HOEHE_AUGE / (f < 6 ? y(f) : (y(f - 6) + y(f - 3)) / 2) }
  private mix<A>(h: (f: number) => A, m: (a: A, b: A) => A): A { return this.f < 6 ? h(this.f) : m(h(this.f - 6), h(this.f - 3)) }
  punkt(p: P3): P3 { return [p[0] * this.s, p[1] * this.s, p[2] * this.s + SCHUB_Z] }
  J(name: string): P3 { return this.punkt(this.mix((f) => this.D.gelenk(name, f), (a, b) => a.map((v, i) => (v + b[i]) / 2) as P3)) }
  auge(i: number): { p: P3; r: number } { const a = this.mix((f) => this.D.auge(i, f), (x, y) => ({ p: x.p.map((v, k) => (v + y.p[k]) / 2) as P3, r: (x.r + y.r) / 2 })); return { p: this.schaedel(this.punkt(a.p)), r: a.r * this.s } }
  /** Kopfform: Breite und Länge je Höhe; an den Augen bleibt alles, wo es ist */
  schaedel(p: P3): P3 {
    const y = p[1] - HOEHE_AUGE, k = this.kopf, w = glatt((y + 0.16) / 0.05); if (!k || w <= 0) return p; const kiefer = glatt((-0.02 - y) / 0.05), stirn = glatt((y - 0.02) / 0.06), z0 = 0.03
    const [bx, bk, bs, ly] = [[1, 1, 1, 1], [1.05, 1.05, 1.02, 0.95], [1.02, 1.1, 0.99, 1], [0.94, 0.95, 0.98, 1.03], [1.02, 0.88, 1.03, 1], [0.97, 0.98, 1, 1.08]][k], fx = bx * (1 + (bk - 1) * kiefer) * (1 + (bs - 1) * stirn), fy = y < 0 ? ly : 1 + (ly - 1) * 0.6
    return [p[0] * (1 + (fx - 1) * w), HOEHE_AUGE + y * (1 + (fy - 1) * w), z0 + (p[2] - z0) * (1 + (k === 1 ? 0.03 : 0) * w)]
  }
  private setz(a: Form, b: Form | null, kopf: boolean, stoff = false): Netz {
    const n = a.n, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { let p: P3 = [0, 0, 0]; let l = 0; for (let k = 0; k < 3; k++) { p[k] = b ? (a.pos[i * 3 + k] + b.pos[i * 3 + k]) / 2 : a.pos[i * 3 + k]; const q = b ? a.nor[i * 3 + k] + b.nor[i * 3 + k] : a.nor[i * 3 + k]; nor[i * 3 + k] = q; l += q * q } l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= l; p = this.punkt(p); if (kopf) p = this.schaedel(p); else if (stoff && this.f > 2 && p[2] > 0.07 && p[1] > 1.1 && p[1] < 1.42) p[2] -= (p[2] - 0.07) * 0.5 * glatt((p[1] - 1.1) / 0.1) * glatt((1.42 - p[1]) / 0.08) /* Stoff spannt glatt über die Brust */; pos.set(p, i * 3) }
    return { n, pos, nor, uv: a.uv, idx: a.idx, si: a.si, sw: a.sw, mask: a.col ? Float32Array.from(a.col, (v) => v / 255) : undefined }
  }
  teil(name: string): Netz { let q = this.roh.get(name); if (!q) { this.roh.set(name, (q = this.f < 6 ? this.setz(this.D.teil(name, this.f), null, name === 'head', name === 'shirt') : this.setz(this.D.teil(name, this.f - 6), this.D.teil(name, this.f - 3), name === 'head', name === 'shirt'))) } return q }
  haar(stil: number): Netz { const a = this.D.haar(stil, this.f < 6 ? this.f : this.f - 6), b = this.f < 6 ? null : this.D.haar(stil, this.f - 3), q = this.setz(a, b, true); return { ...q, dens: Float32Array.from(a.dicht, (v) => v / 255), len: Float32Array.from(a.lang, (v) => v / 1000), comb: a.kamm } }
  extra(art: 'tail' | 'bob'): Netz { const a = this.D.extra(art, this.f < 6 ? this.f : this.f - 6), b = this.f < 6 ? null : this.D.extra(art, this.f - 3), q = this.setz(a, b, true), comb = new Float32Array(q.n * 3); for (let i = 0; i < q.n; i++) comb[i * 3 + 1] = -1; return { ...q, dens: new Float32Array(q.n).fill(1), len: new Float32Array(q.n).fill(art === 'bob' ? 0.034 : 0.026), comb } }
}
// ── Werkzeuge ──
export type Feld = (x: number, y: number, z: number, i: number) => number
export const knochen = (D: MenschDaten, m: Netz, namen: readonly string[]): Float32Array => { const w = new Set(namen.map((b) => D.meta.bones.indexOf(b))), o = new Float32Array(m.n); for (let i = 0; i < m.n; i++) for (let k = 0; k < 4; k++) if (w.has(m.si![i * 4 + k])) o[i] += m.sw![i * 4 + k] / 255; return o }
/** Fläche nach außen setzen; Stoff bekommt ebene Bildkoordinaten, falls er keine hat */
export function dick(m: Netz, off: Feld, stoffUv = false): Netz {
  const pos = new Float32Array(m.pos.length), uv = stoffUv ? new Float32Array(m.n * 2) : m.uv
  for (let i = 0; i < m.n; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], o = off(x, y, z, i); for (let k = 0; k < 3; k++) pos[i * 3 + k] = m.pos[i * 3 + k] + m.nor[i * 3 + k] * o; if (stoffUv) { uv[i * 2] = 0.1 + (x + z) * 0.9; uv[i * 2 + 1] = 0.55 + y * 0.45 } }
  return { ...m, pos, uv }
}
/** Dreiecke behalten, für die f > 0 ist; am Rand wird sauber geschnitten */
export function schneide(m: Netz, f: Feld): Netz {
  const v = new Float32Array(m.n); for (let i = 0; i < m.n; i++) v[i] = f(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], i)
  const src: Array<[number, number, number]> = [], neu = new Map<string, number>(), idx: number[] = [], P = (a: number, b: number, t: number) => { if (a > b) { const c = a; a = b; b = c; t = 1 - t } const k = t === 0 ? `${a}` : `${a}_${b}`, d = neu.get(k); if (d !== undefined) return d; neu.set(k, src.length); src.push([a, b, t]); return src.length - 1 }
  for (let t = 0; t < m.idx.length; t += 3) { const q = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], p: number[] = []; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; if (v[a] > 0) p.push(P(a, a, 0)); if (v[a] > 0 !== v[b] > 0) p.push(P(a, b, v[a] / (v[a] - v[b]))) } for (let k = 1; k + 1 < p.length; k++) idx.push(p[0], p[k], p[k + 1]) }
  const n = src.length, L = (s: Float32Array | undefined, g: number) => { if (!s) return undefined; const o = new Float32Array(n * g); src.forEach(([a, b, t], i) => { for (let k = 0; k < g; k++) o[i * g + k] = s[a * g + k] * (1 - t) + s[b * g + k] * t }); return o }, U = (s: Uint8Array | undefined) => { if (!s) return undefined; const o = new Uint8Array(n * 4); src.forEach(([a, b, t], i) => { const q = t < 0.5 ? a : b; for (let k = 0; k < 4; k++) o[i * 4 + k] = s[q * 4 + k] }); return o }
  return { n, pos: L(m.pos, 3)!, nor: L(m.nor, 3)!, uv: L(m.uv, 2)!, idx: new Uint16Array(idx), si: U(m.si), sw: U(m.sw), mask: L(m.mask, 1), dens: L(m.dens, 1), len: L(m.len, 1), comb: L(m.comb, 3) }
}
export function vereine(l: Netz[]): Netz {
  if (l.length === 1) return l[0]; const n = l.reduce((a, q) => a + q.n, 0), o: Netz = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), idx: new Uint32Array(l.reduce((a, q) => a + q.idx.length, 0)), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4), mask: new Float32Array(n), dens: new Float32Array(n), len: new Float32Array(n), comb: new Float32Array(n * 3) }
  let v = 0, t = 0; for (const q of l) { o.pos.set(q.pos, v * 3); o.nor.set(q.nor, v * 3); o.uv.set(q.uv, v * 2); if (q.si) { o.si!.set(q.si, v * 4); o.sw!.set(q.sw!, v * 4) } if (q.mask) o.mask!.set(q.mask, v); if (q.dens) { o.dens!.set(q.dens, v); o.len!.set(q.len!, v); o.comb!.set(q.comb!, v * 3) } for (let i = 0; i < q.idx.length; i++) o.idx[t + i] = q.idx[i] + v; v += q.n; t += q.idx.length }
  return o
}
/** Fläche dort, wo w > 0 ist, an eine andere anlegen: so gehen Hosenbein und Ärmel ohne Stufe ineinander über */
export function anschmiegen(m: Netz, an: Netz, w: Feld, ab: Feld): Netz {
  const pos = Float32Array.from(m.pos), nor = Float32Array.from(m.nor)
  for (let i = 0; i < m.n; i++) {
    const p: P3 = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], g = w(...p, i); if (g <= 0) continue; let d = 1e9; const l: number[] = []; for (let k = 0; k < an.n; k++) { const e = (an.pos[k * 3] - p[0]) ** 2 + (an.pos[k * 3 + 1] - p[1]) ** 2 + (an.pos[k * 3 + 2] - p[2]) ** 2; l.push(e); if (e < d) d = e }
    // Abstand zur Fläche entlang der Normalen der nächsten Punkte, gemittelt
    const N = [0, 0, 0]; let s = 0, h = 0; for (let k = 0; k < an.n; k++) if (l[k] < d + 0.0006) { const q = 1 / (l[k] + 2e-5); s += q; for (let a = 0; a < 3; a++) { N[a] += an.nor[k * 3 + a] * q; h += (p[a] - an.pos[k * 3 + a]) * an.nor[k * 3 + a] * q } } h /= s; const L = Math.hypot(N[0], N[1], N[2]) || 1, o = (ab(...p, i) - h) * g
    for (let a = 0; a < 3; a++) { pos[i * 3 + a] += (N[a] / L) * o; nor[i * 3 + a] = nor[i * 3 + a] * (1 - g) + (N[a] / L) * g }
  }
  return { ...m, pos, nor }
}
/** Gitter aus Spalten (rundherum) und Reihen; Gewichte je Punkt als [Knochen, Anteil]-Liste */
export function gitter(sp: number, re: number, fn: (u: number, v: number) => P3, zu: boolean, gew?: (u: number, v: number, p: P3) => Array<[number, number]>): Netz {
  const n = (sp + 1) * re, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx: number[] = [], si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), nor = new Float32Array(n * 3)
  for (let j = 0; j < re; j++) for (let i = 0; i <= sp; i++) { const k = j * (sp + 1) + i, u = i / sp, v = j / (re - 1), p = fn(u, v); pos.set(p, k * 3); uv[k * 2] = u * 0.36 + 0.01; uv[k * 2 + 1] = 0.98 - v * 0.4; if (gew) { const g = gew(u, v, p).filter((q) => q[1] > 0.004).slice(0, 4), s = g.reduce((a, q) => a + q[1], 0); let rest = 255; g.forEach(([b, w], q) => { const x = q === g.length - 1 ? rest : Math.round((w / s) * 255); rest -= x; si[k * 4 + q] = b; sw[k * 4 + q] = x }) } }
  for (let j = 0; j < re - 1; j++) for (let i = 0; i < sp; i++) { const a = j * (sp + 1) + i, b = a + 1, c = a + sp + 1; idx.push(a, c, b, b, c, c + 1) }
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) nor[q + k] += N[k] }
  if (zu) for (let j = 0; j < re; j++) { const a = j * (sp + 1) * 3, b = a + sp * 3; for (let k = 0; k < 3; k++) nor[a + k] = nor[b + k] = nor[a + k] + nor[b + k] }
  for (let i = 0; i < n; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= l }
  return { n, pos, nor, uv, idx: new Uint16Array(idx), si: gew ? si : undefined, sw: gew ? sw : undefined }
}
/** Vereinfachte Fassung: Punkte im selben Würfelchen werden zusammengelegt */
export function grob(m: Netz, c0: number, naht = 0, gesicht = false): Netz {
  const z = new Map<number | string, number>(), map = new Uint32Array(m.n), K = (v: number) => Math.round(v / c) + 512, G = (i: number) => { const x = m.pos[i * 3], y = m.pos[i * 3 + 1] - HOEHE_AUGE, z = m.pos[i * 3 + 2]; return z > 0.045 && Math.abs(x) < 0.05 && y < 0.03 && y > -0.1 }, idx: number[] = []; let c = c0
  for (let i = 0; i < m.n; i++) { c = gesicht && G(i) ? c0 * 0.42 : c0; const k0 = (K(m.pos[i * 3]) * 1024 + K(m.pos[i * 3 + 1])) * 1024 + K(m.pos[i * 3 + 2]), k = naht ? `${c === c0 ? '' : 'g'}${k0}|${Math.round(m.uv[i * 2] * naht)}|${Math.round(m.uv[i * 2 + 1] * naht)}` : k0, d = z.get(k); if (d === undefined) { z.set(k, i); map[i] = i } else map[i] = d }
  const da = new Set<string>(); for (let t = 0; t < m.idx.length; t += 3) { const a = map[m.idx[t]], b = map[m.idx[t + 1]], d = map[m.idx[t + 2]]; if (a === b || b === d || a === d) continue; const k = [a, b, d].sort((p, q) => p - q).join(); if (da.has(k)) continue; da.add(k); idx.push(a, b, d) }
  const alt = [...new Set(idx)], ziel = new Map(alt.map((v, i) => [v, i])), n = alt.length, F = (s: Float32Array | undefined, g: number) => { if (!s) return undefined; const o = new Float32Array(n * g); alt.forEach((v, i) => { for (let k = 0; k < g; k++) o[i * g + k] = s[v * g + k] }); return o }, U = (s: Uint8Array | undefined) => { if (!s) return undefined; const o = new Uint8Array(n * 4); alt.forEach((v, i) => o.set(s.subarray(v * 4, v * 4 + 4), i * 4)); return o }
  return { n, pos: F(m.pos, 3)!, nor: F(m.nor, 3)!, uv: F(m.uv, 2)!, idx: new Uint16Array(idx.map((v) => ziel.get(v)!)), si: U(m.si), sw: U(m.sw), mask: F(m.mask, 1), dens: F(m.dens, 1), len: F(m.len, 1), comb: F(m.comb, 3) }
}

// ── Kleidung ──
export type Stoff = 'top' | 'innen' | 'besatz' | 'metall' | 'dunkel' | 'pants' | 'sock' | 'haut' | 'schuh'
export type Teile = Array<[Stoff, Netz]>
const HAND = ['hand', 'f1', 'f2', 'th1', 'th2'], falte = (x: number, y: number, z: number) => 0.5 * Math.sin(y * 95 + Math.sin(x * 40) * 1.3 + z * 34) + 0.5 * Math.sin(y * 51 + x * 63 - z * 47)
export interface Wahl { cut: number; hose: number; schuh: number }
export function kleidung(B: Bau, w: Wahl): Teile {
  const D = B.D, out: Teile = [], shirt0 = B.teil('shirt'), arme = B.teil('arms'), beine = B.teil('legs'), socken = B.teil('socks'), hose = B.teil('shorts'), schuh = B.teil('shoes'), b = (n: string) => D.meta.bones.indexOf(n)
  const LR = (l: readonly string[]) => l.flatMap((q) => [`${q}L`, `${q}R`]), hand = knochen(D, arme, LR(HAND)), saum0 = Math.min(...Array.from({ length: shirt0.n }, (_, i) => shirt0.pos[i * 3 + 1])), aS0 = knochen(D, shirt0, LR(['uarm', 'farm', 'farm2'])), shirt = schneide(shirt0, (_x, y, _z, i) => (aS0[i] > 0.3 ? 1 : y - saum0 - (B.f > 2 ? 0.032 : 0.012))), armS = knochen(D, shirt, LR(['uarm', 'farm', 'farm2'])), hals = B.J('neck'), ua = B.J('uarmL'), fa = B.J('farmL'), knie = B.J('shinL'), saum = Math.min(...Array.from({ length: shirt.n }, (_, i) => shirt.pos[i * 3 + 1])), bund = Math.max(...Array.from({ length: hose.n }, (_, i) => hose.pos[i * 3 + 1])), hs = Math.min(...Array.from({ length: hose.n }, (_, i) => hose.pos[i * 3 + 1]))
  const tarm = (x: number, y: number) => { const dx = fa[0] - ua[0], dy = fa[1] - ua[1]; return ((Math.abs(x) - ua[0]) * dx + (y - ua[1]) * dy) / (dx * dx + dy * dy) }
  const so = Math.max(...Array.from({ length: socken.n }, (_, i) => socken.pos[i * 3 + 1])), lang = ![0, 7].includes(w.cut), auf = [2, 3, 8, 9].includes(w.cut)
  // Oberteil am Körper; bei langen Ärmeln liegt der kurze Ärmel eng an und verschwindet darunter
  // Saum und Umschlag des kurzen Ärmels werden abgeschnitten, der lange Ärmel beginnt darunter
  const kurz: Feld = (x, y, _z, i) => (armS[i] > 0.45 ? 0.6 - tarm(x, y) : 1), hemd = lang ? dickHemd() : shirt, hS = lang ? knochen(D, hemd, LR(['uarm', 'farm', 'farm2'])) : armS
  function dickHemd(): Netz { const ab = 0.0145 + (auf ? (w.cut === 9 ? 0 : -0.006) : w.cut === 1 || w.cut === 6 ? 0.003 : 0), q = anschmiegen(shirt, arme, (x, y, _z, i) => (armS[i] > 0.45 ? glatt((tarm(x, y) - 0.42) / 0.12) : 0), () => ab); return schneide(q, kurz) }
  const unten: Feld = () => 0, aermel = (extra: number): Netz => dick(schneide(arme, (_x, _y, _z, i) => 0.3 - hand[i]), (x, y, z, i) => { const t = tarm(x, y); void i; return 0.006 + 0.0085 * glatt((t - 0.5) / 0.09) + extra - 0.0045 * glatt((t - 1.3) / 0.5) + 0.0028 * falte(x, y, z) * glatt((t - 0.55) / 0.2) }, true)
  const weste = w.cut === 9, darunter: Stoff = auf ? 'innen' : 'top'
  out.push([darunter, dick(hemd, unten)]); if (lang) out.push([weste ? 'innen' : 'top', aermel(auf && !weste ? 0.006 : w.cut === 1 || w.cut === 6 ? 0.003 : 0)])
  out.push(['haut', lang ? schneide(arme, (_x, _y, _z, i) => hand[i] - 0.12) : arme])
  const vorn = (z: number) => z > 0.02, ring = (st: Stoff, r: Array<[number, number, number]>, luecke = 0, neig = 0.32, cx = 0) => out.push([st, gitter(26, r.length, (u, v) => { const a = luecke + u * (Math.PI * 2 - 2 * luecke), [rr, y, z] = r[Math.round(v * (r.length - 1))], px = Math.sin(a) * rr, pz = Math.cos(a) * rr * 1.04; return [px + cx, hals[1] + y - pz * neig, hals[2] + z + pz] }, luecke === 0, () => [[b('chest'), 0.7], [b('neck'), 0.3]])])
  if (auf) {
    // offene Lage darüber: Kante läuft vorn als V nach oben auseinander
    const V = (y: number) => (w.cut === 3 ? (y > hals[1] - 0.36 ? Math.min(0.074, (y - hals[1] + 0.36) * 0.34 + 0.004) : Math.max(0.004, (saum + 0.1 - y) * 0.5)) : w.cut === 9 ? 0.006 + Math.max(0, y - hals[1] + 0.13) * 0.35 : Math.min(0.07, 0.034 + Math.max(0, y - hals[1] + 0.3) * 0.17))
    const aus = weste ? 0.02 : 0.012, huelle = dick(weste ? schneide(shirt, (x, y, _z, i) => Math.max(-0.16 - tarm(x, y), 0.2 - armS[i])) : dick(hemd, unten), (x, y, z, i) => aus + (weste ? 0.006 * Math.abs(Math.sin(y * 62)) * glatt((y - saum) / 0.03) : 0.002 * falte(x, y, z) * (1 - hS[i])) - (weste ? 0.012 * glatt((Math.abs(x) - ua[0] + 0.035) / 0.03) : 0)), kante: Feld = (x, y, z) => (vorn(z) ? Math.abs(x) - V(y) : 0.2)
    out.push(['top', w.cut === 8 ? schneide(schneide(huelle, kante), (_x, y) => y - saum - 0.07) : schneide(huelle, kante)]); const band = (st: Stoff, a: number, c: number, y0: number, y1: number, d: number) => { const q = schneide(schneide(schneide(schneide(huelle, (x, y, z) => (vorn(z) ? Math.abs(x) - V(y) - a : -1)), (x, y, z) => (vorn(z) ? V(y) + c - Math.abs(x) : -1)), (_x, y) => y - y0), (_x, y) => y1 - y); out.push([st, dick(q, () => d)]) }
    if (w.cut === 3 || w.cut === 8) { schneide(huelle, kante); const q = schneide(schneide(schneide(huelle, (x, y, z) => (vorn(z) ? Math.abs(x) - V(y) : -1)), (x, y, z) => (vorn(z) ? V(y) + 0.052 * kl((y - hals[1] + 0.36) / 0.2) - Math.abs(x) : -1)), (_x, y) => y - (hals[1] - 0.35)); out.push(['top', dick(q, () => 0.006)]); ring('top', [[0.078, -0.012, 0], [0.083, 0.012, -0.004], [0.096, 0.004, -0.004], [0.108, -0.03, -0.002]], 0.95) }
    else { band('metall', -0.002, 0.009, saum, hals[1] - 0.06, 0.005); if (w.cut === 2) ring('top', [[0.076, 0, 0], [0.08, 0.034, 0], [0.09, 0.03, 0], [0.098, -0.004, 0]], 0.6); else ring('top', [[0.076, -0.01, 0], [0.078, 0.05, 0], [0.09, 0.052, 0], [0.094, -0.012, 0]], 0.25) }
    if (w.cut === 3) { out.push(['besatz', gitter(4, 16, (u, v) => { const y = hals[1] - 0.035 - v * 0.42, br = v < 0.08 ? 0.017 : 0.012 + 0.016 * v; return [(u - 0.5) * 2 * br, y, 0] }, false, () => [[b('chest'), 0.6], [b('spine2'), 0.4]])]); anlegen(out[out.length - 1][1], shirt, 0.009) ; ring('innen', [[0.066, 0.012, 0], [0.068, 0.034, 0], [0.076, 0.03, 0], [0.08, 0.006, 0]], 0.35) }
  } else if (w.cut === 1) {
    ring('top', Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [0.086 + Math.cos(a) * 0.024, 0.0 + Math.sin(a) * 0.026, -0.006] as [number, number, number] }), 0, 0.5)
    out.push(['top', gitter(18, 10, (u, v) => { const a = (u - 0.5) * Math.PI, t = (v - 0.0) * Math.PI * 0.95; return [Math.sin(a) * Math.sin(t) * 0.1, hals[1] - 0.045 + Math.cos(t) * 0.09, hals[2] - 0.075 - Math.cos(a) * Math.sin(t) * 0.055] }, false, () => [[b('chest'), 1]])])
    const tasche = gitter(12, 8, (u, v) => [(u - 0.5) * (0.17 + 0.07 * glatt(v * 1.6)), saum + 0.18 - v * 0.14, 0], false, () => [[b('spine1'), 0.6], [b('pelvis'), 0.4]]); anlegen(tasche, shirt, 0.008); out.push(['top', tasche]); for (const s of [-1, 1]) { const q = gitter(5, 8, (u, v) => [s * (0.034 + 0.004 * Math.sin(v * 5)) + Math.sin(u * 6.283) * 0.003, hals[1] - 0.06 - v * 0.15, Math.cos(u * 6.283) * 0.003], true, () => [[b('chest'), 1]]); anlegen(q, shirt, 0.007, true); out.push(['besatz', q]) }
  } else if (w.cut === 4) { ring('top', [[0.076, -0.012, 0], [0.074, 0.044, 0], [0.082, 0.045, 0], [0.09, -0.014, 0]], 0.12); const z = schneide(schneide(shirt, (x, _y, zz) => (vorn(zz) ? 0.005 - Math.abs(x) : -1)), (_x, y) => y - saum - 0.004); out.push(['besatz', dick(z, () => 0.003)]); const st = schneide(aermel(0.0015), (x, y, zz, i) => { void i; const t = tarm(x, y), m = ua[2] + (zz > 0 ? 0 : 0); return 0.012 - Math.abs(zz - m - 0.0 - Math.max(0, t - 1) * 0.16) }); void st }
  else if (w.cut === 5) { ring('top', [[0.07, 0.0, 0], [0.071, 0.034, 0], [0.079, 0.033, 0], [0.092, -0.008, 0]], 0.3); const leiste = schneide(shirt, (x, _y, zz) => (vorn(zz) ? 0.014 - Math.abs(x) : -1)); out.push(['top', dick(leiste, () => 0.0035)]); for (let i = 0; i < 6; i++) { const y = hals[1] - 0.09 - i * 0.085, q = gitter(8, 3, (u, v) => [Math.sin(u * 6.283) * 0.0052 * v, y + Math.cos(u * 6.283) * 0.0052 * v, 0], true, () => [[b(i < 3 ? 'chest' : 'spine1'), 1]]); anlegen(q, shirt, 0.0065); out.push(['besatz', q]) } }
  else if (w.cut === 6) ring('top', Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [0.077 + Math.cos(a) * 0.008, 0.002 + Math.sin(a) * 0.014, 0] as [number, number, number] }))
  // Rock: weite Form, die beiden Beinen folgt
  const rock = (st: Stoff, y0: number, y1: number, weit: number, auf2 = 0, plus = 0) => { const rx = (y: number) => { let r = 0.12, z0 = 9, z1 = -9; for (let i = 0; i < hose.n; i++) if (Math.abs(hose.pos[i * 3 + 1] - y) < 0.02) { r = Math.max(r, Math.abs(hose.pos[i * 3])); z0 = Math.min(z0, hose.pos[i * 3 + 2]); z1 = Math.max(z1, hose.pos[i * 3 + 2]) } return z0 > 8 ? null : [r, (z1 - z0) / 2, (z0 + z1) / 2] }, oben = rx(y0) ?? [0.16, 0.13, 0], h = rx(B.J('pelvis')[1] - 0.02) ?? oben
    out.push([st, gitter(48, 14, (u, v) => { const a = auf2 + u * (Math.PI * 2 - 2 * auf2), y = y0 + (y1 - y0) * v, k = glatt((y0 - y) / Math.max(0.02, y0 - B.J('pelvis')[1])), t = kl((B.J('pelvis')[1] - y) / (B.J('pelvis')[1] - y1)), f = 0.013 + plus + weit * t + 0.012 * t * Math.sin(a * 11 + 0.7) + 0.006 * t * Math.sin(a * 5), r = oben[0] + (h[0] - oben[0]) * k + f, q = oben[1] + (h[1] - oben[1]) * k + f; return [Math.sin(a) * r, y, oben[2] + (h[2] - oben[2]) * k + Math.cos(a) * q] }, !auf2, (_u, v, p) => { const k = glatt(v * 1.25) * 0.8, l = kl(0.5 + p[0] / 0.2); return [[b('pelvis'), 1 - k], [b('thighL'), k * l], [b('thighR'), k * (1 - l)]] })]) }
  if (w.cut === 8) rock('top', saum + 0.085, hs - 0.02, 0.045, 0.22, 0.036)
  const kleid = w.cut === 7, art = kleid ? 3 : w.hose
  if (kleid) rock('top', saum + 0.05, knie[1] + 0.06, 0.09)
  else if (art === 3) { rock('pants', bund - 0.004, knie[1] + 0.09, 0.075); out.push(['pants', dick(schneide(hose, (_x, y) => y - (bund - 0.05)), () => 0.004)]) }
  // Hose
  if (art === 3) out.push(['pants', dick(schneide(hose, (_x, y) => y - hs - 0.1), () => -0.012)], ['haut', beine], ['sock', socken])
  else if (art === 2) out.push(['pants', hose], ['haut', beine], ['sock', socken])
  else {
    const weit = art === 4 ? 0.022 : 0
    const f: Feld = (x, y, z) => { const u = kl((hs + 0.1 - y) / (hs + 0.1 - 0.08)), kn = Math.exp(-(((y - knie[1]) / 0.07) ** 2)), kno = Math.exp(-(((y - 0.12) / 0.06) ** 2)); return 0.0165 + weit * u + (art === 1 ? -0.004 * u + 0.004 * kno : 0.004 * u) + falte(x * 0.8, y, z) * (0.0016 + 0.0035 * kn + 0.0026 * kno) }
    out.push(['pants', schneide(anschmiegen(hose, beine, (_x, y) => glatt((hs + 0.115 - y) / 0.075), (x, y, z) => f(x, y, z, 0)), (_x, y) => y - hs - 0.022)])
    out.push(['pants', dick(beine, (x, y, z, i) => f(x, y, z, i) - 0.001 - 0.014 * glatt((y - hs - 0.035) / 0.03), true)], ['pants', dick(schneide(socken, (_x, y) => y - (art === 1 ? 0.1 : 0.062)), (x, y, z, i) => f(x, y, z, i) - 0.0006 - 0.007 * glatt((y - so + 0.016) / 0.012), true)])
    if (art === 1) out.push(['sock', schneide(socken, (_x, y) => 0.13 - y)])
  }
  // Schuhe
  out.push(['schuh', schuh]); if (w.schuh === 1) { const q = dick(schneide(schneide(socken, (_x, y) => 0.235 - y), (_x, y) => y - 0.068), (x, y, z) => (art === 0 || art === 4 ? 0.012 : 0.017) + 0.002 * falte(x, y, z)); out.push(['schuh', { ...q, uv: new Float32Array(q.n * 2).fill(0.3) }]) }
  return out
}
/** Aufgesetzte Teile vorn auf den Stoff legen (nächster Punkt der Fläche mit gleicher Lage) */
function anlegen(q: Netz, auf: Netz, ab: number, plus = false): void {
  for (let i = 0; i < q.n; i++) { const x = q.pos[i * 3], y = q.pos[i * 3 + 1]; let sw = 0, sz = 0; for (let k = 0; k < auf.n; k++) { if (auf.nor[k * 3 + 2] < 0.2) continue; const e = (auf.pos[k * 3] - x) ** 2 + (auf.pos[k * 3 + 1] - y) ** 2; if (e > 0.0012) continue; const w = 1 / (e + 1e-5); sw += w; sz += w * auf.pos[k * 3 + 2] } q.pos[i * 3 + 2] = (sw ? sz / sw : 0.12) + ab + (plus ? q.pos[i * 3 + 2] : 0) }
  // Vorderseite nach vorn drehen
  for (let i = 0; i < q.n; i++) if (!plus) { q.nor[i * 3] *= 0.2; q.nor[i * 3 + 1] *= 0.2; q.nor[i * 3 + 2] = 1 }
}

// ── Haare und Bart ──
export interface Frisur { netz: Netz | null; flach: number; dichte: number; /** Kopftuch: Stoff statt Haar */ stoff?: Netz }
const kopie = (m: Netz, f: (p: P3, i: number) => P3): Netz => { const pos = new Float32Array(m.pos.length); for (let i = 0; i < m.n; i++) pos.set(f([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], i), i * 3); return { ...m, pos } }
const laenge = (m: Netz, f: (x: number, y: number, z: number, l: number) => number): Netz => ({ ...m, len: Float32Array.from(m.len!, (l, i) => f(m.pos[i * 3], m.pos[i * 3 + 1] - HOEHE_AUGE, m.pos[i * 3 + 2], l)) })
const alsHaar = (m: Netz, len: number, comb: P3 = [0, -1, 0]): Netz => { const c = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) c.set(comb, i * 3); return { ...m, dens: new Float32Array(m.n).fill(1), len: new Float32Array(m.n).fill(len), comb: c } }
/** Schlauch entlang einer Linie */
const strang = (l: P3[], r: (t: number) => number, sp = 8): Netz => gitter(sp, l.length, (u, v) => { const i = Math.round(v * (l.length - 1)), a = u * Math.PI * 2, q = r(v); return [l[i][0] + Math.sin(a) * q, l[i][1], l[i][2] + Math.cos(a) * q] }, true)
export function frisur(B: Bau, art: number, hut: boolean): Frisur {
  const E = HOEHE_AUGE; if (!art) return { netz: null, flach: 0.7, dichte: 4 }
  if (hut && art !== 15) { const m = laenge(B.haar(1), (_x, y, _z, l) => (y > 0.045 ? 0.0008 : l)); if (![8, 9, 10, 13].includes(art)) return { netz: m, flach: 0.25, dichte: 4 } }
  const lang = (k: number, wellen: number, vorn: number): Netz => { const b = B.extra('bob'), y0 = E - 0.02; return kopie(b, ([x, y, z]) => { if (y > y0) return hut ? [x * 0.95, Math.min(y, E + 0.04), z] : [x, y, z]; const t = kl((y0 - y) / 0.115), seite = glatt((z + 0.03) / 0.07), kk = k + (vorn - k) * seite, ny = y0 - t * 0.115 * kk, d = kl((y0 - ny) / 0.3); return [x * (1 + 0.12 * d) + wellen * Math.sin(ny * 52 + z * 20) * t, ny, z - (1 - seite) * 0.045 * glatt(d * 1.6) + wellen * Math.cos(ny * 46 + x * 30) * t] }) }
  const wurzel = (() => { const t = B.extra('tail'); let y = -9, i0 = 0; for (let i = 0; i < t.n; i++) if (t.pos[i * 3 + 1] > y) { y = t.pos[i * 3 + 1]; i0 = i } return [0, y - 0.01, t.pos[i0 * 3 + 2]] as P3 })()
  switch (art) {
    case 1: return { netz: B.haar(0), flach: 0.75, dichte: 4 }
    case 2: return { netz: B.haar(1), flach: 0.25, dichte: 4 }
    case 3: return { netz: B.haar(3), flach: 0.62, dichte: 4 }
    case 4: return { netz: laenge(B.haar(3), (_x, y, _z, l) => (y < 0.055 ? 0.0028 : l * 1.1)), flach: 0.62, dichte: 4 }
    case 5: return { netz: laenge(B.haar(1), (x, y, z) => 0.017 + 0.012 * glatt((y - 0.02) / 0.06) + 0.007 * Math.sin(x * 130) * Math.sin(y * 120 + z * 110)), flach: 0.1, dichte: 1.7 }
    case 6: return { netz: laenge(B.haar(1), (_x, y) => 0.042 + 0.03 * glatt((y + 0.03) / 0.09)), flach: 0, dichte: 2.6 }
    case 7: return { netz: laenge(B.haar(1), (x, y, z) => (Math.abs(x) < 0.02 && y > 0.02 ? 0.055 + 0.02 * glatt((z + 0.02) / 0.1) : 0.0022)), flach: 0, dichte: 4 }
    case 8: return { netz: vereine(hut ? [lang(1, 0, 1)] : [B.haar(2), B.extra('bob')]), flach: 0.8, dichte: 4 }
    case 9: return { netz: vereine(hut ? [lang(2.7, 0, 1.25)] : [B.haar(2), lang(2.9, 0, 1.3)]), flach: 0.8, dichte: 4 }
    case 10: return { netz: vereine(hut ? [lang(2.5, 0.008, 1.25)] : [laenge(B.haar(2), (_x, _y, _z, l) => l * 1.4), lang(2.7, 0.0085, 1.35)]), flach: 0.7, dichte: 3 }
    case 11: return { netz: vereine([B.haar(4), B.extra('tail')]), flach: 0.9, dichte: 4 }
    case 12: return { netz: vereine([B.haar(4), alsHaar(gitter(18, 12, (u, v) => { const a = u * Math.PI * 2, t = v * Math.PI; return [Math.sin(a) * Math.sin(t) * 0.036, wurzel[1] - 0.012 + Math.cos(t) * 0.033, wurzel[2] + 0.014 + Math.cos(a) * Math.sin(t) * 0.032] }, true), 0.012, [0.8, 0.3, 0])]), flach: 0.85, dichte: 4 }
    case 13: return { netz: vereine([...(hut ? [] : [B.haar(2)]), ...[-1, 1].map((s) => alsHaar(strang(Array.from({ length: 24 }, (_, i) => { const t = i / 23; return [s * (0.077 + 0.035 * Math.sin(t * 1.9)), E - 0.05 - t * 0.27, -0.03 + 0.1 * glatt(t * 1.2)] as P3 }), (t) => (0.0135 + 0.0042 * Math.abs(Math.sin(t * 27))) * (1 - 0.35 * t) * (t < 0.9 ? 1 : 1.25)), 0.006))]), flach: 0.85, dichte: 4 }
    case 14: return { netz: vereine([laenge(B.haar(1), () => 0.01), ...Array.from({ length: 34 }, (_, i) => { const a = Math.PI * (0.52 + ((i % 17) / 16) * 0.96), o = i > 16 ? 1 : 0, rx = 0.079 + o * 0.012, rz = 0.1 + o * 0.012, y0 = E + 0.045 + o * 0.035, L = (0.21 + 0.05 * Math.sin(i * 7.3)) * (Math.abs(Math.sin(a)) > 0.75 ? 0.72 : 1); return alsHaar(strang(Array.from({ length: 9 }, (_q, k) => { const t = k / 8; return [Math.sin(a) * (rx + 0.018 * t), y0 - t * (L + o * 0.035), 0.005 + Math.cos(a) * (rz + 0.022 * t) + 0.004 * Math.sin(t * 9 + i)] as P3 }), (t) => 0.0075 * (1 - 0.35 * t), 6), 0.003) })]), flach: 0.4, dichte: 6 }
    default: { // Kopftuch: Stoff über Haar, Ohren und Hals
      const b = lang(1.75, 0, 1.55), oben = dick(b, (_x, y) => 0.006 + 0.002 * Math.sin(y * 90)), J = B.J('neck'), hals = gitter(34, 9, (u, v) => { const a = u * Math.PI * 2, t = v, rr = 0.07 + 0.045 * glatt(t * 1.1) + 0.004 * Math.sin(a * 7 + t * 6); return [Math.sin(a) * rr * 1.05, E - 0.105 - t * 0.135 - Math.cos(a) * 0.018 * t, J[2] + 0.012 + Math.cos(a) * rr * (1 + 0.12 * t)] }, true); return { netz: null, flach: 0.8, dichte: 4, stoff: vereine([oben, hals]) } }
  }
}
/** Bart: Schichten über der Gesichtshaut, begrenzt durch die Bartmaske */
export function bartNetz(B: Bau, art: number): Netz | null {
  if (art < 2 || !B.D.maske) return null; const k = B.teil('head'), M = B.D.maske, E = HOEHE_AUGE, dens = new Float32Array(k.n), len = new Float32Array(k.n), comb = new Float32Array(k.n * 3)
  for (let i = 0; i < k.n; i++) {
    const u = ((k.uv[i * 2] % 1) + 1) % 1, v = kl(k.uv[i * 2 + 1]); let m = 0; for (let a = -3; a <= 3; a += 3) for (let c = -3; c <= 3; c += 3) m += M[(1024 * 1024 + kl(Math.round((1 - v) * 1023) + c, 0, 1023) * 1024 + kl(Math.round(u * 1023) + a, 0, 1023)) * 4]; m = kl(m / 9 / 90)
    const x = Math.abs(k.pos[i * 3]), y = k.pos[i * 3 + 1] - E, ober = glatt((y + 0.074) / 0.006), kinn = glatt((0.04 - x) / 0.026), schnurr = ober * glatt((0.041 - x) / 0.018); m *= art === 2 ? schnurr : art === 3 ? Math.max(schnurr, kinn * (1 - ober)) : 1; if (k.pos[i * 3 + 2] < -0.01) m *= 0.3
    dens[i] = m; len[i] = (art === 2 ? 0.009 : art === 3 ? 0.006 : art === 4 ? 0.0095 : 0.012) + (art === 5 ? 0.075 * glatt((-0.075 - y) / 0.04) * glatt((0.055 - x) / 0.03) : 0); comb.set([Math.sign(k.pos[i * 3]) * 0.12, -0.9, 0.42], i * 3)
  }
  const idx: number[] = []; for (let t = 0; t < k.idx.length; t += 3) if (Math.max(dens[k.idx[t]], dens[k.idx[t + 1]], dens[k.idx[t + 2]]) > 0.08) idx.push(k.idx[t], k.idx[t + 1], k.idx[t + 2]); if (!idx.length) return null
  const uv = Float32Array.from(k.uv, (q, i) => q * (i % 2 ? 1.4 : 1)); return { ...k, uv, si: undefined, sw: undefined, mask: undefined, idx: new Uint16Array(idx), dens, len, comb }
}
