import { describe, expect, it } from 'vitest'
import { city } from './city'
import { buildingAt, interiorPush } from './interior'

describe('Dach über die Rampe betreten', () => {
  it('auf Dachhöhe gibt es keine Außenwand mehr', () => {
    const b = city().buildings.find((q) => q.lo === undefined && q.h > 8 && buildingAt(q.x, q.z) === q)!
    const x = b.x + b.w / 2 - 0.2 // in der Außenwand
    expect(interiorPush(b, x, b.z, b.h / 2 + 2)).not.toBeNull() // seitlich am Haus (Obergeschoss): Wand
    expect(interiorPush(b, x, b.z, b.h)).toBeNull() // oben auf Dachhöhe: frei
  })
})
