import type * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { makeGunModel, moveGun } from './gunMesh'
import { GUNS, type GunKind } from './guns'
import { reloadPose } from './reload'

type THREE = typeof T
/** Ich-Ansicht: Waffe mit Händen vor der Kamera */
export interface ViewGun { /** Haltung vor dem Bild; `load` = Nachladen 0–1 */ tick: (k: GunKind | null, o: { now: number; dt: number; kickAt: number; load: number | null; speed: number; sleeve: string }) => void; /** direkt vor dem Zeichnen an die fertige Kamera heften */ place: (cam: T.PerspectiveCamera) => void; muzzle: (o: T.Vector3) => T.Vector3 | null; dispose: () => void }
const LIFTED = 1 + 2 ** -20
export function makeViewGun(THREE: THREE, scene: T.Scene): ViewGun {
  const root = new THREE.Group(); root.visible = false; root.name = 'Ich-Waffe'; root.userData.noCast = true; root.matrixAutoUpdate = false; scene.add(root)
  /** Teile näher als die Nahgrenze der Kamera (0,3 m) würden abgeschnitten, dann sieht man in die Waffe hinein: Tiefe zusammendrücken. So steckt sie auch nie in einer Wand. */
  const near = <M extends T.Material>(src: M): M => { const m = src.clone() as M; m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.004 - gl_Position.w * 0.98;') }; m.customProgramCacheKey = () => 'ich-waffe'; m.transparent = false; m.depthWrite = true; return m }
  const mats = new Map<T.Material, T.Material>(), own = (m: T.Material) => { let q = mats.get(m); if (!q) mats.set(m, (q = near(m))); return q }
  const sleeve = near(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85 })), skin = near(new THREE.MeshStandardMaterial({ color: '#d9a07d', roughness: 0.6 }))
  const flashM = near(new THREE.MeshBasicMaterial({ color: 0xffd890, toneMapped: false })), flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 1).scale(1, 1, 1.9), flashM)
  // Faust: Handfläche, vier gebogene Finger, Daumen
  const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 12), fist = mergeGeometries([new THREE.SphereGeometry(1, 18, 14).scale(0.03, 0.044, 0.038).translate(0, 0, -0.006), ...[0, 1, 2, 3].map((i) => cap(0.0112, 0.036).rotateZ(Math.PI / 2).translate(0, 0.031 - i * 0.021, 0.029 - Math.abs(i - 1.3) * 0.004)), cap(0.0115, 0.034).rotateX(1.1).translate(0.024, 0.036, 0.004)].map((g) => { const q = g.toNonIndexed(); q.deleteAttribute('uv'); return q }))!
  const fore = new THREE.CylinderGeometry(0.031, 0.044, 1, 18).rotateX(Math.PI / 2).translate(0, 0, -0.5), cuff = new THREE.CylinderGeometry(0.036, 0.036, 0.03, 18).rotateX(Math.PI / 2)
  let kind: GunKind | null = null, gun: T.Group | null = null, bob = 0, out = 0
  const arms = [-1, 1].map((s) => { const h = new THREE.Mesh(fist, skin), a = new THREE.Mesh(fore, sleeve), c = new THREE.Mesh(cuff, sleeve); return { s, h, a, c, elbow: new THREE.Vector3(s < 0 ? -0.13 : 0.3, s < 0 ? -0.27 : -0.36, s < 0 ? -0.36 : -0.24) } })
  const all = new THREE.Group(); root.add(all); for (const a of arms) all.add(a.h, a.a, a.c)
  const fwd = new THREE.Vector3(0, 0, 1), at = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), turn = new THREE.Matrix4().makeRotationY(Math.PI), m4 = new THREE.Matrix4(), cam4 = new THREE.Matrix4()
  const build = (k: GunKind) => {
    if (gun) all.remove(gun); gun = makeGunModel(THREE, k, true); gun.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.material = own(m.material as T.Material) })
    const mz = (gun.userData.info as { muz: [number, number] }).muz; flash.position.set(0, mz[1], mz[0] + 0.06); gun.add(flash); all.add(gun); root.traverse((o) => { o.frustumCulled = false; o.castShadow = false }); out = 1
  }
  return {
    tick(k, o) {
      root.visible = !!k; if (!k) { kind = null; return }
      if (k !== kind) { kind = k; build(k) }
      sleeve.color.set(o.sleeve)
      const G = GUNS[k], q = reloadPose(k, o.load), env = o.load === null ? 0 : Math.max(0, Math.min(1, o.load / 0.12, (1 - o.load) / 0.12)), r = env * env * (3 - 2 * env), age = (o.now - o.kickAt) / 1000, kick = age < 0.4 ? Math.exp(-age * 12) * G.kick : 0
      // Laufen: nur ein kleines Wippen, das Bild der Waffe bleibt ruhig. Beim Ziehen kommt sie von unten.
      bob += o.dt * Math.min(8, o.speed) * 1.25; out *= Math.exp(-o.dt * 11); const w = Math.min(1, o.speed / 6)
      all.position.set((G.two ? -0.15 : -0.13) + r * 0.07 + Math.sin(bob) * 0.003 * w, -0.2 + r * 0.1 + Math.abs(Math.cos(bob)) * 0.004 * w - out * 0.28, 0.52 + r * 0.02 - kick * 0.06); all.rotation.set(-kick * 0.16 + out * 0.7, 0, 0)
      const g = gun!, info = g.userData.info as { fore: [number, number] }; g.position.set(q.dx, q.dy, q.dz); g.quaternion.setFromEuler(e.set(-q.rx, q.ry, q.rz)); g.updateMatrix(); moveGun(g, q)
      flash.visible = age < 0.045; flash.rotation.z = (o.now * 7.1) % 6.28
      for (const a of arms) {
        if (a.s < 0) at.set(0, -0.026, -0.006); else { at.set(G.two ? 0 : 0.03, info.fore[1] - (G.two ? 0.022 : 0.034), info.fore[0]); at.lerp(v.set(q.hx, q.hy, q.hz), q.hand) }
        at.applyMatrix4(g.matrix); a.h.position.copy(at); a.h.quaternion.copy(g.quaternion); if (a.s > 0) { if (G.two) a.h.rotateZ(1.25 * (1 - q.hand)); a.h.rotateZ(0.5 * q.hand) }
        // Unterarm vom festen Ellbogen zur Hand
        v.copy(at).sub(a.elbow); const l = v.length(); a.a.position.copy(at).addScaledVector(v, -0.028 / l); a.a.scale.set(1, 1, l); a.a.quaternion.setFromUnitVectors(fwd, v.normalize()); a.c.position.copy(a.a.position); a.c.quaternion.copy(a.a.quaternion)
      }
    },
    place(cam) {
      if (!root.visible) return
      cam4.copy(cam.matrixWorld).multiply(turn); root.matrix.copy(cam4); root.matrixWorld.copy(cam4); root.matrixWorld.elements[15] = LIFTED
      for (const c of root.children) c.updateMatrixWorld(true)
    },
    muzzle(o) { if (!gun || !root.visible) return null; const m = (gun.userData.info as { muz: [number, number] }).muz; m4.copy(gun.matrix).premultiply(all.matrix).premultiply(root.matrix); return o.set(0, m[1], m[0]).applyMatrix4(m4) },
    dispose() { scene.remove(root); for (const m of mats.values()) m.dispose(); sleeve.dispose(); skin.dispose(); flashM.dispose() },
  }
}
