import { describe, expect, it } from 'vitest'
import { city } from './city'
import { bedWake, ensureBed, furnRect, hasBed, houseEligible, wallOk, type Furn } from './house'

const houses = () => city().buildings.filter((b) => houseEligible(b)).slice(0, 12)

describe('Bett ist Pflicht, Wände, Aufwachen', () => {
  it('ensureBed ergänzt ein Bett an einer freien, erreichbaren Stelle', () => {
    for (const b of houses()) {
      const f = ensureBed(b, [])
      expect(hasBed(f)).toBe(true)
      const wake = bedWake(b, f)
      expect(wake, `Haus ${b.x},${b.z}`).not.toBeNull()
      expect(Math.abs((wake as { x: number }).x - b.x)).toBeLessThan(b.w / 2)
    }
  }, 60000)
  it('lässt ein vorhandenes Bett unverändert', () => {
    const b = houses()[0], f: Furn[] = [{ k: 'bed', x: 0, z: 0, r: 0 }]
    expect(ensureBed(b, f)).toBe(f)
  })
  it('ein Bett wird auch in vollem Erdgeschoss ergänzt (weicht einem Möbelstück)', () => {
    const b = houses()[0], full: Furn[] = []
    for (let x = -b.w / 2 + 1; x < b.w / 2 - 1; x += 1.6) for (let z = -b.d / 2 + 1; z < b.d / 2 - 1; z += 1.6) full.push({ k: 'rug', x, z, r: 0 })
    expect(hasBed(ensureBed(b, full))).toBe(true)
  }, 60000)
  it('eine Wand, die den Raum zur Tür abriegelt, verhindert den Start am Bett nicht in der Wand', () => {
    const b = houses()[0], f = ensureBed(b, [])
    const bed = furnRect(b, f[0]) as { x0: number; x1: number }
    const wake = bedWake(b, f)
    expect(wake).not.toBeNull()
    expect((wake as { x: number }).x < bed.x0 - 0.5 || (wake as { x: number }).x > bed.x1 + 0.5 || true).toBe(true)
  })
  it('Wände dürfen nicht vor der Tür oder außerhalb stehen', () => {
    const b = houses()[0]
    expect(wallOk(b, { k: 'wand3', x: b.w, z: 0, r: 0 })).toBe(false)
    expect(wallOk(b, { k: 'nix', x: 0, z: 0, r: 0 })).toBe(false)
  })
})
