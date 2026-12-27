import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { gunRoom, regainGuns, releaseGuns, seizeGuns, toggleCarry, type Carry } from './carry'
import { Stages } from './gfx/stages'
import { mergeLean } from './gfx/merge'
import { doorOf, flip } from './jack'
import { guide } from './route'
import { GUNS, isSniper } from './guns'

describe('Festnahme nimmt die Waffen ab', () => {
  const c: Carry = { on: ['pistol', 'sniper'], known: ['pistol', 'sniper', 'rifle'], home: false }
  it('mit der Tasche gibt es alles zurück, sonst erst nach der Frist ins Versteck', () => {
    const s = seizeGuns(c, true, 1000); expect(s.on).toEqual([]); expect(s.held?.guns).toEqual(['pistol', 'sniper']); expect(s.held?.baton).toBe(true)
    expect(toggleCarry(s, 'pistol')).toBeNull(); expect(regainGuns(s).on).toEqual(['pistol', 'sniper']); expect(regainGuns(s).held).toBeUndefined()
    expect(releaseGuns(s).on).toEqual([]); expect(regainGuns(s).on.length).toBeLessThanOrEqual(gunRoom(s))
  })
})
describe('Wegweiser', () => {
  it('sagt links und rechts richtig an (+x ist links, wenn man nach +z fährt)', () => {
    expect(guide([[0, 0], [0, 100], [100, 100]], 0)).toMatchObject({ turn: 'links', at: 100, total: 200 })
    expect(guide([[0, 0], [0, 100], [-100, 100]], 0)?.turn).toBe('rechts'); expect(guide([[0, 0], [0, -200]], 0)?.turn).toBe('wenden')
  })
})
it('Mitfahrer: erster Beifahrer rechts vorn, danach die hinteren Türen', () => {
  expect(doorOf({ x: 0.8, z: 0 })).toEqual({ side: -1, second: false }); expect(doorOf({ x: 0, z: 0.9 })).toEqual({ side: 1, second: true }); expect(flip({ x: 2, z: 1, h: 0.5 }, -1)).toEqual({ x: -2, z: 1, h: -0.5 })
})
it('Bauauftrag, der einmal scheitert, wird wiederholt und räumt Reste weg', () => {
  const s = new Stages(); let n = 0, undone = 0; s.snap = () => () => { undone++ }
  s.add(() => { if (n++ === 0) throw new Error('Speicher') }); for (let i = 0; i < 6; i++) s.step(5)
  expect(n).toBe(2); expect(undone).toBe(1); expect(s.failed).toBe(0); expect(s.done).toBe(true)
})
it('Verschmelzen legt gleiche Ecken nur einmal ab und behält die Form', () => {
  const g = new THREE.BoxGeometry(1, 2, 3).toNonIndexed(), m = mergeLean(THREE, [g, new THREE.BoxGeometry(1, 1, 1)], false)!
  expect(m.attributes.position.count).toBe(48); expect(m.index!.count).toBe(72); expect(m.attributes.uv).toBeUndefined(); m.computeBoundingBox(); expect(m.boundingBox!.max.z).toBeCloseTo(1.5)
})
it('drei Gewehre mit Zielfernrohr, das teuerste vergrößert am stärksten', () => { expect(['scout', 'sniper', 'heavy', 'rifle'].map(isSniper)).toEqual([true, true, true, false]); expect(GUNS.heavy.zoom!).toBeLessThan(GUNS.sniper.zoom!); expect(GUNS.sniper.zoom!).toBeLessThan(GUNS.scout.zoom!) })
