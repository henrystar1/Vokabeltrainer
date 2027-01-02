import { describe, expect, it } from 'vitest'
import { feelOf } from './feel'
import { startCar, statsFor, stepCar, type Car, type Input } from './physics'
import { TRACKS, buildTrack } from './track'
import { NEU, getroffen, lahm, wirkung, zerstochen, type Zustand } from './zustand'
const track = buildTrack(TRACKS[13]), st = { ...statsFor('limousine'), feel: feelOf('limousine') }
const platt = (...i: number[]): Zustand => i.reduce((z, n) => getroffen(z, 'rad', n, 5).z, NEU)
/** Fahrer, der geradeaus (h = 0) bleiben will; liefert die größte Abweichung und den größten Driftwinkel */
const geradeaus = (kz: Zustand | undefined, v: number, lenk = true, mehr: Partial<Input> = {}) => { let c: Car = { ...startCar(track, 0), x: 5, z: -700, h: 0, v, dmg: kz ? 30 : 0, kz }, ab = 0, dr = 0; for (let i = 0; i < 360; i++) { c = stepCar(c, { gas: c.v < v, brake: false, left: lenk && c.h < -0.04, right: lenk && c.h > 0.04, ...mehr }, 1 / 60, track, st); ab = Math.max(ab, Math.abs(c.h)); dr = Math.max(dr, Math.abs(c.slip)) } return { ab, dr, v: c.v } }
describe('Platte Reifen', () => {
  it('schnell kaum zu halten, langsam beherrschbar, heile Reifen unverändert', () => {
    const heil = geradeaus(undefined, 30, false), frei = geradeaus(platt(0), 30, false), zwei = geradeaus(platt(0, 2), 30, false), hin = geradeaus(platt(0), 30), lang = geradeaus(platt(0), 6)
    expect(heil.ab).toBeLessThan(0.001); expect(frei.ab).toBeGreaterThan(0.6); expect(zwei.ab).toBeGreaterThan(frei.ab); expect(hin.ab).toBeLessThan(0.5); expect(lang.ab).toBeLessThan(0.2)
    expect(geradeaus(platt(2), 30, false, { left: true }).dr).toBeGreaterThan(geradeaus(undefined, 30, false, { left: true }).dr + 0.15)
  })
  it('ab zwei platten Reifen ist ein Streifenwagen aus dem Rennen', () => { expect(lahm(undefined)).toBe(false); expect(lahm(platt(1))).toBe(false); expect(lahm(platt(1, 2))).toBe(true); expect(lahm(zerstochen(NEU))).toBe(true); expect(lahm({ ...NEU, motor: 0.95 })).toBe(true); expect(wirkung(platt(0, 1, 2, 3)).schleu).toBe(1) })
})
