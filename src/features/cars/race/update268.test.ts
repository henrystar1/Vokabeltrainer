import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { AIRPORT, AIRPORT_SOLIDS, FLUG_LOESCHER, FLUG_WACHE } from './airport'
import { LANG, bremsWeg, VERKEHR, planS, voraus } from './autobahn'
import { hull, stufe, type CarShape } from './karosserie'
import { flugAutos } from './parkAutos'
import { FLUG, flugBraende, flugOrt } from './retter'
const S: CarShape = { len: 4.8, wid: 1.9, floor: 0.19, belt: 0.91, cabH: 0.52, cabLen: 3.1, cabZ: -0.22, rakeF: 1.02, rakeR: 1.0, nose: 0.75, tail: 0.99, wheelR: 0.345, wheelW: 0.235, axF: 1.45, axR: -1.42, front: 'limo', heck: 'block' }
describe('Update 268', () => {
  it('die Karosserie ist heil, in der Ferne viel schlanker und gleich groß', () => {
    const n = (g: THREE.BufferGeometry) => (g.index?.count ?? g.attributes.position.count) / 3, g = hull(THREE, S); stufe.grob = true; const k = hull(THREE, S); stufe.grob = false
    for (const q of [g, k]) for (const v of q.attributes.position.array) expect(Number.isFinite(v)).toBe(true)
    expect(n(k)).toBeLessThan(n(g) * 0.55); const a = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute).getSize(new THREE.Vector3()), b = new THREE.Box3().setFromBufferAttribute(k.attributes.position as THREE.BufferAttribute).getSize(new THREE.Vector3()); expect(a.distanceTo(b)).toBeLessThan(0.12)
  })
  it('links auf der Autobahn rasen Sportwagen mit 300, niemand fährt auf', () => {
    expect(Math.max(...VERKEHR.map((a) => a.v)) * 3.6).toBeGreaterThan(300); for (let s = 1; s < 4; s++) expect(VERKEHR.find((a) => a.spur === s)!.v).toBeGreaterThan(VERKEHR.find((a) => a.spur === s - 1)!.v)
    for (const a of VERKEHR) for (const b of VERKEHR) if (a.n < b.n && a.spur === b.spur) expect(Math.abs(voraus(planS(a, 5e8), planS(b, 5e8)))).toBeGreaterThan(20); expect(LANG).toBeGreaterThan(1000)
  })
  it('der Bremsweg reicht auch hinter einem stehenden Auto', () => { for (const v0 of [20, 45, 60, 86]) { let d = bremsWeg(v0), v = v0; while (v > 0.1) { v -= Math.min(v, 14 / 60); d -= v / 60 } expect(d).toBeGreaterThan(5) } })
  it('am Flughafen stehen echte Autos auf eigenen Plätzen, dazu zwei Löschzüge', () => {
    const l = flugAutos(); expect(l.length).toBe(16); expect(l.filter((a) => a.kind === 'firetruck').length).toBe(FLUG_LOESCHER.length)
    for (const a of l) { for (const b of l) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.9); expect(AIRPORT_SOLIDS.some((r) => a.x > r.x0 - 1 && a.x < r.x1 + 1 && a.z > r.z0 - 2.4 && a.z < r.z1 + 2.4)).toBe(false) }
    expect(Math.hypot(FLUG_WACHE.x - FLUG_LOESCHER[1].x, FLUG_WACHE.z - FLUG_LOESCHER[1].z)).toBeLessThan(12)
  })
  it('das brennende Flugzeug landet sanft auf der Bahn und hält dort', () => {
    let v = flugOrt(0), auf = -1; for (let t = 0.05; t < 40; t += 0.05) { const o = flugOrt(t); expect(Math.abs(o.x - v.x)).toBeLessThan(5); expect(Math.abs(o.y - v.y)).toBeLessThan(0.5); expect(o.y).toBeLessThanOrEqual(v.y + 1e-9); if (auf < 0 && o.y <= 0) auf = o.x; v = o }
    expect(auf).toBeGreaterThan(AIRPORT.runway.x0); expect(v.v).toBe(0); expect(v.x).toBeCloseTo(FLUG.halt, 1); for (const h of flugBraende()) { expect(Math.abs(h.x - FLUG.halt)).toBeLessThan(19); expect(h.y).toBeGreaterThan(1); expect(Math.abs(h.z - AIRPORT.runway.z)).toBeLessThan(18) }
  })
})
