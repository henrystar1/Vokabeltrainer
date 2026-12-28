import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { swatRig } from '../swatDoors'
import { makeBuendler, sorte } from './buendel'

const mat = (c: number, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r })
const zimmer = () => { const g = new THREE.Group(), l: THREE.Mesh[] = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(i * 1000 + 5)); m.position.set(i * 2, 0, 0); g.add(m); l.push(m) } return { g, l } }
const ruhe = (b: ReturnType<typeof makeBuendler>, e: ReturnType<ReturnType<typeof makeBuendler>['neu']>, von: number, n = 40) => { for (let i = 0; i < n; i++) { b.pflege(e, von + i, true); b.arbeite(50) } return von + n }
const gezeichnet = (g: THREE.Object3D) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible && o.layers.mask & 1) n++ }); return n }
describe('Bündeln', () => {
  it('fasst Unbewegtes trotz verschiedener Farben zu einer Form zusammen', () => { const b = makeBuendler(THREE), { g, l } = zimmer(), e = b.neu(g); ruhe(b, e, 1); expect(gezeichnet(g)).toBe(1); const q = g.children.find((o) => o.userData.buendel) as THREE.Mesh; expect(q.geometry.boundingSphere!.center.x).toBeCloseTo(5, 1); expect(l[0].layers.mask & 1).toBe(0); const c = q.geometry.attributes.color; expect(c.getZ(0)).toBeCloseTo((l[0].material as THREE.MeshStandardMaterial).color.b, 4) })
  it('löst bewegte, umgefärbte und ausgeblendete Teile sofort heraus', () => {
    const b = makeBuendler(THREE), { g, l } = zimmer(), e = b.neu(g); let f = ruhe(b, e, 1); l[2].position.y = 3; b.pflege(e, f++, true); expect(gezeichnet(g)).toBe(2); expect(l[2].matrixWorld.elements[13]).toBeCloseTo(3); l[2].position.y = 4; b.pflege(e, f++, true); expect(l[2].matrixWorld.elements[13]).toBeCloseTo(4)
    ;(l[3].material as THREE.MeshStandardMaterial).color.set(0xff0000); b.pflege(e, f++, true); expect(l[3].layers.mask & 1).toBe(1); l[4].visible = false; b.pflege(e, f++, true); const q = g.children.find((o) => o.userData.buendel) as THREE.Mesh; expect([...q.geometry.index!.array].filter((_v, i, a) => i % 3 === 0 && (a[i] !== a[i + 1] || a[i] !== a[i + 2])).length).toBe(3 * 12)
  })
  it('neue und entfernte Kinder stimmen, die ganze Gruppe darf fahren', () => { const b = makeBuendler(THREE), { g, l } = zimmer(), e = b.neu(g); let f = ruhe(b, e, 1); const x = new THREE.Mesh(new THREE.BoxGeometry(), mat(1)); x.position.x = 9; g.add(x); b.pflege(e, f++, true); expect(x.matrixWorld.elements[12]).toBe(9); g.remove(l[0]); b.pflege(e, f++, true); expect(l[0].layers.mask & 1).toBe(1); g.position.z = 50; b.pflege(e, f++, true); expect((g.children.find((o) => o.userData.buendel) as THREE.Mesh).matrixWorld.elements[14]).toBe(50); expect(x.matrixWorld.elements[14]).toBe(50) })
  it('Durchsichtiges, Texturen und Leuchtendes behalten ihr eigenes Material', () => { expect(sorte(mat(1))).not.toBeNull(); const t = mat(1); t.transparent = true; expect(sorte(t)).toBeNull(); const m = mat(1); m.map = new THREE.Texture(); expect(sorte(m)).toBeNull(); const l = mat(1); l.emissive.set(0xffffff); expect(sorte(l)).toBeNull() })
  it('SWAT-Türen schneiden nie in ein Bündel', () => { const b = makeBuendler(THREE), { g, l } = zimmer(); for (const m of l) { m.geometry.translate(m.position.x * 0.1, 1.4, -3); m.position.set(0, 0, 0) } const e = b.neu(g); let f = ruhe(b, e, 1); const q = g.children.find((o) => o.userData.buendel) as THREE.Mesh, alt = q.geometry, rig = swatRig(THREE, g, true); expect(q.geometry).toBe(alt); for (let i = 0; i < 5; i++) b.pflege(e, f++, true); rig.drop(); for (let i = 0; i < 5; i++) b.pflege(e, f++, true); expect(l.every((m) => m.layers.mask & 1)).toBe(true) })
})
