import { describe, expect, it } from 'vitest'
import { ARTEN, FESTE, PLAETZE, SHOW_ENDE, WARE, ZUENDZEIT, dazu, dichte, erlaubt, feierPhase, flammeSchritt, liesVorrat, mitternacht, neuesJahr, saison, schuesse, seitNull, silvesterNacht, zahl } from './silvester'
const B = (s: string) => Date.parse(`${s}+01:00`)
describe('Silvester', () => {
  it('kennt Mitternacht, erlaubte Tage und die lange Nacht', () => {
    expect(mitternacht(B('2026-12-29T14:00:00'))).toBe(B('2027-01-01T00:00:00')); expect(mitternacht(B('2027-01-01T02:00:00'))).toBe(B('2027-01-01T00:00:00')); expect(neuesJahr(B('2026-12-31T23:59:00'))).toBe(2027)
    expect(erlaubt(B('2026-12-30T23:59:00'))).toBe(false); expect(erlaubt(B('2026-12-31T00:01:00'))).toBe(true); expect(erlaubt(B('2027-01-01T23:59:00'))).toBe(true); expect(erlaubt(B('2027-01-02T00:01:00'))).toBe(false)
    expect(saison(B('2026-12-29T14:00:00'))).toBe(true); expect(saison(B('2027-02-01T14:00:00'))).toBe(false)
    expect(silvesterNacht(B('2026-12-31T17:00:00'))).toBe(0); expect(silvesterNacht(B('2027-01-01T00:00:00'))).toBe(1); expect(silvesterNacht(B('2027-01-01T03:00:00'))).toBe(1); expect(silvesterNacht(B('2027-01-01T08:00:00'))).toBe(0)
  })
  it('Show: am dichtesten ab Mitternacht, drei Stunden lang, für alle gleich', () => {
    const summe = (a: number, n: number) => Array.from({ length: n }, (_, i) => schuesse(a + i).length).reduce((x, y) => x + y, 0)
    expect(schuesse(-5)).toHaveLength(0); expect(schuesse(1).some((q) => q.bild === 'jahr')).toBe(true); expect(summe(0, 60)).toBeGreaterThan(180); expect(summe(9000, 600)).toBeGreaterThan(100); expect(summe(SHOW_ENDE + 5, 600)).toBe(0); expect(summe(0, 60)).toBeGreaterThan(summe(7200, 60))
    expect(schuesse(77)).toEqual(schuesse(77.6)); expect(dichte(-3600)).toBeLessThan(0.3); expect(Math.max(...PLAETZE.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(800); expect(FESTE).toHaveLength(6)
    expect(seitNull(B('2027-01-01T00:01:00'))).toBe(60); for (let s = 0; s < 400; s += 7) { const f = feierPhase(s, 2); expect(f.wer).toBeGreaterThanOrEqual(0); expect(f.wer).toBeLessThan(5) }
  })
  it('Vorrat hat Grenzen und liest nur Gültiges', () => {
    let v = {}; for (let i = 0; i < 20; i++) v = dazu(v, 'boeller', WARE.boeller.pack); expect(zahl(v)).toBe(60); expect(dazu({ kerze: 1 }, 'kerze', -1)).toEqual({}); expect(liesVorrat({ boeller: 'x', kerze: 3, bombe: 9 })).toEqual({ kerze: 3 }); expect(new Set(ARTEN).size).toBe(11)
  })
  it('Anzünden: nur mit Flamme, und wer sie einfach hält, trifft auch', () => {
    let o = { ox: 0.17, oy: -0.13, nah: 0 }; for (let i = 0; i < 300; i++) o = flammeSchritt(o, 0, 0, false, 1 / 60); expect(o.nah).toBe(0)
    let n = 0; while (o.nah < ZUENDZEIT && n < 600) { o = flammeSchritt(o, 0, 0, true, 1 / 60); n++ } expect(n / 60).toBeLessThan(3.5); expect(n / 60).toBeGreaterThan(1)
    let s = { ox: 0.17, oy: -0.13, nah: 0 }, m = 0; while (s.nah < ZUENDZEIT && m < 600) { s = flammeSchritt(s, m < 17 ? -0.01 : 0, m < 13 ? 0.01 : 0, true, 1 / 60); m++ } expect(m).toBeLessThan(n)
  })
})
