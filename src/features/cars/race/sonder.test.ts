import { describe, expect, it } from 'vitest'
import { fluchtRoute, sniperHaus } from './sonder'
import { stelle } from './einsatz'
import { cityPush } from './city'
describe('Sonderaufträge', () => {
  it('Fluchtroute ist lang, springt nicht und führt nicht durch Häuser', () => {
    let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, f = fluchtRoute({ x: 0, z: 0 }, rnd); expect(f.len).toBeGreaterThan(1500); let p = stelle(f, 0), wand = 0, n = 0
    for (let d = 1; d < f.len; d += 2) { const q = stelle(f, d); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(4); if (cityPush(q.x, q.z)) wand++; n++; p = q } expect(wand / n).toBeLessThan(0.03)
  })
  it('findet Häuser mit Flachdach für Scharfschützen', () => { const b = sniperHaus({ x: 0, z: 0 }); expect(b).not.toBeNull(); expect(b!.h).toBeLessThanOrEqual(22) })
})
