import { describe, expect, it } from 'vitest'
import { CYCLE_SEC, DUSK_SEC, nightness } from './daynight'

describe('Tag-Nacht', () => {
  it('Nacht ist kürzer als der Tag, Übergänge stetig', () => {
    expect(nightness(60)).toBe(0)
    expect(nightness(DUSK_SEC)).toBeCloseTo(0.5, 5)
    expect(nightness(DUSK_SEC + 100)).toBe(1)
    expect(nightness(CYCLE_SEC)).toBeCloseTo(0.5, 5)
    expect(nightness(CYCLE_SEC * 2 + 60)).toBe(0)
    let night = 0, day = 0
    for (let t = 0; t < CYCLE_SEC; t += 0.5) { if (nightness(t) > 0.5) night++; else day++; expect(Math.abs(nightness(t + 0.5) - nightness(t))).toBeLessThan(0.08) }
    expect(night).toBeLessThan(day)
  })
})
