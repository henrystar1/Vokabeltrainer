import type * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { makeGunModel, moveGun } from './gunMesh'
import { GUNS, type GunKind } from './guns'
import { reloadPose } from './reload'
import { EgoArme } from './egoArme'

type THREE = typeof T
/** Leere Hände: Fäuste, Schlagstock, Kraulen, Tauchen */
export type HandMode = 'fist' | 'baton' | 'swim' | 'dive' | 'frei'
/** Ich-Ansicht: Waffe mit Händen vor der Kamera */
export interface ViewGun { /** Haltung vor dem Bild; `load` = Nachladen 0–1 */ tick: (k: GunKind | null, o: { now: number; dt: number; kickAt: number; load: number | null; /** über das Visier zielen */ ads?: boolean; speed: number; sleeve: string; /** ohne Waffe: was die Hände tun; Schlag 0–1 und Art (0 links, 1 rechts, 2 Haken, 3 Tritt, 4 Schlagstock), Bewegungsphase, Hautfarbe */ hands?: HandMode | null; strike?: number; blow?: number; ph?: number; skin?: string; /** „frei“: wo die linke und rechte Hand sein sollen (Kamera: x links, y oben, z vorn) */ frei?: { l: [number, number, number] | null; r: [number, number, number] | null } | null; /** eigene Figur: ihre Arme werden gezeigt */ figur?: T.Group | null }) => void; /** direkt vor dem Zeichnen an die fertige Kamera heften */ place: (cam: T.PerspectiveCamera) => void; muzzle: (o: T.Vector3) => T.Vector3 | null; dispose: () => void }
/** Höhe der Visierlinie über dem Griff und Abstand der Waffe vom Auge beim Zielen */
const SIGHT: Record<GunKind, [number, number]> = { pistol: [0.1075, 0.4], revolver: [0.118, 0.4], smg: [0.128, 0.2], shotgun: [0.112, 0.24], rifle: [0.146, 0.17], scout: [0.124, 0.2], sniper: [0.143, 0.2], heavy: [0.16, 0.2], rocket: [0.2, 0.3] }
const LIFTED = 1 + 2 ** -20
export function makeViewGun(THREE: THREE, scene: T.Scene): ViewGun {
  const root = new THREE.Group(); root.visible = false; root.name = 'Ich-Waffe'; root.userData.noCast = root.userData.amAuge = true; root.matrixAutoUpdate = false; scene.add(root)
  /** Teile näher als die Nahgrenze der Kamera (0,3 m) würden abgeschnitten, dann sieht man in die Waffe hinein: Tiefe zusammendrücken. So steckt sie auch nie in einer Wand. */
  const near = <M extends T.Material>(src: M): M => { const m = src.clone() as M; m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.004 - gl_Position.w * 0.98;') }; m.customProgramCacheKey = () => 'ich-waffe'; m.transparent = false; m.depthWrite = true; return m }
  const mats = new Map<T.Material, T.Material>(), own = (m: T.Material) => { let q = mats.get(m); if (!q) mats.set(m, (q = near(m))); return q }
  const sleeve = near(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.85 })), skin = near(new THREE.MeshStandardMaterial({ color: '#d9a07d', roughness: 0.6 }))
  const flashM = near(new THREE.MeshBasicMaterial({ color: 0xffd890, toneMapped: false })), flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 1).scale(1, 1, 1.9), flashM)
  // Faust: Handfläche, vier gebogene Finger, Daumen
  const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 12), fist = mergeGeometries([new THREE.SphereGeometry(1, 18, 14).scale(0.03, 0.044, 0.038).translate(0, 0, -0.006), ...[0, 1, 2, 3].map((i) => cap(0.0112, 0.036).rotateZ(Math.PI / 2).translate(0, 0.031 - i * 0.021, 0.029 - Math.abs(i - 1.3) * 0.004)), cap(0.0115, 0.034).rotateX(1.1).translate(0.024, 0.036, 0.004)].map((g) => { const q = g.toNonIndexed(); q.deleteAttribute('uv'); return q }))!
  const fore = new THREE.CylinderGeometry(0.031, 0.044, 1, 18).rotateX(Math.PI / 2).translate(0, 0, -0.5), cuff = new THREE.CylinderGeometry(0.036, 0.036, 0.03, 18).rotateX(Math.PI / 2)
  let kind: GunKind | null = null, gun: T.Group | null = null, bob = 0, out = 0, ads = 0
  const dotM = near(new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })), dot = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateY(Math.PI), dotM), lensM = near(new THREE.MeshBasicMaterial({ color: 0x59b8ff, side: THREE.DoubleSide })), lens = new THREE.Mesh(new THREE.CircleGeometry(0.0195, 30), lensM); lensM.transparent = true; lensM.opacity = 0.1; lensM.depthWrite = false
  const arms = [-1, 1].map((s) => { const h = new THREE.Mesh(fist, skin), a = new THREE.Mesh(fore, sleeve), c = new THREE.Mesh(cuff, sleeve); return { s, h, a, c, elbow: new THREE.Vector3(s < 0 ? -0.13 : 0.3, s < 0 ? -0.27 : -0.36, s < 0 ? -0.36 : -0.24) } })
  // flache Hand fürs Schwimmen, Schlagstock
  const palm = mergeGeometries([new THREE.SphereGeometry(1, 16, 12).scale(0.042, 0.016, 0.048), ...[-1.5, -0.5, 0.5, 1.5].map((i) => cap(0.0098, 0.058).rotateX(Math.PI / 2).translate(i * 0.0205, 0, 0.07 - Math.abs(i) * 0.006)), cap(0.0105, 0.036).rotateX(Math.PI / 2).rotateY(0.7).translate(0.05, 0, 0.012)].map((g) => { const q = g.toNonIndexed(); q.deleteAttribute('uv'); return q }))!
  const stickM = near(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.45 })), stick = new THREE.Group(); { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0165, 0.56, 16).translate(0, 0.2, 0), stickM), knob = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 14, 10).translate(0, 0.48, 0), stickM), ringA = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.006, 8, 18).rotateX(Math.PI / 2).translate(0, 0.056, 0), stickM); stick.add(rod, knob, ringA) }
  const all = new THREE.Group(); root.add(all); for (const a of arms) all.add(a.h, a.a, a.c); all.add(stick); const el = new THREE.Vector3(), gx = new THREE.Vector3(), rest = [0, 1].map(() => new THREE.Vector3(0, -0.5, 0.3)); let mode: HandMode | null = null, sway = 0
  root.traverse((o) => { o.frustumCulled = false; o.castShadow = false })
  const fore0 = (a: (typeof arms)[number], elbow: T.Vector3) => { v.copy(a.h.position).sub(elbow); const l = v.length() || 1; a.a.position.copy(a.h.position).addScaledVector(v, -0.028 / l); a.a.scale.set(1, 1, l); a.a.quaternion.setFromUnitVectors(fwd, v.normalize()); a.c.position.copy(a.a.position); a.c.quaternion.copy(a.a.quaternion) }
  /** Leere Hände */
  const hands = (o: Parameters<ViewGun['tick']>[1], m: HandMode) => {
    if (gun) gun.visible = false; if (mode !== m) { if (!mode) for (const r of rest) r.y = -0.5; mode = m }
    bob += o.dt * Math.min(8, o.speed) * 1.5; sway += o.dt; all.position.set(0, 0, 0); all.rotation.set(0, 0, 0); stick.visible = m === 'baton'
    const w = Math.min(1, o.speed / 5), p = o.strike ?? 9, on = p > 0 && p < 1, k = o.blow ?? 1, ez = (a: number, b: number) => { const q = Math.max(0, Math.min(1, (p - a) / (b - a))); return q * q * (3 - 2 * q) }, fade = on ? ez(0, 0.12) * (1 - ez(0.8, 1)) : 0, wind = on ? ez(0, 0.18) * (1 - ez(0.18, 0.34)) : 0, hit = on ? ez(0.18, 0.36) * (1 - ez(0.5, 0.95)) : 0
    arms.forEach((a, i) => {
      const s = a.s, wet = m === 'swim' || m === 'dive'; a.h.geometry = wet ? palm : fist; e.set(0, 0, 0)
      if (m === 'frei') { const q = s > 0 ? o.frei?.l : o.frei?.r; if (q) at.set(q[0], q[1], q[2]); else at.set(s * 0.26, -0.55, 0.36); el.set(s * 0.29, -0.44, 0.1) } else
      if (m === 'swim') {
        // Kraulen: Hand greift vorn ins Wasser, zieht unter dem Körper durch und schwingt über Wasser zurück; im Stand paddeln
        const g = Math.min(1, o.speed / 1.2), q = (o.ph ?? 0) * 1.5 + (s > 0 ? 0 : Math.PI), c = Math.cos(q), sn = Math.sin(q)
        at.set(s * (0.17 + 0.07 * Math.max(0, -sn)), -0.2 - 0.17 * sn, 0.47 + 0.27 * c).lerp(gx.set(s * (0.3 + 0.09 * Math.sin(sway * 2.4)), -0.27, 0.5 + 0.05 * Math.cos(sway * 2.4)), 1 - g); e.set((0.25 + 0.7 * Math.max(0, sn)) * g, -s * 0.15, s * (0.3 * g + (1 - g) * (0.35 * Math.cos(sway * 2.4)))); el.set(s * 0.3, -0.34 + 0.2 * Math.max(0, -sn) * g, 0.02)
      } else if (m === 'dive') {
        const c = ((o.ph ?? 0) * 0.55) % 1, u = c < 0.4 ? c / 0.4 : 1 - (c - 0.4) / 0.6, q = u * u * (3 - 2 * u) * Math.min(1, o.speed / 1), idle = 1 - Math.min(1, o.speed); at.set(s * (0.06 + q * 0.36 + idle * 0.2), -0.1 - q * 0.12 - idle * 0.08, 0.72 - q * 0.4 - idle * 0.18 + Math.sin(sway * 1.8 + s) * 0.02 * idle); e.set(0.1, s * q * 0.8, s * (0.1 + q * 1.1)); el.set(s * 0.3, -0.32, 0.05)
      } else {
        // locker neben dem Körper, beim Laufen schwingen sie; beim Schlag geht es in die Deckung
        const run = Math.sin(bob + (s > 0 ? 0 : Math.PI)); at.set(s * (0.215 - 0.02 * w), -0.222 + Math.sin(sway * 1.7) * 0.004 + run * 0.022 * w, 0.44 + run * 0.055 * w); if (m === 'baton' && s < 0) at.set(-0.2, -0.2 + run * 0.012 * w, 0.42)
        e.set(0.12, -s * 0.18, s * 1.15); gx.set(s * 0.125, -0.135, 0.4)
        const main = k === 4 ? s < 0 : k === 0 ? s > 0 : s < 0
        if (fade > 0) { if (main && k !== 3) gx.set(s * (0.13 - 0.11 * hit) + s * 0.05 * wind, -0.135 - 0.04 * wind + (k === 2 ? 0.1 * hit - 0.08 * wind : k === 4 ? 0.13 * wind - 0.09 * hit : 0.05 * hit), 0.4 - 0.1 * wind + (k === 2 ? 0.2 : k === 4 ? 0.22 : 0.36) * hit); at.lerp(gx, fade); e.z = s * (1.15 + 0.35 * hit * (main ? 1 : 0)); e.y = -s * 0.1; if (k === 2 && main) e.x = -0.7 * hit }
        if (m === 'baton' && s < 0) { e.z = -0.15; e.x = 0.25 - 0.55 * wind + 1.25 * hit }
        el.set(s * 0.29, -0.44, 0.1)
      }
      const r = rest[i]; r.lerp(at, m === 'frei' ? 1 : Math.min(1, o.dt * (wet ? 22 : 30))); a.h.position.copy(r); a.h.quaternion.setFromEuler(e); if (s < 0 && wet) a.h.scale.set(-1, 1, 1); else a.h.scale.set(1, 1, 1); fore0(a, el)
      if (m === 'baton' && s < 0) { stick.position.copy(a.h.position); stick.quaternion.copy(a.h.quaternion); stick.rotateX(0.35) }
    })
    arme(o, m === 'swim' || m === 'dive' ? 'flach' : 'faust', 0, m === 'baton' ? 1.1 : m === 'frei' ? 0.9 : 0.5 + 0.85 * fade)
  }
  // Echte Arme der eigenen Figur; bis sie geladen sind (oder bei Würfelfiguren) bleiben die einfachen
  const echt = new EgoArme(THREE); all.add(echt.root); const gd = new THREE.Vector3(), gn = new THREE.Vector3(), gp = new THREE.Vector3(), qz = new THREE.Quaternion()
  const arme = (o: Parameters<ViewGun['tick']>[1], art: 'faust' | 'flach' | 'waffe', stuetz: number, ballt = 1) => {
    const da = echt.setze(o.figur ?? null); for (const a of arms) { a.h.visible = a.a.visible = a.c.visible = !da } if (!da) return
    // Die Schultern stehen fest am Körper, auch wenn die Waffe wippt
    qz.copy(all.quaternion).invert(); echt.root.quaternion.copy(qz); echt.root.position.copy(all.position).negate().applyQuaternion(qz); all.updateMatrix()
    for (const a of arms) {
      const s = a.s as 1 | -1, q = a.h.quaternion; gp.copy(a.h.position).applyMatrix4(all.matrix)
      if (art === 'flach') { gd.set(0, 0, 1); gn.set(0, -1, 0) } else if (art === 'waffe' && s > 0) { gd.set(-0.62, 0.1, 0.78).lerp(v.set(-0.35, 0.55, 0.75), stuetz); gn.set(-0.42, 0.9, -0.1).lerp(v.set(-0.9, 0.2, 0.2), stuetz) } else { gd.set(0, 0, 1); gn.set(-s, 0, 0) }
      if (art === 'waffe' && s > 0) { const gq = gun!.quaternion; gd.applyQuaternion(gq); gn.applyQuaternion(gq) } else { gd.applyQuaternion(q); gn.applyQuaternion(q) }
      echt.greif(s, { pos: gp, d: gd.applyQuaternion(all.quaternion), n: gn.applyQuaternion(all.quaternion), faust: art === 'flach' ? 0.12 : art === 'waffe' ? (s > 0 ? 0.72 : 0.86) : ballt, folgt: art === 'faust' ? 0.85 : art === 'flach' ? 0.4 : 0 })
    }
  }
  const fwd = new THREE.Vector3(0, 0, 1), at = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), turn = new THREE.Matrix4().makeRotationY(Math.PI), m4 = new THREE.Matrix4(), cam4 = new THREE.Matrix4()
  const build = (k: GunKind) => {
    if (gun) all.remove(gun); gun = makeGunModel(THREE, k, true); gun.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.material = own(m.material as T.Material) })
    const mz = (gun.userData.info as { muz: [number, number] }).muz; flash.position.set(0, mz[1], mz[0] + 0.06); gun.add(flash); if (k === 'rifle' || k === 'smg') { const y = SIGHT[k][0]; dot.scale.setScalar(k === 'rifle' ? 0.0011 : 0.0013); dot.position.set(0, y, 0.09); lens.position.set(0, y, 0.095); lens.scale.set(k === 'rifle' ? 1 : 0.7, k === 'rifle' ? 1 : 0.8, 1); gun.add(dot, lens) } all.add(gun); root.traverse((o) => { o.frustumCulled = false; o.castShadow = false }); out = 1
  }
  return {
    tick(k, o) {
      if (!Number.isFinite(o.speed)) o.speed = 0 // ein ungültiges Tempo würde die Hände für immer verschwinden lassen
      root.visible = !!k || !!o.hands; if (o.skin) skin.color.set(o.skin); sleeve.color.set(o.sleeve); if (!k) { kind = null; if (o.hands) hands(o, o.hands); else mode = null; return }
      if (mode) { mode = null; stick.visible = false; for (const a of arms) { a.h.geometry = fist; a.h.scale.set(1, 1, 1) } if (gun) gun.visible = true } stick.visible = false
      if (k !== kind) { kind = k; build(k) }
      sleeve.color.set(o.sleeve)
      ads += ((o.ads && o.load === null ? 1 : 0) - ads) * Math.min(1, o.dt * 13)
      const G = GUNS[k], q = reloadPose(k, o.load), env = o.load === null ? 0 : Math.max(0, Math.min(1, o.load / 0.12, (1 - o.load) / 0.12)), r = env * env * (3 - 2 * env), age = (o.now - o.kickAt) / 1000, kick = age < 0.4 ? Math.exp(-age * 12) * G.kick : 0
      // Laufen: nur ein kleines Wippen, das Bild der Waffe bleibt ruhig. Beim Ziehen kommt sie von unten.
      bob += o.dt * Math.min(8, o.speed) * 1.25; out *= Math.exp(-o.dt * 11); const w = Math.min(1, o.speed / 6)
      all.position.set((G.two ? -0.15 : -0.13) + r * 0.07 + Math.sin(bob) * 0.003 * w, -0.2 + r * 0.1 + Math.abs(Math.cos(bob)) * 0.004 * w - out * 0.28, 0.52 + r * 0.02 - kick * 0.06); all.rotation.set(-kick * 0.16 + out * 0.7, 0, 0)
      if (ads > 0.002) { const S = SIGHT[k], z = S[1]; all.position.lerp(v.set(Math.sin(bob) * 0.0012 * w, -S[0] + Math.abs(Math.cos(bob)) * 0.0012 * w, z - kick * 0.05), ads); all.rotation.x *= 1 - ads * 0.92 }
      const g = gun!, info = g.userData.info as { fore: [number, number] }; g.position.set(q.dx, q.dy, q.dz); g.quaternion.setFromEuler(e.set(-q.rx, q.ry, q.rz)); g.updateMatrix(); moveGun(g, q)
      flash.visible = age < 0.045; flash.rotation.z = (o.now * 7.1) % 6.28
      for (const a of arms) {
        if (a.s < 0) at.set(0, -0.026, -0.006); else { at.set(G.two ? 0 : 0.03, info.fore[1] - (G.two ? 0.022 : 0.034), info.fore[0]); at.lerp(v.set(q.hx, q.hy, q.hz), q.hand) }
        at.applyMatrix4(g.matrix); a.h.position.copy(at); a.h.quaternion.copy(g.quaternion); if (a.s > 0) { if (G.two) a.h.rotateZ(1.25 * (1 - q.hand)); a.h.rotateZ(0.5 * q.hand) }
        // Unterarm vom festen Ellbogen zur Hand
        v.copy(at).sub(a.elbow); const l = v.length(); a.a.position.copy(at).addScaledVector(v, -0.028 / l); a.a.scale.set(1, 1, l); a.a.quaternion.setFromUnitVectors(fwd, v.normalize()); a.c.position.copy(a.a.position); a.c.quaternion.copy(a.a.quaternion)
      }
      arme(o, 'waffe', q.hand)
    },
    place(cam) {
      if (!root.visible) return
      cam4.copy(cam.matrixWorld).multiply(turn); root.matrix.copy(cam4); root.matrixWorld.copy(cam4); root.matrixWorld.elements[15] = LIFTED
      for (const c of root.children) c.updateMatrixWorld(true)
    },
    muzzle(o) { if (!gun || !gun.visible || !root.visible) return null; const m = (gun.userData.info as { muz: [number, number] }).muz; m4.copy(gun.matrix).premultiply(all.matrix).premultiply(root.matrix); return o.set(0, m[1], m[0]).applyMatrix4(m4) },
    dispose() { scene.remove(root); echt.dispose(); for (const m of mats.values()) m.dispose(); sleeve.dispose(); skin.dispose(); stickM.dispose(); flashM.dispose(); dotM.dispose(); lensM.dispose() },
  }
}
