import { describe, expect, it } from 'vitest'
import { WEATHER_EPOCH, weatherAt } from './weather'

describe('Wetter', () => {
  it('schneit nur manchmal, Schnee bleibt liegen und taut ab', () => {
    let snowy = 0, calm = 0, lingered = 0
    for (let e = 0; e < 200; e++) {
      const base = e * WEATHER_EPOCH
      const during = Math.max(...[100, 200, 300, 400].map((t) => weatherAt(base + t).snowing))
      if (during > 0.9) { snowy++; const after = weatherAt(base + 700); if (after.snowing === 0 && after.cover > 0.9) lingered++ } else calm++
    }
    expect(snowy).toBeGreaterThan(30); expect(calm).toBeGreaterThan(80); expect(lingered).toBe(snowy)
  })
  it('stetig und im Bereich 0–1', () => {
    for (let t = 0; t < 20000; t += 3) {
      const a = weatherAt(t), b = weatherAt(t + 3)
      expect(a.cover).toBeGreaterThanOrEqual(0); expect(a.cover).toBeLessThanOrEqual(1)
      expect(Math.abs(a.cover - b.cover)).toBeLessThan(0.1); expect(Math.abs(a.snowing - b.snowing)).toBeLessThan(0.5)
    }
  })
})
