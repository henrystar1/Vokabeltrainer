import { describe, expect, it } from 'vitest'
import { BOAT_KINDS, DOCKS, LAKE, boatSlots, dockRects, dockRoot, inLake, inWater, isBoat, lakeClamp, lakeEject, onPier, rescueLanding } from './lake'
import { city } from './city'
import { streetRoute } from './route'
import { kindDims, kindStats } from '../stats'

describe('See', () => {
  it('inLake und lakeClamp', () => {
    expect(inLake(540, -540)).toBe(true)
    expect(inLake(360, -540)).toBe(false) // Randstraße ist Ufer
    expect(inLake(540, -540, 200)).toBe(false)
    expect(lakeClamp(540, -540)).toBeNull()
    const c = lakeClamp(374, -540, 5)!
    expect(c.x).toBeGreaterThan(LAKE.x0 + 5); expect(c.x).toBeLessThan(LAKE.x0 + 40); expect(c.nx).toBeCloseTo(1, 1); expect(inLake(c.x, c.z, 4)).toBe(true)
  })
  it('Boote liegen im Wasser, nicht auf Stegen, und haben Werte', () => {
    const slots = boatSlots()
    expect(slots.length).toBeGreaterThanOrEqual(DOCKS.length * 2)
    for (const s of slots) {
      expect(inLake(s.x, s.z, 1)).toBe(true)
      expect(onPier(s.x, s.z)).toBe(false)
      expect(isBoat(s.kind)).toBe(true)
    }
    for (const k of BOAT_KINDS) { expect(kindStats(k).kmh).toBeGreaterThan(50); expect(kindDims(k).len).toBeGreaterThan(k === 'jetski' ? 3 : 5) }
    expect(isBoat('suv')).toBe(false)
  })
  it('Stege: Wurzel am Ufer, Spitze im Wasser', () => {
    for (const d of DOCKS) {
      const r = dockRoot(d)
      expect(inLake(r.x + r.dx * (d.len - 1), r.z + r.dz * (d.len - 1))).toBe(true)
      expect(onPier(r.x + r.dx * (d.len - 1), r.z + r.dz * (d.len - 1))).toBe(true)
      expect(dockRects(d).length).toBe(2)
    }
    const l = rescueLanding()
    expect(onPier(l.x, l.z)).toBe(true); expect(inWater(l.x, l.z)).toBe(false)
  })
  it('lakeEject setzt Autos ans Ufer', () => {
    const e = lakeEject(400, -540)!
    expect(inLake(e.x, e.z)).toBe(false)
    expect(lakeEject(540, -540)).not.toBeNull()
    expect(lakeEject(0, 0)).toBeNull()
  })
  it('Routen führen nicht durch den See', () => {
    const r = streetRoute(240, -600, 720, -360)
    for (const [x, z] of r) expect(inLake(x, z, 1)).toBe(false)
  })
  it('Häuser im See sind versteckt, Anzahl (Haus-IDs) bleibt', () => {
    const b = city().buildings
    const hidden = b.filter((q) => q.hid && inLake(q.x, q.z, -1))
    expect(hidden.length).toBeGreaterThanOrEqual(8)
    for (const q of hidden) expect(q.h).toBeLessThan(1)
  })
})
