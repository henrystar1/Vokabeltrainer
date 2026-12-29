import { describe, expect, it } from 'vitest'
import { aufbau, aufbauZeiten, brennWeg, kistenPlan, schnur, zielWurf, KISTE_VOR, PACK_MAX, ARTEN, FESTE, PLAETZE, SHOW_ENDE, WARE, ZUENDZEIT, dazu, dichte, erlaubt, feierPhase, flammeSchritt, liesVorrat, mitternacht, neuesJahr, saison, schuesse, seitNull, silvesterNacht, zahl } from './silvester'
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
  it('Alles bereit: jedes Teil hängt an der Schnur und geht bald los, nichts steht ineinander', () => {
    const voll = Object.fromEntries(ARTEN.filter((a) => a !== 'erbse').map((a) => [a, WARE[a].pack * PACK_MAX]))
    for (const v of [voll, { boeller: 1 }, { rgold: 2, rbunt: 2 }, { bat49: 3, kerze: 40 }]) {
      const { stellen, tief } = aufbau(v), S = schnur(stellen), z = aufbauZeiten(stellen, 5); expect(stellen).toHaveLength(zahl(v)); expect(tief).toBeLessThan(18); expect(S.s).toHaveLength(stellen.length); for (const q of stellen) expect(Math.abs(q.u)).toBeLessThanOrEqual(3.01)
      expect(Math.min(...z)).toBeGreaterThan(2.5); expect(Math.max(...z)).toBeLessThan(20); expect(brennWeg(0, S.lang)).toBe(0); expect(brennWeg(18, S.lang)).toBeCloseTo(S.lang)
      stellen.forEach((q, i) => { let t = 0; while (brennWeg(t, S.lang) < S.s[i] - 1e-6 && t < 30) t += 0.02; expect(z[i]).toBeGreaterThan(t - 0.05); const p = S.p[S.nr[i]]; expect(Math.hypot(p[0] - q.u, p[1] - q.v)).toBeLessThan(0.33) })
      const g = stellen.filter((q) => q.i === 0); g.forEach((a, i) => g.slice(i + 1).forEach((b) => expect(Math.hypot(a.u - b.u, a.v - b.v)).toBeGreaterThan(0.2)))
    }
  })
  it('Kiste: alles darin geht los, für alle in derselben Reihenfolge', () => {
    const v = { boeller: 60, bat49: 3, rgold: 18, erbse: 120 }, a = kistenPlan(v, 9); expect(a).toEqual(kistenPlan(v, 9)); expect(a.filter((q) => q.a !== 'erbse')).toHaveLength(81); expect(a[0].t).toBeGreaterThanOrEqual(KISTE_VOR); expect(a[a.length - 1].t).toBeLessThan(28); expect(kistenPlan({}, 1)).toEqual([])
    const w = zielWurf(6, -1, 3, 12); let x = 0, y = 0, z = 0, vy = w.vy; for (let i = 0; i < 2000 && !(vy < 0 && y <= -1); i++) { const dt = 0.001; vy -= 12 * dt; x += w.vx * dt; y += vy * dt; z += w.vz * dt } expect(x).toBeCloseTo(6, 0); expect(z).toBeCloseTo(3, 0)
  })
})
