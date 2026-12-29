import { beforeEach, describe, expect, it } from 'vitest'
import { EXTRAS, ZEUG, extra, gibMarken, kaufe, liesZeug, nimmZeug, zeug, zeugStand } from './werkzeug'
describe('Bergladen', () => {
  beforeEach(() => { zeugStand.s = liesZeug(null) })
  it('jeder fängt mit Hammer und Meißel an und kauft dazu', () => {
    expect(zeug().id).toBe('meissel'); expect(kaufe('hacke')).toBe(false); expect(nimmZeug('diamant')).toBe(false); gibMarken(100); expect(kaufe('hacke')).toBe(true); expect(zeug().id).toBe('hacke'); expect(zeugStand.s.marken).toBe(60); expect(kaufe('hacke')).toBe(false)
    const vor = extra('rucksack'); expect(kaufe('rucksack')).toBe(true); expect(extra('rucksack')).toBeGreaterThan(vor); expect(zeugStand.s.marken).toBe(0); expect(nimmZeug('meissel')).toBe(true); expect(zeug().id).toBe('meissel')
  })
  it('Teureres ist schneller, Gespeichertes wird geprüft', () => {
    for (let i = 1; i < ZEUG.length; i++) { expect(ZEUG[i].faktor).toBeLessThan(ZEUG[i - 1].faktor); expect(ZEUG[i].preis).toBeGreaterThan(ZEUG[i - 1].preis) } expect(ZEUG[ZEUG.length - 1]).toMatchObject({ faktor: 0, zellen: 9 }); expect(ZEUG.map((z) => z.zellen)).toEqual([1, 1, 1, 1, 2, 3, 9]); for (const e of EXTRAS) expect(e.stufen[0].preis).toBe(0)
    expect(liesZeug({ besitz: ['diamant', 'x'], aktiv: 'pressluft', marken: -5, extra: { lampe: 99 } })).toEqual({ besitz: ['meissel', 'diamant'], aktiv: 'meissel', marken: 0, extra: { rucksack: 0, lampe: 2, spuer: 0, schuhe: 0 } }); expect(liesZeug('kaputt').besitz).toEqual(['meissel'])
  })
})
