import { describe, expect, it } from 'vitest'
import { alsText, liesBericht, stapelKurz, type Bericht } from './absturz'
const B: Bericht = { art: 'fehler', zeit: 1e12, version: 245, text: 'x is undefined', stapel: 'at a (main.js:1:2)', lagen: [{ x: 1, y: 0, z: 2, h: 0, lvl: -4, wie: 'Fuß', fps: 60, msg: '' }], spur: ['w', 'Leertaste'], geraet: 'iPad' }
describe('Absturzbericht', () => {
  it('passt immer in eine Meldung und enthält Fehler, Ort und letzte Schritte', () => {
    const t = alsText(B); for (const q of ['x is undefined', 'E-4', 'Leertaste', 'main.js', 'Update 245']) expect(t).toContain(q)
    const lang = alsText({ ...B, text: 'y'.repeat(900), stapel: 'z'.repeat(5000), spur: Array.from({ length: 30 }, (_, i) => `Schritt ${i} ${'q'.repeat(50)}`), geraet: 'g'.repeat(400) }); expect(lang.length).toBeLessThanOrEqual(1900); expect(lang).toContain('Schritt 29')
  })
  it('kürzt Adressen und liest nur Gültiges', () => { expect(stapelKurz('Error\n at f (https://x.de/assets/main-ab.js?v=1:3:4)')).toBe('Error\nat f (main-ab.js:3:4)'); expect(liesBericht({ art: 'x' })).toBeNull(); expect(liesBericht(null)).toBeNull(); expect(liesBericht(B)).toEqual(B) })
})
