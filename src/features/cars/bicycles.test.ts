import { describe, expect, it } from 'vitest'
import sql from '../../../supabase/migrations/0124_race_bicycles.sql?raw'
import * as THREE from 'three'
import { BICYCLE_COLORS, BICYCLE_KINDS, BICYCLE_OFFERS, isBicycle } from './bicycles'
import { CAR_KINDS } from './CarArt'
import { isBike, kindDims, kindStats } from './stats'
import { buildBicycle } from './race/bicycleMesh'
import { buildingAt, layoutOf } from './race/interior'
import { pois } from './race/poi'

describe('Fahrräder', () => {
  it('vier Bauarten, langsam, als Zweiräder mit Neigung, in der Fahrzeugliste', () => {
    expect([...BICYCLE_KINDS]).toEqual(['hardtail', 'rennrad', 'gravel', 'fully'])
    for (const k of BICYCLE_KINDS) {
      expect(isBicycle(k)).toBe(true); expect(isBike(k)).toBe(true)
      expect(kindStats(k).kmh).toBeLessThan(60); expect(kindStats(k).kmh).toBeGreaterThan(20)
      expect(kindDims(k).wid).toBeLessThan(0.8)
      expect((CAR_KINDS as readonly string[]).includes(k)).toBe(true)
    }
    expect(kindStats('rennrad').kmh).toBeGreaterThan(kindStats('hardtail').kmh)
    expect(isBicycle('chopper')).toBe(false)
  })
  it('20 Angebote (4 Bauarten × 5 Farben) und passende Datenbankzeilen', () => {
    expect(BICYCLE_OFFERS).toHaveLength(BICYCLE_KINDS.length * BICYCLE_COLORS.length)
    expect(new Set(BICYCLE_OFFERS.map((o) => o.id)).size).toBe(20)
    for (const o of BICYCLE_OFFERS) { expect(sql).toContain(`'${o.id}'`); expect(sql).toContain(`'${o.kind}', '${o.color}', ${o.price}`); expect(o.id).toMatch(/^[a-z0-9_]{2,30}$/) }
  })
  it('Modell hat zwei Räder, Kurbel und nimmt die Farbe an', () => {
    for (const k of BICYCLE_KINDS) {
      const m = buildBicycle(THREE, k, '#dc2626')
      expect((m.userData.wheels as unknown[]).length).toBe(2)
      expect(m.userData.crank).toBeTruthy(); expect(m.userData.lean).toBeTruthy()
      expect((m.userData.paint as THREE.MeshStandardMaterial).color.getHexString()).toBe('dc2626')
    }
  })
  it('Fahrradlädle: ein Haus mit Theke und 16 ausgestellten Rädern aller Bauarten und Farben', () => {
    const p = pois().filter((q) => q.kind === 'bikes')
    expect(p).toHaveLength(1)
    expect(p[0].name).toBe('Fahrradlädle')
    expect(p[0].spots.some((s) => s.kind === 'bikes')).toBe(true)
    const d = p[0].display!
    expect(d).toHaveLength(16)
    expect(new Set(d.map((x) => x.kind)).size).toBe(4)
    expect(new Set(d.map((x) => x.color)).size).toBeGreaterThanOrEqual(4)
    for (const x of d) expect(buildingAt(x.x, x.z)).toBe(p[0].b)
    // zwei Etagen: Rennrad/Gravel unten, Mountainbikes oben; Teststrecke und Probefahrt
    expect(layoutOf(p[0].b).floors).toBe(2)
    expect(d.filter((x) => x.y < 1).map((x) => x.kind).sort().join()).toBe('gravel,gravel,gravel,gravel,rennrad,rennrad,rennrad,rennrad')
    expect(d.filter((x) => x.y > 4).map((x) => x.kind).sort().join()).toBe('fully,fully,fully,fully,hardtail,hardtail,hardtail,hardtail')
    expect(p[0].spots.some((s) => s.kind === 'testride')).toBe(true)
    expect(p[0].solids.filter((q) => (q.y0 ?? 0) >= 5 && q.color === 0x1f2937).length).toBeGreaterThanOrEqual(4)
  })
})
