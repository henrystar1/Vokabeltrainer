import { describe, expect, it } from 'vitest'
import { parkAutos } from './parkAutos'
import { PARK, parkPush, parkSurfaces } from './parkhaus'
describe('Autos im Parkhaus', () => {
  const l = parkAutos()
  it('stehen auf festen Ebenen, nicht in Wänden und nicht ineinander', () => {
    expect(l.filter((a) => a.y === PARK.floorH * PARK.floors)).toHaveLength(10)
    for (const a of l) { expect(parkSurfaces(a.x, a.z).some((y) => Math.abs(y - a.y) < 0.01)).toBe(true); for (const s of [-2.3, 0, 2.3]) expect(parkPush(a.x + Math.sin(a.h) * s, a.z + Math.cos(a.h) * s, a.y)).toBeNull() }
    for (const a of l) for (const b of l) if (a !== b && a.y === b.y) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.7)
  })
  it('sind auf jedem Gerät gleich', () => expect(parkAutos()).toEqual(l))
})
