import { describe, expect, it } from 'vitest'
import { PLANET_WALK_R, TARGETS, planetAt, researchInfo, researchNear, researchPos, roverHome, spaceTop } from './space'

describe('Update 182: alle Planeten begehbar', () => {
  it('jeder Planet hat eine begehbare Platte, Proben und Rover', () => {
    for (const t of TARGETS.filter((q) => q.id !== 'iss')) {
      expect(t.walkR).toBe(PLANET_WALK_R)
      expect(spaceTop(t.x + 100, t.z, t.y)).toBe(t.y)
      expect(planetAt(t.x + 50, t.y, t.z)?.id).toBe(t.id)
      const p = researchPos(0, t.id)
      expect(researchNear(p.x, t.y, p.z, t.id)).toBe(0)
      expect(researchInfo(t.id, 0).fact.length).toBeGreaterThan(5)
      expect(roverHome(t.id).y).toBe(t.y)
    }
  })
  it('Raumstation ist keine Planetenplatte', () => {
    const i = TARGETS.find((t) => t.id === 'iss')!
    expect(planetAt(i.x, i.y, i.z)).toBeUndefined()
  })
})
