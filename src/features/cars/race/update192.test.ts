import { describe, expect, it } from 'vitest'
import { BootMeter, PLAY, worldPart } from './boot'

describe('Prozent-Anzeige beim Start', () => {
  it('steigt über alle Abschnitte und endet genau bei 100', () => {
    const m = new BootMeter(), seen: number[] = []
    for (const p of ['load', 'build', 'setup', 'shader', 'world'] as const) for (const k of [0, 0.5, 1]) { m.set(p, k); seen.push(m.value) }
    expect([...seen].sort((a, b) => a - b)).toEqual(seen); expect(m.value).toBe(100)
  })
  it('läuft nie rückwärts, auch wenn unterwegs Arbeit dazukommt', () => { const m = new BootMeter(); m.set('world', 0.5); const v = m.value; expect(m.set('world', 0.3)).toBe(false); expect(m.set('shader', 1)).toBe(false); expect(m.value).toBe(v); expect(v).toBeGreaterThan(PLAY) })
  it('100 % erst, wenn alles gebaut und die Sichtweite da ist', () => { expect(worldPart(1, false, 1200)).toBeLessThan(1); expect(worldPart(1, true, 800)).toBeLessThan(1); expect(worldPart(1, true, 1200)).toBe(1) })
})
