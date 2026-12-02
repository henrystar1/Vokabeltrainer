import { describe, expect, it } from 'vitest'
import { cityPush } from './city'
import { inLake } from './lake'
import { lampSpots } from './lights'

describe('Straßenlaternen', () => {
  it('viele Laternen, keine in Häusern oder im See', () => {
    const l = lampSpots()
    expect(l.length).toBeGreaterThan(500)
    for (const s of l) { expect(cityPush(s.x, s.z)).toBeNull(); expect(inLake(s.x, s.z)).toBe(false) }
  })
  it('stehen am Straßenrand, nicht auf einer Kreuzung', () => {
    for (const s of lampSpots()) {
      const mx = ((s.x % 120) + 120) % 120, mz = ((s.z % 120) + 120) % 120
      const onX = Math.min(mx, 120 - mx) < 14, onZ = Math.min(mz, 120 - mz) < 14
      expect(onX !== onZ || !(onX && onZ)).toBe(true)
    }
  })
})
