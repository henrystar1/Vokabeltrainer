import type * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
type THREE = typeof T
type P2 = [number, number]
type P3 = [number, number, number]
/** Baukasten für kleine Modelle (Fahrräder, Waffen): Formen sammeln und je Material zu einem Netz verschmelzen. Achsen: x quer, y hoch, z nach vorn. */
export function partKit(THREE: THREE) {
  const bag = new Map<T.Material, T.BufferGeometry[]>(), v = (p: P3) => new THREE.Vector3(...p)
  const put = (m: T.Material, geo: T.BufferGeometry): void => { const q = geo.index ? geo.toNonIndexed() : geo; const l = bag.get(m); if (l) l.push(q); else bag.set(m, [q]) }
  return {
    put,
    /** Rohr durch die Punkte; r2 = Radius am Ende (nur gerade Rohre) */
    tube(m: T.Material, r: number, pts: P3[], seg = 12, r2 = r): void {
      if (pts.length > 2) { put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v)), pts.length * 7, r, seg)); return }
      const a = v(pts[0]), b = v(pts[1]), d = b.clone().sub(a), h = d.length(), c = a.add(b).multiplyScalar(0.5)
      put(m, new THREE.CylinderGeometry(r2, r, h, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(c.x, c.y, c.z))
    },
    /** Seitenansicht [z, y] als Körper der Breite w mit gerundeten Kanten; `hole` = Ausschnitt */
    slab(m: T.Material, pts: P2[], w: number, x = 0, round = 0.004, curve = false, hole?: P2[]): void {
      const sh = new THREE.Shape(); if (curve) { sh.moveTo(...pts[0]); sh.splineThru(pts.slice(1).concat([pts[0]]).map((p) => new THREE.Vector2(...p))) } else pts.forEach((p, i) => (i ? sh.lineTo(...p) : sh.moveTo(...p)))
      if (hole) { const h = new THREE.Path(); h.moveTo(...hole[0]); h.splineThru(hole.slice(1).concat([hole[0]]).map((p) => new THREE.Vector2(...p))); sh.holes.push(h) }
      const dp = Math.max(0.0005, w - 2 * round); put(m, new THREE.ExtrudeGeometry(sh, { depth: dp, bevelEnabled: round > 0, bevelSize: round, bevelThickness: round, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -dp / 2).rotateY(-Math.PI / 2).translate(x, 0, 0))
    },
    box(m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0): void { put(m, new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z)) },
    /** Zylinder entlang z (Lauf, Optik) */
    rod(m: T.Material, r: number, z0: number, z1: number, y: number, x = 0, seg = 18, r1 = r): void { put(m, new THREE.CylinderGeometry(r1, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2)) },
    /** Scheibe quer (Achse x) */
    disc(m: T.Material, r: number, w: number, x: number, y: number, z: number, seg = 24): void { put(m, new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2).translate(x, y, z)) },
    flush(to: T.Object3D): Map<T.Material, T.Mesh> {
      const o = new Map<T.Material, T.Mesh>()
      for (const [m, l] of bag) { const geo = mergeGeometries(l); if (geo) { const me = new THREE.Mesh(geo, m); me.castShadow = true; to.add(me); o.set(m, me) } }
      bag.clear(); return o
    },
  }
}
