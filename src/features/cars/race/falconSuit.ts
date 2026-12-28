import type * as T from 'three'
import { halter } from './halter'
import { unterAnzug } from './menschMesh'
import { helmHalter } from './ironSuit'
type THREE = typeof T
export const FALCON_BIT = 1048576
interface Falcon { t0: number; parts: Array<{ g: T.Object3D; at: number }>; wings: T.Group[]; flames: T.Mesh[]; k: number; last: number; done: boolean }

/** Fluganzug „Sturmfalke“ (eigener Entwurf): helle Keramikplatten auf nachtblauem Unteranzug, Helm mit Federkamm und schmalem Sehschlitz, ausklappende Klingenflügel und Wadendüsen. */
export function addFalconSuit(THREE: THREE, m: T.Group): void {
  if (m.userData.falcon) return
  const u = m.userData as Record<string, T.Object3D>, inner = halter(m, 'brust', (m.children[0] as T.Group | undefined) ?? m), human = !!m.userData.human
  const plate = new THREE.MeshPhysicalMaterial({ color: 0xe9e4d6, roughness: 0.28, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.15 }), navy = new THREE.MeshStandardMaterial({ color: 0x14223d, roughness: 0.55, metalness: 0.35 }), steel = new THREE.MeshStandardMaterial({ color: 0x5b6675, roughness: 0.3, metalness: 0.9 }), teal = new THREE.MeshBasicMaterial({ color: 0x35f0c8 })
  const f: Falcon = { t0: performance.now(), parts: [], wings: [], flames: [], k: 0, last: performance.now(), done: false }
  ;(m.userData.haarWeg as (() => void) | undefined)?.(); if (human) unterAnzug(m, navy) // Unteranzug
  const helm = helmHalter(THREE, m, navy)
  const add = (to: T.Object3D, mat: T.Material, geo: T.BufferGeometry, x: number, y: number, z: number, at: number, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = true; q.scale.setScalar(0.001); to.add(q); f.parts.push({ g: q, at }); return q }
  /** gewölbte Platte: Ausschnitt einer Kugelschale, in Form gezogen */
  const shell = (w: number, h: number, d: number, open = 2.5) => new THREE.SphereGeometry(1, 22, 14, Math.PI / 2 - open / 2, open, 0.35, 2.44).scale(w, h, d)
  /** spitze Platte aus Umriss [x, y] */
  const cut = (pts: Array<[number, number]>, t: number) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).translate(0, 0, -t / 2) }
  for (const [n, sd] of [['L', 1], ['R', -1]] as const) {
    const leg = u[`leg${n}`], knee = u[`knee${n}`] ?? leg, arm = u[`arm${n}`], el = u[`elbow${n}`] ?? arm, dk = knee === leg ? -0.4 : 0, de = el === arm ? -0.28 : 0, o = sd > 0 ? 0 : 0.08
    add(leg, plate, shell(0.098, 0.2, 0.115), 0, -0.2, 0.004, 0.45 + o); add(leg, teal, new THREE.BoxGeometry(0.008, 0.2, 0.012), sd * 0.093, -0.2, 0.03, 0.8)
    add(knee, steel, cut([[-0.05, 0.02], [0, 0.085], [0.05, 0.02], [0, -0.07]], 0.03), 0, dk + 0.02, 0.085, 0.4 + o)
    add(knee, plate, shell(0.082, 0.19, 0.098), 0, dk - 0.2, 0.004, 0.2 + o); add(knee, plate, new THREE.CapsuleGeometry(0.062, 0.13, 6, 14).rotateX(Math.PI / 2).scale(0.92, 0.7, 1), 0, dk - 0.42, 0.055, o)
    add(knee, steel, new THREE.CylinderGeometry(0.03, 0.042, 0.13, 14), 0, dk - 0.16, -0.1, 0.5 + o, 0.12)
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.42, 12, 1, true).rotateX(Math.PI).translate(0, -0.21, 0), new THREE.MeshBasicMaterial({ color: 0x9ffbe6, transparent: true, opacity: 0.75, depthWrite: false })); fl.position.set(0, dk - 0.23, -0.108); fl.visible = false; knee.add(fl); f.flames.push(fl)
    add(arm, plate, shell(0.1, 0.105, 0.115, 4.2), sd * 0.025, 0.0, 0, 0.95 + o, 0, sd * 1.1); add(arm, steel, cut([[0, 0.03], [0.1, 0.09], [0.05, -0.05], [0, -0.06]], 0.05).rotateY(sd > 0 ? 0 : Math.PI), sd * 0.07, 0.05, -0.01, 1.0 + o)
    add(el, plate, shell(0.062, 0.14, 0.07, 4), 0, de - 0.13, 0, 1.1 + o); add(el, steel, cut([[-0.02, -0.12], [0.02, -0.12], [0.012, 0.16], [0, 0.22]], 0.012), sd * 0.066, de - 0.14, -0.01, 1.2 + o, 0, Math.PI / 2); add(el, teal, new THREE.BoxGeometry(0.03, 0.008, 0.03), 0, de - 0.04, 0.06, 1.25)
  }
  // Rumpf: zwei Brustplatten, die sich keilförmig überlappen, darunter Bauchlamellen; schräger Leuchtstreifen
  const flip = (q: Array<[number, number]>, sg: number): Array<[number, number]> => (sg > 0 ? q : q.map(([x, y]) => [-x, y]))
  for (const s of [1, -1]) {
    add(inner, plate, cut(flip([[-0.012, 0.1], [0.06, 0.135], [0.165, 0.1], [0.17, 0.0], [0.09, -0.075], [-0.03, -0.12]], s), 0.035), 0, 1.31, 0.152, 0.7, -0.1, s * 0.3)
    add(inner, steel, cut(flip([[0.0, 0.02], [0.14, 0.09], [0.15, 0.01], [0.05, -0.1]], s), 0.02), 0, 1.17, 0.1, 0.65, 0.05, s * 0.36)
    add(inner, plate, cut(flip([[0.01, 0.13], [0.15, 0.11], [0.16, -0.02], [0.03, -0.2]], s), 0.03), 0, 1.3, -0.122, 0.75, 0.05, -s * 0.25)
    for (let i = 0; i < 2; i++) add(inner, i ? navy : plate, cut(flip([[0.008, 0.035], [0.125, 0.05], [0.115, -0.012], [0.008, -0.04]], s), 0.02), 0, 1.1 - i * 0.075, 0.118, 0.6 - i * 0.05, 0, s * 0.35)
  }
  add(inner, steel, new THREE.CylinderGeometry(0.158, 0.165, 0.07, 26).scale(1, 1, 0.78), 0, 0.93, 0, 0.42); for (const s of [1, -1]) add(inner, plate, cut([[-0.05, 0.05], [0.05, 0.05], [0.035, -0.12], [-0.02, -0.15]], 0.02), s * 0.13, 0.9, 0.05, 0.5, 0, s * 0.9)
  add(inner, teal, new THREE.BoxGeometry(0.018, 0.24, 0.012), 0.045, 1.3, 0.182, 1.35, -0.1, 0.25, -0.62)
  add(inner, plate, new THREE.TorusGeometry(0.085, 0.022, 10, 26).rotateX(Math.PI / 2), 0, 1.47, -0.005, 0.9)
  // Helm: glatte Schale, spitze Wangen, schmaler geknickter Sehschlitz, drei Federn nach hinten
  add(helm, plate, new THREE.SphereGeometry(1, 28, 20).scale(0.122, 0.148, 0.146), 0, 1.645, -0.004, 1.3)
  for (const s of [1, -1]) { add(helm, teal, new THREE.BoxGeometry(0.088, 0.016, 0.02), s * 0.047, 1.648, 0.132, 1.55, 0, s * 0.5, s * 0.3); add(helm, navy, cut([[0, 0.012], [0.1, 0.05], [0.108, -0.02], [0, -0.03]], 0.014).rotateY(s > 0 ? 0 : Math.PI), 0, 1.65, 0.124, 1.42, 0, s * 0.42); add(helm, steel, cut([[0, 0], [0.055, 0.04], [0.045, -0.06], [0.0, -0.085]], 0.014).rotateY(s > 0 ? 0 : Math.PI), s * 0.012, 1.585, 0.118, 1.45, 0.18, s * 0.6) }
  add(helm, steel, new THREE.ConeGeometry(0.026, 0.1, 4).rotateX(1.9), 0, 1.615, 0.15, 1.5)
  for (const [x, l, y] of [[0, 0.3, 1.77], [0.05, 0.22, 1.745], [-0.05, 0.22, 1.745]] as const) add(helm, x ? steel : plate, cut([[0, 0], [-l, 0.07], [-l * 0.8, 0.02], [-l * 0.3, -0.03]], 0.014).rotateY(-Math.PI / 2), x, y, 0.06, 1.55)
  // Rücken: Flügelgelenk und je vier Klingen
  add(inner, steel, new THREE.BoxGeometry(0.17, 0.24, 0.07), 0, 1.3, -0.17, 0.9)
  for (const s of [1, -1]) { const w = new THREE.Group(); w.position.set(s * 0.07, 1.36, -0.19); inner.add(w); f.wings.push(w); for (let i = 0; i < 4; i++) { const b = new THREE.Group(); w.add(b); const L = 1.15 - i * 0.2; add(b, i % 2 ? navy : plate, cut([[0, -0.035], [L * 0.75, -0.05], [L, 0.03], [L * 0.6, 0.05], [0, 0.035]], 0.012).rotateY(s > 0 ? 0 : Math.PI), 0, 0, -0.012 * i, 1.0 + i * 0.1); add(b, teal, new THREE.BoxGeometry(L * 0.5, 0.006, 0.016), s * L * 0.42, -0.044, -0.012 * i, 1.6) } }
  m.userData.falcon = f; tickFalcon(m)
}
/** Anlegen (Platten wachsen von den Füßen zum Helm) und Flügel: `userData.falconFly` = in der Luft */
export function tickFalcon(m: T.Group): void {
  const f = m.userData.falcon as Falcon | undefined; if (!f) return
  const now = performance.now(), t = (now - f.t0) / 1000, dt = Math.min(0.1, (now - f.last) / 1000); f.last = now
  if (!f.done) { let all = true; for (const p of f.parts) { const k = Math.max(0, Math.min(1, (t - p.at) / 0.35)); if (k < 1) all = false; p.g.scale.setScalar(Math.max(0.001, k < 1 ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : 1)) } f.done = all }
  const fly = m.userData.falconFly ? 1 : 0; f.k += (fly - f.k) * Math.min(1, dt * 7)
  f.wings.forEach((w, n) => { const s = n ? -1 : 1; w.rotation.y = s * (0.25 + 0.15 * (1 - f.k)); w.children.forEach((b, i) => { b.rotation.z = s * (-1.42 + i * 0.05 + f.k * (1.72 - i * 0.27) + f.k * Math.sin(now / 420 + i) * 0.025); b.scale.setScalar(0.55 + 0.45 * f.k) }) })
  for (const q of f.flames) { q.visible = f.k > 0.1; q.scale.set(1, f.k * (0.85 + Math.random() * 0.3), 1) }
}
