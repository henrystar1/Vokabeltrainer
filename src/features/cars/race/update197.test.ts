import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { TANK, makeArmyModel, type TankRig } from './armyMesh'
import { update200, update201, update202, update205, update207, update211, update218, ARMY, ARMY_PROPS, city } from './city'
import { buildingAt } from './interior'
import { BOARD, aimAt, aimOff, boardAt, boardRoute, obbDist, obbPush, stepAim, walkTime } from './tankCtl'

describe('Panzerturm', () => {
  it('dreht auf dem kürzesten Weg mit begrenztem Tempo', () => {
    let a = { y: 3, p: 0 }; a = stepAim(a, -3, 0, 0.1); expect(a.y).toBeGreaterThan(3); for (let i = 0; i < 10; i++) a = stepAim(a, -3, 0, 0.1); expect(aimOff(a, { y: -3, p: 0 })).toBeLessThan(0.001)
    expect(stepAim({ y: 0, p: 0 }, 2, 0, 0.5).y).toBeCloseTo(TANK.rate / 2); let q = { y: 0, p: 0 }; for (let i = 0; i < 20; i++) q = stepAim(q, 0, 9, 0.1); expect(q.p).toBeCloseTo(TANK.up)
  })
  it('das Rohr des Modells zeigt genau zum Ziel', () => {
    const m = makeArmyModel(THREE, 'tank'), rig = m.userData.tank as TankRig, c = { x: 40, y: 0, z: -12, h: 0.8 }, t = { x: 95, y: 6, z: 30 }, w = aimAt(c, t)
    m.position.set(c.x, c.y, c.z); m.rotation.y = c.h; rig.aim(w.y, w.p); m.updateMatrixWorld(true)
    const o = rig.muzzle.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.muzzle.getWorldQuaternion(new THREE.Quaternion())), to = new THREE.Vector3(t.x, t.y, t.z).sub(o).normalize(); expect(d.angleTo(to)).toBeLessThan(0.02)
    expect(o.distanceTo(m.position)).toBeGreaterThan(5)
  })
})
describe('Aufsteigen', () => {
  it('von jeder Seite bis in die Luke, beim Feind fliegt erst der Fahrer raus', () => {
    for (const side of [1, -1] as const) for (const enemy of [false, true]) {
      const r = boardRoute('tank', { x: side * 3, z: 1 }, side), at = (q: number) => boardAt('tank', q, r, side, 0.6, enemy); let t = 0, top = 0, p = at(0); while (!p.done && t < 6) { t += 0.05; p = at(t); top = Math.max(top, p.y) }
      expect(t).toBeLessThan(enemy ? 3.9 : 3); expect(top).toBeGreaterThan(2.3); expect(p.sink).toBe(1); expect(p.hatch).toBeCloseTo(0)
    }
    const r = boardRoute('tank', { x: 3, z: 0 }, 1), w = walkTime(r); expect(boardAt('tank', w + BOARD.open - 0.1, r, 1, 0, true).out).toBe(-1); expect(boardAt('tank', w + BOARD.out, r, 1, 0, true)).toMatchObject({ out: 1, sink: 0 })
  })
})
describe('Militärbasis', () => {
  it('Fahrzeuge sind fest und stehen frei, man kommt überall daneben', () => {
    const b = { x: 5, z: 5, h: 0.7, hw: 1.85, hl: 3.65 }, q = obbPush(b, 5.4, 5.2, 0.35)!; expect(obbDist(b, q.x, q.z)).toBeCloseTo(0.35); expect(obbPush(b, 12, 12, 0.35)).toBeNull()
    for (const v of ARMY.vehicles) { expect(buildingAt(v.x, v.z)).toBeFalsy(); for (const a of [2.7, -2.7]) expect(buildingAt(v.x + Math.cos(v.h) * a, v.z - Math.sin(v.h) * a)).toBeFalsy() }
  })
  it('Panzer haben freie Fahrt bis zum Tor, feste Teile hängen hinten an der Hausliste', () => {
    for (const dz of [31, 16, 1]) for (let x = 28; x >= 9; x--) expect(buildingAt(ARMY.cx + x, ARMY.cz + dz)).toBeFalsy(); for (let z = 31; z >= 10; z--) for (const s of [-2.2, 0, 2.2]) expect(buildingAt(ARMY.cx + 11.5 + s, ARMY.cz + z)).toBeFalsy(); for (let z = 14; z >= -50; z--) for (const s of [-2.2, 0, 2.2]) expect(buildingAt(ARMY.cx + 1 + s, ARMY.cz + z)).toBeFalsy()
    const l = city().buildings.slice(-ARMY_PROPS.length - update200().length - update201().length - (update202().length + update205().length + update207().length + update211().length + update218().length), -update200().length - update201().length - (update202().length + update205().length + update207().length + update211().length + update218().length)); expect(l.every((b, i) => b.hid && b.x === ARMY_PROPS[i].x)).toBe(true)
  })
})
