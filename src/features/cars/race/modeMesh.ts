import type * as T from 'three'
import type { Batch } from './gfx/meshKit'
import { makeHuman } from './humanMesh'
import { COLORS, type Fit } from './outfit'
import { dressFit } from './outfitMesh'
import type { FixKind } from './shopPlan'

/** Einrichtung des Klamottenladens: Puppen mit echter Kleidung, Ständer, Schuhwand, Umkleiden, Spiegel */
interface Mats { M: (c: number, r?: number, m?: number, em?: number) => T.Material; dark: T.Material; chrome: T.Material; lamp: T.Material }
const LOOKS: Fit[] = [[3, 0, 2, 1, 0, 0, 0, 0], [0, 9, 2, 2, 1, 3, 0, 0], [1, 1, 0, 3, 0, 0, 0, 0], [7, 0, 5, 4, 3, 2, 0, 0], [10, 1, 11, 1, 4, 5, 4, 4], [6, 12, 13, 0, 2, 4, 0, 0]].map(([a, b, c, cut, helmet, hc, mask, mc]) => ({ top: COLORS[a][1], pants: COLORS[b][1], shoes: COLORS[c][1], cut, helmet, helmetC: COLORS[hc][1], mask, maskC: COLORS[mc][1] }))
const col = (i: number) => parseInt(COLORS[((i % 14) + 14) % 14][1].slice(1), 16)
export function drawModeFix(THREE: typeof T, b: Batch, k: FixKind, [w, d, h]: readonly [number, number, number], n: number, m: Mats): void {
  const wood = m.M(0xa9825a, 0.6), white = m.M(0xf0ece6, 0.6), rose = m.M(0xc2506a, 0.8)
  if (k === 'model') {
    b.cyl(white, 0.42, 0.45, 0.14, 0, 0.07, 0, 28); const g = makeHuman(THREE, { shirt: '#888', seed: n + 5 }); dressFit(THREE, g, LOOKS[n % 6]); const u = g.userData as Record<string, T.Group>
    u.armL.rotation.set(-0.25, 0, 0.16); u.elbowL.rotation.x = -0.7; u.armR.rotation.set(0.12, 0, -0.14); u.elbowR.rotation.x = -0.25; u.legL.rotation.x = -0.1; u.kneeL.rotation.x = 0.1; g.updateMatrixWorld(true)
    g.traverse((o) => { const q = o as T.Mesh; if (!q.isMesh) return; const mt = q.material as T.MeshStandardMaterial; if (mt.isMeshStandardMaterial && !mt.userData.lit) { mt.userData.lit = true; mt.emissive.copy(mt.color); mt.emissiveIntensity = 0.24 } b.geo(q.geometry.clone().applyMatrix4(q.matrixWorld), mt, 0, 0.14, 0, Math.PI + ((n % 3) - 1) * 0.3) })
  } else if (k === 'rail') {
    for (const s of [-1, 1]) { b.cyl(m.chrome, 0.02, 0.02, 1.62, s * (w / 2 - 0.08), 0.82, 0, 12); b.box(m.chrome, 0.04, 0.04, 0.7, s * (w / 2 - 0.08), 0.05, 0) } b.cyl(m.chrome, 0.018, 0.018, w - 0.1, 0, 1.62, 0, 12, 0, Math.PI / 2)
    for (let i = 0; i < 15; i++) { const x = -w / 2 + 0.25 + i * 0.15, c = m.M(col(n * 5 + (i >> 1)), 0.9), l = 0.72 + ((i * 7 + n) % 3) * 0.07; b.geo(new THREE.CylinderGeometry(0.1, 0.27, l, 12, 1), c, x, 1.52 - l / 2, 0, 0.06 * ((i % 3) - 1), 0, 0, [0.42, 1, 1]); b.geo(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), c, x, 1.5, 0, 0, 0, 0, [0.42, 0.5, 2.1]); b.geo(new THREE.TorusGeometry(0.026, 0.005, 6, 12, Math.PI * 1.4), m.chrome, x, 1.6, 0, Math.PI / 2) }
  } else if (k === 'shoewall') {
    b.box(m.M(0x3a2b33, 0.9), w, h, 0.08, 0, h / 2, d / 2 - 0.05); for (let r = 0; r < 5; r++) { b.box(wood, w - 0.1, 0.035, 0.4, 0, 0.35 + r * 0.53, 0.02); b.box(m.lamp, w - 0.2, 0.012, 0.03, 0, 0.32 + r * 0.53, -0.16); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -w / 2 + 0.38 + i * 0.53 + s * 0.065, y = 0.39 + r * 0.53, c = m.M(col(i * 3 + r * 5 + n), 0.7); b.geo(new THREE.SphereGeometry(1, 14, 10), c, x, y + 0.035, -0.02, 0, 0, 0, [0.048, 0.045, 0.13]); b.cyl(c, 0.042, 0.046, 0.08, x, y + 0.075, 0.06, 12); b.box(white, 0.088, 0.02, 0.25, x, y + 0.002, -0.015) } }
  } else if (k === 'cabin') {
    for (const s of [-1, 1]) b.box(white, 0.06, h, d, s * (w / 2 - 0.03), h / 2, 0); b.box(white, w, h, 0.06, 0, h / 2, d / 2 - 0.03); b.cyl(m.chrome, 0.018, 0.018, w, 0, h - 0.12, -d / 2 + 0.06, 10, 0, Math.PI / 2); for (let i = 0; i < 11; i++) b.cyl(rose, 0.055, 0.06, h - 0.35, -w / 2 + 0.12 + i * (n % 2 ? 0.075 : 0.135), h / 2 - 0.02, -d / 2 + 0.06 + (i % 2) * 0.03, 10); b.box(m.lamp, w - 0.3, 0.03, 0.2, 0, h - 0.04, 0.2)
  } else if (k === 'spiegel') { b.box(wood, w, h, 0.09, 0, h / 2, 0.1); b.box(m.M(0xa9c0cf, 0.03, 0.95, 0.3), w - 0.14, h - 0.14, 0.02, 0, h / 2, 0.045); b.box(m.lamp, w - 0.1, 0.04, 0.06, 0, h + 0.06, 0.03)
  } else if (k === 'tisch') { b.box(wood, w, 0.07, d, 0, 0.82, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(m.dark, 0.06, 0.8, 0.06, x * (w / 2 - 0.1), 0.4, z * (d / 2 - 0.1)); for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++) b.geo(new THREE.CapsuleGeometry(0.03, 0.34, 4, 8), m.M(col(i * 4 + r + n), 0.95), -w / 2 + 0.36 + i * 0.56, 0.89 + r * 0.055, -0.22, 0, 0, Math.PI / 2, [1, 1, 5.4]); for (let i = 0; i < 3; i++) b.geo(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.M(col(i * 5 + n), 0.7), -0.7 + i * 0.7, 0.86, 0.36, 0, 0, 0, [1, 0.95, 1.15]) }
}
