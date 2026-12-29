import { describe, expect, it } from 'vitest'
import { WEATHER_EPOCH, blitzAt, haftung, lageIn, weatherAt } from './weather'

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
  it('Regen, Gewitter und Nebel kommen vor, Straßen bleiben nach dem Regen nass, Blitze sind für alle gleich', () => {
    const z: Record<string, number> = {}; for (let e = 0; e < 400; e++) { const L = lageIn(e); z[L] = (z[L] ?? 0) + 1 } for (const L of ['schnee', 'regen', 'gewitter', 'nebel', 'klar']) expect(z[L], L).toBeGreaterThan(15)
    const e = Array.from({ length: 200 }, (_, i) => i).find((i) => lageIn(i) === 'gewitter')! * WEATHER_EPOCH; expect(weatherAt(e + 300).regen).toBeGreaterThan(0.9); expect(weatherAt(e + 300).snowing).toBe(0); expect(weatherAt(e + 640).regen).toBe(0); expect(weatherAt(e + 640).nass).toBeGreaterThan(0.8); expect(haftung(weatherAt(e + 300))).toBeLessThan(0.85)
    let n = 0, alt = -1; for (let t = e + 150; t < e + 450; t += 0.2) { const b = blitzAt(t); if (b && b.nr !== alt) { alt = b.nr; n++ } } expect(n).toBeGreaterThan(8); expect(blitzAt(e + 20)).toBeNull()
    for (let t = 0; t < 20000; t += 3) { const a = weatherAt(t), b = weatherAt(t + 3); for (const k of ['regen', 'nebel', 'nass', 'grau'] as const) { expect(a[k]).toBeGreaterThanOrEqual(0); expect(a[k]).toBeLessThanOrEqual(1); expect(Math.abs(a[k] - b[k])).toBeLessThan(0.7) } }
  })
})
