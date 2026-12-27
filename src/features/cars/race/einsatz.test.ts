import { describe, expect, it } from 'vitest'
import { buildingAt, layoutOf } from './interior'
import { cityPush } from './city'
import { SLOT, SPEED, einsatzJetzt, einsatzVon, fahrt, fahrzeit, kanten, lauf, stelle, wachs, weg } from './einsatz'

const K = kanten(() => true), L = Array.from({ length: 120 }, (_, i) => einsatzVon(1000 + i, K)).filter((e) => e !== null)
describe('Einsätze', () => {
  it('sind für alle gleich, kommen in drei Arten vor und dauern nie bis in den nächsten', () => {
    expect(L.length).toBeGreaterThan(110); for (const a of ['kueche', 'unfall', 'notfall']) expect(L.filter((e) => e.art === a).length).toBeGreaterThan(15)
    for (const e of L) { expect(e.endMs + 10_000).toBeLessThan((e.slot + 1) * SLOT); expect(einsatzJetzt(e.startMs + 1000, K)?.slot).toBe(e.slot); expect(einsatzJetzt(e.startMs - 1000, K)?.slot).not.toBe(e.slot) }
  })
  it('Küchenbrand: Herde liegen an echten Fenstern, das Feuer im Zimmer dahinter; Löschzug steht frei auf der Straße', () => {
    for (const e of L.filter((q) => q.art === 'kueche')) {
      expect(e.herde.length).toBeGreaterThan(1); expect(cityPush(e.x, e.z)).toBeNull(); expect(buildingAt(e.tuer!.x + e.tuer!.nx, e.tuer!.z + e.tuer!.nz)).not.toBe(e.b)
      for (const h of e.herde) { expect(buildingAt(h.ix, h.iz)).toBe(e.b); expect(buildingAt(h.x + h.nx, h.z + h.nz)).not.toBe(e.b); expect(h.stock).toBeLessThan(Math.min(3, layoutOf(e.b!).floors)) }
    }
  })
  it('Feuer wächst und greift nach und nach über', () => { const h = L.find((e) => e.art === 'kueche')!.herde; expect(wachs(h[0], 1)).toBeLessThan(wachs(h[0], 40)); expect(wachs(h[1], 10)).toBe(0); expect(wachs(h[1], 95)).toBe(1) })
  it('Fahrt: kommt an, springt nicht, hält rechts', () => {
    const f = fahrt({ x: -300, z: -420 }, { x: 236, z: 60 }), T = fahrzeit(f); let p = stelle(f, 0), mx = 0; for (let t = 0; t <= T; t += 0.1) { const q = stelle(f, weg(f, t)); mx = Math.max(mx, Math.hypot(q.x - p.x, q.z - p.z)); p = q }
    expect(mx).toBeLessThan(SPEED * 0.1 * 1.6); expect(Math.hypot(p.x - 236, p.z - 60)).toBeLessThan(4); expect(weg(f, T + 9)).toBe(f.len)
    const s = stelle(fahrt({ x: 0, z: 0 }, { x: 0, z: 360 }), 180); expect(Math.abs(s.x)).toBeLessThan(4)
    expect(lauf([[0, 0], [3, 0], [3, 4]], 2, 2).z).toBeCloseTo(1); expect(lauf([[0, 0], [3, 0]], 9, 2).da).toBe(true)
  })
})
