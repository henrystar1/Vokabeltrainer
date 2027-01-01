import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { DRAENGLER, LANG, VERKEHR, planS, platzWeg, voraus } from './autobahn'
import { BOHRFIX_AUTO, UEBERHOL_ZIEL, uFertig, uLesen } from './bohrfix'
import { buildCarParts } from './carMesh'
import type { CarShape } from './karosserie'
import { MOTOREN, baueMotor, motorVon, psMit } from './motoren'
import { baueHaube } from './motorhaube'
import { CAR_KINDS } from '../CarArt'
import { isBike, kindStats } from '../stats'
const S: CarShape = { len: 4.8, wid: 1.9, floor: 0.19, belt: 0.91, cabH: 0.52, cabLen: 3.1, cabZ: -0.22, rakeF: 1.02, rakeR: 1.0, nose: 0.75, tail: 0.99, wheelR: 0.345, wheelW: 0.235, axF: 1.45, axR: -1.42, front: 'limo', heck: 'block' }
describe('Update 269', () => {
  it('der Bohrfix-Kombi ist schneller als der ganze Verkehr und die anderen haben Zeit zum Ausweichen', () => {
    for (const d of DRAENGLER) for (const a of VERKEHR) { expect(d.v).toBeGreaterThan(a.v); expect(platzWeg(d.v - a.v) / (d.v - a.v)).toBeGreaterThan(2.5) } // Sekunden bis er da ist
    expect(Math.abs(voraus(planS(DRAENGLER[0], 1e9), planS(DRAENGLER[1], 1e9)))).toBeGreaterThan(LANG / 3); expect(kindStats(BOHRFIX_AUTO.kind).kmh).toBe(BOHRFIX_AUTO.top)
  })
  it('zählt bis 100 und verträgt kaputte Speicherstände', () => { expect(UEBERHOL_ZIEL).toBe(100); expect(uFertig(99)).toBe(false); expect(uFertig(100)).toBe(true); for (const q of [null, '', 'x', '-5', 'NaN']) expect(uLesen(q)).toBe(0); expect(uLesen('42')).toBe(42) })
  it('jedes Auto hat einen eigenen Motor, der sich bauen lässt', () => {
    for (const k of CAR_KINDS) if (!isBike(k)) expect(MOTOREN[k], k).toBeDefined(); expect(new Set(Object.values(MOTOREN).map((m) => m.name)).size).toBeGreaterThan(18); expect(motorVon('c_irgendwas')).toBe(MOTOREN.eigen); expect(psMit(MOTOREN.kombi, 2)).toBe(174)
    for (const m of Object.values(MOTOREN)) { const q = baueMotor(THREE, m), b = new THREE.Box3().setFromObject(q.g).getSize(new THREE.Vector3()); expect(b.x, m.name).toBeGreaterThan(0.3); expect(b.x).toBeLessThan(1.3); expect(b.y).toBeLessThan(1); expect(q.dreht.length).toBeGreaterThan(3) }
  })
  it('die Haube geht auf, darunter steht der Motor, danach ist das Auto wie vorher', () => {
    const p = buildCarParts(THREE, 'haube-test', S, '#1d5fd0'), g = p.group; g.userData.door = p.door; g.userData.wheels = p.wheels; const zu = p.body.geometry, n = g.children.length
    const von = () => { g.updateMatrixWorld(true); return new THREE.Raycaster(new THREE.Vector3(0, 3, 1.8), new THREE.Vector3(0, -1, 0)).intersectObject(p.body).filter((t) => t.point.y > 0.6).length }; expect(von()).toBeGreaterThan(0)
    const h = baueHaube(THREE, g, 'limousine', 1.9)!; expect(h.art).toBe('haube'); h.set(1); h.tick(0.1); expect(von()).toBe(0); expect(h.mitte.z).toBeGreaterThan(1.2)
    h.weg(); expect(p.body.geometry).toBe(zu); expect(g.children.length).toBe(n); expect(von()).toBeGreaterThan(0)
  })
})
