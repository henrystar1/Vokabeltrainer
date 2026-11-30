import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MTB_TRAIL, SKI, SKI_PISTE, cabinState, cablePoint, dockedCabin, groundKind, skiSpotNear, skiSpots } from './skiarea'
import { hillH } from './mountains'
import { buildSkier } from './skiMesh'
import { BIKE_KINDS, isBike, kindStats } from '../stats'

describe('Skigebiet', () => {
  it('Talstation unten, Bergstation oben auf dem westlichen Berg', () => {
    expect(hillH(SKI.tal.x, SKI.tal.z)).toBeLessThan(2)
    expect(hillH(SKI.berg.x, SKI.berg.z)).toBeGreaterThan(90)
    expect(cablePoint(0.5).y).toBeGreaterThan(hillH(cablePoint(0.5).x, cablePoint(0.5).z) + SKI.cableH - 0.01)
  })
  it('Gondeln fahren gegengleich, halten abwechselnd und sind für alle zur gleichen Zeit gleich', () => {
    const P = 2 * (SKI.ride + SKI.wait) * 1000
    for (let t = 0; t < P; t += 1000) {
      const a = cabinState(t, 0), b = cabinState(t, 1)
      expect(a.s).toBeGreaterThanOrEqual(0); expect(a.s).toBeLessThanOrEqual(1)
      expect(a.docked === 'tal' && b.docked === 'tal').toBe(false)
      expect(cabinState(t + P, 0).s).toBeCloseTo(a.s, 6)
    }
    expect(cabinState(0, 0)).toEqual({ s: 0, docked: 'tal' })
    expect(cabinState(0, 1).docked).toBe('berg')
  })
  it('Wartezeit: steht eine Gondel in der Station, kann man einsteigen, sonst kommt eine Wartezeit', () => {
    expect(dockedCabin(0, 'tal')).toEqual({ k: 0 })
    const mid = (SKI.wait + SKI.ride / 2) * 1000
    const d = dockedCabin(mid, 'tal'); expect('wait' in d || 'k' in d).toBe(true)
  })
  it('Piste weiß, Trail braun, daneben nichts', () => {
    const [px, pz] = SKI_PISTE[2], [tx, tz] = MTB_TRAIL[2]
    expect(groundKind(px, pz)).toBe('snow'); expect(groundKind(tx, tz)).toBe('trail')
    expect(groundKind(0, 0)).toBeNull(); expect(groundKind(-650, 1180 + 1)).toBeNull()
  })
  it('Bedienstellen an beiden Stationen: Seilbahn, Ski, Mountainbike', () => {
    const sp = skiSpots(); expect(sp).toHaveLength(6)
    for (const s of sp) expect(skiSpotNear(s.x, s.z, hillH(s.x, s.z))?.kind).toBe(s.kind)
    expect(skiSpotNear(0, 0, 0)).toBeNull()
  })
  it('Skifahrer: Zweirad mit Neigung, schnell bergab, Modell mit Neigungsgruppe', () => {
    expect(isBike('ski')).toBe(true); expect(BIKE_KINDS).toContain('ski'); expect(kindStats('ski').kmh).toBeGreaterThan(60)
    const m = buildSkier(THREE, '#38bdf8'); expect(m.userData.lean).toBeTruthy(); expect(m.userData.wheels).toEqual([])
  })
})
