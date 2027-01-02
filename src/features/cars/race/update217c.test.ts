import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { copyDents, dentCar, dentsOf, undent, wheelCount, wheelLoss } from './dents'
import { feelOf, slideOf, steerRate, wheelsGone } from './feel'
import { startCar, statsFor, stepCar, type Car, type Input } from './physics'
import { TRACKS, buildTrack } from './track'

const track = buildTrack(TRACKS[13]), none: Input = { gas: false, brake: false, left: false, right: false }
const run = (kind: string, inp: Partial<Input>, s: number, c0: Partial<Car> = {}) => { let c: Car = { ...startCar(track, 0), x: 5, z: -500, ...c0 }; const st = { ...statsFor(kind), feel: feelOf(kind) }; let slip = 0; for (let i = 0; i < s * 60; i++) { c = stepCar(c, { ...none, ...inp }, 1 / 60, track, st); slip = Math.max(slip, Math.abs(c.slip)) } return { c, slip } }
describe('Fahrgefühl', () => {
  it('schwere Autos lenken träger, ein Rennwagen klebt, ein Muscle-Car schiebt', () => {
    expect(steerRate(feelOf('firetruck'))).toBeLessThan(steerRate(feelOf('limousine')) * 0.6); expect(steerRate(feelOf('rennwagen'))).toBeGreaterThan(steerRate(feelOf('limousine')))
    const h = (k: string) => run(k, { left: true, gas: true }, 0.5, { v: 20 }).c.h; expect(h('firetruck')).toBeLessThan(h('kleinwagen') * 0.75)
    expect(slideOf(feelOf('muscle'), 40, true)).toBeGreaterThan(slideOf(feelOf('rennwagen'), 40, true) + 0.05); expect(slideOf(feelOf('limousine'), 8, true)).toBe(0)
    const m = run('muscle', { left: true, gas: true }, 1.2, { v: 34 }).slip, r = run('rennwagen', { left: true, gas: true }, 1.2, { v: 34 }).slip; expect(m).toBeGreaterThan(r); expect(m).toBeLessThan(0.35)
  })
  it('ohne Rad: langsamer, zieht zur kaputten Seite, bleibt aber lenkbar', () => {
    const a = run('limousine', { gas: true }, 5).c, b = run('limousine', { gas: true }, 5, { wl: 1 }).c, r = run('limousine', { gas: true }, 5, { wl: 2 }).c
    expect(b.wl).toBe(1); expect(b.v).toBeLessThan(a.v * 0.8); expect(b.v).toBeGreaterThan(5); expect(b.h).toBeGreaterThan(0.2); expect(r.h).toBeLessThan(-0.2)
    const back = run('limousine', { gas: true, right: true }, 2, { wl: 1, v: 12 }).c; expect(back.h).toBeLessThan(0); expect(wheelsGone(0)).toEqual({ top: 1, pull: 0, steer: 1 })
  })
})
describe('Dellen und Räder', () => {
  const car = () => { const g = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial()); g.add(m); return { g, m } }, geo = new THREE.BoxGeometry(1.9, 1.2, 4.5, 8, 6, 16)
  it('drückt nur rund um den Aufprall ein, andere Autos bleiben heil, Reparatur stellt alles her', () => {
    const a = car(), b = car(), p0 = Float32Array.from(geo.getAttribute('position').array); expect(dentCar(THREE, a.g, 0.4, 0.2, 2.25, 0.5)).toBe(true); expect(a.m.geometry).not.toBe(geo); expect(b.m.geometry).toBe(geo); expect(geo.getAttribute('position').array).toEqual(p0)
    const p = a.m.geometry.getAttribute('position'); let front = 0, back = 0; for (let i = 0; i < p.count; i++) { const d = Math.abs(p.getZ(i) - p0[i * 3 + 2]); if (p0[i * 3 + 2] > 1.5) front = Math.max(front, d); if (p0[i * 3 + 2] < 0) back = Math.max(back, d) } expect(front).toBeGreaterThan(0.2); expect(back).toBeLessThan(0.03)
    copyDents(THREE, a.g, b.g); expect(dentsOf(b.g)).toBe(1); undent(a.g); expect(a.m.geometry).toBe(geo); expect(dentsOf(a.g)).toBe(0); undent(b.g)
  })
  it('Räder reißen erst bei viel Schaden ab, höchstens drei', () => {
    expect(wheelLoss(40, 30, 0, 1, 1, 0)).toBe(0); expect(wheelLoss(30, 80, 0, 1, 1, 0.5)).toBe(1); expect(wheelLoss(30, 80, 0, -1, -1, 0.5)).toBe(8); expect(wheelLoss(30, 80, 1, 1, 1, 0.5)).toBe(0); expect(wheelLoss(30, 80, 7, -1, -1, 0)).toBe(0); expect(wheelCount(11)).toBe(3)
  })
})
