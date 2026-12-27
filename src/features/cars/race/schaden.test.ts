import { describe, expect, it } from 'vitest'
import { city } from './city'
import { LOECHER_MAX, auftragsWand, buehne, einschlag, lagen, lochAn, lochDazu, type Loch } from './schaden'
const b = city().buildings.find((q) => !q.hid && !q.kind && q.lo === undefined && q.w > 25 && q.h > 15)!
describe('Kaputte Wände', () => {
  it('eine Rakete an der Wand sprengt ein Loch auf der richtigen Seite, weit weg passiert nichts', () => {
    const l = einschlag(b.x + b.w / 2 + 0.4, 6, b.z + 3, 1)!; expect(l.b).toBe(b); expect(l.seite).toBe(3); expect(l.nx).toBe(1); expect(l.x).toBeCloseTo(b.x + b.w / 2); expect(einschlag(b.x, 5, b.z - b.d / 2 - 0.3, 1)!.seite).toBe(0); expect(einschlag(0, 1, 0, 1)).toBeNull()
    expect(einschlag(b.x + b.w / 2 + 0.4001, 6.0002, b.z + 3, 1)!.id).toBe(l.id)
  })
  it('bleibt weg von Ecken, Boden und Dach', () => { for (const [u, y] of [[99, -5], [-99, 99]]) { const l = lochAn(b, 2, u, y, 2); expect(Math.abs(l.x - b.x) + l.r).toBeLessThan(b.w / 2); expect(l.y).toBeGreaterThan(1.4); expect(l.y + l.r).toBeLessThan(b.h) } })
  it('zweiter Treffer vergrößert, die Liste bleibt kurz', () => { const l: Loch[] = []; const a = lochDazu(l, lochAn(b, 0, 0, 6, 2)); expect(a.neu).toBe(true); expect(lochDazu(l, lochAn(b, 0, 1, 6, 2)).neu).toBe(false); expect(l[0].r).toBeGreaterThan(2); const hs = city().buildings.filter((q) => !q.hid && !q.kind && q.w > 25).slice(0, 30); for (const h of hs) lochDazu(l, lochAn(h, 1, 0, 5, 2)); expect(l.length).toBe(LOECHER_MAX) })
  it('Auftragswände liegen in der Nähe und sind mit dem Gerüst erreichbar', () => { let s = 1; const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }; for (let i = 0; i < 40; i++) { const l = auftragsWand(-60, 511, z)!; expect(Math.hypot(l.x + 60, l.z - 511)).toBeLessThan(380); expect(lagen(l)).toBeLessThanOrEqual(4); expect(buehne(l)).toBeLessThan(6) } })
})
