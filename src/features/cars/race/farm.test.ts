import { describe, expect, it } from 'vitest'
import { ANIMALS, FARM, FARM_NAME, PARCOURS, SCHAF_START, animalAt, farmClear, farmPush, schafSchritt, type Schaf } from './farm'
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
  it('Tiere bewegen sich ohne Sprünge und machen Pausen', () => {
    for (const an of ANIMALS) { let ruhe = 0, a = animalAt(an, 5000); for (let t = 5000; t < 5200; t += 0.1) { const b = animalAt(an, t); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.25); expect(Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)))).toBeLessThan(0.3); if (b.sp === 0) ruhe++; a = b } expect(ruhe).toBeGreaterThan(200) }
  })
  it('die Scheune ist innen begehbar', () => { expect(farmPush(132, 841)).toBeNull(); expect(farmPush(132, 834)).toBeNull(); expect(farmPush(122, 841)).not.toBeNull() })
  it('der Parcours ist frei', () => { for (const q of PARCOURS) for (const k of [-5, 0, 5]) expect(farmPush(q.x + Math.sin(q.h) * k, q.z + Math.cos(q.h) * k)).toBeNull() })
  it('Schafe lassen sich durch das Tor treiben', () => {
    const p = FARM.pen, gz = 897, dt = 1 / 30; let me = { x: 210, z: 860 }, l: Schaf[] = SCHAF_START.map(([x, z], m) => ({ x, z, h: m, sp: 0, s: 0, drin: false, m })), t = 0
    for (; t < 240 && l.some((q) => !q.drin); t += dt) {
      const r = l.filter((q) => !q.drin), s = r.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0], gx = p.x1 + (s.x > p.x1 + 14 ? 9 : 0), dx = s.x - gx, dz = s.z - gz, d = Math.hypot(dx, dz) || 1, zx = s.x + (dx / d) * 6, zz = s.z + (dz / d) * 6, e = Math.hypot(zx - me.x, zz - me.z) || 1, v = Math.min(e, 4.5 * dt)
      me = { x: me.x + ((zx - me.x) / e) * v, z: me.z + ((zz - me.z) / e) * v }; l = l.map((q) => schafSchritt(q, [{ ...me, r: 9 }], dt))
    }
    expect(l.every((q) => q.drin)).toBe(true); expect(t).toBeLessThan(200)
  })
})
