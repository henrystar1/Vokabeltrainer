import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { fallen, faellt, kipp, tickFalls } from './falls'
import { makeWalkerModel } from './walkerMesh'
describe('Umfallen', () => {
  it('erst langsam, dann schnell, bleibt flach liegen', () => { let s = { k: 0.04, v: 1 }, t = 0, half = 0; while (s.k < 1.57 && t < 3) { s = kipp(s.k, s.v, 1 / 60); t += 1 / 60; if (!half && s.k > 0.78) half = t } expect(t).toBeGreaterThan(0.35); expect(t).toBeLessThan(1.1); expect(half).toBeGreaterThan(t * 0.5); for (let i = 0; i < 120; i++) s = kipp(s.k, s.v, 1 / 60); expect(s.k).toBeCloseTo(Math.PI / 2, 1) })
  it('fällt in Schubrichtung und liegt auf dem Boden', () => {
    const sc = new THREE.Scene(), m = makeWalkerModel(THREE, '#aa3333'); sc.add(m); let laut = 0; fallen(m, { x: 0, y: 0, z: 0, h: 0 }, 0, -1, 1); for (let i = 0; i < 200; i++) tickFalls(1 / 60, () => 0, () => laut++)
    m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); expect(laut).toBe(1); expect(b.max.y).toBeLessThan(1); expect(b.min.y).toBeGreaterThan(-0.25); expect(b.min.z).toBeLessThan(-1.2); sc.remove(m); tickFalls(1 / 60, () => 0, () => 0); expect(faellt(m)).toBe(false)
  })
})
