import { afterEach, describe, expect, it } from 'vitest'
import { city } from './city'
import { einschlag, heil, lochDazu, ruinen } from './schaden'
import { hausFlug, lochVoraus, ruineBei } from './hausflug'
import { interiorSurfaces } from './interior'
const b = city().buildings.find((q) => !q.hid && !q.kind && q.col === undefined && q.lo === undefined && q.w > 25 && q.d > 25 && q.h > 15 && q.h < 30)!, X = b.x + b.w / 2, z = b.z + 3
afterEach(() => { for (const q of [...ruinen.keys()]) heil(q) })
const flieg = (y: number, zz = z, ziel = X - 1.5) => { let p = { x: X + 6, y, z: zz, h: -Math.PI / 2 }; for (let i = 0; i < 60; i++) p = hausFlug(p, { ...p, x: Math.max(ziel, p.x - 0.4) }).p; return p }
describe('Mit dem Fluganzug durch gesprengte Häuser', () => {
  it('durch das Loch hinein und wieder hinaus, daneben prallt man ab', () => {
    const l = lochDazu(b, einschlag(X + 0.4, 8, z, 1.6)!.l).l[0], y = l.y - 1.15
    expect(flieg(y).x).toBeLessThan(X - 1.4); expect(flieg(y, z + 11).x).toBeGreaterThan(X - 0.6)
    let p = { x: X - 1.5, y, z, h: 0 }; for (let i = 0; i < 40; i++) p = hausFlug(p, { ...p, x: p.x + 0.4 }).p; expect(p.x).toBeGreaterThan(X + 3)
    expect(ruineBei(X - 2, z)).toBe(b); ruinen.get(b)!.zu = true; expect(ruineBei(X - 2, z)).toBeNull()
  })
  it('Decken halten von unten auf, der Anzug findet das Loch vor sich', () => {
    lochDazu(b, einschlag(X + 0.4, 2, b.z - 8, 1)!.l); const qx = b.x - 3, qz = b.z + b.d / 2 - 4, decke = interiorSurfaces(b, qx, qz).find((h) => h > 2)!; let p = { x: qx, y: 0.5, z: qz, h: 0 }; for (let i = 0; i < 60; i++) p = hausFlug(p, { ...p, y: p.y + 0.3 }).p; expect(p.y).toBeLessThan(decke - 1.7)
    const l = ruinen.get(b)!.l[0]; expect(lochVoraus({ x: X + 15, y: l.y - 1, z: l.z, h: 0 }, -20, 0)?.l).toBe(l); expect(lochVoraus({ x: X + 15, y: l.y - 1, z: l.z, h: 0 }, 20, 0)).toBeNull()
  })
})
