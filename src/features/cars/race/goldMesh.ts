import type * as T from 'three'
import { goldCoins } from './goldCoins'

type THREE = typeof T
export interface GoldFx { mesh: T.InstancedMesh; tick: (now: number, x: number, z: number) => void; hide: (i: number) => void; y: number[] }
/** 200 drehende Münzen mit geprägter 200 und Leuchtring; gezeichnet werden nur die in der Nähe */
export function buildGold(THREE: THREE, scene: T.Scene, ground: (x: number, z: number) => number, got: Set<number>): GoldFx {
  const L = goldCoins(), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')
  if (g) { const q = g.createRadialGradient(100, 90, 20, 128, 128, 140); q.addColorStop(0, '#fff3b0'); q.addColorStop(0.5, '#f2bd2f'); q.addColorStop(1, '#a86f0c'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#8a5a08'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.font = '900 104px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a5a08'; g.fillText('200', 131, 137, 170); g.fillStyle = '#ffe98a'; g.fillText('200', 127, 132, 170) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45 }), edge = new THREE.MeshStandardMaterial({ color: 0xd9a020, roughness: 0.3, metalness: 0.9, emissive: 0x8a5a08, emissiveIntensity: 0.5 })
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 40).rotateX(Math.PI / 2), [edge, face, face], 40); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = false; mesh.userData.noCast = true; scene.add(mesh)
  const y = L.map((q) => (q.on === 'dach' ? q.y : ground(q.x, q.z) + q.y)), m = new THREE.Matrix4(), e = new THREE.Euler(), rot = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); let near: number[] = [], at = -1e9
  return {
    mesh, y, hide(i) { near = near.filter((k) => k !== i) },
    tick(now, x, z) {
      if (now - at > 400) { at = now; near = L.map((_, i) => i).filter((i) => !got.has(i) && Math.hypot(L[i].x - x, L[i].z - z) < 170).slice(0, 40) }
      near.forEach((i, k) => { m.compose(v.set(L[i].x, y[i] + Math.sin(now / 500 + i) * 0.12, L[i].z), rot.setFromEuler(e.set(0, now / 700 + i, 0)), one); mesh.setMatrixAt(k, m) })
      mesh.count = near.length; mesh.instanceMatrix.needsUpdate = true
    },
  }
}
