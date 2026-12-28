import { describe, expect, it } from 'vitest'
import { dauern, kuerze, schreibMp4, type Probe } from './clipMp4'
import { liesPlatz } from './ClipTaste'

const bild = (n: number, abstand = 33_333): Probe[] => Array.from({ length: n }, (_, i) => ({ d: new Uint8Array([i & 255, 1, 2]), t: 5_000_000 + i * abstand, key: i % 60 === 0 }))
const text = (d: Uint8Array) => String.fromCharCode(...d)
describe('Clip-Datei', () => {
  it('behält nur die letzte Minute und beginnt mit einem ganzen Bild', () => { const l = bild(3000); kuerze(l, 60_000_000); expect(l[0].key).toBe(true); const s = (l[l.length - 1].t - l[0].t) / 1e6; expect(s).toBeGreaterThanOrEqual(60); expect(s).toBeLessThan(62.1); const k = bild(20); kuerze(k, 60_000_000); expect(k.length).toBe(20) })
  it('Abstände ergeben zusammen die echte Dauer', () => { const d = dauern(bild(91), 90000, 5_000_000, 3000); expect(d.length).toBe(91); expect(Math.abs(d.reduce((a, b) => a + b, 0) / 90000 - 91 / 30)).toBeLessThan(0.002) })
  it('Verzeichnis steht vorne und zeigt auf die richtigen Stellen', () => {
    const b = bild(5), o = schreibMp4({ codec: 'avc1.42001f', w: 1280, h: 720, info: new Uint8Array([1, 66, 0, 31]), proben: b }, { codec: 'opus', rate: 48000, kan: 1, info: null, proben: [{ d: new Uint8Array([9, 9]), t: 5_010_000, key: true }] }), s = text(o), v = new DataView(o.buffer)
    expect(s.slice(4, 8)).toBe('ftyp'); expect(s.indexOf('moov')).toBeLessThan(s.indexOf('mdat')); expect(s).toContain('avcC'); expect(s).toContain('dOps')
    const co = s.indexOf('stco') + 4; expect(v.getUint32(co + 4)).toBe(5); for (let i = 0; i < 5; i++) expect(o[v.getUint32(co + 8 + i * 4)]).toBe(i); expect(v.getUint32(s.indexOf('mdat') - 4)).toBe(o.length - s.indexOf('mdat') + 4)
  })
  it('Platz des Knopfes: nur gültige Werte', () => { expect(liesPlatz('{"x":0.2,"y":0.3}')).toEqual({ x: 0.2, y: 0.3 }); for (const s of [null, '', 'x', '{"x":5,"y":0}', '{"x":"1","y":0}']) expect(liesPlatz(s)).toEqual({ x: 0.985, y: 0.52 }) })
})
