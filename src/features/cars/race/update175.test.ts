import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { addGround, customGround, customPush, customTop, lernSpotNear, resetCustom, setHits, setLern } from './customData'
import { scanModel } from './customWorld'
import { hillH } from './mountains'
import { stepWalker, newWalker } from './foot'

afterEach(() => resetCustom())

describe('Eigene Welt-Teile (Update 175)', () => {
  it('Boden-Netz wird zur Geländehöhe (Rampe)', () => {
    // Rampe: x 0..20 steigt von 0 auf 10, z −5..5
    addGround([0, 0, -5, 20, 10, -5, 0, 0, 5, 20, 10, -5, 20, 10, 5, 0, 0, 5])
    expect(customGround(10, 0)).toBeCloseTo(5, 0)
    expect(customGround(100, 0)).toBe(-Infinity)
    expect(hillH(10, 0)).toBeGreaterThan(4)
  })
  it('Hitbox: Rückschub seitlich, Auto immer fest, oben drauf stehen', () => {
    setHits([{ x0: 0, x1: 10, z0: 0, z1: 10, y0: 0, y1: 4 }])
    expect(customPush(-0.2, 5, 0)).not.toBeNull()
    expect(customPush(5, 5, 4.2)).toBeNull() // oben drauf
    expect(customPush(5, 5, -99)).not.toBeNull() // Auto
    expect(customPush(30, 5, 0)).toBeNull()
    expect(customTop(5, 5, 3.8)).toBe(4)
    expect(customTop(5, 5, 1)).toBe(-Infinity)
  })
  it('scanModel liest hit_, boden_ und lern_ aus dem Modell', () => {
    const root = new THREE.Group(); root.position.set(100, 0, 50)
    const hit = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 4), new THREE.MeshBasicMaterial()); hit.name = 'hit_wand'; hit.position.set(0, 3, 0); root.add(hit)
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); boden.name = 'boden_x'; boden.position.y = 2; root.add(boden)
    const l = new THREE.Object3D(); l.name = 'lern_Raum_A1'; l.position.set(3, 0, 3); root.add(l)
    const sc = scanModel(THREE, root)
    expect(sc.hits).toHaveLength(1)
    expect(sc.hits[0]).toMatchObject({ x0: 95, x1: 105, z0: 48, z1: 52, y1: 6 })
    expect(hit.visible).toBe(false)
    expect(sc.tris[0].length).toBe(18)
    expect(sc.lern[0]).toMatchObject({ x: 103, z: 53, name: 'Raum A1' })
    setLern(sc.lern); expect(lernSpotNear(103, 53, 0)?.name).toBe('Raum A1')
    for (const t of sc.tris) addGround(t)
    expect(customGround(100, 50)).toBeCloseTo(2, 3)
  })
  it('Zu Fuß: Hitbox hält auf, Boden trägt', () => {
    setHits([{ x0: 600, x1: 610, z0: 600, z1: 610, y0: 0, y1: 4 }])
    let w = newWalker(595, 605, Math.PI / 2 * 1) // h = π/2: nach +x (siehe foot: x += sin h)
    for (let i = 0; i < 120; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false } as never, 1 / 60)
    expect(w.x).toBeLessThan(600.3)
  })
})
