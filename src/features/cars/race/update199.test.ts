import { describe, expect, it } from 'vitest'
import { CONVOY, count, distAt, downOf, freeBag, hurt, loops, merge, newHeist, onRoad, pack, poseOn, routeOf, slotOf, unpack, type Heist } from './convoy'

const T0 = CONVOY.period * 1000, json = (h: Heist) => JSON.parse(JSON.stringify(pack(h))) as Record<string, unknown>
describe('Geldtransporter', () => {
  it('fährt eine geschlossene Runde ohne Sprünge, immer auf der rechten Spur', () => {
    const l = loops(3, (a, b) => Math.max(Math.abs(b.i), Math.abs(b.j)) <= 3 && !(a.i === 0 && b.i === 0)); expect(l[0]).toEqual([-3, -3, 3, 3]); expect(l.every((q) => q[0] !== 0 && q[2] !== 0)).toBe(true)
    const r = routeOf([-1, -1, 2, 1], 120); let p = poseOn(r, 0)
    for (let s = 1; s <= r.len + 5; s++) { const q = poseOn(r, s); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(1.05); let d = q.h - p.h; d = Math.atan2(Math.sin(d), Math.cos(d)); expect(Math.abs(d)).toBeLessThan(0.35); p = q }
    const q = poseOn(r, 60); expect(Math.min(Math.abs(q.h), Math.abs(q.h - Math.PI * 2))).toBeLessThan(0.01); expect(q.x).toBeCloseTo(-126)
  })
  it('bleibt nach genug Schaden stehen, für alle an derselben Stelle', () => {
    let a = newHeist(slotOf(T0)); const b = a, at = T0 + 100000; expect(onRoad(a, at)).toBe(true); expect(onRoad(a, T0 + CONVOY.run + 1)).toBe(false)
    a = hurt(a, 'anna', 0, 200, at); expect(a.stop).toBeNull(); const c = hurt(b, 'bert', 0, 100, at + 50); const m = merge(a, unpack(json(c), at)!, at + 100)
    expect(m.stop!.s).toBeCloseTo(1101.1, 0); expect(distAt(m, at + 90000)).toBe(m.stop!.s); expect(onRoad(m, at + CONVOY.rest + 200)).toBe(false); expect(merge(b, unpack(json(m), at + 200)!, at + 200).stop!.at).toBe(at + 100)
  })
  it('Stände lassen sich in jeder Reihenfolge zusammenführen, Unsinn wird abgewiesen', () => {
    const s = slotOf(T0), a = { ...hurt(newHeist(s), 'a', 1, 140, T0 + 5), bags: 1 }, b = { ...hurt(newHeist(s), 'b', 2, 20, T0 + 9), bags: 6, men: 8 }
    const sort = (h: Heist) => ({ ...h, by: Object.fromEntries(Object.entries(h.by).sort()) }); expect(sort(merge(a, b, T0))).toEqual(sort(merge(b, a, T0))); expect(merge(a, a, T0)).toEqual(a)
    expect(a.men).toBe(3); expect(downOf(a, 1)).toBe(true); expect(count(merge(a, b, T0).bags)).toBe(3); expect(freeBag(merge(a, b, T0))).toBe(3); expect(freeBag({ ...a, bags: 15 })).toBe(-1)
    expect(unpack({ s: s + 1 }, T0)).toBeNull(); expect(unpack({ s, y: [[1, 2], ['x', -5, 0, 0]], o: [NaN, 3], m: 999, b: 'x' }, T0)).toEqual({ ...newHeist(s), men: 7 })
  })
})
