import { expect, it } from 'vitest'
import { fallSchaden, groundAt, newWalker, stepWalker, type Walker } from './foot'
const X = -1187.5, Z = 81, G = groundAt(X, Z, 5), I = { fwd: false, back: false, left: false, right: false }
const fall = (h: number): number => { let w: Walker = { ...newWalker(X, Z, 0), y: G + h }, d = 0; for (let i = 0; i < 400; i++) { w = stepWalker(w, I, 1 / 60); d += fallSchaden(w.auf ?? 0) } expect(w.y).toBeCloseTo(G, 1); return d }
it('Fallschaden: Springen und kleine Höhen tun nichts, 10 m tun weh, 20 m sind tödlich', () => {
  expect(fall(1)).toBe(0); expect(fall(3.6)).toBe(0); expect(fall(6)).toBeGreaterThan(8); expect(fall(6)).toBeLessThan(35); expect(fall(10)).toBeGreaterThan(35); expect(fall(10)).toBeLessThan(75); expect(fall(22)).toBeGreaterThanOrEqual(100)
  let w = newWalker(X, Z, G), d = 0; w = { ...w, y: G }; for (let i = 0; i < 90; i++) { w = stepWalker(w, { ...I, jump: i === 2 }, 1 / 60); d += fallSchaden(w.auf ?? 0) } expect(d).toBe(0)
})
it('Geduckt geht man langsamer, Springen richtet auf', () => {
  const lauf = (duck: boolean) => { let w = { ...newWalker(X, Z, 0), y: G }; for (let i = 0; i < 60; i++) w = stepWalker(w, { ...I, fwd: true, run: true, duck }, 1 / 60); return w }
  const a = lauf(false), b = lauf(true); expect(b.du).toBe(true); expect(a.du).toBe(false); expect(b.z - Z).toBeLessThan((a.z - Z) * 0.5); expect(stepWalker(b, { ...I, duck: true, jump: true }, 1 / 60).du).toBe(false)
})
