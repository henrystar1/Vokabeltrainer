import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { update200, update201, update202, update205, update207, update211, update218, ARMY_PROPS, DEALER, city, tunnelD } from './city'
import { groundAt } from './foot'
import { interiorPush } from './interior'
import { SEA } from './lake'
import { pois } from './poi'
import { VENT, ventAt, ventLen, ventPath } from './vent'
import { makeWalkerModel, poseWalker } from './walkerMesh'

describe('Hafen, Autohaus und Lüftungsschacht', () => {
  it('der Kai ist bis zur Kaimauer fest', () => { let lo = 9; for (let x = 724; x < SEA.x0; x += 1.5) for (let z = SEA.z0; z <= SEA.z1; z += 25) lo = Math.min(lo, groundAt(x, z, 0.1)); expect(lo).toBeGreaterThan(-0.05) })
  it('das Autohaus steht auf seinem Block und verschiebt keine Haus-Nummern', () => {
    const l = city().buildings, p = pois().find((q) => q.kind === 'cars')!
    expect(l.indexOf(p.b)).toBe(l.length - 2 - ARMY_PROPS.length - update200().length - update201().length - (update202().length + update205().length + update207().length + update211().length + update218().length)); expect(Math.abs(p.b.x - DEALER.cx)).toBeLessThan(5); expect(p.display).toHaveLength(5); expect(p.nz).toBe(-1)
    expect(p.spots.some((s) => s.kind === 'cars')).toBe(true); expect(city().parks.some((q) => q.x === DEALER.cx && q.z === DEALER.cz)).toBe(false)
  })
  it('der Schacht führt aus dem Tunnel in den Tresorraum', () => {
    const b = pois().find((q) => q.kind === 'bank')!, v = b.vent!, p = ventPath(v), L = ventLen(v)
    expect(tunnelD(v.stand.x, v.stand.z)).toBeGreaterThan(5); expect(ventAt(v, 0)).toEqual(p[0]); expect(ventAt(v, L + 1)).toEqual(p[p.length - 1])
    expect(L / VENT.speed).toBeLessThan(7); expect(interiorPush(b.b, v.out.x, v.out.z, 0.3)).toBeNull()
    expect(v.out.z).toBeGreaterThan(b.vault!.z); for (const o of b.loot!) expect(Math.hypot(o.x - v.duct.x, o.z - v.duct.z)).toBeGreaterThan(1.5)
  })
})
describe('Sprunghaltung', () => {
  it('beim Springen bleibt man aufrecht, nur umgeworfen fällt man nach hinten', () => {
    const m = makeWalkerModel(THREE, '#ff0000'); for (let i = 0; i < 30; i++) poseWalker(m, 0, 4, 0, true)
    expect(m.children[0].rotation.x).toBeGreaterThan(0); expect(m.children[0].rotation.x).toBeLessThan(0.4)
    poseWalker(m, 0, 0, 1, true); expect(m.children[0].rotation.x).toBeLessThan(-0.5)
    for (let i = 0; i < 40; i++) poseWalker(m, 0, 0, 0, false); expect(Math.abs(m.children[0].rotation.x)).toBeLessThan(0.02)
  })
})
