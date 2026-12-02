import { describe, expect, it } from 'vitest'
import { CYCLE_SEC, DUSK_SEC, dawnDelta, nightness } from './daynight'
import view from './RaceView.tsx?raw'
import piano from './PianoPanel.tsx?raw'

describe('Möbel benutzen', () => {
  it('Möbelpositionen sind relativ zur Hausmitte (Weltkoordinate = Haus + Möbel)', () => { expect(view).toContain('ib.x + it.x') })
  it('Nacht überspringen: danach ist es Tag, tagsüber bleibt der Sprung unter einem Zyklus', () => {
    for (let t = DUSK_SEC + 12; t < CYCLE_SEC - 12; t += 7) {
      expect(nightness(t)).toBeGreaterThan(0.99)
      const d = dawnDelta(t); expect(d).toBeGreaterThan(0); expect(d).toBeLessThanOrEqual(CYCLE_SEC - DUSK_SEC + 8)
      expect(nightness(t + d)).toBeLessThan(0.05)
    }
    expect(dawnDelta(CYCLE_SEC * 5 + 8)).toBe(0)
    expect(nightness(CYCLE_SEC * 5 + 8)).toBeLessThan(0.05)
  })
  it('Bett, Flügel und Whirlpool sind verdrahtet; Schlafende werden gemeldet', () => {
    for (const s of ["'Im Bett schlafen'", "'Klavier spielen'", "'Im Whirlpool baden'", "event: 'zz'", 'sleepers / total > 0.5', 'dawnDelta(sec)', 'furnSpotNear(f)']) expect(view).toContain(s)
  })
  it('Klavier: Tasten per Zeigen und Tastatur, Spielfeld hält das Spiel an', () => {
    expect(piano).toContain('onPointerDown')
    expect(piano).toContain("document.addEventListener('keydown', kd, true)")
    expect(piano).toContain('stopPropagation')
  })
})
