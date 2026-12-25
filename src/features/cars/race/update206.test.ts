import { describe, expect, it } from 'vitest'
import { TUNNELS, city } from './city'
import { easeBack, enclosed, freeBack, inHouse, tubeCam } from './chaseCam'
import { PARK } from './parkhaus'

describe('Update 206: Kamera beim Fahren', () => {
  const b = city().buildings.find((q) => q.h > 25 && q.w > 40 && q.lo === undefined && !q.kind && !q.hid)!
  it('ein Haus zwischen Auto und Wunschplatz zieht die Kamera heran, statt sie aufs Dach zu heben', () => {
    const a = { x: b.x + b.w / 2 + 5, y: 1.7, z: b.z }, c = { x: a.x - 10, y: 4.5, z: b.z }, k = freeBack(a, c)
    expect(k).toBeLessThan(0.55); expect(k * Math.hypot(10, 2.8)).toBeGreaterThan(2.3); expect(inHouse(a.x + (c.x - a.x) * k, a.y + (c.y - a.y) * k, b.z)).toBe(false)
    expect(freeBack(a, { x: a.x, y: 4.5, z: b.z - 10 })).toBe(1); expect(freeBack({ ...a, y: b.h + 2 }, { ...c, y: b.h + 5 })).toBe(1)
  })
  it('heran geht es schnell, zurück langsam und nie zu weit', () => { let k = 1; for (let i = 0; i < 25; i++) k = easeBack(k, 0.3, 1 / 60); expect(k).toBeLessThan(0.35); const q = easeBack(k, 1, 1 / 60); expect(q - k).toBeLessThan(0.02); expect(easeBack(0.999, 1, 0.1)).toBe(1) })
  it('in jeder Röhre und im Parkhaus bleibt die Kamera zwischen den Wänden und unter der Decke', () => {
    for (const t of TUNNELS) { const m = (t.a0 + t.a1) / 2, c = t.dir === 'x' ? { x: m, z: t.c + 4 } : { x: t.c + 4, z: m }; for (let h = 0; h < 6.2; h += 0.7) { const q = tubeCam(c, -6, h), o = t.dir === 'x' ? q.z - t.c : q.x - t.c; void o; expect(q.y).toBeLessThan(-1.5); expect(q.y).toBeGreaterThan(-5.5) } }
    for (const y of [0, 4.5, 9]) for (let h = 0; h < 6.2; h += 0.5) { const q = tubeCam({ x: PARK.x1 - 20, z: PARK.z1 - 10 }, y, h); expect(q.y).toBeGreaterThan(y + 0.7); expect(q.y).toBeLessThan(y + 4.1); expect(q.x < PARK.x1 && q.z < PARK.z1).toBe(true) }
    expect(enclosed({ x: 0, z: 0, y: 0, lvl: -1 })).toBe(true); expect(enclosed({ x: PARK.x0 - 0.5, z: PARK.z0 + 20, y: 0, lvl: 0 })).toBe(false)
  })
})
