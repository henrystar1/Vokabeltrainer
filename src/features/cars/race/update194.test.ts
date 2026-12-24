import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { doorSpan, hasDoor, openRig } from './carDoor'
import { buildCarParts, type CarShape } from './carMesh'
import { ENTER, JACK, alongRoute, besideCar, driverSpot, enterAt, enterSpot, jackAt, routeLen, routeTo, standAt, toCar } from './jack'
import { NPC_CLASS, SIGHT, curveV, inSight, nextClass, type NpcClass } from './patrol'
import { entryPoint, exitPoint, planNext } from './traffic'
import { makeVisibility } from './gfx/visible'
import { findCars } from '../carSearch'
import { KIND_STATS, kindStats } from '../stats'

const LIMO: CarShape = { len: 4.8, wid: 1.9, floor: 0.23, belt: 1, cabLen: 2.9, cabH: 0.62, cabZ: -0.2, rakeF: 0.85, rakeR: 0.8, nose: 0.78, tail: 0.9, wheelR: 0.38, wheelW: 0.27, axF: 1.71, axR: -1.75 }
describe('Autotür', () => {
  it('liegt hinter dem Vorderrad und wird aus der Karosserie geschnitten', () => {
    const d = doorSpan(LIMO)!; expect(d.zf).toBeLessThan(LIMO.axF - LIMO.wheelR); expect(d.zf - d.zb).toBeGreaterThan(0.7)
    const p = buildCarParts(THREE, 'test-limo', LIMO, '#1d5fd0'), g = p.group; g.userData.door = p.door; g.userData.wid = 1.9
    const shut = p.body.geometry, n = g.children.length, count = (q: THREE.BufferGeometry) => q.index!.count
    expect(hasDoor(g)).toBe(true)
    const r = openRig(THREE, g)!; expect(p.body.geometry).not.toBe(shut); expect(count(p.body.geometry)).not.toBe(count(shut)); expect(g.children.length).toBe(n + 1)
    // Strahl von links trifft bei offener Tür die Außenhaut nicht mehr
    r.set(1); g.updateMatrixWorld(true)
    const ray = (z: number) => new THREE.Raycaster(new THREE.Vector3(3, 0.7, z), new THREE.Vector3(-1, 0, 0)).intersectObject(p.body)
    expect(ray((d.zf + d.zb) / 2)).toHaveLength(0)
    r.drop(); expect(p.body.geometry).toBe(shut); expect(g.children.length).toBe(n); expect(ray((d.zf + d.zb) / 2).length).toBeGreaterThan(0)
  })
  it('Türblatt mit Scheibe schließt bündig ab und schwingt nach außen', () => {
    const p = buildCarParts(THREE, 'test-limo', LIMO, '#1d5fd0'), g = p.group; g.userData.door = p.door
    const r = openRig(THREE, g)!, leaf = g.children[g.children.length - 1].children.find((c) => c.type === 'Group')!, size = () => { g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(leaf) }
    r.set(0); expect(size().max.x).toBeLessThan(1.02); r.set(1); expect(size().max.x).toBeGreaterThan(1.7); r.drop()
  })
})
describe('Einsteigen und Herausziehen', () => {
  const d = { w: 0.95, zf: 0.78, zb: -0.3, seat: { x: 0.38, y: 0.47, z: 0.08, top: 1.62 } }, car = { x: 10, z: -4, h: 0.7 }
  it('Reihenfolge stimmt', () => {
    expect(enterAt(0)).toMatchObject({ walk: 0, door: 0, enter: 0, done: false }); expect(enterAt(ENTER.open).door).toBeCloseTo(1); expect(enterAt(ENTER.end)).toMatchObject({ enter: 1, done: true }); expect(enterAt(ENTER.end).door).toBeCloseTo(0)
    expect(jackAt(JACK.hold).pull).toBe(0); expect(jackAt(JACK.hold).grab).toBe(true); expect(jackAt(JACK.end).door).toBeCloseTo(0)
  })
  it('Weg führt um das Auto herum', () => {
    const r = routeTo({ x: -1.6, z: 0.4 }, d, 4.8); for (let k = 0; k <= 1; k += 0.02) { const q = alongRoute(r, k); expect(Math.abs(q.x) < d.w && Math.abs(q.z) < 2.4).toBe(false) }
    { const e = alongRoute(r, 1), s = standAt(d); expect(e.x).toBeCloseTo(s.x); expect(e.z).toBeCloseTo(s.z) }; expect(routeLen(routeTo({ x: 1.8, z: 0 }, d, 4.8))).toBeLessThan(1)
  })
  it('endet im Sitz, der Fahrer liegt draußen', () => {
    expect(enterSpot(enterAt(ENTER.end), d)).toMatchObject({ x: d.seat.x, z: d.seat.z, sit: 1 }); expect(driverSpot(0, d)).toMatchObject({ x: d.seat.x, sit: 1, fall: 0 }); const o = driverSpot(1, d); expect(o.x).toBeGreaterThan(d.w + 1); expect(o).toMatchObject({ sit: 0, fall: 1 })
    const w = besideCar(car, 1.2, -0.7), l = toCar(car, w.x, w.z); expect(l.x).toBeCloseTo(1.2); expect(l.z).toBeCloseTo(-0.7)
  })
})
describe('Verkehr und Streifen', () => {
  it('immer schnelle Autos und Motorräder, begrenzt', () => {
    const have: NpcClass[] = []; for (let i = 0; i < 60; i++) have.push(nextClass(have, (i * 0.37) % 1)); const n = (c: NpcClass) => have.filter((q) => q === c).length
    expect(n('fast')).toBe(NPC_CLASS.fast.max); expect(n('bike')).toBe(NPC_CLASS.bike.max); expect(NPC_CLASS.fast.v[0]).toBeGreaterThan(NPC_CLASS.norm.v[1])
    for (const c of Object.values(NPC_CLASS)) for (const k of c.kinds) expect(KIND_STATS[k as keyof typeof KIND_STATS] ?? kindStats(k)).toBeTruthy()
  })
  it('Spuren sind weit genug getrennt, Kurven werden rechtzeitig angebremst', () => {
    const a = exitPoint({ i: 0, j: 0 }, 0, 120, NPC_CLASS.fast.lane), b = exitPoint({ i: 0, j: 0 }, 0, 120, NPC_CLASS.norm.lane); expect(Math.abs(a.x - b.x)).toBeGreaterThan(3.4)
    expect(planNext({ i: 0, j: 0 }, 0, () => true, 120, () => 0, undefined, 3.4).points[1]).toEqual(entryPoint({ i: 0, j: 1 }, 0, 120, 3.4)); expect(curveV(0)).toBe(8); expect(curveV(40)).toBeGreaterThan(26)
  })
  it('Streife sieht nach vorn weit, nach hinten nur ganz nah', () => {
    const c = { x: 0, z: 0, h: 0 }; expect(inSight(c, { x: 5, z: 45 })).toBe(true); expect(inSight(c, { x: 0, z: -30 })).toBe(false); expect(inSight(c, { x: 0, z: -8 })).toBe(true); expect(inSight(c, { x: 40, z: 5 })).toBe(false); expect(inSight(c, { x: 0, z: SIGHT.range + 1 })).toBe(false)
  })
})
describe('Suche im Showroom', () => {
  const L = [{ name: 'Roter Blitz' }, { name: 'City-Bus' }, { name: 'Blitz GT' }, { name: 'Müllwagen' }]
  it('findet ohne genaue Schreibweise', () => {
    expect(findCars(L, 'blitz').map((e) => e.name)).toEqual(['Blitz GT', 'Roter Blitz']); expect(findCars(L, 'citybus')).toHaveLength(1); expect(findCars(L, 'MUELL')).toHaveLength(1); expect(findCars(L, 'gt blitz')).toHaveLength(1)
    expect(findCars(L, '  ')).toHaveLength(0); expect(findCars(L, 'xyz')).toHaveLength(0); expect(findCars(L, 'motorrad', (e) => (e.name === 'Blitz GT' ? 'motorrad' : ''))).toHaveLength(1)
  })
})
describe('Ausgetauschte Autos sind sofort zu sehen', () => {
  it('neues Teil bekommt seinen Platz, auch wenn im selben Bild eins verschwindet', () => {
    const scene = new THREE.Scene(), mk = (x: number) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4))); g.position.set(x, 0, 5); return g }, cam = new THREE.PerspectiveCamera(60, 1, 0.1, 900)
    scene.matrixWorldAutoUpdate = false; const a = mk(3); scene.add(a); const v = makeVisibility(THREE, scene, [], new Set()); v.rebuild(); v.begin(cam); v.end()
    const b = mk(7); scene.remove(a); scene.add(b); v.begin(cam); v.end(); expect(b.matrixWorld.elements[12]).toBe(7); expect(b.children[0].matrixWorld.elements[12]).toBe(7)
  })
})
