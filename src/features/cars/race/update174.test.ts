import { describe, expect, it } from 'vitest'
import { AIRPORT, airportPush } from './airport'
import { layoutOf, buildingAt } from './interior'
import { initAirport } from './airportRooms'
import bigMap from './BigMap.tsx?raw'
import raceView from './RaceView.tsx?raw'

describe('Update 174', () => {
  it('Terminaltür ist von außen erreichbar (keine unsichtbare Wand davor)', () => {
    initAirport()
    const tm = AIRPORT.terminal
    const b = buildingAt((tm.x0 + tm.x1) / 2, (tm.z0 + tm.z1) / 2)!
    const d = layoutOf(b).door
    for (const t of [0.3, 1, 2, 3]) expect(airportPush(d.x + d.nx * t, d.z + d.nz * t)).toBeNull()
  })
  it('Vollbild umfasst die ganze Seite, damit Karte und Fenster sichtbar bleiben; Laser wird gesendet', () => {
    expect(bigMap).toContain('document.body'); expect(raceView).toContain('document.documentElement')
    const rv = raceView
    expect(rv).toContain("event: 'hs'")
    expect(rv).toContain("on('hs', ")
  })
})
