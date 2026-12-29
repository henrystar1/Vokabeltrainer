import { afterEach, describe, expect, it } from 'vitest'
import { bkDazu, bkLeer, bkStrahl, type BkTeil } from './baukasten'
import { flugbahn, ort, platzUm, splitter, type P3, type Prall } from './raketenBahn'
const prall: Prall = (a, b) => bkStrahl(...a, ...b)?.n ?? null, frei = (a: P3, b: P3) => !bkStrahl(...a, ...b)
const T = (id: string, t: 0 | 1 | 2, i: number, j: number, y: number, r = 0): BkTeil => ({ id, u: 'x', t, i, j, y, r, g: true, hp: 120 }) as unknown as BkTeil
/** geschlossener Raum 5 × 5 × 3 m */
const raum = () => { for (const p of [T('d', 0, 0, 0, 3), T('a', 2, 0, 0, 0, 0), T('b', 2, 0, -1, 0, 0), T('c', 2, 0, 0, 0, 1), T('e', 2, -1, 0, 0, 1)]) bkDazu(p) }
afterEach(() => bkLeer())
describe('Raketen', () => {
  it('fliegen im Freien gerade hoch', () => { const b = flugbahn([2.5, 0.8, 2.5], [1, 42, 0], 1.75, prall); expect(b.prall).toBe(0); expect(b.p[b.p.length - 1][1]).toBeGreaterThan(45); expect(ort(b, 0)).toEqual([2.5, 0.8, 2.5]) })
  it('kommen durch gebaute Decken und Wände nicht durch und explodieren drinnen', () => {
    raum(); for (let k = 0; k < 60; k++) { const w = k * 0.7, b = flugbahn([2.5, 0.8, 2.5], [Math.sin(w) * (k % 5) * 7, 42 - (k % 4) * 9, Math.cos(w) * (k % 5) * 7], 1.75, (a, c) => (c[1] < 0.02 ? [0, 1, 0] : prall(a, c))); expect(b.prall).toBeGreaterThan(0); expect(b.dauer).toBeLessThan(1); for (const [x, y, z] of b.p) { expect(y).toBeLessThan(3.05); expect(y).toBeGreaterThan(-0.05); expect(x).toBeGreaterThan(-0.05); expect(x).toBeLessThan(5.05); expect(z).toBeGreaterThan(-0.05); expect(z).toBeLessThan(5.05) } }
    expect(platzUm([2.5, 1.5, 2.5], 24, frei)).toBeLessThan(3.6)
  })
  it('Schaden wird mit der Entfernung kleiner', () => { expect(splitter(40, 0, 5)).toBe(40); expect(splitter(40, 4.9, 5)).toBeGreaterThan(8); expect(splitter(40, 5, 5)).toBe(0) })
})
