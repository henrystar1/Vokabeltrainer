import { describe, expect, it } from 'vitest'
import { TRAFFIC, chooseDir, driveToward, entryPoint, exitPoint, fwd, headingOf, planNext, right, step } from './traffic'

describe('NPC-Verkehr (Rechtsverkehr)', () => {
  it('rechts liegt bei Blick nach +z die −x-Seite (wie im Spiel)', () => {
    expect(right(0)).toEqual([-1, 0])
    expect(right(1)).toEqual([0, 1])
    expect(right(2)).toEqual([1, 0])
    expect(right(3)).toEqual([0, -1])
  })
  it('Spur liegt immer rechts von der Straßenmitte', () => {
    for (const d of [0, 1, 2, 3] as const) {
      const p = entryPoint({ i: 1, j: 1 }, d, 120), r = right(d), f = fwd(d)
      const side = (p.x - 120) * r[0] + (p.z - 120) * r[1]
      const along = (p.x - 120) * f[0] + (p.z - 120) * f[1]
      expect(side).toBeCloseTo(TRAFFIC.lane)
      expect(along).toBeCloseTo(-TRAFFIC.corner)
    }
  })
  it('Gegenverkehr fährt auf getrennten Spuren', () => {
    const a = entryPoint({ i: 0, j: 0 }, 0, 120), b = entryPoint({ i: 0, j: 0 }, 2, 120)
    expect(Math.abs(a.x - b.x)).toBeCloseTo(TRAFFIC.lane * 2)
  })
  it('Ausfahrt liegt in Fahrtrichtung hinter der Kreuzung', () => {
    const p = exitPoint({ i: 0, j: 0 }, 1, 120)
    expect(p.x).toBeCloseTo(TRAFFIC.corner); expect(p.z).toBeCloseTo(TRAFFIC.lane)
  })
  it('Blickrichtung passt zur Fahrtrichtung', () => {
    expect(Math.sin(headingOf(1))).toBeCloseTo(1)
    expect(Math.cos(headingOf(0))).toBeCloseTo(1)
  })
  it('biegt nie ohne Not um und wählt nur freie Nachbarn', () => {
    const only = (_f: { i: number; j: number }, t: { i: number; j: number }) => t.i === 1 && t.j === 0
    expect(chooseDir({ i: 0, j: 0 }, 0, only)).toBe(1)
    expect(chooseDir({ i: 0, j: 0 }, 0, () => false)).toBe(2)
    expect(step({ i: 0, j: 0 }, 3)).toEqual({ i: -1, j: 0 })
  })
  it('plant Aus- und Einfahrt', () => {
    const p = planNext({ i: 0, j: 0 }, 0, () => true, 120, () => 0)
    expect(p.dir).toBe(0); expect(p.node).toEqual({ i: 0, j: 1 }); expect(p.points).toHaveLength(2)
  })
  it('fährt zum Wegpunkt und meldet die Ankunft', () => {
    let c = { x: 0, z: 0, h: 0 }, n = 0
    for (; n < 100; n++) { const r = driveToward(c, 0, 20, 10, 0.1); c = r; if (r.reached) break }
    expect(c.z).toBeCloseTo(20); expect(n).toBeLessThan(30)
  })
})
