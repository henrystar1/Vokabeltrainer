import { describe, expect, it } from 'vitest'
import { AREAS, stationPos, stationPush, stationTop } from './skiarea'
import { hillH, MOUNTAINS, baseHillH, spiral } from './mountains'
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
    for (const m of MOUNTAINS) {
      const r = spiral(m); let worst = 0
      for (let i = 6; i < r.length - 6; i += 5) { const dx = r[i + 1][0] - r[i - 1][0], dz = r[i + 1][1] - r[i - 1][1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; worst = Math.max(worst, Math.abs(baseHillH(r[i][0] + nx * 6, r[i][1] + nz * 6) - baseHillH(r[i][0] - nx * 6, r[i][1] - nz * 6))) }
      expect(worst).toBeLessThan(3.5)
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
