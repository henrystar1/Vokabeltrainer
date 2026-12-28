import type * as T from 'three'
import { KLEIN, aus } from './ebene'

/** Blendet Kleinteile aus, die im Bild nur noch wenige Pixel groß wären (über Ebenen, damit `visible` den Besitzern der Teile gehört). Prüft je Bild nur einen Teil der Liste. */
export interface FarCull { add: (roots: T.Object3D[]) => void; tick: (x: number, y: number, z: number, fov: number, fein?: number) => void }
export function makeFarCull(THREE: typeof T, roots: T.Object3D[]): FarCull {
  const list: Array<{ m: T.Object3D; r: number; c: T.Vector3; on: boolean }> = []
  const add = (l: T.Object3D[]) => { for (const root of l) { root.updateMatrixWorld(true); root.traverse((o) => {
    const m = o as T.Mesh; if (!m.isMesh || (m as unknown as T.InstancedMesh).isInstancedMesh || !m.frustumCulled) return
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    const s = m.geometry.boundingSphere, r = (s?.radius ?? 1e9) * m.matrixWorld.getMaxScaleOnAxis(); if (s && r < 14) list.push({ m, r, c: s.center.clone(), on: true })
  }) } }
  add(roots)
  const v = new THREE.Vector3(); let at = 0
  return {
    add,
    tick(x, y, z, fov, fein = 1) {
      const far = (125 / fein) * (66 / Math.max(1.5, fov)), n = Math.min(list.length, Math.ceil(list.length / 12))
      for (let k = 0; k < n; k++) {
        const e = list[at]; at = (at + 1) % list.length; if (e.m.userData.gb) { if (!e.on) { e.on = true; aus(e.m, KLEIN, false) } continue } // gebündelt
        v.copy(e.c).applyMatrix4(e.m.matrixWorld)
        const on = Math.hypot(v.x - x, v.y - y, v.z - z) < e.r * far + 25
        if (on !== e.on) { e.on = on; aus(e.m, KLEIN, !on) }
      }
    },
  }
}
