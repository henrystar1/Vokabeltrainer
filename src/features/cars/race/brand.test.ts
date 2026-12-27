import { describe, expect, it } from 'vitest'
import { OEL_CHANCE, glut, lachen, makeBrand } from './brand'
import * as THREE from 'three'

describe('Update 219: brennendes Öl', () => {
  it('kommt manchmal, für alle gleich, und bleibt beim Wrack', () => {
    let n = 0; for (let s = 1; s <= 600; s++) { const l = lachen(10, 20, s * 7919); expect(lachen(10, 20, s * 7919)).toEqual(l); if (l.length) n++; for (const q of l) expect(Math.hypot(q.x - 10, q.z - 20)).toBeLessThan(20) }
    expect(Math.abs(n / 600 - OEL_CHANCE)).toBeLessThan(0.08)
  })
  it('das Feuer wandert die Spur entlang und geht wieder aus', () => {
    const l = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => lachen(0, 0, s * 7919)).find((q) => q.length > 2)!
    expect(glut(l[0], 1.5)).toBeGreaterThan(0.5); expect(glut(l[2], 1.5)).toBe(0); expect(glut(l[2], l[2].start + 3)).toBeGreaterThan(0.9); for (const q of l) expect(glut(q, 40)).toBe(0)
  })
  it('brennt nur, wer im Feuer steht; ein Sprung hilft', () => {
    const b = makeBrand(THREE, new THREE.Scene()), cam = new THREE.PerspectiveCamera(); let s = 1; while (!b.oel(0, 0, 0, s++ * 7919)) { /* bis Öl ausläuft */ }
    for (let i = 0; i < 120; i++) b.tick(1 / 60, cam, () => undefined)
    const q = b.liste()[0]; expect(b.drin(q.x, 0, q.z)).toBeGreaterThan(0.8); expect(b.drin(q.x, 1.3, q.z)).toBe(0); expect(b.drin(q.x + 30, 0, q.z)).toBe(0); expect(b.nah(q.x, q.z)).toBe(0)
    for (let i = 0; i < 60 * 60; i++) b.tick(1 / 60, cam, () => undefined); expect(b.an()).toBe(false); b.dispose()
  })
})
