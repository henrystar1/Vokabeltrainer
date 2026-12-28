import { expect, it } from 'vitest'
import { leuteAus } from './telefonNetz'
it('Leute aus dem Kanal: jeder einmal, ohne mich, sauberer Name', () => {
  expect(leuteAus({ ich: [{ n: 'Henry' }], b: [{ n: ' Zoe\n' }, { n: 'Zoe  K' }], c: [{ n: 5 }], d: [], e: 'x' }, 'ich')).toEqual([{ id: 'c', name: 'Spieler' }, { id: 'b', name: 'Zoe K' }])
})
