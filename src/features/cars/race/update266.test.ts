import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { Batch } from './gfx/meshKit'
import { Stages } from './gfx/stages'
import { bereiteVor, vertreter } from './gfx/vorbereiten'
import { stanze } from './marineMesh'
import { Fahrtenschreiber, type Bericht } from './absturz'

describe('Laden ohne lange Pausen', () => {
  it('Quader aus der Vorlage sind genau wie die von three.js', () => {
    const m = new THREE.MeshBasicMaterial(), g = new THREE.Group(); new Batch(THREE).box(m, 2, 0.5, 7, 3, -1, 12, 0.7, -0.3, 1.1).build(g)
    const a = (g.children[0] as THREE.Mesh).geometry, b = new THREE.BoxGeometry(2, 0.5, 7).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(3, -1, 12), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0.7, 1.1, 'YXZ')), new THREE.Vector3(1, 1, 1)))
    for (const k of ['position', 'normal']) for (let i = 0; i < 72; i++) expect(a.attributes[k].array[i]).toBeCloseTo(b.attributes[k].array[i], 4); expect([...a.index!.array]).toEqual([...b.index!.array])
  })
  it('Ausstanzen schneidet Boden sauber aus und räumt nur Instanzen im Rechteck weg, auch gedreht und verschoben', () => {
    const s = new THREE.Scene(), m = new THREE.MeshBasicMaterial(), boden = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), m), im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, 3), q = new THREE.Matrix4()
    const g = new THREE.Group(); g.position.set(5, 0, 0); g.rotation.y = Math.PI / 2; g.add(im); s.add(boden, g); im.setMatrixAt(0, q.makeTranslation(0, 0, -5)); im.setMatrixAt(1, q.makeTranslation(0, 0, 15)); im.setMatrixAt(2, q.makeTranslation(0, 0, -5).scale(new THREE.Vector3(3, 1, 1)))
    stanze(THREE, s, { x0: -4, x1: 4, z0: -6, z1: 6 }); const weg = [0, 1, 2].map((i) => { im.getMatrixAt(i, q); return q.elements[0] === 0 }); expect(weg).toEqual([true, false, true])
    let F = 0; const p = boden.geometry.attributes.position, ix = boden.geometry.index!; for (let i = 0; i < ix.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i + k))); F += b.sub(a).cross(c.sub(a)).length() / 2 } expect(F).toBeCloseTo(1600 - 8 * 12, 1)
  })
  it('jede Oberfläche wird einmal vorbereitet, in Stapeln', async () => {
    const s = new THREE.Scene(), ms = Array.from({ length: 7 }, () => new THREE.MeshBasicMaterial()), G = new THREE.BoxGeometry(); for (let i = 0; i < 70; i++) s.add(new THREE.Mesh(G, ms[i % 7])); s.add(new THREE.InstancedMesh(G, ms[0], 2)); expect(vertreter(s).length).toBe(8)
    const n: number[] = []; let pausen = 0; await bereiteVor({ compileAsync: async (o: THREE.Object3D) => { let k = 0; o.traverse(() => { k++ }); n.push(k); return o } }, s, new THREE.Camera(), () => false, 3, async () => { pausen++ }); expect(n).toEqual([3, 3, 2]); expect(pausen).toBe(3)
  })
  it('merkt sich den längsten Bauschritt', () => { let t = 0; const q = new Stages(); q.add(() => { t += 5 }, () => { t += 900 }, () => { t += 7 }); while (!q.done) q.step(10, () => t); expect(q.lahm).toEqual({ nr: 2, ms: 900 }) })
  it('eine Pause beim Laden ist kein Absturz, eine im Spiel schon', () => {
    const w = globalThis as unknown as Record<string, unknown>, alt = [w.window, w.document, w.localStorage]; const leer = { addEventListener: () => undefined, removeEventListener: () => undefined, hidden: false }; w.window = leer; w.document = leer; w.localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
    try { const l: Bericht[] = [], f = new Fahrtenschreiber(1, 'x', () => ({ x: 0, y: 0, z: 0, h: 0, lvl: 0, wie: '', fps: 0, msg: '' }), (b) => l.push(b)); f.bild(1000, true); f.bild(13000, true, () => 'Bauschritt 4: 9 ms'); expect(l.length).toBe(0); f.bild(13100); f.bild(22000); expect(l.length).toBe(1); expect(l[0].spur.join()).toContain('Laden stand 12.0 s, Bauschritt 4') } finally { [w.window, w.document, w.localStorage] = alt }
  })
})
