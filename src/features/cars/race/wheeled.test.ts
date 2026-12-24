import { describe, expect, it } from 'vitest'
import { ROVER_SPEC, stepWheeled, wheeledAt, type WheelWorld } from './wheeled'
import { newGuard, thinkGuard } from './guardAi'
const w: WheelWorld = { ground: () => 0, push: () => null, g: 4 }, no = { gas: false, brake: false, turn: 0 }, dt = 1 / 60
const drive = (c: ReturnType<typeof wheeledAt>, i: typeof no, s: number, ww = w) => { for (let k = 0; k < s / dt; k++) c = stepWheeled(c, i, ROVER_SPEC, dt, ww); return c }
describe('Rover fährt wie ein Auto', () => {
  it('lenkt nur in Fahrt, bremst, fährt rückwärts', () => {
    expect(drive(wheeledAt(0, 0, 0, 0), { ...no, turn: 1 }, 2).h).toBe(0)
    const f = drive(wheeledAt(0, 0, 0, 0), { ...no, gas: true }, 6); expect(f.v).toBeGreaterThan(15); expect(f.v).toBeLessThan(ROVER_SPEC.top + 0.1)
    expect(drive(f, { ...no, turn: 1 }, 1).h).toBeGreaterThan(0.2)
    expect(drive(f, { ...no, brake: true }, 4).v).toBeLessThan(0)
  })
  it('bleibt an Hindernissen hängen', () => {
    const c = drive(wheeledAt(0, 0, 0, 0), { ...no, gas: true }, 8, { ...w, push: (_x, z) => (z > 40 ? { nx: 0, nz: -1, depth: z - 40 } : null) }); expect(c.z).toBeLessThan(40)
  })
})
describe('Wachen', () => {
  it('sehen → Alarm und Feuer, verlieren → suchen → zurück zur Streife', () => {
    let g = newGuard(), shots = 0, calls = 0
    for (let i = 0; i < 180; i++) { const r = thinkGuard(g, { x: 0, z: 0 }, { d: 20, sees: true, x: 0, z: 20, alarm: null }, dt, () => 0.5); g = r.g; shots += r.m.fire ? 1 : 0; calls += r.m.call ? 1 : 0 }
    expect(calls).toBe(1); expect(shots).toBeGreaterThan(3)
    for (let i = 0; i < 6 * 60; i++) g = thinkGuard(g, { x: 0, z: 0 }, { d: 90, sees: false, x: 0, z: 0, alarm: null }, dt).g
    expect(g.mode).toBe('verdacht')
    for (let i = 0; i < 16 * 60; i++) g = thinkGuard(g, { x: 0, z: 0 }, { d: 90, sees: false, x: 0, z: 0, alarm: null }, dt).g
    expect(g.mode).toBe('streife')
  })
})
