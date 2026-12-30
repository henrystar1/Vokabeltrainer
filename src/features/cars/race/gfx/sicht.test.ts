import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeBuendler } from './buendel'
import { makeVisibility } from './visible'

const auto = (farbe = 0x3366ff) => { const g = new THREE.Group(); g.userData.wheels = []; g.userData.body = true; const m = new THREE.MeshStandardMaterial({ color: farbe }); for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); o.position.set(i - 3, 0.5, 0); o.name = `t${i}`; g.add(o) } return g }
const cam = (x: number) => { const c = new THREE.PerspectiveCamera(60, 1.6, 0.3, 6000); c.position.set(x, 2, 0); c.lookAt(x + 10, 1, 0); c.updateMatrixWorld(); return c }
/** alle Einzelteile zu sehen – einzeln oder in einem gezeichneten Bündel? */
const zuSehen = (g: THREE.Object3D) => { let n = 0; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && o.visible && o.layers.mask & 1) { const x = m.geometry.index!; for (let i = 0; i < x.count; i += 3) if (x.getX(i) !== x.getX(i + 1)) n++ } }); return n / 12 }

describe('Speicher', () => {
  it('abgeräumte Autos und Passanten werden vergessen, sonst läuft der Speicher voll', () => {
    const s = new THREE.Scene(), v = makeVisibility(THREE, s, [], new Set()), zahl: number[] = []
    for (let i = 0; i < 6; i++) { const l = Array.from({ length: 10 }, () => auto()); for (const g of l) s.add(g); v.rebuild(); for (const g of l) s.remove(g); v.rebuild(); zahl.push(v.stats.gemerkt ?? -1) }
    expect(new Set(zahl).size).toBe(1); expect(zahl[0]).toBeGreaterThanOrEqual(0)
  })
})
describe('Nichts darf verschwinden', () => {
  it('Auto fährt weg, während es noch gebündelt wird: aus der Nähe ist jedes Teil wieder da', () => {
    const b = makeBuendler(THREE), s = new THREE.Scene(), g = auto(); s.add(g); const e = b.neu(g); for (let f = 1; f < 40; f++) b.pflege(e, f, true)
    // Bündeln steht in der Schlange; jetzt ist das Auto fern und das Fernbild wird davor fertig
    b.fernbild(g, true); b.arbeite(0); for (let i = 0; i < 6 && !b.fernbild(g, true); i++) b.arbeite(0); while (b.arbeite(50)); expect(b.fernbild(g, true)).toBe(true)
    b.fernbild(g, false); for (let f = 40; f < 44; f++) b.pflege(e, f, true); expect(zuSehen(g)).toBe(6)
    g.children.find((o) => o.name === 't2')!.position.y = 2; for (let f = 44; f < 50; f++) b.pflege(e, f, true); expect(zuSehen(g)).toBe(6)
  })
  it('Auto aus der Garage steht sofort an der neuen Stelle, auch wenn es zuletzt fern war', () => {
    const s = new THREE.Scene(), V = makeVisibility(THREE, s, [], new Set()); V.buendeln = true; const g = auto(); g.position.set(20, 0, 0); s.add(g); const c = cam(0); const bild = (k = c) => { V.begin(k); const o = { n: zuSehen(g), x: g.matrixWorld.elements[12], v: g.visible }; V.end(); return o }
    for (let i = 0; i < 120; i++) bild(); g.position.x = 200; for (let i = 0; i < 60; i++) bild(); s.remove(g); for (let i = 0; i < 100; i++) bild()
    g.position.x = 15; s.add(g); const o = bild(); expect(o.x).toBe(15); expect(o.n).toBe(6); expect(o.v).toBe(true)
  })
  it('bricht ein Bild mittendrin ab, bleibt trotzdem nichts ausgeblendet', () => {
    const s = new THREE.Scene(), V = makeVisibility(THREE, s, [], new Set()), o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()); o.position.set(3000, 0, 0); s.add(o)
    V.begin(cam(0)); expect(o.visible).toBe(false); /* kein end() */ V.begin(cam(2990)); expect(o.visible).toBe(true); V.end(); expect(o.visible).toBe(true)
  })
  it('Teil, das beim Anmelden im Ursprung stand und dann versetzt wurde, wird am neuen Ort gezeichnet', () => {
    const s = new THREE.Scene(), V = makeVisibility(THREE, s, [], new Set()), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial())); s.add(g); V.begin(cam(0)); V.end(); g.position.set(2500, 0, 0); V.begin(cam(2480)); expect(g.visible).toBe(true); expect(g.matrixWorld.elements[12]).toBe(2500); V.end()
  })
})
