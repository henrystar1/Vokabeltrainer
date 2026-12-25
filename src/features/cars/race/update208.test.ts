import { describe, expect, it } from 'vitest'
import { duckUnder } from './chaseCam'
import { SWAT_GUN, easeLift, easeShake, gunAim, gunDir, gunPivot, pickTarget } from './swatGun'
import { stepAim } from './tankCtl'

describe('Update 208', () => {
  it('SWAT-Geschütz zielt rundum und trifft genau den Zielpunkt', () => {
    for (const h of [0, 1.2, -2.6]) for (const t of [{ x: 40, y: 1, z: 5 }, { x: -30, y: 0.5, z: -44 }, { x: 8, y: 40, z: 30 }]) {
      const c = { x: 5, y: 0, z: -3, h }, a = gunAim(c, t), o = gunPivot(c), d = gunDir(h, a), l = Math.hypot(t.x - o.x, t.y - o.y, t.z - o.z)
      expect(o.x + d.x * l).toBeCloseTo(t.x, 5); expect(o.y + d.y * l).toBeCloseTo(t.y, 5); expect(o.z + d.z * l).toBeCloseTo(t.z, 5)
    }
    let a = { y: 0, p: 0 }; for (let i = 0; i < 60; i++) a = stepAim(a, 3, 0.9, 1 / 60, SWAT_GUN.rate, SWAT_GUN); expect(a.y).toBeCloseTo(3, 3); expect(a.p).toBeCloseTo(0.9, 3)
    let b = { y: 0, p: 0 }; for (let i = 0; i < 60; i++) b = stepAim(b, 0, 0.9, 1 / 60); expect(b.p).toBeLessThanOrEqual(0.34)
  })
  it('Zielhilfe nimmt das vorderste Ziel in der Bildmitte und nie das eigene Auto', () => {
    const o = { x: 0, y: 4, z: -10 }, d = { x: 0, y: 0, z: 1 }, l = [{ x: 0, y: 3, z: 0, r: 2 }, { x: 0.5, y: 4, z: 60, r: 2 }, { x: 0, y: 4, z: 90, r: 2 }, { x: 20, y: 4, z: 40, r: 2 }]
    expect(pickTarget(o, d, l, 12, 200)?.z).toBe(60); expect(pickTarget(o, d, l, 12, 50)).toBeNull()
  })
  it('Kamera: vor Brücken sanft hinunter, Wellen ohne Sprung, Wackeln nur bei Aufprall', () => {
    expect(duckUnder(-3, 6)).toBeCloseTo(4.4); expect(duckUnder(40, 6)).toBe(99); expect(duckUnder(0, 2)).toBe(99); for (let g = 0; g < 38; g += 0.6) expect(duckUnder(g + 0.6, 6) - duckUnder(g, 6)).toBeLessThan(0.16)
    let y = 0; for (let i = 0; i < 60; i++) y = easeLift(y, 1.3, 1 / 60); expect(y).toBeCloseTo(1.3, 3); expect(easeShake(0, 0, 0.016)).toBe(0); expect(easeShake(0, 0.05, 0.016)).toBe(0); expect(easeShake(0, 0.8, 0.016)).toBe(0.8); expect(easeShake(0.8, 0, 0.5)).toBeLessThan(0.02)
  })
})
