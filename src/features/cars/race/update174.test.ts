import { describe, expect, it } from 'vitest'
import { AIRPORT, airportPush } from './airport'
import { layoutOf, buildingAt } from './interior'
import { initAirport } from './airportRooms'
import bigMap from './BigMap.tsx?raw'
import schoolLearn from './SchoolLearn.tsx?raw'
import raceView from './RaceView.tsx?raw'

describe('Update 174', () => {
  it('Terminaltür ist von außen erreichbar (keine unsichtbare Wand davor)', () => {
    initAirport()
    const tm = AIRPORT.terminal
    const b = buildingAt((tm.x0 + tm.x1) / 2, (tm.z0 + tm.z1) / 2)!
    const d = layoutOf(b).door
    for (const t of [0.3, 1, 2, 3]) expect(airportPush(d.x + d.nx * t, d.z + d.nz * t)).toBeNull()
  })
  it('Karte und Schule hängen im Vollbild am Vollbild-Element, Laser wird gesendet', () => {
    for (const f of [bigMap, schoolLearn]) expect(f).toContain('document.fullscreenElement')
    const rv = raceView
    expect(rv).toContain("event: 'hs'")
    expect(rv).toContain("{ event: 'hs' }")
  })
})
