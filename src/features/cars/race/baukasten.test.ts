import { afterEach, describe, expect, it } from 'vitest'
import { BK, bkAlle, bkHindernis, bkOhne, bkPfad, bkUmbau, bkBelegt, bkDazu, bkHaelt, bkLeer, bkLies, bkLose, bkMax, bkPack, bkPlan, bkPush, bkStrahl, bkTop, bkWeg, type BkForm, type BkPlan, type BkTeil } from './baukasten'
import { groundAt, newWalker, stepWalker, type Walker } from './foot'
import { shotHit } from './shoot'
import { startCar, statsFor, stepCar, type Car } from './physics'
import { TRACKS, buildTrack } from './track'
let n = 0
const setz = (p: BkPlan, g = false): BkTeil => { const q: BkTeil = { ...p, id: `t-${++n}`, u: 'a', hp: BK.HP, g }; bkDazu(q); return q }
const teil = (t: BkForm, i: number, j: number, y: number, r = 0, g = true) => setz({ t, i, j, y, r }, g)
const lauf = (w: Walker, h: number, s: number): Walker => { for (let t = 0; t < s; t += 1 / 60) w = stepWalker({ ...w, h }, { fwd: true, back: false, left: false, right: false, run: false, jump: false } as never, 1 / 60); return w }
afterEach(() => bkLeer())
/** ebener Streifen neben der Villa */
const X = -1187.5, Z = 81, I = Math.floor(X / 5), J = Math.floor(Z / 5), G = groundAt(X, Z, 5)
describe('Baumodus', () => {
  it('Schräge hinauf auf eine Platte, Wände halten auf, unter der Platte kann man gehen', () => {
    teil(1, I, J + 1, G); teil(0, I, J + 2, G + 3); teil(2, I, J + 2, G + 3, 0)
    const w = lauf(newWalker(I * 5 + 2.5, J * 5 + 2, 0), 0, 6)
    expect(w.y).toBeCloseTo(G + 3 + BK.D, 1); expect(w.z).toBeGreaterThan((J + 2) * 5 + 3); expect(w.z).toBeLessThan((J + 3) * 5)
    const u = lauf(newWalker(I * 5 + 2.5, (J + 5) * 5, Math.PI), Math.PI, 3.2); expect(u.y).toBeLessThan(G + 0.5); expect(u.z).toBeLessThan((J + 2) * 5 + 3)
  })
  it('Kugeln bleiben in Wand, Platte und Schräge stecken', () => {
    teil(2, I, J, G); const h = shotHit(X, G + 1.4, Z, X, G + 1.4, Z + 40); expect(h.t).toBeCloseTo((J + 1) * 5 - BK.T - Z, 1)
    teil(1, I, J + 4, G); expect(bkStrahl(X, G + 1.5, (J + 7) * 5, X, G + 1.5, (J + 3) * 5)!.p.t).toBe(1); expect(bkStrahl(X, G + 9, Z, X, G + 8, Z)).toBeNull()
  })
  it('Autos fahren die Schräge hinauf und prallen an Wänden ab', () => {
    const t = buildTrack(TRACKS.find((t) => t.mode === 'city')!), st = statsFor('kleinwagen'); expect(bkPush(X, (J + 1) * 5 - 0.2, G)).toBeNull(); teil(1, I, J, G); expect(bkTop(X, J * 5 + 4.9, G + 2, 1.4)).toBeGreaterThan(G + 2.9)
    let c: Car = { ...startCar(t, 0), x: X, z: J * 5 - 8, h: 0, v: 14, y: G }, top = 0
    for (let k = 0; k < 90; k++) { c = stepCar(c, { left: false, right: false, gas: true, brake: false, fly: false } as never, 1 / 60, t, st); top = Math.max(top, c.y ?? 0) }
    expect(top).toBeGreaterThan(G + 2)
    bkLeer(); teil(2, I, J, G); c = { ...startCar(t, 0), x: X, z: J * 5 - 8, h: 0, v: 10, y: G }; for (let k = 0; k < 120; k++) c = stepCar(c, { left: false, right: false, gas: true, brake: false, fly: false } as never, 1 / 60, t, st); expect(c.z).toBeLessThan((J + 1) * 5)
  })
  it('Vorschau rastet ein: Schräge an Schräge, Wand auf Wand, Decke beim Blick nach oben', () => {
    const w = { x: X, y: G, z: Z, h: 0, hoch: 0 }, a = bkPlan(w, 1); expect([a.i, a.j, a.y]).toEqual([I, J + 1, G]); setz(a, true); const b = bkPlan(w, 1); expect([b.j, b.y]).toEqual([J + 2, G + 3])
    const c = bkPlan(w, 2); setz(c, true); expect(bkPlan(w, 2).y).toBe(G + 3); expect(bkPlan({ ...w, hoch: 0.6 }, 0)).toMatchObject({ i: I, j: J, y: G + 3 }); expect(bkPlan({ ...w, h: Math.PI / 2 }, 2)).toMatchObject({ r: 1, i: I }); expect(bkPlan({ ...w, h: -Math.PI / 2 }, 2)).toMatchObject({ r: 1, i: I - 1 }); expect(bkBelegt(c)).toBe(true)
  })
  it('ohne Halt geht nichts, und was den Halt verliert, fällt', () => {
    const a = teil(2, I, J, G), b = setz({ t: 0, i: I, j: J, y: G + 3, r: 0 }), c = setz({ t: 0, i: I, j: J + 1, y: G + 3, r: 0 }); expect(bkHaelt(b) && bkHaelt(c)).toBe(true); expect(bkHaelt({ ...c, id: 'x', i: I + 9 })).toBe(false); expect(bkLose()).toEqual([])
    bkWeg(a.id); expect(bkLose().sort()).toEqual([b.id, c.id].sort())
  })
  it('genau auf der Kante unter einer Schräge stürzt nichts ab', () => {
    for (let r = 0; r < 4; r++) { bkLeer(); teil(1, I, J, G, r); for (const x of [I * 5, I * 5 + 1.3, I * 5 + 2.5, I * 5 + 5]) for (const z of [J * 5, J * 5 + 1.3, J * 5 + 2.5, J * 5 + 5]) for (const y of [G, G + 1, G + 2]) expect(() => bkPush(x, z, y)).not.toThrow() }
  })
  it('Limits und Nachrichten', () => {
    expect([bkMax({ admin: false, pro: false, plus: false }), bkMax({ admin: false, pro: false, plus: true }), bkMax({ admin: false, pro: true, plus: true }), bkMax({ admin: true, pro: false, plus: false })]).toEqual([20, 50, 100, 250])
    const p = teil(1, 3, -4, 2.125, 2); expect(bkLies(JSON.parse(JSON.stringify(bkPack(p))), 'a')).toEqual(p); expect(bkLies(['x', 9, 0, 0, 0, 0, 0], 'a')).toBeNull(); expect(bkLies(['abc', 0, 0, 0, NaN, 0, 0], 'a')).toBeNull(); expect(bkLies('nix', 'a')).toBeNull()
  })
  it('Tür lässt durch, Fenster und Schießscharte nur Kugeln', () => {
    const w = teil(2, I, J, G), vor = () => lauf(newWalker(I * 5 + 2.5, J * 5 + 2, 0), 0, 3).z; expect(vor()).toBeLessThan((J + 1) * 5); const schuss = (y: number) => bkStrahl(I * 5 + 2.5, G + y, J * 5, I * 5 + 2.5, G + y, J * 5 + 9) === null
    bkUmbau(w.id, 1); expect(schuss(1.5)).toBe(true); expect(schuss(0.5)).toBe(false); expect(vor()).toBeLessThan((J + 1) * 5); bkUmbau(w.id, 3); expect(schuss(1.45)).toBe(true); expect(schuss(1.9)).toBe(false)
    bkUmbau(w.id, 2); expect(schuss(1.5)).toBe(true); expect(vor()).toBeGreaterThan((J + 1) * 5 + 2); expect(bkLies(bkPack(w), 'a')).toMatchObject({ o: 2 })
  })
  it('Polizei findet den Weg die Schrägen hinauf, sonst sucht sie sich ein Ziel', () => {
    teil(1, I, J + 1, G); const o = teil(0, I, J + 2, G + 3), b = (x: number, z: number, y: number) => bkOhne(() => groundAt(x, z, y)), zu = { x: X, z: (J + 2) * 5 + 2, y: G + 3 + BK.D }
    let w = newWalker(I * 5 + 4, J * 5 - 3, 0); for (let k = 0; k < 600 && Math.hypot(w.x - zu.x, w.z - zu.z) > 1; k++) { const n = bkPfad(w, zu, b)!; expect(n).not.toBeNull(); w = stepWalker({ ...w, h: Math.atan2(n.x - w.x, n.z - w.z) }, { fwd: true, back: false, left: false, right: false } as never, 1 / 30) } expect(w.y).toBeCloseTo(zu.y, 1)
    bkWeg([...bkAlle()].find((p) => p.t === 1)!.id); expect(bkPfad(newWalker(X, J * 5 - 3, 0), zu, b)).toBeNull(); expect(bkHindernis({ x: X, z: J * 5 - 3, y: G }, zu)).toBe(o)
  })
})
