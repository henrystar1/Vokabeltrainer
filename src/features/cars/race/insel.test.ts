import { describe, expect, it } from 'vitest'
import { ANKUNFT, AUSGUCK, BEEREN, BLAETTER, FELSEN, FLOSSPLATZ, HOLZ, INSEL, LAGER, NOT0, PALMEN, SCHATZ, UEBERLEBEN, inselBoot, inselH, inselPush, inselWetter, notSchritt } from './insel'
import { inSea, inWater, waterBed } from './lake'
import { gradient, hillH } from './mountains'
import { newWalker, stepWalker } from './foot'
describe('Palmeninsel', () => {
  it('ist Land mitten im Meer und fällt ins Wasser ab', () => { expect(inSea(INSEL.x, INSEL.z)).toBe(false); expect(hillH(INSEL.x, INSEL.z)).toBeGreaterThan(1); expect(inWater(INSEL.x + 160, INSEL.z)).toBe(true); expect(waterBed(INSEL.x + 118, INSEL.z)).toBeGreaterThan(-4); expect(waterBed(INSEL.x + 200, INSEL.z)).toBeLessThan(-15); expect(inselH(0, 0)).toBe(-99) })
  it('alle Orte sind erreichbar und trocken', () => { for (const o of [LAGER, ANKUNFT, AUSGUCK, FLOSSPLATZ, ...SCHATZ, ...HOLZ, ...BEEREN, ...BLAETTER]) { expect(inWater(o.x, o.z)).toBe(false); expect(inselPush(o.x, o.z, hillH(o.x, o.z), 0.3)).toBeNull(); expect(gradient(o.x, o.z).g).toBeLessThan(0.7) } expect(HOLZ.length).toBe(16); expect(PALMEN.length).toBeGreaterThan(35); expect(FELSEN.length).toBeGreaterThan(15) })
  it('man kommt zu Fuß auf den Ausguck', () => { let w = newWalker(LAGER.x, LAGER.z, 0); for (let t = 0; t < 60; t += 1 / 30) w = stepWalker({ ...w, h: Math.atan2(AUSGUCK.x - w.x, AUSGUCK.z - w.z) }, { fwd: true, back: false, left: false, right: false, run: true }, 1 / 30); expect(Math.hypot(w.x - AUSGUCK.x, w.z - AUSGUCK.z)).toBeLessThan(4); expect(w.y).toBeGreaterThan(15) })
  it('Boote laufen am Strand auf', () => { expect(inselBoot(INSEL.x + 60, INSEL.z)).not.toBeNull(); expect(inselBoot(INSEL.x + 149, INSEL.z)).toBeNull() })
  it('ohne Trinken wird es gefährlich, wer sich kümmert, übersteht fünf Minuten', () => {
    let n = NOT0, s = 0; for (let t = 0; t < UEBERLEBEN; t++) { const q = notSchritt(n, 1, { kalt: inselWetter(t).nacht, feuer: false, dach: false, rennt: false }); n = q.n; s += q.schaden } expect(s).toBeGreaterThan(100)
    n = NOT0; s = 0; for (let t = 0; t < UEBERLEBEN; t++) { const q = notSchritt(n, 1, { kalt: inselWetter(t).nacht, feuer: t > 100 && t % 3 > 0, dach: false, rennt: false }); n = q.n; s += q.schaden; if (n.durst < 30) n = { ...n, durst: 90 }; if (n.hunger < 30) n = { ...n, hunger: 65 } } expect(s).toBe(0)
  })
})
