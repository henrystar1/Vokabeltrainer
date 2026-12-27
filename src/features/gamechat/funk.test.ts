import { describe, expect, it } from 'vitest'
import { FUNK, Funk, fingerAus, laut, type Leitung, type Technik } from './funk'

const FP = Array(32).fill('ab').join(':')
function welt(namen: string[]) {
  let t = 1000; const F: Record<string, Funk> = {}, T: Record<string, Technik> = {}, d: Record<string, number> = {}, zu: string[] = [], L: Record<string, number> = {}
  const leitung = (von: string, zu2: string): Leitung => ({ offen: () => true, pegel: () => 0, laut: (v) => { L[von + zu2] = v }, mikro: () => undefined, zu: () => { zu.push(von + zu2) } })
  for (const k of namen) {
    const tk: Technik = { id: `vf${k.repeat(20)}`, fp: FP, hatMikro: true, ich: k, start: () => Promise.resolve(), bereit: () => true, annahme: () => null, mikroHolen: () => Promise.resolve(true), pegel: () => 0, tick: () => undefined, stop: () => undefined, ruf: (u) => { const a = T[u].annahme(k, tk.id); if (!a) return null; a.da(leitung(u, k)); return leitung(k, u) } }
    T[k] = tk; F[k] = new Funk(() => t, () => Promise.resolve(tk), () => false, () => false)
    F[k].connect({ me: k, name: k, send: (p) => { for (const j of namen) if (j !== k) F[j].receive(p); return true }, wer: (u) => (namen.includes(u) ? u : null), dist: (u) => d[[k, u].sort().join('')] ?? 999, gesicht: () => ({ a: 'avatar_fox', c: null }) })
  }
  return { F, d, L, zu, lauf: (ms = 5200) => { for (let i = 0; i < ms; i += 400) { t += 400; for (const k of namen) F[k].tick() } } }
}
const wer = (f: Funk) => f.koepfe().filter((k) => k.verbunden && !k.ich).map((k) => k.u).join('')

describe('Sprechen in der Stadt', () => {
  it('Lautstärke fällt mit dem Abstand', () => { expect(laut(2)).toBe(1); expect(laut(20)).toBeLessThan(0.6); expect(laut(20)).toBeGreaterThan(0.2); expect(laut(FUNK.stumm)).toBe(0) })
  it('in der Nähe: nur wer nah ist und es anhat', async () => {
    const { F, d, L, lauf } = welt(['a', 'b', 'c', 'd']); d.ab = 4; d.ac = 200; d.ad = 3; d.bd = 3
    await F.a.setNah(true); await F.b.setNah(true); await F.c.setNah(true); lauf()
    expect(wer(F.a)).toBe('b'); expect(wer(F.c)).toBe(''); expect(F.d.koepfe()).toEqual([]); expect(L.ab).toBe(1)
    d.ab = 300; lauf(800); expect(wer(F.a)).toBe('')
  })
  it('Stadt-Anruf: Einladung, alle hören sich überall, Verlassen trennt', async () => {
    const { F, L, lauf } = welt(['a', 'b', 'c']); await F.a.setRuf(true); expect(F.b.einladung?.name).toBe('a'); F.c.ablehnen(); lauf(); expect(F.c.einladung).toBeNull()
    await F.b.setRuf(true); lauf(); expect(wer(F.a)).toBe('b'); expect(L.ab).toBe(1); expect(F.b.einladung).toBeNull(); F.a.leise('b'); expect(L.ab).toBe(0)
    F.b.aus(); lauf(800); expect(wer(F.a)).toBe(''); expect(F.a.ruf).toBe(true)
  })
  it('fremde Kennung wird abgewiesen, Unsinn ignoriert', async () => {
    const { F } = welt(['a', 'b']); await F.a.setRuf(true); F.a.receive({ u: 'b', p: '<script>', g: 1, a: 'x y', f: 'z' }); const t = F.a.imRuf()[0]; expect([t.p, t.a, t.f]).toEqual(['', null, '']); F.a.receive({ u: 'geist', g: 1 }); expect(F.a.imRuf()).toHaveLength(1)
  })
  it('liest den Fingerabdruck', () => { expect(fingerAus('v=0\r\na=fingerprint:sha-256 AB:CD\r\n')).toBe('ab:cd'); expect(fingerAus(undefined)).toBe('') })
})
