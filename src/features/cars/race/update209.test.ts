import { afterEach, describe, expect, it } from 'vitest'
import { NU, NV, blockCars, carPush, carTop, setSolidCars, topOf, type SolidCar } from './carSolid'
import { newWalker, stepWalker } from './foot'
import { Recorder, pickCast, type Actor } from './replay'

/** Kasten als Dreiecke von oben */
const lid = (x0: number, x1: number, z0: number, z1: number, y: number) => [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1]
const top = topOf([...lid(-1, 1, -2.3, 2.3, 0.85), ...lid(-0.8, 0.8, -1.4, 0.6, 1.4)], 1, 2.3)
// freie Fahrbahn neben einer Kreuzung
const car = (h = 0): SolidCar => ({ x: 6, y: 0, z: 40, h, hw: 1, hl: 2.3, top }), still = { fwd: false, back: false, left: false, right: false }
afterEach(() => setSolidCars([], false))
describe('Update 209', () => {
  it('Raster: Haube niedrig, Dach hoch', () => { expect(top).toHaveLength(NU * NV); expect(top[(NV - 2) * NU + 4]).toBeCloseTo(0.85); expect(top[Math.floor(NV * 0.4) * NU + 4]).toBeCloseTo(1.4) })
  it('man läuft nicht durch ein stehendes Auto, egal wie es steht', () => {
    for (const h of [0, 0.7, Math.PI / 2]) { setSolidCars([car(h)], true); let w = newWalker(10, 40, -Math.PI / 2, 0); for (let i = 0; i < 90; i++) { w = stepWalker(w, { ...still, fwd: true }, 1 / 60); const dx = w.x - 6, dz = w.z - 40; expect(Math.abs(Math.cos(h) * dx - Math.sin(h) * dz) < 0.95 && Math.abs(Math.sin(h) * dx + Math.cos(h) * dz) < 2.25).toBe(false); expect(w.y).toBeLessThan(0.1) } }
  })
  it('man kann draufspringen und oben stehen; fährt das Auto weg, fällt man', () => {
    setSolidCars([car()], true); let w = newWalker(8, 40, -Math.PI / 2, 0); w = stepWalker(w, { ...still, fwd: true, jump: true }, 1 / 60); for (let i = 0; i < 24; i++) w = stepWalker(w, { ...still, fwd: true }, 1 / 60); for (let i = 0; i < 40; i++) w = stepWalker(w, still, 1 / 60)
    expect(w.y).toBeCloseTo(1.4, 1); setSolidCars([], true); for (let i = 0; i < 60; i++) w = stepWalker(w, still, 1 / 60); expect(w.y).toBeLessThan(0.1)
  })
  it('für andere Figuren sind Autos nicht im Weg', () => { setSolidCars([car()], true); expect(carPush(6, 40, 0)).not.toBeNull(); blockCars(false); expect(carPush(6, 40, 0)).toBeNull(); expect(carTop(6, 40, 0)).toBe(-Infinity); expect(carTop(6, 40, 1.4)).toBeCloseTo(1.4) })
  it('Wiederholung: Schütze immer dabei, sonst nur die Nächsten', () => {
    const a = (id: string, k: Actor['k'], x: number): Actor => ({ id, k, kind: '', color: '', x, y: 0, z: 0, h: 0, v: 0 }), l = [a('h', 'heli', 60), ...Array.from({ length: 8 }, (_, i) => a(`c${i}`, 'cop', 20 - i)), ...Array.from({ length: 5 }, (_, i) => a(`a${i}`, 'auto', 10 + i))]
    expect(pickCast(l, { x: 0, z: 0 }, 'h').map((q) => q.id)).toEqual(['h', 'c7', 'c6', 'c5', 'a0', 'a1'])
    const r = new Recorder(); for (let i = 0; i < 160; i++) r.tick(i * 0.05, () => ({ me: { x: 0, y: 0, z: 0, h: 0, v: 0, foot: false, ph: 0, gun: '' }, acts: [] })); r.shot({ by: 'h', sniper: true, x: 0, y: 9, z: 0, tx: 0, ty: 0, tz: 0, t: 4, hit: true }); expect(r.tape()!.sniper()?.by).toBe('h')
  })
})
