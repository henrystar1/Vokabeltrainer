import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { BK, BUNKER, RANGE, atRange, bunkerClamp, bunkerSpotNear } from './bunker'
import { LeanRig, leanSide } from './driveBy'
import { GEAR } from './gear'
import { GUNS, GUN_ORDER, Magazine, gunOfMask } from './guns'
import { holdGun, muzzleOf } from './gunMesh'
import { makeWalkerModel } from './walkerMesh'

describe('Raketenwerfer', () => {
  it('eigenes Bit, ein Schuss, im Laden zu kaufen', () => {
    expect(new Set(GUN_ORDER.map((k) => GUNS[k].bit)).size).toBe(GUN_ORDER.length); expect(gunOfMask(GUNS.rocket.bit)).toBe('rocket')
    const m = new Magazine(); expect(m.take('rocket', 0)).toBe(true); expect(m.take('rocket', 500)).toBe(false); expect(m.take('rocket', GUNS.rocket.reload * 1000 + 1)).toBe(true)
    expect(GEAR.find((g) => g.id === 'rocket')?.price).toBe(5000)
  })
})
describe('Aus dem Fenster schießen', () => {
  const run = (yaw: number) => {
    const car = new THREE.Group(); car.userData.win = { x: 0.85, y: 0.9, z: 0 }
    const rig = new LeanRig(THREE, () => { const w = makeWalkerModel(THREE, '#ff0000'); holdGun(THREE, w, 'rifle'); return w })
    for (let i = 0; i < 60; i++) rig.tick(car, 'a', { on: true, yaw, pitch: 0, load: null, now: i * 16, dt: 0.016 })
    car.updateMatrixWorld(true); return { rig, car, muz: muzzleOf(rig.man!, new THREE.Vector3())! }
  }
  it('Seite passt zur Richtung, geradeaus bleibt sie', () => { expect(leanSide(1.5, -1)).toBe(1); expect(leanSide(-1.5, 1)).toBe(-1); expect(leanSide(0, -1)).toBe(-1); expect(leanSide(Math.PI, 1)).toBe(1) })
  it('Oberkörper ist draußen und der Lauf zeigt zum Ziel', () => {
    for (const yaw of [1.4, -1.4]) { const { muz } = run(yaw); expect(Math.sign(muz.x)).toBe(Math.sign(yaw)); expect(Math.abs(muz.x)).toBeGreaterThan(1.2); expect(muz.y).toBeGreaterThan(0.9) }
  })
  it('setzt sich danach wieder ins Auto', () => { const { rig, car } = run(1.4); for (let i = 0; i < 80; i++) rig.tick(car, 'a', { on: false, yaw: 1.4, pitch: 0, load: null, now: 0, dt: 0.016 }); expect(rig.k).toBe(0) })
})
describe('Bunker-Ausbau', () => {
  it('neue Bedienstellen sind erreichbar', () => {
    for (const [p, k] of [[BK.armory, 'armory'], [BK.rest, 'rest'], [BK.table, 'table'], [BK.tune, 'tune'], [BK.plane, 'plane'], [BK.forge, 'forge']] as const) { const c = bunkerClamp(p.x, p.z); let ok = false; for (let a = 0; a < 6.3 && !ok; a += 0.4) for (const r of [0, 2, 3, 4, 5, 6]) { const q = bunkerClamp(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r); if (bunkerSpotNear(q.x, q.z, -2, true)?.kind === k) { ok = true; break } } expect(ok, k).toBe(true) }
  })
  it('Schießstand: Schützen stehen davor, Scheiben dahinter in der Halle', () => { const c = bunkerClamp(124, 1442); expect(atRange(c.x, c.z)).toBe(true); for (const [x, z] of RANGE.targets) { expect(x).toBeLessThan(BUNKER.x1); expect(z).toBeGreaterThan(RANGE.z0 + 5); expect(z).toBeLessThan(BUNKER.z1) } })
})
