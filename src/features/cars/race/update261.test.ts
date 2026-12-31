import { expect, it } from 'vitest'
import { kindDims } from '../stats'
import { statsFor } from './physics'
import { lkwZug } from './sattel'
import { SERVICE_ART, SW } from './serviceWagen'
it('Anhänger: gerade hinterher, schwenkt in der Kurve mit und knickt nie in den Wagen', () => {
  const u = {}; let x = 0, z = 0, h = 0, a = 0
  for (let k = 0; k < 60; k++) { z += 0.3; a = lkwZug(u, x, z, h, SW.hitch, SW.achse, SW.knick) } expect(Math.abs(a)).toBeLessThan(0.01)
  for (let k = 0; k < 60; k++) { h += 0.03; x += Math.sin(h) * 0.3; z += Math.cos(h) * 0.3; a = lkwZug(u, x, z, h, SW.hitch, SW.achse, SW.knick) } expect(a).toBeLessThan(-0.1); expect(a).toBeGreaterThan(-SW.knick)
  for (let k = 0; k < 120; k++) { x -= Math.sin(h) * 0.2; z -= Math.cos(h) * 0.2; a = lkwZug(u, x, z, h, SW.hitch, SW.achse, SW.knick); expect(Math.abs(a)).toBeLessThanOrEqual(SW.knick + 1e-9) }
})
it('Servicewagen hat eigene Werte', () => { expect(kindDims(SERVICE_ART).len).toBe(5.3); expect(statsFor(SERVICE_ART).top * 3.6).toBeCloseTo(150, 0) })
