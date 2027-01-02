import { describe, expect, it } from 'vitest'
import { autoTreffer, mensch, KOERPER } from './treffer'
import { RADNAME } from './zustand'
const A = { x: 10, y: 0, z: 5, h: 0, len: 4.5, wid: 1.9, hoch: 1.45 }
const auf = (von: [number, number, number], nach: [number, number, number], fahrer = true, c = A) => { const d = [nach[0] - von[0], nach[1] - von[1], nach[2] - von[2]], l = Math.hypot(...d); return autoTreffer({ x: c.x + von[0], y: von[1], z: c.z + von[2] }, { x: d[0] / l, y: d[1] / l, z: d[2] / l }, c, fahrer) }
describe('Treffer am Auto', () => {
  it('jedes Rad einzeln', () => { [[1, 1.35], [-1, 1.35], [1, -1.35], [-1, -1.35]].forEach(([s, z], i) => { const r = auf([s * 20, 1.4, z], [s * 0.95, 0.36, z]); expect(r?.ort, RADNAME[i]).toBe('rad'); expect(r?.rad).toBe(i) }) })
  it('durch die Scheibe trifft man den Fahrer, ohne Fahrer nur das Auto', () => {
    expect(auf([20, 1.3, -0.13], [0.38, 1.12, -0.13])).toMatchObject({ ort: 'kopf', glas: true }); expect(auf([0.38, 1.3, 20], [0.38, 1.12, -0.13])?.ort).toBe('kopf'); expect(auf([20, 1.3, -0.13], [0.38, 1.12, -0.13], false)?.ort).toBe('blech')
  })
  it('Motor und Kofferraum schützen den Fahrer', () => { expect(auf([0.38, 0.7, 20], [0.38, 0.7, 0])?.ort).toBe('motor'); expect(auf([0.38, 0.7, -20], [0.38, 0.7, 0])?.ort).toBe('blech'); expect(auf([20, 0.75, -0.05], [0.38, 0.7, -0.05])?.ort).toBe('koerper') })
  it('Tank hinten an der Seite, Dach nur Blech, vorbei ist vorbei', () => { expect(auf([20, 0.8, -1.9], [0.95, 0.6, -1.75])).toMatchObject({ ort: expect.stringMatching(/tank|rad/) }); expect(auf([20, 0.62, -1.9], [0.95, 0.62, -1.9], false)?.ort).toMatch(/tank/); expect(auf([20, 3, 0], [0, 3, 0])).toBeNull() })
  it('gedreht gilt dasselbe', () => { const c = { ...A, h: Math.PI / 2 }, r = autoTreffer({ x: c.x + 20, y: 0.7, z: c.z }, { x: -1, y: 0, z: 0 }, c, true); expect(r?.ort).toBe('motor') })
})
describe('Treffer am Menschen', () => {
  const f = (y: number, e = 0) => mensch({ x: -30, y, z: e }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })?.ort
  it('Kopf, Rumpf, Arm, Bein', () => { expect(f(1.66)).toBe('kopf'); expect(f(1.2)).toBe('rumpf'); expect(f(1.2, 0.35)).toBe('arm'); expect(f(0.4)).toBe('bein'); expect(f(1.2, 0.8)).toBeUndefined(); expect(KOERPER.kopf.k).toBeGreaterThan(KOERPER.bein.k * 4) })
})
