/** Kleiner MP4-Schreiber für Clips: eine Bildspur, dazu vielleicht eine Tonspur. Alles steht vorne in der Datei, damit jeder Player sofort weiß, wie lang der Clip ist, und darin springen kann. */
export interface Probe { d: Uint8Array; /** Zeit in Mikrosekunden */ t: number; key: boolean }
export interface BildSpur { codec: string; w: number; h: number; /** avcC aus dem Encoder (H.264) */ info: Uint8Array | null; proben: Probe[] }
export interface TonSpur { codec: string; rate: number; kan: number; info: Uint8Array | null; proben: Probe[] }
const T = (s: string): number[] => [...s].map((c) => c.charCodeAt(0)), u16 = (v: number) => [(v >> 8) & 255, v & 255], u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]
type Teil = number[] | Uint8Array
const box = (n: string, ...c: Teil[]): Uint8Array => { const l = c.reduce((a, q) => a + q.length, 8), o = new Uint8Array(l); o.set(u32(l)); o.set(T(n), 4); let p = 8; for (const q of c) { o.set(q, p); p += q.length } return o }
const liste = (v: number[]): Uint8Array => { const o = new Uint8Array(v.length * 4), d = new DataView(o.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return o }
const EINS = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)]
/** Abstände zwischen den Proben in Schritten der Spur; die letzte dauert so lange wie die vorletzte */
export const dauern = (p: readonly Probe[], takt: number, t0: number, rest: number): number[] => { const z = p.map((q) => Math.round(((q.t - t0) / 1e6) * takt)); return z.map((v, i) => Math.max(1, (i + 1 < z.length ? z[i + 1] : v + rest) - v)) }
const lauf = (d: number[]): number[] => { const o: number[] = []; for (const v of d) if (o.length && o[o.length - 1] === v) o[o.length - 2]++; else o.push(1, v); return o }
function spur(id: number, takt: number, d: number[], beschr: Uint8Array, p: readonly Probe[], ab: number[], bild: { w: number; h: number } | null, spaet: number): Uint8Array {
  const sum = d.reduce((a, b) => a + b, 0), ms = Math.round((sum / takt) * 1000), st = lauf(d), keys = p.flatMap((q, i) => (q.key ? [i + 1] : []))
  const stbl = box('stbl', box('stsd', u32(0), u32(1), beschr), box('stts', u32(0), u32(st.length / 2), liste(st)), ...(bild ? [box('stss', u32(0), u32(keys.length), liste(keys))] : []), box('stsc', u32(0), u32(1), u32(1), u32(1), u32(1)), box('stsz', u32(0), u32(0), u32(p.length), liste(p.map((q) => q.d.length))), box('stco', u32(0), u32(ab.length), liste(ab)))
  return box('trak', box('tkhd', u32(3), u32(0), u32(0), u32(id), u32(0), u32(ms + spaet), u32(0), u32(0), u16(0), u16(0), u16(bild ? 0 : 0x100), u16(0), EINS, u32((bild?.w ?? 0) * 65536), u32((bild?.h ?? 0) * 65536)),
    ...(spaet ? [box('edts', box('elst', u32(0), u32(2), u32(spaet), u32(0xffffffff), u32(0x10000), u32(ms), u32(0), u32(0x10000)))] : []),
    box('mdia', box('mdhd', u32(0), u32(0), u32(0), u32(takt), u32(sum), u16(0x55c4), u16(0)), box('hdlr', u32(0), u32(0), T(bild ? 'vide' : 'soun'), u32(0), u32(0), u32(0), T('Clip'), [0]),
      box('minf', bild ? box('vmhd', u32(1), u32(0), u32(0)) : box('smhd', u32(0), u32(0)), box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1)))), stbl)))
}
const bildArt = (b: BildSpur): Uint8Array => {
  const kopf = [...u32(0), ...u16(0), ...u16(1), ...new Array<number>(16).fill(0), ...u16(b.w), ...u16(b.h), ...u32(0x480000), ...u32(0x480000), ...u32(0), ...u16(1), ...new Array<number>(32).fill(0), ...u16(24), ...u16(0xffff)]
  if (b.codec.startsWith('avc1')) return box('avc1', kopf, box('avcC', b.info ?? [])); const [, pr, lv, tiefe] = b.codec.split('.').map(Number)
  return box('vp09', kopf, box('vpcC', [1, 0, 0, 0, pr || 0, lv || 31, ((tiefe || 8) << 4) | 2, 1, 1, 1, 0, 0]))
}
const tonArt = (a: TonSpur): Uint8Array => {
  const kopf = [...u32(0), ...u16(0), ...u16(1), ...u32(0), ...u32(0), ...u16(a.kan), ...u16(16), ...u32(0), ...u32(a.rate * 65536)]
  if (a.codec === 'opus') return box('Opus', kopf, box('dOps', [0, a.kan, ...u16(312), ...u32(a.rate), 0, 0, 0]))
  const i = [...(a.info ?? [])], stueck = (n: number, c: number[]) => [n, c.length, ...c]; return box('mp4a', kopf, box('esds', u32(0), stueck(3, [0, 0, 0, ...stueck(4, [0x40, 0x15, 0, 0, 0, ...u32(128000), ...u32(128000), ...stueck(5, i)]), ...stueck(6, [2])])))
}
/** Fertige Datei: erst das Verzeichnis, dann Bild und Ton nach der Zeit gemischt */
export function schreibMp4(b: BildSpur, a: TonSpur | null): Uint8Array {
  const t0 = b.proben[0].t, bd = dauern(b.proben, 90000, t0, 3000), ton = a?.proben.length ? a : null, ad = ton ? dauern(ton.proben, ton.rate, ton.proben[0].t, 1024) : [], spaet = ton ? Math.max(0, Math.round((ton.proben[0].t - t0) / 1000)) : 0
  const alle = [...b.proben.map((q, i) => ({ q, i, b: true })), ...(ton?.proben ?? []).map((q, i) => ({ q, i, b: false }))].sort((x, y) => x.q.t - y.q.t), ftyp = box('ftyp', T('isom'), u32(512), T('isomiso2mp41')), bA = new Array<number>(b.proben.length).fill(0), aA = new Array<number>(ton?.proben.length ?? 0).fill(0), ms = Math.round((bd.reduce((x, y) => x + y, 0) / 90000) * 1000)
  const kopf = () => box('moov', box('mvhd', u32(0), u32(0), u32(0), u32(1000), u32(ms), u32(0x10000), u16(0x100), u16(0), u32(0), u32(0), EINS, new Array<number>(24).fill(0), u32(3)), spur(1, 90000, bd, bildArt(b), b.proben, bA, { w: b.w, h: b.h }, 0), ...(ton ? [spur(2, ton.rate, ad, tonArt(ton), ton.proben, aA, null, spaet)] : []))
  let p = ftyp.length + kopf().length + 8; const start = p; for (const x of alle) { (x.b ? bA : aA)[x.i] = p; p += x.q.d.length } const o = new Uint8Array(p), m = kopf(); o.set(ftyp); o.set(m, ftyp.length); o.set(u32(p - start + 8), start - 8); o.set(T('mdat'), start - 4)
  let v = start; for (const x of alle) { o.set(x.q.d, v); v += x.q.d.length } return o
}
/** Alte Abschnitte wegwerfen: Ein Abschnitt beginnt immer mit einem ganzen Bild */
export function kuerze(l: Probe[], spanne: number): void { const ende = l[l.length - 1]?.t ?? 0; let ab = 0; for (let i = 1; i < l.length && l[i].t <= ende - spanne; i++) if (l[i].key) ab = i; if (ab) l.splice(0, ab) }
