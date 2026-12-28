import { describe, expect, it, vi } from 'vitest'
import { FUNK, Funk, fingerAus, laut, type Leitung, type Technik } from './funk'

const FP = Array(32).fill('ab').join(':')
function welt(namen: string[]) {
  let t = 1000; const F: Record<string, Funk> = {}, T: Record<string, Technik> = {}, d: Record<string, number> = {}, zu: string[] = [], L: Record<string, number> = {}, M: Record<string, boolean> = {}, start: Record<string, boolean> = {}
  const leitung = (von: string, zu2: string): Leitung => ({ offen: () => true, pegel: () => 0, laut: (v) => { L[von + zu2] = v }, mikro: (an) => { M[von + zu2] = an }, zu: () => { zu.push(von + zu2) } })
  for (const k of namen) {
    const tk: Technik = { id: `vf${k.repeat(20)}`, fp: FP, hatMikro: true, ich: k, start: (m) => { start[k] = m; return Promise.resolve() }, bereit: () => true, annahme: () => null, mikroHolen: () => Promise.resolve(true), pegel: () => 0, tick: () => undefined, stop: () => undefined, ruf: (u) => { const a = T[u].annahme(k, tk.id); if (!a) return null; a.da(leitung(u, k)); return leitung(k, u) } }
    T[k] = tk; F[k] = new Funk(() => t, () => Promise.resolve(tk), () => false, () => false)
    F[k].connect({ me: k, name: k, send: (p) => { for (const j of namen) if (j !== k) F[j].receive(p); return true }, wer: (u) => (namen.includes(u) ? u : null), dist: (u) => d[[k, u].sort().join('')] ?? 999, gesicht: () => ({ a: 'avatar_fox', c: null }) })
  }
  return { F, d, L, M, start, zu, lauf: (ms = 5200) => { for (let i = 0; i < ms; i += 400) { t += 400; for (const k of namen) F[k].tick() } } }
}
const wer = (f: Funk) => f.koepfe().filter((k) => k.verbunden && !k.ich).map((k) => k.u).join('')

describe('Sprechen in der Stadt', () => {
  it('Lautstärke fällt mit dem Abstand', () => { expect(laut(2)).toBe(1); expect(laut(20)).toBeLessThan(0.6); expect(laut(20)).toBeGreaterThan(0.2); expect(laut(FUNK.stumm)).toBe(0) })
  it('Zuhören ohne selbst zu sprechen: kein Mikrofon, abschaltbar, Ton nur in eine Richtung', async () => {
    const { F, M, d, start, lauf } = welt(['a', 'b', 'c']); d.ab = 5; d.ac = 5; d.bc = 5; F.c.setHoeren(false)
    await F.a.setNah(true); await F.a.setMic(true); for (let i = 0; i < 4; i++) { lauf(1200); await Promise.resolve(); await new Promise((f) => setTimeout(f, 0)) }
    expect(F.b.an).toBe(false); expect(start.b).toBe(false); expect(wer(F.b)).toBe('a'); expect(F.b.koepfe().some((k) => k.ich)).toBe(false); expect(wer(F.a)).toBe('b'); expect(start.c).toBeUndefined()
    expect([M.ab, M.ba]).toEqual([true, false]); d.ab = 300; lauf(24000); expect(F.b.koepfe()).toEqual([])
  })
  it('im Stadt-Anruf hört ein Zuhörer in der Nähe meinen Anruf nicht mit', async () => {
    const { F, M, d, lauf } = welt(['a', 'b']); d.ab = 5; await F.a.setNah(true); await F.b.setRuf(true); lauf(); expect(wer(F.b)).toBe('a'); expect([M.ab, M.ba]).toEqual([true, false])
  })
  it('in der Nähe: nur wer nah ist', async () => {
    const { F, d, L, lauf } = welt(['a', 'b', 'c', 'd']); d.ab = 4; d.ac = 200; d.ad = 3; d.bd = 3
    await F.a.setNah(true); await F.b.setNah(true); await F.c.setNah(true); lauf()
    expect(wer(F.a)).toBe('b'); expect(wer(F.c)).toBe(''); expect(L.ab).toBe(1)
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
  it('bleibt nach dem Neuladen an, bis man es selbst ausschaltet', async () => {
    const box = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v) }, removeItem: (k: string) => { box.delete(k) } })
    try {
      const a = welt(['a']).F.a; a.weiter(); expect(a.an).toBe(false); await a.setNah(true); expect(a.sicher).toBe(false); a.connect(null)
      const b = welt(['a']).F.a; b.weiter(); expect(b.nah).toBe(true); expect(b.sicher).toBe(true); await new Promise((f) => setTimeout(f, 0)); expect(b.mic).toBe(true); await b.setMic(false); b.connect(null)
      const c = welt(['a']).F.a; c.weiter(); await new Promise((f) => setTimeout(f, 0)); expect([c.nah, c.mic]).toEqual([true, false]); await c.setNah(false); c.connect(null)
      const d = welt(['a']).F.a; d.weiter(); expect(d.an).toBe(false)
    } finally { vi.unstubAllGlobals() }
  })
})
