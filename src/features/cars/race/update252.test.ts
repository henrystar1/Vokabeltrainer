import { describe, expect, it } from 'vitest'
import { AIRPORT } from './airport'
import { BURG, TURM, bwHoch, ragtAuf } from './bauwerk'
import { PLANES, parkAir, stepAir, type AirWorld, type PlaneKind } from './flight'

const R = AIRPORT.runway, welt: AirWorld = { ground: () => 0, water: () => false, roof: () => 0, solid: (x, z, y) => ragtAuf(bwHoch(x, z), y) }
describe('Starten und Landen', () => {
  it('jedes Flugzeug hebt auf der Startbahn ab', () => {
    for (const k of Object.keys(PLANES) as PlaneKind[]) {
      const s = PLANES[k]; let a = parkAir(R.x0 + 20, 0, R.z, Math.PI / 2), t = 0
      for (; a.ground && t < 30; t += 1 / 60) { const r = stepAir(a, { up: true, down: false, turn: 0, pull: a.v > s.rot ? 1 : 0 }, s, 1 / 60, welt); expect(r.crash).toBeNull(); a = r.a }
      expect(a.ground, k).toBe(false); expect(a.v).toBeGreaterThan(s.rot - 1); expect(a.x, k).toBeLessThan(R.x1)
    }
  })
  it('Aufsetzen auf der Bahn ist kein Absturz', () => {
    let a = { ...parkAir(R.x0 + 60, 3, R.z, Math.PI / 2), v: 52, thr: 0.3, pitch: -0.05, ground: false }, da = false
    for (let i = 0; i < 600 && !da; i++) { const r = stepAir(a, { up: false, down: false, turn: 0, pull: a.pitch > -0.06 ? -0.3 : 0 }, PLANES.jet, 1 / 60, welt); expect(r.crash).toBeNull(); a = r.a; da = r.landed }
    expect(da).toBe(true)
  })
  it('Hochhaus und Schloss bleiben feste Hindernisse', () => { expect(ragtAuf(bwHoch(TURM.x, TURM.z), 100)).toBe(true); expect(ragtAuf(bwHoch(TURM.x, TURM.z), TURM.spitze + 5)).toBe(false); let n = 0; for (let x = -60; x <= 60; x += 4) if (ragtAuf(bwHoch(BURG.x + x, BURG.z), BURG.y + 4)) n++; expect(n).toBeGreaterThan(0) })
})
