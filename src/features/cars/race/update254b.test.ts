import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { baueKlappe, schneide } from './heckklappe'
import { KIND_DIMS } from '../stats'

const flaeche = (g: THREE.BufferGeometry | null) => { if (!g) return 0; const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()); let s = 0; for (let i = 0; i < n; i += 3) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k)); s += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2 } return s }
describe('Kofferraumklappe', () => {
  it('schneidet sauber: beide Stücke ergeben zusammen die alte Form', () => { const g = new THREE.SphereGeometry(1, 40, 30), r = schneide(THREE, g, null, [-0.5, 0.5, 0.2, 2, -2, 0.1]); expect(r.drin && r.rest).toBeTruthy(); expect(flaeche(r.drin) + flaeche(r.rest)).toBeCloseTo(flaeche(g), 4); const p = r.drin!.attributes.position; for (let i = 0; i < p.count; i++) { expect(Math.abs(p.getX(i))).toBeLessThan(0.5001); expect(p.getY(i)).toBeGreaterThan(0.1999) } expect(schneide(THREE, g, null, [5, 6, 5, 6, 5, 6]).drin).toBeNull() })
  it('Stufenheck, Steilheck und Pritsche werden erkannt; danach ist das Auto wieder heil', () => {
    const auto = (dach: [number, number, number, number][]) => { const g = new THREE.Group(), l = dach.map(([y, h, z, t]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.7, h, t, 4, 2, 6), new THREE.MeshBasicMaterial()); m.position.set(0, y + h / 2, z); g.add(m); return m }); return { g, l, geo: l.map((m) => m.geometry) } }
    const st = auto([[0.3, 0.6, 0, 4.6], [0.9, 0.5, 0, 2.2]]), he = auto([[0.3, 0.6, 0, 4.2], [0.9, 0.6, -0.55, 3]]), pr = auto([[0.3, 0.25, -1.4, 1.8], [0.3, 0.7, 1, 3], [0.3, 0.75, -2.35, 0.1]])
    for (const [a, art] of [[st, 'stufe'], [he, 'heck'], [pr, 'pritsche']] as const) { const k = baueKlappe(THREE, a.g, 1.9)!; expect(k.art).toBe(art); expect(k.raum.b).toBeGreaterThan(0.9); expect(k.raum.t).toBeGreaterThan(0.4); expect(k.raum.z).toBeLessThan(-0.9); k.set(1); k.weg(); a.l.forEach((m, i) => { expect(m.geometry).toBe(a.geo[i]); expect(m.visible).toBe(true) }); expect(a.g.children).toHaveLength(a.l.length) }
    expect(KIND_DIMS.limousine.wid).toBeGreaterThan(1)
  })
})
