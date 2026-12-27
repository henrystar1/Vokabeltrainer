import { describe, expect, it } from 'vitest'
import { fluchtRoute, parkplatzNahe, sniperHaus, sniperPlatz, sniperSicht } from './sonder'
import { shotBlocked } from './shoot'
import { stelle } from './einsatz'
import { bridgeAt, cityPush } from './city'
describe('Sonderaufträge', () => {
  it('Fluchtroute ist lang, springt nicht und führt nicht durch Häuser', () => {
    let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, f = fluchtRoute({ x: 0, z: 0 }, rnd); expect(f.len).toBeGreaterThan(1500); let p = stelle(f, 0), wand = 0, n = 0
    for (let d = 1; d < f.len; d += 2) { const q = stelle(f, d); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(4); if (cityPush(q.x, q.z)) wand++; n++; p = q } expect(wand / n).toBeLessThan(0.03)
  })
  it('Update 220: Gangster stehen nie unter einer Brücke und sind vom Dach aus alle zu sehen', () => {
    const frei = (...a: [number, number, number, number, number, number]) => !shotBlocked(...a), orte = new Set<string>()
    for (const [x, z] of [[0, 0], [-420, 300], [300, 300], [-300, -420], [420, -420]]) for (const k of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) { const p = sniperPlatz({ x, z }, frei, () => k); expect(p).not.toBeNull(); expect(sniperSicht(p!, frei)).toBe(true); for (const u of [-6, 0, 6]) expect(bridgeAt(p!.sx + u, p!.sz + u)).toBeNull(); orte.add(`${p!.sx},${p!.sz}`) }
    expect(orte.size).toBeGreaterThan(8)
    // unter der Brücke in der Straße z = 240 zählt nicht
    const p = sniperPlatz({ x: 0, z: 0 }, frei)!; expect(sniperSicht({ ...p, sx: 100, sz: 240 }, frei)).toBe(false)
  })
  it('findet Häuser mit Flachdach für Scharfschützen', () => { const b = sniperHaus({ x: 0, z: 0 }); expect(b).not.toBeNull(); expect(b!.h).toBeLessThanOrEqual(22) })
  it('das Polizeiauto steht frei am Straßenrand in der Nähe', () => {
    for (const [x, z] of [[30, 40], [-420, 300], [300, -100], [0, 0], [470, 470]]) { const p = parkplatzNahe({ x, z })!; expect(p).not.toBeNull(); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(130); expect(Math.min(...[p.x, p.z].map((v) => Math.abs(Math.abs(v - Math.round(v / 120) * 120) - 9.6)))).toBeLessThan(0.01) }
  })
})
