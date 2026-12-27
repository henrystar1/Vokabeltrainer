import { afterEach, describe, expect, it } from 'vitest'
import { city } from './city'
import { newWalker, stepWalker, type Walker } from './foot'
import { interiorSurfaces } from './interior'
import { shotBlocked } from './shoot'
import { krater, kraterDazu, kraterTief, KRATER_MAX, KRATER_ZEIT } from './krater'
import { LOECHER_MAX, auftragsWand, buehne, durchLoch, einschlag, einsturz, heil, kappen, lochDazu, ruinen, stelle } from './schaden'
import { hillH } from './mountains'
import { stepAir, PLANES, parkAir, RUECK } from './flight'
const b = city().buildings.find((q) => !q.hid && !q.kind && q.col === undefined && q.lo === undefined && q.w > 25 && q.d > 25 && q.h > 15 && q.h < 30)!, h0 = b.h, X = b.x + b.w / 2
afterEach(() => { for (const q of [...ruinen.keys()]) heil(q); krater.length = 0 })
const lauf = (w: Walker, zx: number, zz: number, s = 8): Walker => { for (let t = 0; t < s && Math.hypot(w.x - zx, w.z - zz) > 0.5; t += 1 / 30) w = stepWalker({ ...w, h: Math.atan2(zx - w.x, zz - w.z) }, { fwd: true, back: false, left: false, right: false }, 1 / 30); return w }
describe('Kaputte Häuser', () => {
  it('Rakete trifft das Haus, weit weg passiert nichts, kleine Abweichungen ergeben dasselbe Loch', () => { const e = einschlag(X + 0.4, 2, b.z + 3, 1)!; expect(e.b).toBe(b); expect(einschlag(0, 1, 0, 1)).toBeNull(); expect(einschlag(X + 0.41, 2.02, b.z + 3.01, 1)!.l).toEqual(e.l); expect(einschlag(X, 2, b.z, 3)!.l.r).toBeGreaterThan(e.l.r) })
  it('durch das Loch kommt man hinein, durch die heile Wand nicht, zugemauert auch nicht', () => {
    const z = b.z + 3; expect(lauf(newWalker(X + 4, z, 0, 0), X - 4, z).x).toBeGreaterThan(X); const q = lochDazu(b, einschlag(X + 0.4, 1.6, z, 1)!.l); expect(durchLoch(b, X, 0, z)).toBe(true); expect(lauf(newWalker(X + 4, z, 0, 0), X - 3, z).x).toBeLessThan(X - 1.5)
    q.zu = true; expect(lauf(newWalker(X + 4, z, 0, 0), X - 4, z).x).toBeGreaterThan(X)
  })
  it('Kugeln fliegen durch Löcher', () => { const z = b.z + 3, zu = shotBlocked(X + 3, 3.3, z, X - 2, 3.3, z); expect(zu).toBe(true); lochDazu(b, einschlag(X + 0.4, 2.4, z, 1.7)!.l); expect(shotBlocked(X + 3, 3.3, z, X - 2, 3.3, z)).toBe(false) })
  it('viele Treffer rundum bringen das Haus zum Einsturz, reparieren stellt alles wieder her', () => {
    let n = 0, c: number | null = null; const q = lochDazu(b, einschlag(X, 5.4, b.z, 1)!.l)
    for (const [x, z] of [[X, b.z - 8], [X, b.z + 8], [b.x - b.w / 2, b.z - 7], [b.x - b.w / 2, b.z + 7], [b.x - 8, b.z + b.d / 2], [b.x + 8, b.z + b.d / 2], [b.x - 8, b.z - b.d / 2], [b.x + 8, b.z - b.d / 2]] as const) { lochDazu(b, einschlag(x, 5.4, z, 1)!.l); n++; c = einsturz(q); if (c !== null) break }
    expect(c).not.toBeNull(); expect(n).toBeGreaterThan(3); expect(c!).toBeLessThan(h0 / 2); kappen(q, c); expect(b.h).toBe(c); expect(interiorSurfaces(b, b.x, b.z).every((y) => y < c!)).toBe(true)
    let w = newWalker(b.x + 3, b.z + 3, 0, h0 + 4); for (let i = 0; i < 90; i++) w = stepWalker(w, { fwd: false, back: false, left: false, right: false }, 1 / 30); expect(w.y).toBeLessThan(c!); heil(b); expect(b.h).toBe(h0); expect(ruinen.size).toBe(0)
  })
  it('höchstens so viele Löcher, wie der Shader kennt; Arbeitsplatz liegt an der Wand', () => { for (let i = 0; i < 60; i++) lochDazu(b, { x: b.x + Math.sin(i) * b.w * 0.5, y: 2 + (i % 5) * 3, z: b.z + Math.cos(i) * b.d * 0.5, r: 2.4 }); const q = ruinen.get(b)!; expect(q.l.length).toBeLessThanOrEqual(LOECHER_MAX); const s = stelle(q); expect(Math.min(Math.abs(Math.abs(s.x - b.x) - b.w / 2), Math.abs(Math.abs(s.z - b.z) - b.d / 2))).toBeLessThan(0.01); expect(buehne(s) % 2).toBe(0) })
  it('Aufträge liegen in der Nähe', () => { let s = 1; const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }; for (let i = 0; i < 40; i++) { const l = auftragsWand(-60, 511, z)!; expect(Math.hypot(l.l.x + 60, l.l.z - 511)).toBeLessThan(380) } })
})
describe('Krater', () => {
  it('Delle senkt den Boden, geht wieder zu, höchstens zehn', () => { const v = hillH(6, 60); const k = kraterDazu(6, 60, 1)!; k.t = 5; expect(hillH(6, 60)).toBeLessThan(v - 0.5); expect(kraterTief(6 + k.r, 60)).toBe(0); k.t = KRATER_ZEIT; expect(hillH(6, 60)).toBeCloseTo(v); for (let i = 0; i < 30; i++) kraterDazu(i * 20, 60, 1); expect(krater.length).toBe(KRATER_MAX) })
})
it('Jet rollt mit Schubumkehr rückwärts und bleibt sonst stehen', () => {
  const w = { ground: () => 0, water: () => false, roof: () => 0 }; let a = parkAir(0, 0, 0, 0); for (let i = 0; i < 150; i++) a = stepAir(a, { up: false, down: true, rueck: true, turn: 0, pull: 0 }, PLANES.jet, 1 / 30, w).a; expect(a.v).toBeCloseTo(-RUECK); expect(a.z).toBeLessThan(-15); expect(a.ground).toBe(true)
  for (let i = 0; i < 120; i++) a = stepAir(a, { up: false, down: false, turn: 0, pull: 0 }, PLANES.jet, 1 / 30, w).a; expect(a.v).toBe(0); let c = parkAir(0, 0, 0, 0); for (let i = 0; i < 60; i++) c = stepAir(c, { up: false, down: true, turn: 0, pull: 0 }, PLANES.jet, 1 / 30, w).a; expect(c.v).toBe(0)
})
