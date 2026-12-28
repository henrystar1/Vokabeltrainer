import type * as T from 'three'
import { halter } from './halter'
import { unterAnzug } from './menschMesh'
type THREE = typeof T

interface Piece { g: T.Group; home: T.Vector3; off: T.Vector3; spin: T.Vector3; start: number; dur: number }
interface Suit { t0: number; list: Piece[]; face: T.Group; puls: T.MeshBasicMaterial; done: boolean }

export const SUIT_MS = 2900

/** Halter für einen geschlossenen Helm: sitzt am Kopf (dreht sich mit), rechnet aber in Koordinaten der ganzen Figur. Das Gesicht darunter wird ausgeblendet. */
export function helmHalter(THREE: THREE, m: T.Group, hals: T.Material): T.Object3D {
  const u = m.userData as Record<string, T.Object3D>, inner = (m.children[0] as T.Group | undefined) ?? m; if (!m.userData.neu || !u.kopf) return inner
  const g = halter(m, 'kopf', inner); (m.userData.kopfWeg as (() => void) | undefined)?.(); inner.traverse((o) => { if (o.userData.kopf && (o as T.Mesh).isMesh) { o.visible = false; o.userData.weg = true } }); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.16, 18), hals); h.position.set(0, 1.5, -0.02); g.add(h); return g
}
/** Fluganzug „Nordlicht“ (eigener Entwurf): graphitgraue Schalen mit violett schimmernden Schuppen und Lichtadern, die langsam von Mint nach Violett wandern. Breites, rundum laufendes Visierband statt Augen.
 *  Die Teile fliegen nacheinander heran und rasten ein: Stiefel, Beine, Rumpf, Arme, Helm, zuletzt klappt das Visier zu. */
export function addIronSuit(THREE: THREE, m: T.Group): void {
  if (m.userData.suit) return
  const u = m.userData as Record<string, T.Object3D>, inner = (m.children[0] as T.Group | undefined) ?? m, human = !!m.userData.human
  const graphit = new THREE.MeshPhysicalMaterial({ color: 0x4a5266, roughness: 0.34, metalness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide }), violett = new THREE.MeshPhysicalMaterial({ color: 0x7a68e6, roughness: 0.28, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }), stoff = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.85 }), stahl = new THREE.MeshStandardMaterial({ color: 0x8d97a8, roughness: 0.28, metalness: 0.95 }), licht = new THREE.MeshBasicMaterial({ color: 0x5ff2c4 })
  const suit: Suit = { t0: performance.now(), list: [], face: new THREE.Group(), puls: licht, done: false }; (m.userData.haarWeg as (() => void) | undefined)?.()
  if (human) unterAnzug(m, stoff)
  const helm = helmHalter(THREE, m, stoff), rumpf = halter(m, 'brust', inner)
  let n = 0; const rnd = (a: number) => { const s = Math.sin((n + 1) * 91.7 + a * 17.3) * 43758.5453; return s - Math.floor(s) }
  /** Bauteil aus mehreren Formen, das als Ganzes heranfliegt */
  const teil = (to: T.Object3D | undefined, start: number, dur: number, f: (add: (mat: T.Material, geo: T.BufferGeometry, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number) => void) => void) => {
    if (!to) return; const g = new THREE.Group(); f((mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = mat !== licht; g.add(q) })
    g.visible = false; to.add(g); suit.list.push({ g, home: new THREE.Vector3(), off: new THREE.Vector3((rnd(5) < 0.5 ? -1 : 1) * (1.4 + rnd(1) * 2), 1 + rnd(2) * 3, (rnd(3) - 0.5) * 4), spin: new THREE.Vector3((rnd(4) - 0.5) * 7, (rnd(6) - 0.5) * 7, (rnd(7) - 0.5) * 7), start, dur }); n++
  }
  /** Schale: Stück einer Kugel, in Form gezogen */
  const schale = (w: number, h: number, d: number, auf = 6.283, oben = 0.3, unten = 2.5) => new THREE.SphereGeometry(1, 26, 16, Math.PI / 2 - auf / 2, auf, oben, unten).scale(w, h, d)
  /** nach unten spitze Schuppe, leicht gewölbt */
  const schuppe = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w, h * 0.4); s.quadraticCurveTo(0, h * 0.62, w, h * 0.4); s.quadraticCurveTo(w * 0.9, -h * 0.25, 0, -h * 0.6); s.quadraticCurveTo(-w * 0.9, -h * 0.25, -w, h * 0.4); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 8 }) }
  const ader = (p: Array<[number, number, number]>, r = 0.005) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 20, r, 6)
  const M = (m.userData.masse as { l1: number; l2: number; kn: number } | undefined) ?? { l1: 0.4, l2: 0.38, kn: 0.08 }
  for (const [k, sd] of [['L', 1], ['R', -1]] as const) {
    const leg = u[`leg${k}`], knee = u[`knee${k}`], arm = u[`arm${k}`], el = u[`elbow${k}`], t = sd > 0 ? 0 : 0.12, uK = knee ? 0 : -M.l1, uE = el ? 0 : -0.28
    // Stiefel mit Düse in der Sohle, Wade mit Lamellen
    teil(knee ?? leg, t, 0.5, (a) => { a(graphit, new THREE.CapsuleGeometry(0.066, 0.15, 6, 16).rotateX(Math.PI / 2).scale(1, 0.85, 1), 0, uK - M.l2 - 0.01, 0.055); a(stahl, new THREE.CylinderGeometry(0.05, 0.058, 0.03, 18), 0, uK - M.l2 - M.kn + 0.02, 0.01); a(licht, new THREE.CylinderGeometry(0.036, 0.036, 0.034, 18), 0, uK - M.l2 - M.kn + 0.018, 0.01) })
    teil(knee ?? leg, 0.3 + t, 0.55, (a) => { a(graphit, schale(0.088, 0.24, 0.1), 0, uK - 0.2, -0.004); a(violett, schuppe(0.052, 0.24), 0, uK - 0.2, 0.09, 0.05); for (const y of [-0.12, -0.17, -0.22]) a(stahl, new THREE.BoxGeometry(0.07, 0.014, 0.03), 0, uK + y, -0.098, 0.4); a(licht, ader([[sd * 0.07, uK - 0.05, 0.05], [sd * 0.088, uK - 0.16, 0.02], [sd * 0.07, uK - 0.32, 0.03]]), 0, 0, 0) })
    teil(knee ?? leg, 0.45 + t, 0.5, (a) => { a(stahl, new THREE.SphereGeometry(1, 18, 12).scale(0.062, 0.06, 0.05), 0, uK + 0.005, 0.06); a(violett, new THREE.TorusGeometry(0.045, 0.009, 8, 22), 0, uK + 0.005, 0.1) })
    teil(leg, 0.6 + t, 0.55, (a) => { a(graphit, schale(0.115, 0.24, 0.13), 0, -0.2, 0.004); for (let i = 0; i < 3; i++) a(i % 2 ? graphit : violett, schuppe(0.066 - i * 0.008, 0.13), sd * 0.01, -0.1 - i * 0.085, 0.112 - i * 0.004, 0.12); a(licht, ader([[sd * 0.1, -0.04, 0.03], [sd * 0.12, -0.18, 0.0], [sd * 0.1, -0.34, 0.02]]), 0, 0, 0) })
    // Arme: geschichtete Schulterschuppen, Unterarm mit Finne
    teil(arm, 1.3 + t, 0.5, (a) => { for (let i = 0; i < 3; i++) a(i % 2 ? violett : graphit, schale(0.105 - i * 0.008, 0.075, 0.115 - i * 0.008, 6.283, 0, 1.75), sd * (0.012 + i * 0.012), 0.03 - i * 0.052, 0, 0, 0, -sd * (0.35 + i * 0.1)) })
    teil(arm, 1.4 + t, 0.5, (a) => { a(graphit, schale(0.07, 0.15, 0.076), 0, -0.2, 0); a(licht, ader([[sd * 0.055, -0.1, 0.04], [sd * 0.072, -0.2, 0.01], [sd * 0.06, -0.29, 0.03]]), 0, 0, 0) })
    teil(el ?? arm, 1.5 + t, 0.5, (a) => { a(graphit, schale(0.066, 0.17, 0.072), 0, uE - 0.13, 0); a(violett, schuppe(0.036, 0.19), sd * 0.066, uE - 0.13, 0, 0, (sd * Math.PI) / 2); a(stahl, new THREE.TorusGeometry(0.05, 0.012, 8, 22).rotateX(Math.PI / 2), 0, uE - 0.255, 0) })
    teil(u[`hand${k}`] ?? el ?? arm, 1.65 + t, 0.45, (a) => { const y = u[`hand${k}`] ? -0.045 : uE - 0.33; a(graphit, schuppe(0.034, 0.09), sd * 0.032, y, 0, 0, (sd * Math.PI) / 2); a(licht, new THREE.CylinderGeometry(0.017, 0.017, 0.012, 16).rotateZ(Math.PI / 2), -sd * 0.026, y - 0.005, 0.005) })
  }
  // Rumpf: Bauch aus Querschuppen, Brust mit drei übereinander liegenden Lichtwinkeln, Rückenflosse mit zwei Schlitzdüsen
  teil(rumpf, 0.85, 0.5, (a) => { a(graphit, new THREE.CylinderGeometry(0.165, 0.178, 0.13, 28, 1, true).scale(1, 1, 0.8), 0, 0.93, 0); a(stahl, new THREE.TorusGeometry(0.172, 0.014, 8, 30).rotateX(Math.PI / 2).scale(1, 1, 0.8), 0, 0.99, 0); for (const s of [-1, 1]) a(violett, schuppe(0.05, 0.17), s * 0.155, 0.88, 0.02, 0, (s * Math.PI) / 2) })
  teil(rumpf, 0.95, 0.5, (a) => { for (let i = 0; i < 3; i++) a(i % 2 ? violett : graphit, new THREE.CylinderGeometry(0.168 + i * 0.004, 0.158 + i * 0.004, 0.075, 28, 1, true).scale(1, 1, 0.8), 0, 1.03 + i * 0.062, 0.004) })
  teil(rumpf, 1.05, 0.55, (a) => { a(graphit, schale(0.205, 0.2, 0.158), 0, 1.3, 0.004); for (const s of [-1, 1]) a(violett, schuppe(0.075, 0.2), s * 0.095, 1.34, 0.142, -0.12, s * 0.42, -s * 0.18) })
  teil(rumpf, 1.45, 0.4, (a) => { for (let i = 0; i < 3; i++) { const w = 0.085 - i * 0.02, y = 1.36 - i * 0.055; a(licht, ader([[-w, y + 0.03, 0.166], [0, y - 0.012, 0.186], [w, y + 0.03, 0.166]], 0.0065), 0, 0, 0) } })
  teil(rumpf, 1.15, 0.55, (a) => { a(graphit, schuppe(0.11, 0.36), 0, 1.28, -0.175, 0, Math.PI); a(violett, new THREE.BoxGeometry(0.022, 0.3, 0.09), 0, 1.3, -0.2); for (const s of [-1, 1]) { a(stahl, new THREE.BoxGeometry(0.05, 0.16, 0.05), s * 0.075, 1.2, -0.185); a(licht, new THREE.BoxGeometry(0.03, 0.012, 0.03), s * 0.075, 1.116, -0.19) } })
  teil(rumpf, 1.2, 0.5, (a) => { a(graphit, new THREE.TorusGeometry(0.092, 0.026, 10, 28).rotateX(Math.PI / 2), 0, 1.475, -0.004) })
  // Helm: runde Glocke mit flachem Mittelgrat; das Visierband läuft von Ohr zu Ohr und klappt zuletzt herunter
  teil(helm, 1.7, 0.55, (a) => { a(graphit, new THREE.SphereGeometry(1, 30, 22).scale(0.128, 0.156, 0.156), 0, 1.65, -0.004); a(violett, new THREE.TorusGeometry(0.146, 0.011, 8, 30, 2.3).rotateY(Math.PI / 2), 0, 1.652, -0.008, -0.35); for (const s of [-1, 1]) { a(stahl, new THREE.CylinderGeometry(0.036, 0.04, 0.02, 20).rotateZ(Math.PI / 2), s * 0.122, 1.65, -0.02); a(licht, new THREE.TorusGeometry(0.024, 0.004, 6, 20).rotateY(Math.PI / 2), s * 0.134, 1.65, -0.02) } a(stahl, schuppe(0.05, 0.07), 0, 1.545, 0.105, 0.35) })
  suit.face.position.set(0, 1.65, -0.02); helm.add(suit.face)
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.062, 34, 1, true, -1.35, 2.7).scale(0.128, 1, 0.168), new THREE.MeshPhysicalMaterial({ color: 0x0c0f16, roughness: 0.05, metalness: 0.4, clearcoat: 1, side: THREE.DoubleSide })), rand = (y: number) => { const q = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 34, 2.7).rotateX(Math.PI / 2).rotateY(Math.PI / 2 + 1.35 - Math.PI).scale(0.13, 0.13, 0.17), licht); q.position.y = y; return q }
  suit.face.add(band, rand(0.034), rand(-0.034)); suit.face.rotation.x = -1.1; suit.face.visible = false
  m.userData.suit = suit
}

const ease = (k: number) => 1 - Math.pow(1 - k, 3)
/** Einen Schritt der Anzieh-Animation (Zeit aus performance.now); danach wandert nur noch die Farbe der Lichtadern. */
export function tickSuit(m: T.Group): void {
  const s = m.userData.suit as Suit | undefined; if (!s) return
  const jetzt = performance.now(), w = Math.sin(jetzt / 2600) * 0.5 + 0.5; s.puls.color.setHSL(0.44 + 0.27 * w, 0.88, 0.62); if (s.done) return
  const t = (jetzt - s.t0) / 1000; let all = true
  for (const p of s.list) {
    const k = Math.max(0, Math.min(1, (t - p.start) / p.dur)), back = k <= 0 ? 1 : 1 - ease(k); if (k < 1) all = false
    p.g.visible = k > 0; p.g.position.set(p.off.x * back, p.off.y * back, p.off.z * back); p.g.rotation.set(p.spin.x * back, p.spin.y * back, p.spin.z * back); p.g.scale.setScalar(0.5 + 0.5 * ease(k))
  }
  const f = Math.max(0, Math.min(1, (t - 2.3) / 0.4)); s.face.visible = t > 2.2; s.face.rotation.x = -1.1 * (1 - ease(f))
  if (all && t > SUIT_MS / 1000) { s.done = true; s.face.rotation.x = 0 }
}
export const suitReady = (m: T.Group | null | undefined): boolean => !m || !m.userData.suit || (m.userData.suit as Suit).done
