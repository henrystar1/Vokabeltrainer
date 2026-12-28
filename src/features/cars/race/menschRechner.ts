import type { MenschDaten } from './menschDaten'
import { Bau, bartNetz, frisur, grob, kleidung, vereine, type Netz, type Stoff, type Wahl } from './menschForm'
/** Alles Rechenintensive an den Figuren, ohne three und ohne Seite: läuft im Hintergrund (menschWorker.ts) oder, wenn das nicht geht, direkt. */

/** Was die Form bestimmt (Farben gehören nicht dazu) */
export interface Blick { form: number; kopf: number; haar: number; bart: number; hut: boolean; kleid: Wahl }
/** 0 nah, 1 mittel (Kleidung als eine Form), 2 fern (alles eine Form), 3 fest eingebaut: mittel, aber nach Stoffen getrennt */
export type Stufe = 0 | 1 | 2 | 3
export interface Stueck { key: string; netz: Netz; schichten: number; /** nur zusammengefasste Stücke: Farbfach je Ecke und ab welchem Index Kopf und Haar beginnen */ fach?: Uint8Array; kopfAb?: number; haarAb?: number }
export interface Fakten { stoffe: Stoff[]; flach: number; dichte: number; haar: boolean; tuch: boolean; bart: boolean }
export interface Ergebnis { stuecke: Stueck[]; fakten: Fakten }
export const STOFFE: readonly Stoff[] = ['top', 'innen', 'besatz', 'metall', 'dunkel', 'pants', 'sock', 'haut', 'schuh']
/** Farbfächer nach den Stoffen */
export const FACH_KOPF = 9, FACH_HAAR = 10
export const kleidKey = (b: Blick): string => `${b.form}|${b.kleid.cut}.${b.kleid.hose}.${b.kleid.schuh}`
export const kopfKey = (b: Blick): string => `${b.form}|${b.kopf}|kopf`
export const haarKey = (b: Blick): string => `${b.form}|${b.kopf}|h${b.haar}${b.hut ? 'm' : ''}`
export const bartKey = (b: Blick): string => `${b.form}|${b.kopf}|b${b.bart}`
export const blickKey = (b: Blick): string => `${kleidKey(b)}|${b.kopf}.${b.haar}.${b.bart}${b.hut ? 'm' : ''}`
/** drei Feinheiten je Teil: nah, mittel, fern */
const FEIN = [0, 0.0115, 0.034], KOPF_FEIN = [0, 0.0085, 0.02], HAAR_FEIN = [0, 0.012, 0.02], SCHICHT = [13, 6, 0]
const fein = (m: Netz, n: 0 | 1 | 2, art: 'kleid' | 'kopf' | 'haar'): Netz => (n === 0 ? m : art === 'haar' ? grob(m, HAAR_FEIN[n]) : art === 'kopf' ? grob(m, KOPF_FEIN[n], 22, true) : grob(m, FEIN[n], n === 1 ? 9 : 0))

/** starr am Kopf hängende Fläche mit dem Kopfknochen verbinden */
const anKopf = (D: MenschDaten, m: Netz): Netz => { const b = D.meta.bones.indexOf('head'), si = new Uint8Array(m.n * 4), sw = new Uint8Array(m.n * 4); for (let i = 0; i < m.n; i++) { si[i * 4] = b; sw[i * 4] = 255 } return { n: m.n, pos: m.pos, nor: m.nor, uv: m.uv, idx: m.idx, si, sw } }
/** Haarschichten als eine feste Haube (für die Ferne) */
function haube(m: Netz, flach: number): Netz {
  const pos = Float32Array.from(m.pos), idx: number[] = []; for (let i = 0; i < m.n; i++) { const l = m.len?.[i] ?? 0; for (let a = 0; a < 3; a++) pos[i * 3 + a] += m.nor[i * 3 + a] * (0.003 + l * (1 - flach) * 0.7) + (m.comb?.[i * 3 + a] ?? 0) * l * flach * 0.7 }
  for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; if (((m.dens?.[a] ?? 1) + (m.dens?.[b] ?? 1) + (m.dens?.[c] ?? 1)) / 3 > 0.45) idx.push(a, b, c) }
  return { ...m, pos, idx: m.n < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx) }
}
const zusammen = (l: Array<[number, Netz]>): { netz: Netz; fach: Uint8Array; kopfAb: number; haarAb: number } => {
  const ohne = l.map(([f, m]): [number, Netz] => [f, { n: m.n, pos: m.pos, nor: m.nor, uv: m.uv, idx: m.idx, si: m.si, sw: m.sw }]).sort((a, b) => a[0] - b[0]), netz = vereine(ohne.map(([, m]) => m)), fach = new Uint8Array(netz.n); let v = 0, kopfAb = 0, haarAb = 0
  for (const [f, m] of ohne) { fach.fill(f, v, v + m.n); v += m.n; if (f < FACH_HAAR) haarAb += m.idx.length; if (f < FACH_KOPF) kopfAb += m.idx.length } return { netz, fach, kopfAb, haarAb }
}

export class Rechner {
  private bauten = new Map<string, Bau>(); private kleider = new Map<string, Map<Stoff, Netz>>()
  constructor(private D: MenschDaten) {}
  bau(b: Pick<Blick, 'form' | 'kopf'>): Bau { const s = `${b.form}|${b.kopf}`; let q = this.bauten.get(s); if (!q) { this.bauten.set(s, (q = new Bau(this.D, b.form, b.kopf))); if (this.bauten.size > 8) this.bauten.delete(this.bauten.keys().next().value!) } return q }
  private kleid(b: Blick): Map<Stoff, Netz> {
    const k = kleidKey(b), da = this.kleider.get(k); if (da) return da; const l = new Map<Stoff, Netz[]>(); for (const [s, m] of kleidung(this.bau({ form: b.form, kopf: 0 }), b.kleid)) l.set(s, [...(l.get(s) ?? []), m])
    const o = new Map([...l].map(([s, q]) => [s, vereine(q)] as const)); this.kleider.set(k, o); if (this.kleider.size > 8) this.kleider.delete(this.kleider.keys().next().value!); return o
  }
  rechne(b: Blick, stufen: readonly Stufe[]): Ergebnis {
    const B = this.bau(b), kl = this.kleid(b), f = frisur(B, b.haar, b.hut), bt = b.bart > 1 ? bartNetz(B, b.bart) : null, o: Stueck[] = [], K = kleidKey(b), kopf = B.teil('head')
    for (const st of stufen) {
      const n = st === 3 ? 1 : st; if (st === 3) for (const [s, m] of kl) o.push({ key: `${K}|${s}#1`, netz: fein(m, 1, 'kleid'), schichten: 0 })
      if (n === 0) for (const [s, m] of kl) o.push({ key: `${K}|${s}#0`, netz: m, schichten: 0 })
      if (st === 1) { const z = zusammen([...kl].map(([s, m]): [number, Netz] => [STOFFE.indexOf(s), fein(m, 1, 'kleid')])); o.push({ key: `${K}|alles#1`, schichten: 0, ...z }) }
      if (n < 2) {
        o.push({ key: `${kopfKey(b)}#${n}`, netz: fein(kopf, n, 'kopf'), schichten: 0 }); if (f.netz) o.push({ key: `${haarKey(b)}#${n}`, netz: fein(f.netz, n, 'haar'), schichten: SCHICHT[n] }); if (f.stoff) o.push({ key: `${haarKey(b)}s#${n}`, netz: fein(f.stoff, n, 'haar'), schichten: 0 }); if (bt) o.push({ key: `${bartKey(b)}#${n}`, netz: fein(bt, n, 'haar'), schichten: SCHICHT[n] })
      } else {
        const l = [...kl].map(([s, m]): [number, Netz] => [STOFFE.indexOf(s), fein(m, 2, 'kleid')]); l.push([FACH_KOPF, fein(kopf, 2, 'kopf')]); if (f.netz) l.push([FACH_HAAR, anKopf(this.D, fein(haube(f.netz, f.flach), 2, 'haar'))]); if (f.stoff) l.push([FACH_HAAR, anKopf(this.D, fein(f.stoff, 2, 'haar'))])
        o.push({ key: `${blickKey(b)}|alles#2`, schichten: 0, ...zusammen(l) })
      }
    }
    return { stuecke: o, fakten: { stoffe: [...kl.keys()], flach: f.flach, dichte: f.dichte, haar: !!f.netz, tuch: !!f.stoff, bart: !!bt } }
  }
}

export interface Gesicht { haut: string; haar: string; /** 0–2 */ braue: number; /** Bartschatten 0–1 */ bart: number; mann: number; /** Haaransatz abgedunkelt (0 = Glatze) */ ansatz: number; n: 512 | 1024 }
const rgb = (h: string): [number, number, number] => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255] }, lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Gesicht malen: liefert die Bildpunkte (n × n RGBA) */
export function malGesicht(M: Uint8ClampedArray, L: Gesicht): Uint8ClampedArray {
  const N = L.n, f = 1024 / N, o = new Uint8ClampedArray(N * N * 4), off = 1024 * 1024 * 4, S = rgb(L.haut), H = rgb(L.haar), hell = (S[0] + S[1] + S[2]) / 765, w = 1 - L.mann
  const lippe = [S[0] * (0.8 + 0.05 * w), S[1] * (0.6 - 0.04 * w), S[2] * 0.6], braue = [0.5, 0.68, 0.85][L.braue] * (1 - 0.2 * w); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, z = new Float32Array(129 * 129).map(() => R() - 0.5)
  const rausch = (x: number, y: number) => { const a = x | 0, b = y | 0, fx = x - a, fy = y - b, k = b * 129 + a; return lerp(lerp(z[k], z[k + 1], fx), lerp(z[k + 129], z[k + 130], fx), fy) }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    const X = x * f, Y = y * f, k = (Y * 1024 + X) * 4, n = rausch(X / 8, Y / 8) * 0.05 + rausch(X / 40, Y / 40) * 0.07 + (R() - 0.5) * 0.035, rot = (M[k + 2] / 255) * (0.8 + 0.15 * w), tief = M[off + k + 1] / 255, lp = (M[k] / 255) * 0.85, bw = (M[k + 1] / 255) * braue, be = (M[off + k] / 255) * L.bart, hl = (M[off + k + 2] / 255) * L.ansatz
    for (let q = 0; q < 3; q++) { let v = S[q] * (1 + n) * (1 - tief * (q ? 0.52 : 0.38)) * (1 - rot * [0.02, 0.17, 0.15][q]); v = lerp(v, lippe[q] * (1 + n), lp); v = lerp(v, H[q] * 0.55 + 10 * hell, be); v = lerp(v, H[q] * 0.75, Math.max(bw, hl)); if (tief > 0.78) v *= 1 - (tief - 0.78) * 3.2; o[i + q] = v } o[i + 3] = 255
  }
  return o
}
