import { expect, it } from 'vitest'
import { leuteAus, stadtAus } from './telefonNetz'
it('Leute aus dem Kanal: jeder einmal, ohne mich, sauberer Name', () => {
  expect(leuteAus({ ich: [{ n: 'Henry' }], b: [{ n: ' Zoe\n' }, { n: 'Zoe  K' }], c: [{ n: 5 }], d: [], e: 'x' }, 'ich')).toEqual([{ id: 'c', name: 'Spieler' }, { id: 'b', name: 'Zoe K' }])
})
it('Stadt: ein Fenster reicht, wer nicht angerufen werden will, steht nur in der Stadt-Liste', () => {
  const s = { a: [{ n: 'Ali', s: 1, a: 0 }], b: [{ n: 'Bo' }, { n: 'Bo', s: 1 }], c: [{ n: 'Cem', s: 0 }], d: [], e: 'x', f: [null] }
  expect(stadtAus(s)).toEqual(['a', 'b']); expect(leuteAus({ a: s.a, b: s.b, c: s.c }, 'ich').map((p) => p.id)).toEqual(['b', 'c'])
})
