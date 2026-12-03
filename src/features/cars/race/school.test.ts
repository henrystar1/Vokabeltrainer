import { describe, expect, it } from 'vitest'
import { OUTLAND, cityPush, roofH } from './city'
import { buildingAt as bAt, layoutOf } from './interior'
import { SCHOOL_AREA, SCHOOL_BUILDINGS, inSchoolArea } from './school'
import { classrooms, initSchool, schoolBld, schoolSpotNear } from './schoolRooms'
import { RING, WORLD } from './mountains'

describe('Schule', () => {
  it('liegt hinter der Rennstrecke, innerhalb der erweiterten Welt', () => {
    expect(SCHOOL_AREA.z1).toBeLessThan(-(RING.h + RING.w))
    expect(SCHOOL_AREA.z0).toBeGreaterThan(WORLD.z0)
    expect(OUTLAND.zs).toBe(-WORLD.z0)
    expect(cityPush(0, WORLD.z0 - 5)).not.toBeNull()
  })
  it('Gebäude sind solide und haben Etagen mit Klassenzimmern', () => {
    initSchool()
    for (const sb of SCHOOL_BUILDINGS) {
      const b = schoolBld(sb), cx = b.x, cz = b.z
      expect(b.kind).toBe('school')
      expect(cityPush(cx, cz)).not.toBeNull()
      expect(bAt(cx, cz)).toBe(b)
      expect(roofH(cx, cz)).toBeGreaterThan(5)
      expect(layoutOf(b).floors).toBe(sb.hall ? 1 : Math.max(2, Math.floor(sb.h / 3.6)))
    }
    expect(layoutOf(schoolBld(SCHOOL_BUILDINGS[0])).floors).toBe(3)
    expect(classrooms().length).toBeGreaterThan(100)
  })
  it('im Klassenzimmer gibt es einen Lernplatz, draußen nicht', () => {
    const r = classrooms()[0]
    expect(schoolSpotNear(r.x, r.z, r.y)?.name).toBe(r.name)
    expect(schoolSpotNear(0, -1000, 0)).toBeNull()
    expect(inSchoolArea(0, -1000)).toBe(true)
  })
})
