import { describe, expect, it } from 'vitest'
import { kStand, kellerFest, kellerSchuss, KELLER } from '../cars/race/keller'
import { staub, teile } from '../cars/race/KernSchau'
import { lies } from './fern'
import { Gezeigt, MARKE, istZuschau } from './zuschauen'

const fp = Array(32).fill('ab').join(':')
describe('Zuschauen', () => {
  it('erkennt nur vollständige Ausweise', () => { const t = `Der Admin schaut dir gerade in der Stadt zu. [zs:vz${'a'.repeat(24)}:${fp}:${'b'.repeat(24)}]`; expect(istZuschau(t)).toBe(true); expect(MARKE.exec(t)?.[2]).toBe(fp); expect(istZuschau('Hallo')).toBe(false); expect(istZuschau('[zs:x:y:z]')).toBe(false) })
  it('ohne Nachricht aus der Datenbank zeigt das Gerät nichts', async () => { let n = 0; const g = new Gezeigt(async () => { n++; return [{ id: '1', body: 'Hallo', created_at: '2026-01-01' }] as never }, async () => undefined); await g.ruf(() => null); await g.ruf(() => null); expect(g.an).toBe(false); expect(n).toBeLessThanOrEqual(1) })
})
describe('Kern-Bunker', () => {
  it('Schüsse fliegen durch den Gang bis zur geschlossenen Tresortür', () => {
    const y = KELLER.y + 1.4; kStand.tresor = 0; expect(kellerFest(KELLER.x, y, 160)).toBe(false); expect(kellerFest(KELLER.x + 3, y, 160)).toBe(true)
    const t = kellerSchuss(KELLER.x, y, 150, KELLER.x, y, 200); expect(150 + t * 50).toBeCloseTo(KELLER.t, 0); kStand.tresor = 1; expect(kellerSchuss(KELLER.x, y, 150, KELLER.x, y, 185)).toBe(1); kStand.tresor = 0
  })
  it('Staub kommt nach dem Putzen langsam wieder', () => { expect(staub(0, 5)).toBe(1); expect(staub(1000, 1000)).toBe(0); expect(staub(1000, 1000 + 5_400_000)).toBeCloseTo(0.5); expect(teile([0, 0, 0, 1, 0, 0, 0, 1, 0], 4)).toHaveLength(16 * 9) })
})
describe('Eingreifen', () => {
  it('nimmt nur bekannte Eingaben an und sperrt Handy und Chat', () => {
    expect(lies({ e: [['k', 1, 'w', 'KeyW'], ['k', 1, 'Tab', 'Tab'], ['k', 1, 't', 'KeyT'], ['m', 9999, -3], ['b', 1, 1], ['b', 1, 0], ['p', 'd', 10, 20, 0], ['p', 'x', 1, 1, 0], ['js', 'alert(1)'], 5] })).toEqual([['k', 1, 'w', 'KeyW'], ['m', 400, -3], ['b', 1, 0], ['p', 'd', 10, 20, 0]])
    expect(lies(null)).toEqual([]); expect(lies({ i: 1 })).toEqual([]); expect(lies({ e: Array(500).fill(['w', 1]) })).toHaveLength(60)
  })
})
