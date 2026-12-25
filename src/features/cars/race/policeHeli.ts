import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { armUp, holdGun } from './gunMesh'
import { label } from './policeCar'
import { makeSwatMan } from './swatMan'
import { poseWalker } from './walkerMesh'

type THREE = typeof T
/** Farbe, an der alle Geräte den Polizei-Hubschrauber erkennen */
export const HELI_POL = '#16305f'
/** Polizei-Hubschrauber mit offener Seitentür (+x) und einem knienden Scharfschützen (eigener Entwurf). Kufen auf Höhe 0, Bug +z. */
export function makePoliceHeli(THREE: THREE): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), S = (c: number, r = 0.35, m = 0.3) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, clearcoat: 0.6 }), blue = S(0x143a8c), white = S(0xeef2f6), dark = S(0x14181f, 0.6), steel = S(0x9aa3ad, 0.3, 0.85), yel = S(0xd8ee2a, 0.5, 0), glass = new THREE.MeshPhysicalMaterial({ color: 0x0d2636, roughness: 0.05, metalness: 0.6, clearcoat: 1 }), inside = S(0x2b313b, 0.9, 0), lamp = new THREE.MeshBasicMaterial({ color: 0xf4f8ff })
  const skin = (pts: Array<[number, number, number, number]>, m: T.Material, a0 = 0, a1 = Math.PI * 2) => { // Rumpfstück aus Querschnitten [z, Mitte y, halbe Breite, halbe Höhe]
    const n = 30, pos: number[] = [], idx: number[] = []
    pts.forEach(([z, y, w, h]) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, c = Math.cos(a), s = Math.sin(a), e = 0.72; pos.push(Math.sign(c) * Math.abs(c) ** e * w, y + Math.sign(s) * Math.abs(s) ** e * h, z) } })
    for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < n; i++) { const p = k * (n + 1) + i, q = p + n + 1; idx.push(p, p + 1, q, p + 1, q + 1, q) }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); b.geo(geo, m)
  }
  for (const m of [blue, white, glass, inside]) m.side = THREE.DoubleSide
  // Nase mit Glaskanzel, Heck, Ausleger
  skin([[3.5, 1.35, 0.05, 0.05], [3.3, 1.35, 0.55, 0.42], [2.8, 1.42, 0.86, 0.68], [2.1, 1.55, 0.98, 0.9], [1.25, 1.62, 1.02, 1]], blue, Math.PI, Math.PI * 2); skin([[3.5, 1.35, 0.05, 0.05], [3.3, 1.35, 0.55, 0.42], [2.8, 1.42, 0.86, 0.68], [2.1, 1.55, 0.98, 0.9], [1.25, 1.62, 1.02, 1]], glass, 0, Math.PI)
  skin([[-0.95, 1.62, 1.02, 1], [-1.8, 1.72, 0.86, 0.86], [-2.7, 1.95, 0.42, 0.5], [-3.6, 2.08, 0.25, 0.3], [-6.6, 2.32, 0.13, 0.16]], blue)
  for (const x of [-0.34, 0.34]) b.box(dark, 0.05, 0.05, 1.5, x, 2.42, 2, 0, 0.32); b.box(dark, 1.6, 0.05, 0.05, 0, 1.62, 2.72)
  // Mittelteil: Boden, Dach, linke Wand mit Fenster; rechte Seite (+x) ist die offene Tür
  b.box(blue, 2.04, 0.34, 2.25, 0, 0.8, 0.15); b.box(blue, 1.9, 0.26, 2.25, 0, 2.52, 0.15); b.box(inside, 1.9, 0.03, 2.2, 0, 0.98, 0.15); b.box(inside, 1.8, 0.02, 2.2, 0, 2.38, 0.15); b.box(blue, 0.08, 0.6, 2.25, -0.98, 1.2, 0.15); b.box(glass, 0.06, 0.8, 1.9, -0.97, 1.9, 0.15); for (const z of [-0.95, 1.25]) { b.box(inside, 1.86, 1.5, 0.06, 0, 1.7, z); b.box(dark, 0.08, 1.6, 0.1, 1, 1.66, z) }
  b.box(blue, 0.06, 1.5, 1.2, 1.09, 1.66, -1.65); b.box(glass, 0.03, 0.6, 0.8, 1.13, 1.95, -1.65); b.box(steel, 0.05, 0.05, 2.4, 1.06, 2.42, -0.4); b.box(dark, 0.5, 0.5, 0.6, -0.55, 1.25, -0.5); b.box(dark, 0.5, 0.6, 0.12, -0.55, 1.7, -0.78)
  for (const s of [-1, 1]) { b.box(yel, 0.02, 0.09, 2.2, s * 1.03, 0.86, 0.15); b.box(white, 0.02, 0.05, 2.2, s * 1.03, 0.74, 0.15); b.cyl(steel, 0.05, 0.05, 4.4, s * 1.15, 0.08, 0.3, 12, Math.PI / 2); b.geo(new THREE.TorusGeometry(0.35, 0.05, 8, 14, Math.PI / 2), steel, s * 1.15, 0.43, 2.48, -Math.PI / 2, 0, -Math.PI / 2); for (const z of [-0.7, 1.2]) b.cyl(steel, 0.04, 0.04, 0.85, s * 0.98, 0.42, z, 10, 0, s * 0.38); b.box(blue, 0.06, 0.5, 0.7, s * 0.95, 2.35, -5.9); b.box(steel, 0.5, 0.03, 1.8, s * 1.2, 0.36, 0.2) }
  b.box(blue, 1.9, 0.05, 0.6, 0, 2.35, -5.9); b.box(blue, 0.09, 1.5, 0.8, 0, 2.95, -6.5, 0, -0.35); b.box(yel, 0.1, 0.25, 0.75, 0, 3.5, -6.72, 0, -0.35)
  // Triebwerk, Mast, Suchscheinwerfer, Kamera
  b.geo(new THREE.CapsuleGeometry(0.42, 1.5, 8, 20), blue, 0, 2.78, -0.35, 0, Math.PI / 2, 0, [1.35, 1, 0.8]); for (const s of [-1, 1]) b.cyl(dark, 0.13, 0.15, 0.5, s * 0.36, 2.86, -1.35, 16, Math.PI / 2 - 0.2); b.cyl(steel, 0.07, 0.1, 0.6, 0, 3.3, 0.1, 14); b.cyl(dark, 0.17, 0.17, 0.28, 0.5, 0.52, 2, 18, Math.PI / 2 - 0.4); b.cyl(lamp, 0.15, 0.15, 0.02, 0.5, 0.46, 2.14, 18, Math.PI / 2 - 0.4); b.geo(new THREE.SphereGeometry(0.2, 18, 12), dark, -0.5, 0.5, 2.1)
  b.build(g); for (const m of [blue, white]) m.side = THREE.FrontSide; blue.side = THREE.DoubleSide
  for (const s of [-1, 1]) { const t = label(THREE, 'POLIZEI', 2.4, 0.36, '#ffffff'); t.rotation.y = (s * Math.PI) / 2; t.position.set(s * 0.36, 2.12, -3.6); t.scale.setScalar(0.8); t.rotation.x = 0; g.add(t) }
  const rotor = new THREE.Group(), r = new Batch(THREE); rotor.position.set(0, 3.62, 0.1); r.cyl(dark, 0.16, 0.2, 0.16, 0, 0, 0, 16); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; r.box(dark, 0.24, 0.035, 4.2, Math.sin(a) * 2.3, 0.02, Math.cos(a) * 2.3, a, 0, 0.05); r.box(yel, 0.25, 0.037, 0.3, Math.sin(a) * 4.2, 0.02, Math.cos(a) * 4.2, a, 0, 0.05) } r.build(rotor); g.add(rotor)
  const tail = new THREE.Group(), q = new Batch(THREE); tail.position.set(0.16, 2.95, -6.6); for (let i = 0; i < 3; i++) q.box(dark, 0.03, 0.62, 0.12, 0, Math.cos(i * 2.094) * 0.33, Math.sin(i * 2.094) * 0.33, 0, i * 2.094); q.build(tail); g.add(tail)
  const man = makeSwatMan(THREE); holdGun(THREE, man, 'sniper'); man.position.set(0.82, 0.98, 0.15); g.add(man); Object.assign(g.userData, { rotor, tailRotor: tail, shooter: man, len: 9.5, wid: 2.4 }); aimShooter(g, Math.PI / 2, -0.4); return g
}
/** Der Schütze kniet in der Tür und zielt: Richtung relativ zum Hubschrauber, Neigung */
export function aimShooter(g: T.Group, yaw: number, pitch: number): void {
  const m = g.userData.shooter as T.Group | undefined; if (!m) return
  poseWalker(m, 0, 0, 0, false); m.rotation.y = yaw; const u = m.userData as Record<string, T.Group>, d = m.userData as Record<string, unknown>; (m.children[0] as T.Group).position.y = -0.42
  if (u.kneeL) { u.legL.rotation.x = -1.35; u.kneeL.rotation.x = 1.6; u.legR.rotation.x = -0.1; u.kneeR.rotation.x = 1.75 } d.aim = 1; d.aimP = pitch; armUp(m)
}
