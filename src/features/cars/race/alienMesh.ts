import type * as T from 'three'
import { Batch } from './gfx/meshKit'
type THREE = typeof T

/** Alien: hager, langgliedrig, feuchte graugrüne Haut, großer Schädel mit schwarzen Augen, Krallen; Knie und Ellbogen beweglich */
export function makeAlienMesh(THREE: THREE): T.Group {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body)
  const skin = new THREE.MeshPhysicalMaterial({ color: 0x6d8063, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 }), dark = new THREE.MeshPhysicalMaterial({ color: 0x050706, roughness: 0.04, clearcoat: 1 }), claw = new THREE.MeshStandardMaterial({ color: 0x23251f, roughness: 0.4 }), vein = new THREE.MeshStandardMaterial({ color: 0x9fd8b0, emissive: 0x3fae78, emissiveIntensity: 0.7, roughness: 0.5 })
  const ball = () => new THREE.SphereGeometry(1, 20, 14), lathe = (p: Array<[number, number]>) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 14)
  const into = (o: T.Object3D, f: (b: Batch) => void) => { const b = new Batch(THREE); f(b); b.build(o) }
  into(body, (b) => {
    b.geo(lathe([[0.02, 0.92], [0.12, 0.95], [0.1, 1.08], [0.16, 1.26], [0.19, 1.4], [0.13, 1.5], [0.05, 1.56], [0.045, 1.68]]), skin, 0, 0, 0, 0, 0, 0, [1.1, 1, 0.75])
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.geo(new THREE.TorusGeometry(0.125 + i * 0.012, 0.009, 5, 14, 1.5), skin, 0, 1.18 + i * 0.065, 0.012, s > 0 ? -0.2 : Math.PI - 1.3, Math.PI / 2)
    for (let i = 0; i < 6; i++) b.geo(new THREE.ConeGeometry(0.018, 0.07, 6), claw, 0, 1.05 + i * 0.085, -0.115 - Math.sin(i * 0.6) * 0.03, 0, -1.9)
    b.geo(ball(), skin, 0, 1.83, 0.02, 0, -0.12, 0, [0.145, 0.19, 0.2]); b.geo(ball(), skin, 0, 1.92, -0.09, 0, 0, 0, [0.14, 0.14, 0.17]); b.geo(ball(), skin, 0, 1.69, 0.09, 0, 0, 0, [0.07, 0.06, 0.08])
    for (const s of [-1, 1]) { b.geo(ball(), dark, s * 0.075, 1.82, 0.155, s * 0.45, 0.15, s * 0.5, [0.052, 0.078, 0.03]); b.geo(new THREE.CapsuleGeometry(0.007, 0.16, 3, 6), vein, s * 0.06, 2.0, -0.03, 0, 1.1, s * 0.35) }
    b.box(claw, 0.06, 0.008, 0.02, 0, 1.665, 0.16)
  })
  const joint = (o: T.Object3D, x: number, y: number, z = 0) => { const j = new THREE.Group(); j.position.set(x, y, z); o.add(j); return j }
  const u: Record<string, T.Object3D> = { body }
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const leg = joint(body, s * 0.1, 0.96), knee = joint(leg, 0, -0.46), arm = joint(body, s * 0.2, 1.42), el = joint(arm, 0, -0.38)
    into(leg, (b) => b.geo(lathe([[0.01, 0.05], [0.075, 0], [0.07, -0.15], [0.04, -0.4], [0.045, -0.48], [0.01, -0.5]]), skin)); into(knee, (b) => { b.geo(lathe([[0.01, 0.02], [0.045, 0], [0.05, -0.12], [0.028, -0.4], [0.01, -0.44]]), skin); b.geo(ball(), skin, 0, -0.455, 0.05, 0, 0, 0, [0.045, 0.035, 0.12]); for (const t of [-0.03, 0, 0.03]) b.geo(new THREE.ConeGeometry(0.014, 0.08, 6), claw, t, -0.465, 0.18, t * 6, Math.PI / 2) })
    into(arm, (b) => { b.geo(ball(), skin, 0, 0, 0, 0, 0, 0, [0.06, 0.06, 0.06]); b.geo(lathe([[0.01, 0.02], [0.045, 0], [0.034, -0.2], [0.03, -0.38], [0.01, -0.4]]), skin) }); into(el, (b) => { b.geo(lathe([[0.01, 0.02], [0.034, 0], [0.036, -0.1], [0.02, -0.38], [0.01, -0.4]]), skin); for (const t of [-0.03, 0, 0.03]) { b.geo(new THREE.CapsuleGeometry(0.009, 0.12, 3, 6), skin, t, -0.46, 0.01, 0, 0.25, t * 3); b.geo(new THREE.ConeGeometry(0.01, 0.07, 6), claw, t * 1.5, -0.55, -0.015, 0, Math.PI) } })
    u[`leg${n}`] = leg; u[`knee${n}`] = knee; u[`arm${n}`] = arm; u[`el${n}`] = el
  }
  g.userData = u
  return g
}
/** Haltung: geducktes, federndes Laufen; Schlag; Taumeln; Umfallen (dead 0–1) */
export function poseAlien(g: T.Group, ph: number, sp: number, atk: number, stun: number, dead: number): void {
  const u = g.userData as Record<string, T.Group>, a = Math.min(1, sp / 4), s = Math.sin(ph), k = (p: number) => Math.max(0, Math.cos(p)) * a
  u.legL.rotation.x = -0.28 - s * 0.75 * a; u.legR.rotation.x = -0.28 + s * 0.75 * a; u.kneeL.rotation.x = 0.55 + k(ph) * 0.95; u.kneeR.rotation.x = 0.55 + k(ph + Math.PI) * 0.95
  const strike = atk > 0 ? Math.sin((1 - atk / 0.45) * Math.PI) : 0
  u.armL.rotation.x = -0.5 + s * 0.5 * a - strike * 1.5; u.armR.rotation.x = -0.5 - s * 0.5 * a - strike * 1.9; u.elL.rotation.x = u.elR.rotation.x = -0.9 + strike * 0.7
  u.body.rotation.x = 0.24 + a * 0.16 - (stun > 0 ? 0.5 : 0) - dead * 1.6; u.body.rotation.z = Math.sin(ph) * 0.05 * a; u.body.position.y = -0.09 + Math.abs(Math.cos(ph)) * 0.06 * a + dead * 0.12
}

/** UFO: silberne Scheibe mit Glaskuppel, bunten Lichtern und Lichtstrahl nach unten */
export function makeUfoMesh(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 })); disc.scale.set(5, 0.9, 5); g.add(disc)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.65 })); dome.position.y = 0.5; g.add(dome)
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfacc15 : 0xf472b6 })); l.position.set(Math.sin(a) * 4.5, 0, Math.cos(a) * 4.5); g.add(l) }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }))
  beam.name = 'beam'; g.add(beam)
  return g
}
