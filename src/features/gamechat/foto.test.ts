import { expect, it } from 'vitest'
import { liesFoto } from './foto'
import { GameChat } from './store'
const F = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}==`
it('nimmt nur kleine JPEG-Bilder an', () => {
  expect(liesFoto(F)).toBe(F); for (const x of [null, 5, 'http://x/y.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,/9j/<script>', `data:image/jpeg;base64,/9j/${'A'.repeat(95_000)}`]) expect(liesFoto(x)).toBeNull()
})
it('Foto geht an alle oder an einen und kommt an', () => {
  let t = 10_000; const c = new GameChat(() => t), raus: Array<[string, string, Record<string, unknown>]> = []
  c.connect({ me: 'a', name: 'Anna', people: () => [{ id: 'b', name: 'Ben' }], send: (to, e, p) => { raus.push([to, e, p]); return true } })
  expect(c.sayFoto('b', F)).toBe('ok'); expect(raus[0][0]).toBe('b'); expect(c.lines[0].foto).toBe(F); expect(c.sayFoto('', F)).toBe('warte'); t += 5000; expect(c.sayFoto('', F)).toBe('ok'); expect(c.sayFoto('', 'x')).toBe('fehler')
  c.receive('tx', { u: 'b', to: 'a', m: '📷 Foto', f: F }); expect(c.lines[2]).toMatchObject({ foto: F, chat: 'b', me: false }); c.receive('tx', { u: 'b', to: 'a', m: 'hi', f: 'javascript:1' }); expect(c.lines[3].foto).toBeUndefined()
})
