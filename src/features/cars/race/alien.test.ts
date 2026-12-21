import { describe, expect, it } from 'vitest'
import { ALIEN, alienHitBy, alienStep, newAlien, nearOwnHouse, nextVisit, spawnAround } from './alien'

describe('Aliens', () => {
  it('laufen auf den Spieler zu und schlagen in Reichweite zu', () => {
    let a = newAlien(10, 0, 0)
    let hit = 0
    for (let i = 0; i < 200 && !hit; i++) { const r = alienStep(a, 0, 0, 0, 0.1); a = r.a; hit = r.hit }
    expect(hit).toBe(ALIEN.dmg)
    expect(Math.hypot(a.x, a.z)).toBeLessThan(ALIEN.reach + 0.1)
  })
  it('schlagen nur nach Abklingzeit erneut zu', () => {
    let a = { ...newAlien(0.5, 0, 0), cd: 0 }
    const r1 = alienStep(a, 0, 0, 0, 0.1); a = r1.a
    expect(r1.hit).toBe(ALIEN.dmg)
    expect(alienStep(a, 0, 0, 0, 0.1).hit).toBe(0)
  })
  it('Schlag trifft nur nach vorn und in Reichweite', () => {
    const a = newAlien(0, 0, 2)
    expect(alienHitBy(a, 0, 0, 0, 0)).toBe(true)
    expect(alienHitBy(a, 0, 0, 0, Math.PI)).toBe(false)
    expect(alienHitBy(newAlien(0, 0, 9), 0, 0, 0, 0)).toBe(false)
  })
  it('Erscheinungspunkt liegt im gewünschten Abstand', () => {
    const p = spawnAround(5, 5, 0.3, 25)
    expect(Math.hypot(p.x - 5, p.z - 5)).toBeCloseTo(25)
  })
  it('UFO-Besuch: Wartezeit im Bereich, nur nahe beim eigenen Haus', () => {
    expect(nextVisit(0)).toBe(ALIEN.visitMin)
    expect(nextVisit(1)).toBe(ALIEN.visitMax)
    const b = { x: 0, z: 0, w: 10, d: 10 }
    expect(nearOwnHouse(20, 0, b)).toBe(true)
    expect(nearOwnHouse(200, 0, b)).toBe(false)
  })
})
