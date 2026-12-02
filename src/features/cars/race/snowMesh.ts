import type * as T from 'three'
import { CITY, city } from './city'
import { LAKE } from './lake'

type THREE = typeof import('three')
const FLAKES = 1400, BOX = 70, TOP = 38

/** Schnee: Decke auf dem Boden und auf den Dächern (Deckkraft = Schneehöhe), fallende Flocken um die Kamera. */
export interface Snow { set: (cover: number, snowing: number, show: boolean) => void; tick: (ms: number) => void }
export function buildSnow(THREE: THREE, scene: T.Scene, follow: T.Object3D): Snow {
  // Bodendecke: großes Rechteck mit Loch für den See (dort liegt das Wasser)
  const H = 3200
  const shape = new THREE.Shape([new THREE.Vector2(-H, -H), new THREE.Vector2(H, -H), new THREE.Vector2(H, H), new THREE.Vector2(-H, H)])
  shape.holes.push(new THREE.Path([new THREE.Vector2(LAKE.x0, -LAKE.z0), new THREE.Vector2(LAKE.x0, -LAKE.z1), new THREE.Vector2(LAKE.x1, -LAKE.z1), new THREE.Vector2(LAKE.x1, -LAKE.z0)]))
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 1, emissive: 0xdfe8f5, emissiveIntensity: 0.55, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const sheet = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), sheetMat)
  sheet.position.y = 0.035; sheet.renderOrder = 1; sheet.visible = false; scene.add(sheet)
  // Dächer: dünne weiße Platten
  const bl = city().buildings.filter((b) => !b.hid && b.h > 1)
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 1, emissive: 0xdfe8f5, emissiveIntensity: 0.5, transparent: true, opacity: 0 })
  const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.35, 1), roofMat, bl.length)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion()
  bl.forEach((b, i) => { m.compose(new THREE.Vector3(b.x, b.h + 0.17, b.z), q, new THREE.Vector3(b.w + 0.3, 1, b.d + 0.3)); roofs.setMatrixAt(i, m) })
  roofs.instanceMatrix.needsUpdate = true; roofs.frustumCulled = false; roofs.visible = false; scene.add(roofs)
  void CITY
  // Flocken
  const pos = new Float32Array(FLAKES * 3), seed = new Float32Array(FLAKES * 3)
  for (let i = 0; i < FLAKES; i++) { seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random() }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const dc = document.createElement('canvas'); dc.width = dc.height = 32
  const dg = dc.getContext('2d')!; const rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.55, 'rgba(255,255,255,0.8)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32)
  const fm = new THREE.PointsMaterial({ color: 0xffffff, map: new THREE.CanvasTexture(dc), alphaTest: 0.02, size: 0.3, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true })
  const flakes = new THREE.Points(geo, fm); flakes.frustumCulled = false; flakes.visible = false; follow.add(flakes)
  let falling = 0, t = 0
  return {
    set(cover, snowing, show) {
      sheet.visible = cover > 0.02; sheetMat.opacity = 0.92 * cover
      roofs.visible = cover > 0.02; roofMat.opacity = Math.min(1, cover * 1.2)
      falling = show ? snowing : 0; flakes.visible = falling > 0.02; fm.opacity = 0.9 * falling
    },
    tick(ms) {
      if (!flakes.visible) return
      t = ms / 1000
      const a = geo.getAttribute('position') as T.BufferAttribute
      const live = Math.floor(FLAKES * Math.max(0.15, falling))
      for (let i = 0; i < FLAKES; i++) {
        if (i >= live) { a.setXYZ(i, 0, -999, 0); continue }
        const sx = seed[i * 3], sy = seed[i * 3 + 1], sz = seed[i * 3 + 2], sp = 2.2 + sy * 2.2
        const y = TOP - ((sy * TOP + t * sp) % TOP)
        a.setXYZ(i, (sx - 0.5) * BOX + Math.sin(t * 0.7 + sz * 12) * 1.6, y, (sz - 0.5) * BOX + Math.cos(t * 0.6 + sx * 12) * 1.6)
      }
      a.needsUpdate = true
    },
  }
}
