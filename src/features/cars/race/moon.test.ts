import { describe, expect, it } from 'vitest'
import { PLANET_GRAVITY, researchTask } from './space'

describe('Mond und Forschung', () => {
  it('Mond: Sprunghöhe 5 m', () => {
    const { g, jumpH } = PLANET_GRAVITY.mond1
    const v = Math.sqrt(2 * g * jumpH)
    expect(v * v / (2 * g)).toBeCloseTo(5, 5)
    expect(g).toBeLessThan(24)
  })
  it('Forschungsaufgabe hat eine richtige Lösung', () => {
    for (let s = 1; s < 50; s++) {
      const t = researchTask(s)
      const r = t.op === '+' ? t.a + t.b : t.op === '−' ? t.a - t.b : t.a * t.b
      expect(t.answer).toBe(r)
    }
  })
})
