import { gruppen, mischen } from './kontaktListe'
import { rufNr, rufText, vomAdmin } from './ruf'
import { describe, expect, it } from 'vitest'
import { leuteAus, stadtAus } from './telefonNetz'
it('Leute aus dem Kanal: jeder einmal, ohne mich, sauberer Name', () => {
  expect(leuteAus({ ich: [{ n: 'Henry' }], b: [{ n: ' Zoe\n' }, { n: 'Zoe  K' }], c: [{ n: 5 }], d: [], e: 'x' }, 'ich')).toEqual([{ id: 'c', name: 'Spieler' }, { id: 'b', name: 'Zoe K' }])
})
it('Stadt: ein Fenster reicht, wer nicht angerufen werden will, steht nur in der Stadt-Liste', () => {
  const s = { a: [{ n: 'Ali', s: 1, a: 0 }], b: [{ n: 'Bo' }, { n: 'Bo', s: 1 }], c: [{ n: 'Cem', s: 0 }], d: [], e: 'x', f: [null] }
  expect(stadtAus(s)).toEqual(['a', 'b']); expect(leuteAus({ a: s.a, b: s.b, c: s.c }, 'ich').map((p) => p.id)).toEqual(['b', 'c'])
})
describe('Kontakte', () => {
  it('mischt Anwesende und alle anderen, sortiert und gruppiert', () => {
    const l = mischen([{ id: 'b', name: 'Ben' }, { id: 'x', name: 'Zoe', aus: true }], [{ user_id: 'b', display_name: 'Ben', last_seen_at: '2026-12-31' }, { user_id: 'a', display_name: 'Ärmel', last_seen_at: '2026-12-30' }, { user_id: 'ich', display_name: 'Ich', last_seen_at: '' }, { user_id: 'n', display_name: '7Up', last_seen_at: '2026-12-30' }], ['b'], 'ich')
    expect(l.map((k) => k.name)).toEqual(['7Up', 'Ärmel', 'Ben', 'Zoe']); expect(l.find((k) => k.id === 'b')).toMatchObject({ da: true, stadt: true }); expect(l.find((k) => k.id === 'a')).toMatchObject({ da: false }); expect(gruppen(l).map(([b]) => b)).toEqual(['A', 'B', 'Z', '#'])
  })
  it('unterscheidet Anrufe vom Admin und von anderen', () => { expect(rufNr('📞 Anruf (Anruf 123456)')).toBe('123456'); expect(vomAdmin('📞 Anruf (Anruf 123456)')).toBe(false); expect(vomAdmin(rufText(2, '123456'))).toBe(true) })
})
