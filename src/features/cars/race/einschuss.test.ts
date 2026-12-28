import { expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { einschuss, kopierLoecher, ohneLoecher } from './einschuss'
it('Einschussloch sitzt dort, wo die Kugel trifft, und fährt mit', () => {
  const g = new Proxy({}, { get: (_t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop: () => undefined }) : () => undefined), set: () => true }); vi.stubGlobal('document', { createElement: () => ({ getContext: () => g }) })
  const auto = new THREE.Group(), blech = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), new THREE.MeshStandardMaterial({ color: 'red' })), glas = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2), new THREE.MeshStandardMaterial({ color: 0x0a1015, roughness: 0.05 })); blech.position.y = 0.5; glas.position.y = 1.3; auto.add(blech, glas); auto.position.set(50, 0, 20); auto.rotation.y = Math.PI / 2; auto.updateMatrixWorld(true)
  const p = einschuss(THREE, auto, 50, 0.6, 0, 0, 0, 1)!; expect(p.z).toBeCloseTo(19); expect(p.y).toBeCloseTo(0.6); einschuss(THREE, auto, 50, 1.3, 0, 0, 0, 1); expect(auto.userData.loecher.map((q: number[]) => q[6])).toEqual([0, 1]); expect(einschuss(THREE, auto, 0, 5, 0, 0, 0, 1)).toBeNull()
  const neu = new THREE.Group(); kopierLoecher(THREE, auto, neu); expect(neu.children).toHaveLength(2); ohneLoecher(auto); expect(auto.userData.loecher).toHaveLength(0); expect(neu.userData.loecher).toHaveLength(2)
  for (let i = 0; i < 70; i++) einschuss(THREE, auto, 50, 0.6, 0, 0, 0, 1); expect(auto.userData.loecher).toHaveLength(48); vi.unstubAllGlobals()
})
