import { expect, it } from 'vitest'
import { istPlatzhalter, kartenFarbe, vorschauBild } from './vorschau'
it('Vorschaubild: eigenes Bild zuerst, sonst Foto der Seite ohne Parameter, lokale Adressen gar nicht', () => {
  expect(vorschauBild({ url: 'https://a.de', image_url: 'https://b.de/x.png' })).toBe('https://b.de/x.png')
  expect(vorschauBild({ url: 'https://u:p@a.de/spiel?key=1#t', image_url: '' })).toBe('https://s0.wp.com/mshots/v1/https%3A%2F%2Fa.de%2Fspiel?w=640&h=400')
  expect(vorschauBild({ url: 'https://a.de/', image_url: '' }, 2)).toContain('&n=2'); for (const url of ['http://localhost:3', 'http://10.0.0.1/', 'quatsch', 'javascript:alert(1)']) expect(vorschauBild({ url, image_url: '' })).toBe('')
  expect(istPlatzhalter(400, 300)).toBe(true); expect(istPlatzhalter(640, 400)).toBe(false); expect(kartenFarbe('Sporthalle')).toBe(kartenFarbe('Sporthalle'))
})
