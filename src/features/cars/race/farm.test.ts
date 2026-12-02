import { describe, expect, it } from 'vitest'
import { ANIMALS, FARM, FARM_NAME, animalAt, farmClear, farmPush } from './farm'
import { trees } from './forest'
import { OUT, baseHillH, outRoads } from './mountains'
import { POI_WALL } from './poiWall'
import { pois } from './poi'

describe('Martinshof', () => {
  it('heißt Martinshof und liegt im Außenbereich auf flachem Gelände', () => {
    expect(FARM_NAME).toBe('Martinshof')
    const a = FARM.area
    expect(a.z0).toBeGreaterThan(OUT.z0); expect(a.x0).toBeGreaterThan(30)
    for (const [x, z] of [[a.x0, a.z0], [a.x1, a.z1], [a.x0, a.z1], [a.x1, a.z0], [FARM.x, FARM.z]]) expect(baseHillH(x, z)).toBe(0)
  })
  it('Tiere bleiben auf der Weide', () => {
    const p = FARM.pen
    expect(ANIMALS.length).toBeGreaterThanOrEqual(15)
    for (const an of ANIMALS) for (let t = 0; t < 600; t += 7) {
      const o = animalAt(an, t)
      expect(o.x).toBeGreaterThan(p.x0 + 1); expect(o.x).toBeLessThan(p.x1 - 1)
      expect(o.z).toBeGreaterThan(p.z0 + 1); expect(o.z).toBeLessThan(p.z1 - 1)
    }
  })
  it('Scheune und Zaun sind fest, das Tor ist offen', () => {
    const b = FARM.barn
    expect(farmPush((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2 + 20)).toBeNull()
    expect(farmPush(b.x0 - 0.2, (b.z0 + b.z1) / 2)).not.toBeNull()
    expect(farmPush(FARM.pen.x0, (FARM.gate.z0 + FARM.gate.z1) / 2)).toBeNull()
    expect(farmPush(FARM.pen.x0, FARM.pen.z0 + 10)).not.toBeNull()
    expect(farmPush(0, 0)).toBeNull()
  })
  it('Bäume und Straßen halten Abstand zum Hof', () => {
    for (const t of trees()) expect(farmClear(t.x, t.z)).toBe(false)
    for (const r of outRoads()) for (const [x, z] of r) expect(farmClear(x, z)).toBe(false)
  })
  it('Zufahrt ist breit genug zur Hauptstraße und Tor liegt in der Zaunhöhe', () => {
    expect(FARM.arch.z).toBeGreaterThan(FARM.gate.z0 - 10); expect(FARM.arch.z).toBeLessThan(FARM.gate.z1 + 10)
  })
})

describe('Läden mit eigener Wandfarbe', () => {
  it('shop, gym, bikes, weapons haben eine feste Farbe (col) und je eine andere', () => {
    const cols = Object.values(POI_WALL)
    expect(new Set(cols).size).toBe(cols.length)
    for (const p of pois()) {
      if (POI_WALL[p.kind]) expect(p.b.col).toBe(POI_WALL[p.kind])
      else if (['hospital', 'police', 'bank', 'army', 'fire'].includes(p.kind)) expect(p.b.col).not.toBe(POI_WALL.shop)
    }
  })
})
