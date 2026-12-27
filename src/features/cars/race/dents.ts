import type * as T from 'three'
type THREE = typeof import('three')

/** Echte Dellen: Ein Aufprall drückt die Ecken der Karosserie rund um die Aufprallstelle nach innen. Autos teilen sich ihre Form,
 *  darum bekommt ein Auto bei der ersten Delle eine eigene Kopie. Kopien von Autos, die nicht mehr in der Szene sind, räumt `sweepDents` weg. */
interface Own { mesh: T.Mesh; orig: T.BufferGeometry }
const own = new Map<T.Object3D, { list: Own[]; gone: number; n: number; log: number[][] }>()
const MAX_DENTS = 14
const noise = (x: number, y: number, z: number) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.5; return s - Math.floor(s) }
const skip = (o: T.Object3D, wheels: ReadonlySet<T.Object3D>) => wheels.has(o) || o.type === 'Sprite' || o.userData.noDent === true

/** (x, y, z) = Aufprallstelle im Auto (x links, z vorne), `depth` in Metern, `r` = Umkreis */
export function dentCar(THREE: THREE, g: T.Group, x: number, y: number, z: number, depth: number, r = 1.15): boolean {
  const ud = g.userData, wheels = new Set((ud.wheels ?? []) as T.Object3D[]); let e = own.get(g)
  if (!e) { e = { list: [], gone: 0, n: 0, log: [] }; own.set(g, e) } if (e.n >= MAX_DENTS) return false
  e.n++; g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert(), m = new THREE.Matrix4(), mi = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3(x, y, z), into = new THREE.Vector3(-x, 0, -z * 0.8).normalize(), d = new THREE.Vector3(); let hit = false
  const walk = (q: T.Object3D) => {
    if (skip(q, wheels)) return
    const me = q as T.Mesh
    if (me.isMesh && !(me as unknown as { isInstancedMesh?: boolean }).isInstancedMesh && me.geometry?.getAttribute('position')?.count > 20 && !(me.material as T.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial) {
      m.multiplyMatrices(inv, me.matrixWorld); mi.copy(m).invert()
      me.geometry.boundingSphere ?? me.geometry.computeBoundingSphere(); const s = me.geometry.boundingSphere!; v.copy(s.center).applyMatrix4(m)
      if (v.distanceTo(c) < s.radius * m.getMaxScaleOnAxis() + r) {
        let o = e!.list.find((k) => k.mesh === me); const src = me.geometry, p0 = src.getAttribute('position') as T.BufferAttribute; let p = p0, nr = src.getAttribute('normal') as T.BufferAttribute | undefined, touched = false
        for (let i = 0; i < p0.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m); const l = v.distanceTo(c); if (l > r) continue
          if (!o) { const geo = src.clone(); o = { mesh: me, orig: src }; e!.list.push(o); me.geometry = geo; p = geo.getAttribute('position') as T.BufferAttribute; nr = geo.getAttribute('normal') as T.BufferAttribute | undefined }
          const f = (1 - l / r) ** 1.5, w = noise(Math.round(v.x * 5), Math.round(v.y * 5), Math.round(v.z * 5)), k = depth * f * (0.55 + w * 0.8); d.copy(into).multiplyScalar(k); d.y -= k * 0.25; v.add(d); v.applyMatrix4(mi); p.setXYZ(i, v.x, v.y, v.z)
          if (nr) { n.fromBufferAttribute(nr, i); n.x += (w - 0.5) * f * 1.3; n.y += (noise(w * 9, i % 7, 2) - 0.5) * f * 0.9; n.z += (0.5 - w) * f * 1.1; n.normalize(); nr.setXYZ(i, n.x, n.y, n.z) }
          touched = true
        }
        if (touched) { hit = true; p.needsUpdate = true; if (nr) nr.needsUpdate = true; me.geometry.computeBoundingSphere() }
      }
    }
    for (const k of q.children) walk(k)
  }
  for (const k of g.children) walk(k)
  ud.dents = e.n; if (hit) e.log.push([x, y, z, depth, r]); else e.n--; return hit
}
/** Wie neu (Werkstatt) */
export function undent(g: T.Object3D): void { const e = own.get(g); if (!e) return; for (const o of e.list) { const c = o.mesh.geometry; o.mesh.geometry = o.orig; if (c !== o.orig) c.dispose() } own.delete(g); g.userData.dents = 0 }
export const dentsOf = (g: T.Object3D): number => own.get(g)?.n ?? 0
/** Alle paar Sekunden: Kopien von Autos freigeben, die seit zwei Durchgängen nirgends mehr hängen */
export function sweepDents(): void { for (const [g, e] of [...own]) { if (g.parent) { e.gone = 0; continue } if (++e.gone >= 2) undent(g) } }

/** Räder als Bits: 1 vorne links, 2 vorne rechts, 4 hinten links, 8 hinten rechts */
export const wheelBit = (x: number, z: number): number => (z >= 0 ? 1 : 4) * (x >= 0 ? 1 : 2)
export const wheelCount = (w: number): number => (w & 1) + ((w >> 1) & 1) + ((w >> 2) & 1) + ((w >> 3) & 1)
/** Welches Rad reißt bei diesem Aufprall ab? 0 = keins. `dd` = Schaden dieses Aufpralls, `dmg` = Schaden gesamt */
export function wheelLoss(dd: number, dmg: number, lost: number, x: number, z: number, rnd = Math.random()): number {
  if (dmg < 45 || wheelCount(lost) >= 3) return 0
  if (rnd > (dd - 7) / 26 + (dmg - 45) / 260) return 0
  const b = wheelBit(x || 0.01, z || 0.01); return lost & b ? 0 : b
}
/** Dellen auf ein neues Modell desselben Autos übertragen (Ein- und Aussteigen baut das Auto neu) */
export function copyDents(THREE: THREE, from: T.Group, to: T.Group): void { const e = own.get(from); if (e && from !== to) for (const q of [...e.log]) dentCar(THREE, to, q[0], q[1], q[2], q[3], q[4]) }
