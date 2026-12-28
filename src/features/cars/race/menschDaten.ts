import type * as T from 'three'
type THREE = typeof T
/** Körpermodelle (public/mensch/human.bin): Figuren aus dem CC0-Grundmodell von MakeHuman, übernommen aus Henrys Sporthalle (siehe public/mensch/LIZENZ-FIGUREN.txt).
 *  Dort blicken sie nach −z, hier nach +z: beim Einlesen einmal um 180° gedreht (links = +x). */
interface Geo { n: number; lo: number[]; hi: number[]; pos: number; nor: number; idx: number; ni: number; uv: number; si?: number; sw?: number; col?: number }
interface Meta { bones: string[]; shapes: number; joints: Record<string, number[][]>; parts: Record<string, Geo>; eyes: number[][][]; hair: Geo & { dens: number; st: Array<{ len: number; comb: number; flat: number }> }; tail: Geo; bob: Geo }
export interface Form { pos: Float32Array; nor: Float32Array; uv: Float32Array; idx: Uint16Array; si?: Uint8Array; sw?: Uint8Array; col?: Uint8Array; n: number }
export type P3 = [number, number, number]
export class MenschDaten {
  readonly meta: Meta; private off: number
  constructor(private buf: ArrayBuffer, /** Gesichtsmasken 1024×2048 RGBA (null = ohne) */ readonly maske: Uint8ClampedArray | null) { const l = new DataView(buf).getUint32(4, true); this.meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, l))) as Meta; this.off = 8 + l }
  private u8(o: number, n: number) { return new Uint8Array(this.buf, this.off + o, n) } private i8(o: number, n: number) { return new Int8Array(this.buf, this.off + o, n) } private u16(o: number, n: number) { return new Uint16Array(this.buf, this.off + o, n) }
  private lies(m: Geo, form: number): Form {
    const n = m.n, q = this.u16(m.pos + form * n * 6, n * 3), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), a = this.i8(m.nor + form * n * 3, n * 3), u = this.u16(m.uv, n * 2), uv = new Float32Array(n * 2)
    for (let i = 0; i < n * 3; i++) { const k = i % 3, s = k === 1 ? 1 : -1; pos[i] = s * (m.lo[k] + ((m.hi[k] - m.lo[k]) * q[i]) / 65535); nor[i] = (s * a[i]) / 127 } for (let i = 0; i < n * 2; i++) uv[i] = u[i] / 32767
    return { n, pos, nor, uv, idx: this.u16(m.idx, m.ni), si: m.si !== undefined ? this.u8(m.si, n * 4) : undefined, sw: m.sw !== undefined ? this.u8(m.sw, n * 4) : undefined, col: m.col !== undefined ? this.u8(m.col, n) : undefined }
  }
  /** Rohdaten für den Hintergrund-Rechner */
  get roh(): ArrayBuffer { return this.buf }
  teil(name: string, form: number): Form { return this.lies(this.meta.parts[name], form) }
  haar(stil: number, form: number): Form & { dicht: Uint8Array; lang: Uint8Array; kamm: Float32Array; flach: number } { const h = this.meta.hair, s = h.st[stil], n = h.n, c = this.i8(s.comb, n * 3), kamm = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) kamm[i] = ((i % 3 === 1 ? 1 : -1) * c[i]) / 127; return { ...this.lies(h, form), dicht: this.u8(h.dens, n), lang: this.u8(s.len, n), kamm, flach: s.flat } }
  extra(art: 'tail' | 'bob', form: number): Form { return this.lies(this.meta[art], form) }
  gelenk(name: string, form: number): P3 { const v = this.meta.joints[name][form]; return [-v[0], v[1], -v[2]] }
  auge(i: number, form: number): { p: P3; r: number } { const e = this.meta.eyes[i][form]; return { p: [-e[0], e[1], -e[2]], r: e[3] } }
}
let daten: MenschDaten | null = null, lauf: Promise<void> | null = null
/** geladene Modelle (null = noch nicht da: dann gibt es die einfache Figur aus humanMesh.ts) */
export const menschDaten = (): MenschDaten | null => daten
export const menschRoh = (): { buf: ArrayBuffer; maske: Uint8ClampedArray } | null => (daten?.maske ? { buf: daten.roh, maske: daten.maske } : null)
export const setzeMenschDaten = (d: MenschDaten | null): void => { daten = d }
/** Einmal laden; schlägt das fehl, bleibt es bei der einfachen Figur */
export function ladeMenschen(): Promise<void> {
  return (lauf ??= (async () => {
    const weg = `${import.meta.env.BASE_URL}mensch/`, [buf, m] = await Promise.all([
      fetch(`${weg}human.bin`).then((r) => { if (!r.ok) throw new Error('human.bin'); return r.arrayBuffer() }),
      new Promise<Uint8ClampedArray>((ok, no) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); ok(x.getImageData(0, 0, 1024, 2048).data) }; im.onerror = no; im.src = `${weg}human-face.png` })])
    daten = new MenschDaten(buf, m)
  })().catch(() => { lauf = null }))
}
export type { THREE }
