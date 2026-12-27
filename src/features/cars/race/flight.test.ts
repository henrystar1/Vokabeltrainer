import { describe, expect, it } from 'vitest'
import { PLANES, achsen, autoLand, lage, climbOf, newHover, parkAir, stepAir, stepHover, type Air, type AirWorld } from './flight'

const flat: AirWorld = { ground: () => 0, water: () => false, roof: () => 0 }
const none = { up: false, down: false, turn: 0, pull: 0 }
const dt = 1 / 60
const run = (a: Air, inp: typeof none, sec: number, w = flat, s = PLANES.jet) => { let c = a, crash: string | null = null; for (let i = 0; i < sec / dt && !crash; i++) { const r = stepAir(c, inp, s, dt, w); c = r.a; crash = r.crash } return { a: c, crash } }

describe('Kunstflug', () => {
  const start = (): Air => ({ ...parkAir(0, 250, 0, 0.7), v: 130, thr: 1, ground: false })
  const flug = (inp: Parameters<typeof stepAir>[1], sec: number, a = start(), s = PLANES.jet) => { const fig: string[] = []; let max = 0; for (let i = 0; i < sec / dt; i++) { const r = stepAir(a, inp, s, dt, flat); expect(r.crash).toBeNull(); const n = achsen(r.a), o = achsen(a); expect(Math.hypot(n.f[0] - o.f[0], n.f[1] - o.f[1], n.f[2] - o.f[2])).toBeLessThan(0.09); expect(Math.hypot(n.u[0] - o.u[0], n.u[1] - o.u[1], n.u[2] - o.u[2])).toBeLessThan(0.14); a = r.a; if (r.figur) fig.push(r.figur); max = Math.max(max, Math.abs(a.roll)) } return { a, fig, max } }
  it('Achsen und Lage passen zusammen', () => { for (const h of [0, 2, -3]) for (const pitch of [-1.4, 0, 1.2]) for (const roll of [-3, 0, 1, 2.5]) { const x = achsen({ h, pitch, roll }), q = lage(x.f, x.u, 0); expect(q.h).toBeCloseTo(h); expect(q.pitch).toBeCloseTo(pitch); expect(q.roll).toBeCloseTo(roll) } })
  it('Ziehen fliegt einen ganzen Looping, ohne Sprung in der Lage', () => { const r = flug({ ...none, pull: 1 }, 9); expect(r.fig).toContain('looping'); expect(r.a.v).toBeGreaterThan(60) })
  it('Knüppel zur Seite fliegt Schrauben und bleibt auf Kurs', () => { const r = flug({ ...none, roll: 1 }, 5); expect(r.fig.filter((f) => f === 'schraube').length).toBeGreaterThan(1); expect(Math.abs(r.a.h - 0.7)).toBeLessThan(0.5) })
  it('A/D fliegt nur eine Kurve, das Passagierflugzeug macht keinen Kunstflug', () => { expect(flug({ ...none, turn: 1 }, 5).max).toBeLessThan(1.5); expect(flug({ ...none, roll: 1, pull: 1 }, 6, start(), PLANES.airliner).fig).toEqual([]) })
  it('losgelassen bleibt die Rückenlage, der Schubhebel stellt den Schub', () => { const b = { ...start(), roll: 3 }; expect(Math.abs(flug(none, 2, b).a.roll)).toBeGreaterThan(2.5); expect(flug({ ...none, hebel: 0.3 }, 2).a.thr).toBeCloseTo(0.3) })
})
describe('Flugphysik', () => {
  it('hebt nicht ab, bevor die Abhebegeschwindigkeit erreicht ist', () => {
    const r = run(parkAir(0, 0, 0, 0), { ...none, pull: 1 }, 3); expect(r.a.ground).toBe(true); expect(r.a.y).toBe(0)
  })
  it('jedes Flugzeug startet auf der 380 m langen Bahn', () => {
    for (const s of Object.values(PLANES)) {
      let a = parkAir(0, 0, 0, 0)
      for (let i = 0; i < 40 / dt && a.ground; i++) a = stepAir(a, { up: true, down: false, turn: 0, pull: a.v > s.rot * 0.9 ? 1 : 0 }, s, dt, flat).a
      expect(a.ground).toBe(false); expect(a.z).toBeLessThan(375)
    }
  })
  it('Querlage dreht in die richtige Richtung, ohne Eingabe richtet es sich auf', () => {
    const a: Air = { ...parkAir(0, 200, 0, 0), v: 100, thr: 0.6, ground: false }
    const l = run(a, { ...none, turn: 1 }, 2).a; expect(l.roll).toBeGreaterThan(0.8); expect(l.h).toBeGreaterThan(0.3)
    expect(Math.abs(run(l, none, 3).a.roll)).toBeLessThan(0.05)
  })
  it('ohne Schub reißt die Strömung ab und es sinkt', () => {
    const r = run({ ...parkAir(0, 400, 0, 0), v: 60, ground: false }, { ...none, pull: 1 }, 45); expect(r.a.y).toBeLessThan(330); expect(climbOf(r.a)).toBeLessThan(0)
  })
  it('steiler Aufprall, Haus und Wasser sind ein Absturz, sanftes Aufsetzen nicht', () => {
    expect(run({ ...parkAir(0, 60, 0, 0), v: 100, ground: false }, { ...none, pull: -1 }, 10).crash).toBe('boden')
    expect(run({ ...parkAir(0, 20, 0, 0), v: 80, thr: 0.5, ground: false }, none, 5, { ...flat, roof: (_x, z) => (z > 100 ? 40 : 0) }).crash).toBe('haus')
    const soft = stepAir({ ...parkAir(0, 0.01, 0, 0), v: 55, pitch: -0.03, ground: false }, none, PLANES.jet, dt, flat); expect(soft.landed).toBe(true); expect(soft.crash).toBeNull()
    expect(stepAir({ ...parkAir(0, 0.01, 0, 0), v: 55, pitch: -0.03, ground: false }, none, PLANES.jet, dt, { ...flat, water: () => true }).crash).toBe('wasser')
  })
  it('automatische Landung bringt jedes Flugzeug auf der Bahn zum Stehen', () => {
    const rw = { x0: 470, x1: 880, z: 1930, y: 0 }
    for (const s of Object.values(PLANES)) for (const st of [{ x: 0, z: 0, h: 1 }, { x: 900, z: 2300, h: -2 }]) {
      let a: Air = { ...parkAir(st.x, 180, st.z, st.h), v: 90, thr: 0.5, ground: false }, ap: { leg: 0 | 1 | 2 } = { leg: 0 }, crash: string | null = null, done = false
      for (let i = 0; i < 260 / dt && !done && !crash; i++) { const r = autoLand(a, s, rw, ap); ap = r.ap; done = r.done; const q = stepAir(a, r.inp, s, dt, flat); a = q.a; crash = q.crash }
      expect(crash).toBeNull(); expect(done).toBe(true)
      expect(a.x).toBeGreaterThan(rw.x0 - 15); expect(a.x).toBeLessThan(rw.x1 + 15); expect(Math.abs(a.z - rw.z)).toBeLessThan(16)
    }
  })
  it('Raumschiff prallt am Planeten ab', () => {
    let p = { x: 0, y: 0, z: -900, h: 0 }, s = newHover(), min = 1e9, bump = 0
    for (let i = 0; i < 20 / dt; i++) { const r = stepHover(p, s, { fwd: 1, turn: 0, lift: 0 }, dt, { speed: 200, climb: 100, ceil: 9999, ground: () => -9999, roof: () => 0, bodies: [{ x: 0, y: 0, z: 0, r: 260 }] }); p = r.p; s = r.s; bump = Math.max(bump, r.bump); min = Math.min(min, Math.hypot(p.x, p.y, p.z)) }
    expect(min).toBeGreaterThan(259.9); expect(bump).toBeGreaterThan(50)
  })
})
