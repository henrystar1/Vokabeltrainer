import type * as T from 'three'
type THREE = typeof T

/** Auto klauen: Zeitplan (s) – zum Auto, Tür auf, Fahrer herausziehen, einsteigen, Tür zu */
export const JACK = { walk: 0.55, open: 0.95, pull: 1.75, enter: 2.35, end: 2.65 }
const ease = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
export interface JackPose { /** 0 = Start, 1 = an der Tür */ walk: number; door: number; /** Fahrer: 0 = im Sitz, 1 = draußen am Boden; −1 = noch nicht zu sehen */ pull: number; enter: number; grab: boolean; done: boolean }
export function jackAt(t: number): JackPose {
  return { walk: ease(0, JACK.walk, t), door: ease(JACK.walk, JACK.open, t) - ease(JACK.enter, JACK.end, t), pull: t < JACK.open ? -1 : ease(JACK.open, JACK.pull, t), enter: ease(JACK.pull, JACK.enter, t), grab: t > JACK.walk && t < JACK.pull, done: t >= JACK.end }
}
/** Punkt neben dem Auto (Fahrerseite links = +x im Autosystem): `side` m nach links, `fwd` m nach vorn */
export const besideCar = (c: { x: number; z: number; h: number }, side: number, fwd = 0): { x: number; z: number } => ({ x: c.x + Math.cos(c.h) * side + Math.sin(c.h) * fwd, z: c.z - Math.sin(c.h) * side + Math.cos(c.h) * fwd })

/** Fahrertür als eigenes Teil vor der Karosserie: dunkle Türöffnung und schwenkbares Türblatt (Scharnier vorn). `userData.leaf` dreht auf. */
export function buildDoor(THREE: THREE, color: string, wid: number): T.Group {
  const g = new THREE.Group(), leaf = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, metalness: 0.3, clearcoat: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.95 }), trim = new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.8 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb8c4, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })
  const box = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, p: T.Object3D) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p.add(o) }
  box(dark, 0.02, 1.02, 0.98, 0.0, 0.82, -0.5, g)
  box(paint, 0.05, 0.62, 1.0, 0.02, 0.6, -0.5, leaf); box(trim, 0.05, 0.5, 0.86, -0.03, 0.6, -0.5, leaf); box(glass, 0.02, 0.4, 0.86, 0.01, 1.12, -0.48, leaf); box(trim, 0.04, 0.04, 0.95, 0.01, 1.33, -0.5, leaf); box(trim, 0.04, 0.44, 0.05, 0.01, 1.12, -0.95, leaf); box(trim, 0.03, 0.03, 0.16, 0.06, 0.78, -0.86, leaf)
  g.add(leaf); g.position.set(wid / 2 + 0.01, 0, 0.72); g.userData.leaf = leaf; leaf.rotation.y = 0
  return g
}
