import { describe, expect, it } from 'vitest'
import type { PoolVocab } from '../../types'
import { buildIndexes, makeQuestion } from '../learning/questions'
import { BOSSES, comboText, hitPower, optionsFor, starsFor } from './boss'

const pool: PoolVocab[] = [['Haus', 'house'], ['Baum', 'tree'], ['Hund', 'dog'], ['Katze', 'cat'], ['Heim', 'house']].map((x, i) => ({ vocabulary_id: `v${i}`, book_id: 'b', german: x[0], german_alts: [], translations: [x[1]], level: 1 }))
describe('Boss-Kampf', () => {
  it('Auswahl enthält genau eine richtige Antwort und keine Doppelten', () => {
    const idx = buildIndexes(pool)
    for (let n = 0; n < 40; n++) for (const d of ['forward', 'backward'] as const) { const q = makeQuestion(pool[0], d, idx), o = optionsFor(q, pool)!; expect(new Set(o).size).toBe(o.length); expect(o.filter((x) => q.accepted.includes(x))).toHaveLength(1); expect(o.length).toBeGreaterThanOrEqual(3) }
    expect(optionsFor(makeQuestion(pool[0], 'forward', idx), [pool[0]])).toBeNull()
  })
  it('Serie macht stärker, Sterne nach Trefferquote', () => { expect(hitPower(5)).toBeGreaterThan(hitPower(1)); expect(hitPower(50)).toBe(hitPower(9)); expect(comboText(1)).toBe(''); expect([starsFor(10, 10), starsFor(8, 10), starsFor(2, 10), starsFor(0, 0)]).toEqual([3, 2, 1, 1]); expect(new Set(BOSSES.map((b) => b.kind)).size).toBe(BOSSES.length) })
})
