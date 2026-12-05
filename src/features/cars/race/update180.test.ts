import { afterEach, describe, expect, it } from 'vitest'
import editorSrc from '../../../bau/editor.ts?raw'
import { LAKE_CX, LAKE_CZ, inWater, iceSlide, isLakeFrozen, lakeFrozenFor, onIce, setLakeFrozen } from './lake'
import { newWalker, stepWalker } from './foot'

afterEach(() => setLakeFrozen(false))
describe('Update 180', () => {
  it('See friert mit Trägheit', () => {
    expect(lakeFrozenFor(0.2, false)).toBe(false); expect(lakeFrozenFor(0.4, false)).toBe(true)
    expect(lakeFrozenFor(0.2, true)).toBe(true); expect(lakeFrozenFor(0.1, true)).toBe(false)
  })
  it('zugefroren: kein Wasser mehr, Eis', () => {
    const x = LAKE_CX + 20, z = LAKE_CZ + 20
    expect(inWater(x, z)).toBe(true); expect(onIce(x, z)).toBe(false)
    setLakeFrozen(true)
    expect(isLakeFrozen()).toBe(true); expect(inWater(x, z)).toBe(false); expect(onIce(x, z)).toBe(true)
  })
  it('Auto rutscht auf Eis, auf Land nicht', () => {
    const st = { vx: 0, vz: 0 }
    setLakeFrozen(true)
    const p0 = { x: LAKE_CX + 20, z: LAKE_CZ + 20 }
    iceSlide(p0, { x: p0.x, z: p0.z + 1 }, st, 0.1) // fährt mit 10 m/s
    const q = iceSlide(p0, { x: p0.x, z: p0.z }, st, 0.1) // Gas weg: Schwung bleibt
    expect(q.z - p0.z).toBeGreaterThan(0.05)
    const land = { x: 0, z: 0 }; expect(iceSlide(land, { x: 0, z: 1 }, st, 0.1)).toEqual({ x: 0, z: 1 })
  })
  it('Fußgänger gleitet auf Eis weiter', () => {
    const x = LAKE_CX + 30, z = LAKE_CZ + 30
    const run = () => { let w = { ...newWalker(x, z, 0) }; for (let i = 0; i < 60; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false }, 1 / 60); const z1 = w.z; for (let i = 0; i < 60; i++) w = stepWalker(w, { fwd: false, back: false, left: false, right: false }, 1 / 60); return w.z - z1 }
    setLakeFrozen(true); const ice = run()
    expect(ice).toBeGreaterThan(0.5)
  })
  it('Editor: alle Türen skalieren', () => { expect(editorSrc).toMatch(/allOpenings\('tuer'/); expect(editorSrc).toMatch(/Alle Türen/) })
})
