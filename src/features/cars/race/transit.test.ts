import { describe, expect, it } from 'vitest'
import { LINES, cycleTime, lineLen, trainAt, transitSpotNear, stationSpot } from './transit'

describe('Bahnen', () => {
  it('Züge bleiben auf der Strecke und halten an Haltestellen', () => {
    for (const l of LINES) {
      const T = cycleTime(l)
      let stops = 0
      for (let t = 0; t < T * 1000; t += 500) {
        const s = trainAt(l, 0, t)
        expect(s.d).toBeGreaterThanOrEqual(-0.01); expect(s.d).toBeLessThanOrEqual(lineLen(l) + 0.01)
        if (s.stop !== null) { stops++; expect(Math.abs(s.d - l.stations[s.stop].d)).toBeLessThan(0.01) }
      }
      expect(stops).toBeGreaterThan(0)
    }
  })
  it('man kann am Bahnsteig einsteigen, wenn der Zug hält', () => {
    const l = LINES[0]
    let t = 0
    while (trainAt(l, 0, t).stop !== 3) t += 500
    const p = stationSpot(l, 3)
    const sp = transitSpotNear(p.x, p.z, 0, t)
    expect(sp?.kind).toBe('board')
  })
})
