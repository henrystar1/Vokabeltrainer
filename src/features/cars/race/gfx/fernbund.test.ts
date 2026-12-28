import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeFernbund } from './fernbund'

describe('Ferne Viertel', () => {
  const bau = () => { const s = new THREE.Scene(), m = new THREE.MeshStandardMaterial({ color: 0xff0000 }), l = [0, 1, 2, 3].map((i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), i ? m : new THREE.MeshStandardMaterial({ color: 0x00ff00 })); o.position.set(20 + i * 10, 0, 20); s.add(o); return o }); s.updateMatrixWorld(true); const F = makeFernbund(THREE, s), plane = () => { F.plane(l.map((o) => ({ o, x: 0, y: 0, z: 0, r: 4, fixed: false })), 1e6); while (F.baue()); }; plane(); plane(); return { s, l, F } }
  const bild = (F: ReturnType<typeof makeFernbund>, x: number) => { const weg: THREE.Object3D[] = []; F.zeige(x, 0, 2, (o) => weg.push(o as THREE.Object3D)); return weg.length }
  it('aus der Ferne eine Form, aus der Nähe die Einzelteile', () => { const { F } = bau(); expect(F.zahl()).toMatchObject({ bunde: 1, glieder: 4 }); expect(bild(F, 0)).toBe(0); expect(F.wurzel.children[0].visible).toBe(false); expect(bild(F, 2000)).toBe(4); expect(F.wurzel.children[0].visible).toBe(true) })
  it('Verändertes fällt sofort heraus', () => { const { F, l } = bau(); l[2].position.y = 3; expect(bild(F, 2000)).toBe(0); expect(F.zahl().bunde).toBe(0); const b = bau(); b.l[1].geometry.attributes.position.needsUpdate = true; expect(bild(b.F, 2000)).toBe(0) })
})
