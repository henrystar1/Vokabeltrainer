import { afterEach, describe, expect, it } from 'vitest'
import { FEST, LADENTUER, PLAETZE_H, TORE, TUER, TUNE_H, WERK, ZU, darfRein, einlassLesen, hofRaum, standLesen, type HofStand } from './autohof'
import { customPush, setStatisch } from './customData'
import { HALT_BESITZER, NO_UP, UP_PARTS, schadenAnteil } from '../tuning'
afterEach(() => setStatisch([]))
const S = (d?: HofStand['d']): HofStand => ({ u: 'chef', n: 'Ben', c: [], d })
describe('Einlass am Autohaus', () => {
  it('Besitzer und Admin immer, andere je nach Auswahl', () => {
    for (const m of ['alle', 'liste', 'zu'] as const) { const s = S({ m, l: [{ i: 'a', n: 'A' }] }); expect(darfRein(s, 'chef', false)).toBe(true); expect(darfRein(s, 'x', true)).toBe(true); expect(darfRein(s, 'a', false)).toBe(m !== 'zu'); expect(darfRein(s, 'x', false)).toBe(m === 'alle') }
    expect(darfRein(S(), 'x', false)).toBe(true); expect(darfRein({ u: '', n: '', c: [], d: { m: 'zu', l: [] } }, 'x', false)).toBe(true)
  })
  it('fremde Angaben werden geprüft', () => {
    expect(einlassLesen({ m: 'quatsch' })).toBeUndefined(); expect(einlassLesen(null)).toBeUndefined()
    expect(einlassLesen({ m: 'liste', l: [{ i: 'a', n: '  A  B ' }, { n: 'ohne' }, null] })).toEqual({ m: 'liste', l: [{ i: 'a', n: 'A B' }] })
    expect(standLesen({ u: 'x', n: 'B', c: [], d: { m: 'zu' } })?.d).toEqual({ m: 'zu', l: [] })
  })
  it('geschlossen kommt niemand durch Tür, Tore und Ladentür', () => {
    setStatisch([...FEST, ...ZU]); for (const [p, q] of [[TUER.z0, TUER.z1], ...TORE]) expect(customPush(WERK.x0, (p + q) / 2, 0.1, 0.35)).not.toBeNull()
    expect(customPush((LADENTUER[0] + LADENTUER[1]) / 2, 131, 0.1, 0.35)).not.toBeNull()
  })
})
describe('Tuner-Box und Haltbarkeit', () => {
  it('liegt frei in der Halle hinter dem ersten Tor', () => {
    setStatisch([...FEST]); expect(hofRaum(TUNE_H.x, 0.1, TUNE_H.z)).toBeTruthy(); for (let x = WERK.x0 - 3; x <= TUNE_H.x; x += 0.5) expect(customPush(x, TUNE_H.z, 0.1, 1.1), `${x}`).toBeNull()
    for (let a = 0; a < 6.28; a += 0.4) expect(customPush(TUNE_H.x + Math.cos(a) * 1.9, TUNE_H.z + Math.sin(a) * 1.9, 0.1, 0.6)).toBeNull()
    for (const p of PLAETZE_H) if (!p.y) expect(Math.hypot(p.x - TUNE_H.x, p.z - TUNE_H.z)).toBeGreaterThan(5)
  })
  it('jede Stufe und der Besitz senken den Schaden', () => {
    expect(UP_PARTS).toContain('panzer'); expect(schadenAnteil(undefined, false)).toBe(1); let v = 1
    for (let i = 1; i <= 5; i++) { const n = schadenAnteil({ ...NO_UP, panzer: i }, false); expect(n).toBeLessThan(v); v = n }
    expect(v).toBeCloseTo(1 / 1.75); expect(schadenAnteil({ ...NO_UP, panzer: 5 }, true)).toBeCloseTo(1 / (1.75 * HALT_BESITZER))
  })
})
