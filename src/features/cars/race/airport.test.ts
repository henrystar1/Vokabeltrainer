import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import view from './RaceView.tsx?raw'
import gear from './gear.ts?raw'
import { AIRPORT, AIRPORT_SOLIDS, airportClear, airportPush } from './airport'
import { AIR_SPEC, makeAircraft, type AirKind } from './aircraftMesh'
import { trees } from './forest'
import { MOUNTAINS, OUT, WORLD, baseHillH } from './mountains'

describe('Flughafen', () => {
  it('liegt am Kartenrand auf flachem Gelände, außerhalb der Berge', () => {
    const a = AIRPORT.area
    expect(a.x1).toBeLessThanOrEqual(WORLD.x1); expect(a.z1).toBeLessThanOrEqual(OUT.z1)
    for (const [x, z] of [[a.x0, a.z0], [a.x1, a.z1], [a.x0, a.z1], [a.x1, a.z0], [AIRPORT.runway.x0, AIRPORT.runway.z], [AIRPORT.runway.x1, AIRPORT.runway.z]]) expect(baseHillH(x, z)).toBe(0)
    for (const m of MOUNTAINS) expect(Math.hypot((a.x0 + a.x1) / 2 - m.x, (a.z0 + a.z1) / 2 - m.z)).toBeGreaterThan(m.R)
    expect(AIRPORT.runway.x1 - AIRPORT.runway.x0).toBeGreaterThan(300)
  })
  it('Bahn ist frei, Hangars/Tower/Terminal sind fest, keine Bäume', () => {
    expect(airportPush(AIRPORT.runway.x0 + 100, AIRPORT.runway.z)).toBeNull()
    for (const s of AIRPORT.jetSlots) expect(AIRPORT_SOLIDS.some((r) => s.x > r.x0 && s.x < r.x1 && s.z > r.z0 && s.z < r.z1)).toBe(false)
    const h = AIRPORT.hangars[0]
    expect(airportPush((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2)).not.toBeNull()
    expect(airportPush(0, 0)).toBeNull()
    for (const t of trees()) expect(airportClear(t.x, t.z)).toBe(false)
  })
})

describe('Flugzeuge und Schwarzes Loch', () => {
  it('jedes Modell hat Teile und passende Länge', () => {
    for (const k of Object.keys(AIR_SPEC) as AirKind[]) { const m = makeAircraft(THREE, k); expect(m.children.length).toBeGreaterThan(4); expect(m.userData.len).toBe(AIR_SPEC[k].len) }
    expect(AIR_SPEC.destroyer.hp).toBeGreaterThan(AIR_SPEC.jet.hp)
  })
  it('Schwarzes Loch ist verdrahtet: Taste O, Gear-Bit 512, Laser-Tötung auch für Iron/Quad, nur vom Admin', () => {
    expect(gear).toContain('mask & 512')
    expect(view).toContain("event: 'hk'")
    expect(view).toContain('f?.ad')
    expect(view).toContain('forceKillMe')
    expect(view).toContain('holeOn ? 512')
    expect(view).toContain('airWave()')
    expect(view).toContain('laserHitMe')
    expect(view).toMatch(/st >= 10[\s\S]*tie/)
  })
})
