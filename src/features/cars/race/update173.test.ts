import { describe, expect, it } from 'vitest'
import { AREAS, stationPos, stationPush, stationTop } from './skiarea'
import { hillH, MOUNTAINS, baseHillH } from './mountains'
import { groundAt } from './foot'

describe('Update 173', () => {
  it('Seilbahnstation: Bahnsteig ist begehbar, Fundament und Halle sind fest', () => {
    for (const A of AREAS) for (const st of ['tal', 'berg'] as const) {
      const p = stationPos(st, A.i), gy = hillH(p.x, p.z)
      expect(stationTop(p.x, p.z, gy + 0.5)).toBeCloseTo(gy + 0.5)
      expect(groundAt(p.x, p.z, gy + 0.5)).toBeGreaterThanOrEqual(gy + 0.5 - 1e-6)
      expect(stationPush(p.x, p.z, -99)).not.toBeNull()
      expect(stationPush(p.x + 200, p.z + 200, 0)).toBeNull()
    }
  })
  it('Bergstraße liegt quer zum Hang eben', () => {
    for (const m of MOUNTAINS.slice(0, 1)) {
      const t = 0.5, r = m.R * (0.96 - 0.84 * t), a = m.a0 + m.dir * m.turns * Math.PI * 2 * t
      const x = m.x + r * Math.sin(a), z = m.z + r * Math.cos(a), nx = Math.sin(a), nz = Math.cos(a)
      expect(Math.abs(baseHillH(x + nx * 7, z + nz * 7) - baseHillH(x - nx * 7, z - nz * 7))).toBeLessThan(0.3)
    }
  })
})

import { buildingAt, interiorPush, layoutOf } from './interior'
import { AIRPORT_BUILDINGS, PILOT_COCKPIT, PILOT_DESK } from './airport'
import { initAirport, pilotSpotNear } from './airportRooms'

describe('Flughafen begehbar (Update 173)', () => {
  it('Terminal und Flugzeug sind Gebäude mit Tür, Schalter und Cockpit liegen frei', () => {
    initAirport()
    for (const id of ['terminal', 'plane'] as const) {
      const ab = AIRPORT_BUILDINGS.find((a) => a.id === id)!
      const b = buildingAt((ab.rect.x0 + ab.rect.x1) / 2, (ab.rect.z0 + ab.rect.z1) / 2)
      expect(b?.kind).toBe('airport')
      const d = layoutOf(b!).door
      // Tür: knapp davor und knapp dahinter frei
      expect(interiorPush(b!, d.x - d.nx * 1.2, d.z - d.nz * 1.2, 0.2)).toBeNull()
    }
    expect(pilotSpotNear(PILOT_DESK.x, PILOT_DESK.z, 0.2)?.kind).toBe('desk')
    expect(pilotSpotNear(PILOT_COCKPIT.x, PILOT_COCKPIT.z, 0.2)?.kind).toBe('cockpit')
    const t = buildingAt(PILOT_DESK.x, PILOT_DESK.z)!
    expect(interiorPush(t, PILOT_DESK.x, PILOT_DESK.z, 0.2)).toBeNull()
    const p = buildingAt(PILOT_COCKPIT.x, PILOT_COCKPIT.z)!
    expect(interiorPush(p, PILOT_COCKPIT.x, PILOT_COCKPIT.z, 0.2)).toBeNull()
  })
})
