import { describe, expect, it } from 'vitest'
import { city, YARD } from './city'
import { autoLuxury, furnFits, houseEligible, parseHouses, poolRect, sanitizeFurn, sanitizeStyle, villaAllowed, VILLA_MIN, FURNITURE, MAX_FURN } from './house'
import { yardSides, decorFor } from './houseDecor'
import { layoutOf } from './interior'

const houses = () => city().buildings.filter((b) => houseEligible(b))

describe('Haustypen, Stockwerke, Villa', () => {
  it('Vorgärten: Häuser an der Straße sind eingerückt, Garten hat Tiefe', () => {
    const y = houses().filter((b) => b.yd)
    expect(y.length).toBeGreaterThan(50)
    for (const b of y.slice(0, 40)) for (const s of yardSides(b)) { expect(s.gap).toBeGreaterThanOrEqual(YARD - 2); expect(s.gap).toBeLessThan(YARD + 4) }
    const d = decorFor(y[0])
    expect(d.box.length).toBeGreaterThan(10); expect(d.ball.length).toBeGreaterThan(0)
  })
  it('Stil und Villa-Recht', () => {
    expect(sanitizeStyle('villa')).toBe('villa'); expect(sanitizeStyle('x')).toBe('standard')
    expect(villaAllowed(0n, true)).toBe(true); expect(villaAllowed(VILLA_MIN - 1n, false)).toBe(false); expect(villaAllowed(VILLA_MIN, false)).toBe(true)
    const b = houses()[0]
    const h = parseHouses([{ bld: city().buildings.indexOf(b), furniture: [], garage: [], wall: null, style: 'villa' }])
    expect(h[0]?.style).toBe('villa')
  })
  it('Möbel pro Geschoss werden bereinigt', () => {
    const b = houses().find((q) => layoutOf(q).floors >= 3)!
    const f = sanitizeFurn([{ k: 'bed', x: 1, z: 1, r: 0, f: 2 }, { k: 'bed', x: 1, z: 1, r: 0, f: 99 }, { k: 'bed', x: 1, z: 1, r: 0 }], b)
    expect(f.map((o) => o.f ?? 0).sort()).toEqual([0, 2, layoutOf(b).floors - 1].sort())
    const many = Array.from({ length: MAX_FURN + 20 }, () => ({ k: 'lamp', x: 0, z: 0, r: 0, f: 1 }))
    expect(sanitizeFurn(many, b).filter((o) => o.f === 1).length).toBe(MAX_FURN)
  })
  it('Luxus-Einrichtung: füllt jedes Geschoss, nichts in Wänden/Treppen/Haustür, keine Überlappung', () => {
    const b = houses().find((q) => q.w >= 30 && q.d >= 30 && layoutOf(q).floors >= 2)!
    for (const fl of [0, 1]) {
      const list = autoLuxury(b, fl)
      expect(list.length).toBeGreaterThan(8)
      expect(list.some((o) => FURNITURE.find((d) => d.id === o.k)?.lux)).toBe(true)
      list.forEach((o, i) => { if (o.k !== 'chair' && o.k !== 'table') expect(furnFits(b, fl, list.filter((_, j) => j !== i && list[j].k !== 'chair'), o.k, o.x, o.z, o.r)).toBe(true) })
    }
  })
  it('Pool liegt im Vorgarten außerhalb des Hauses', () => {
    const b = houses().find((q) => q.yd && poolRect(q))!
    const p = poolRect(b)!
    const overlap = p.x1 > b.x - b.w / 2 && p.x0 < b.x + b.w / 2 && p.z1 > b.z - b.d / 2 && p.z0 < b.z + b.d / 2
    expect(overlap).toBe(false)
    expect(p.x1 - p.x0).toBeGreaterThan(2); expect(p.z1 - p.z0).toBeGreaterThan(2)
  })
})
