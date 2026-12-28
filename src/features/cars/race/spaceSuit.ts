import type * as T from 'three'
import { halter } from './halter'
import { Batch } from './gfx/meshKit'
type THREE = typeof T

/** Dauer des Anziehens (ms) */
export const SPACE_SUIT_MS = 2400
interface Piece { g: T.Group; start: number }
interface SpaceSuit { t0: number; pieces: Piece[]; visor: T.Group; done: boolean }

/** Raumanzug: Stiefel, Beine, Rumpf, Arme, Lebenserhaltung, Helm – die Teile legen sich der Reihe nach an, zuletzt klappt das goldene Visier zu. Passt auf die menschliche Figur und auf Skin-Figuren. */
export function addSpaceSuit(THREE: THREE, m: T.Group, instant = false): void {
  if (m.userData.space) return
  const u = m.userData as Record<string, T.Group>, innen = (m.children[0] as T.Group | undefined) ?? m, inner = halter(m, 'brust', innen), kopfH = halter(m, 'kopf', innen), human = !!m.userData.human
  const white = new THREE.MeshStandardMaterial({ color: 0xdedfdc, roughness: 0.8 }), grey = new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.6, metalness: 0.3 }), blue = new THREE.MeshStandardMaterial({ color: 0x23508f, roughness: 0.7 }), red = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 })
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xd9a441, roughness: 0.05, metalness: 1, clearcoat: 1 }), glow = new THREE.MeshBasicMaterial({ color: 0x59e0ff })
  const suit: SpaceSuit = { t0: performance.now() - (instant ? 1e6 : 0), pieces: [], visor: new THREE.Group(), done: false }
  const piece = (to: T.Object3D | undefined, start: number, f: (b: Batch) => void) => { if (!to) return; const g = new THREE.Group(), b = new Batch(THREE); f(b); b.build(g); g.visible = false; to.add(g); suit.pieces.push({ g, start }); g.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = true }) }
  const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 16)
  const neu = !!m.userData.neu, masse = (m.userData.masse as { l2: number; kn: number } | undefined) ?? { l2: 0.45, kn: 0.08 }
  const w = human ? 1 : 1.35, s0 = human ? 0 : -0.1
  for (const [i, n] of (['L', 'R'] as const).entries()) {
    const d = i * 0.12, stripe = i ? red : blue
    // Skelett-Figuren haben längere und kräftigere Beine
    const thigh = (b: Batch) => { if (neu) { b.geo(cap(0.128, 0.3), white, 0, -0.17, 0.004, 0, 0, 0, [1, 1, 1.08]); b.geo(new THREE.TorusGeometry(0.132, 0.016, 6, 20), stripe, 0, -0.2, 0.004, 0, Math.PI / 2); return } b.geo(cap(0.115 * w, 0.24), white, 0, -0.17, 0); b.geo(new THREE.TorusGeometry(0.117 * w, 0.016, 6, 20), stripe, 0, -0.12, 0, 0, Math.PI / 2) }
    const shin = (b: Batch) => { if (neu) { b.geo(cap(0.1, 0.26), white, 0, -0.2, 0); for (const y of [-0.02, -0.06]) b.geo(new THREE.TorusGeometry(0.106, 0.012, 6, 20), grey, 0, y, 0, 0, Math.PI / 2); b.cyl(grey, 0.09, 0.1, 0.12, 0, -0.39, 0, 16); b.geo(new THREE.SphereGeometry(1, 18, 12), white, 0, -0.462, 0.055, 0, 0, 0, [0.078, 0.075, 0.18]); b.box(dark, 0.15, 0.035, 0.34, 0, -masse.l2 - masse.kn + 0.022, 0.055); return } b.geo(cap(0.098, 0.2), white, 0, -0.17, 0); for (const y of [-0.02, -0.06]) b.geo(new THREE.TorusGeometry(0.1, 0.012, 6, 20), grey, 0, y, 0, 0, Math.PI / 2); b.cyl(grey, 0.085, 0.092, 0.1, 0, -0.33, 0, 16); b.geo(new THREE.SphereGeometry(1, 16, 10), white, 0, -0.39, 0.05, 0, 0, 0, [0.075, 0.06, 0.15]); b.box(dark, 0.14, 0.035, 0.29, 0, -0.432, 0.05) }
    if (human) { piece(u[`knee${n}`], d, shin); piece(u[`leg${n}`], 0.3 + d, thigh) }
    else piece(u[`leg${n}`], d, (b) => { b.box(white, 0.28, 0.56, 0.28, 0, -0.28, 0); b.box(grey, 0.29, 0.14, 0.34, 0, -0.6, 0.03); b.box(stripe, 0.29, 0.05, 0.29, 0, -0.14, 0) })
    const up = (b: Batch) => { b.geo(cap(0.082, 0.17), white, 0, -0.12, 0); b.geo(new THREE.SphereGeometry(0.1, 16, 12), white, 0, 0, 0); b.geo(new THREE.TorusGeometry(0.084, 0.014, 6, 18), stripe, 0, -0.13, 0, 0, Math.PI / 2) }
    const fore = (b: Batch) => { b.geo(cap(0.072, 0.13), white, 0, -0.1, 0); b.geo(new THREE.TorusGeometry(0.074, 0.014, 6, 18), grey, 0, -0.2, 0, 0, Math.PI / 2); b.geo(new THREE.SphereGeometry(1, 14, 10), white, 0, -0.285, 0.01, 0, 0, 0, [0.046, 0.075, 0.058]) }
    if (human) { piece(u[`arm${n}`], 0.95 + d, up); piece(u[`elbow${n}`], 1.1 + d, fore) }
    else piece(u[`arm${n}`], 0.95 + d, (b) => { b.box(white, 0.27, 0.5, 0.27, 0, -0.2, 0); b.box(grey, 0.28, 0.16, 0.28, 0, -0.52, 0); b.box(stripe, 0.28, 0.05, 0.28, 0, -0.1, 0) })
  }
  piece(inner, 0.6, (b) => {
    b.geo(new THREE.LatheGeometry([[0.05, 0.8], [0.19, 0.82], [0.215, 0.95], [0.21, 1.15], [0.235, 1.32], [0.2, 1.44], [0.13, 1.5]].map(([r, y]) => new THREE.Vector2(r, y)), 24), white, 0, 0, 0, 0, 0, 0, [1.08 * w, 1, 0.82 * w])
    b.geo(new THREE.TorusGeometry(0.212, 0.02, 6, 26), grey, 0, 0.97, 0, 0, Math.PI / 2, 0, [1.09 * w, 0.84 * w, 1])
    const z = 0.18 * w; b.box(grey, 0.22, 0.15, 0.07, 0, 1.2, z); b.box(dark, 0.16, 0.05, 0.02, 0, 1.235, z + 0.036); for (const [x, m2] of [[-0.06, red], [0, glow], [0.06, blue]] as const) b.cyl(m2, 0.014, 0.014, 0.03, x, 1.17, z + 0.035, 10, Math.PI / 2)
    b.box(blue, 0.09, 0.06, 0.012, 0.13, 1.36, z - 0.01)
  })
  piece(inner, 0.85, (b) => { const z = -0.27 * w; b.box(white, 0.4, 0.56, 0.2, 0, 1.2, z); b.box(grey, 0.34, 0.1, 0.21, 0, 1.44, z); for (const s of [-1, 1]) { b.cyl(grey, 0.045, 0.045, 0.44, s * 0.13, 1.14, z - 0.11, 12); b.geo(new THREE.TorusGeometry(0.13, 0.014, 6, 14, Math.PI), dark, s * 0.15, 1.33, z / 2 + 0.04, Math.PI / 2, 0.4) } })
  const hy = 1.67 + s0 * 0.4, hr = human ? 0.175 : 0.32
  piece(kopfH, 1.4, (b) => { b.geo(new THREE.TorusGeometry(hr * 0.78, 0.024, 8, 26), grey, 0, hy - hr * 0.86, 0, 0, Math.PI / 2); b.geo(new THREE.SphereGeometry(1, 28, 18, Math.PI * 0.12, Math.PI * 1.76), white, 0, hy, -0.008, -Math.PI / 2 + Math.PI * 0.0, 0, 0, [hr, hr * 1.04, hr]); for (const s of [-1, 1]) { b.box(dark, 0.03, 0.05, 0.07, s * hr * 0.96, hy + hr * 0.5, 0.03); b.box(glow, 0.022, 0.03, 0.005, s * hr * 0.96, hy + hr * 0.5, 0.068) } })
  suit.visor.position.set(0, hy + hr * 0.15, 0); kopfH.add(suit.visor)
  const v = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.985, 26, 16, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.26, Math.PI * 0.44), gold); v.position.set(0, -hr * 0.15, 0.008); suit.visor.add(v); suit.visor.visible = false
  m.userData.space = suit; if (instant) tickSpaceSuit(m)
}
export function removeSpaceSuit(m: T.Group): void {
  const s = m.userData.space as SpaceSuit | undefined; if (!s) return
  for (const p of s.pieces) p.g.parent?.remove(p.g); s.visor.parent?.remove(s.visor); m.userData.space = undefined
}
const ease = (k: number) => 1 - Math.pow(1 - k, 3)
export function tickSpaceSuit(m: T.Object3D): void {
  const s = m.userData.space as SpaceSuit | undefined; if (!s || s.done) return
  const t = (performance.now() - s.t0) / 1000
  for (const p of s.pieces) { const k = Math.max(0, Math.min(1, (t - p.start) / 0.45)); p.g.visible = k > 0; p.g.scale.setScalar(1.6 - 0.6 * ease(k)); p.g.position.y = (1 - ease(k)) * 0.25 }
  const f = ease(Math.max(0, Math.min(1, (t - 1.85) / 0.5))); s.visor.visible = t > 1.5; s.visor.rotation.x = -1.35 * (1 - f)
  if (t * 1000 >= SPACE_SUIT_MS) s.done = true
}
/** Fortschritt des Anziehens 0–1 (1 = dicht) */
export const spaceSuitProgress = (m: T.Object3D | null | undefined): number => { const s = m?.userData.space as SpaceSuit | undefined; return !s ? 0 : s.done ? 1 : Math.min(1, (performance.now() - s.t0) / SPACE_SUIT_MS) }
