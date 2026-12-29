import type * as T from 'three'
import { mergeLean } from './gfx/merge'
import { poseRider } from './bikeMesh'
import { makeWalkerModel } from './walkerMesh'
type THREE = typeof T
type P3 = [number, number, number]
const ZZ = [-1.55, -1.3, -0.8, -0.2, 0.4, 0.9, 1.25, 1.5, 1.66], HB = [0.5, 0.56, 0.6, 0.6, 0.55, 0.42, 0.27, 0.12, 0.02], KI = [-0.22, -0.24, -0.26, -0.27, -0.26, -0.2, -0.05, 0.14, 0.3], RA = [0.26, 0.27, 0.28, 0.29, 0.31, 0.35, 0.4, 0.44, 0.46], DE = [0.32, 0.34, 0.36, 0.4, 0.5, 0.66, 0.66, 0.56, 0.48]
/** Jetski: Kielrumpf aus Querschnitten, Gummikante, hochgezogene Haube, lange Sitzbank, Lenker mit Spiegeln, Düse. Bug zeigt nach +z, Wasserlinie bei 0. */
export function makeJetski(THREE: THREE, color: string, sitzt = true): T.Group {
  const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean)
  const std = (c: number | string, r: number, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide }), lack = new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }), weiss = std(0xf1f4f6, 0.3), dunkel = std(0x16181c, 0.6), gummi = std(0x1d2024, 0.95), stahl = std(0xc8ced4, 0.2, 0.9), polster = std(0x23262b, 0.75), rot = new THREE.MeshBasicMaterial({ color: 0xff2d2d }), glas = std(0x16232c, 0.08, 0.5)
  const teile = new Map<T.Material, T.BufferGeometry[]>(), add = (geo: T.BufferGeometry, m: T.Material) => { const l = teile.get(m); if (l) l.push(geo); else teile.set(m, [geo]) }
  /** Haut zwischen Längslinien, mit weichen Normalen */
  const haut = (m: T.Material, linien: P3[][]) => { const p: number[] = [], ix: number[] = [], n = linien[0].length; for (const l of linien) for (const q of l) p.push(...q); for (let a = 0; a < linien.length - 1; a++) for (let i = 0; i < n - 1; i++) { const o = a * n + i; ix.push(o, o + n, o + 1, o + 1, o + n, o + n + 1) } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); b.setIndex(ix); b.computeVertexNormals(); add(b, m) }
  for (const s of [-1, 1]) {
    const L = (f: (i: number) => [number, number]): P3[] => ZZ.map((z, i) => { const [x, y] = f(i); return [s * x, y, z] })
    haut(weiss, [L((i) => [0, KI[i]]), L((i) => [HB[i] * 0.55, KI[i] + (RA[i] - KI[i]) * 0.3]), L((i) => [HB[i] * 0.94, KI[i] + (RA[i] - KI[i]) * 0.55]), L((i) => [HB[i], RA[i]])])
    haut(lack, [L((i) => [HB[i], RA[i]]), L((i) => [HB[i] * 0.93, RA[i] + (DE[i] - RA[i]) * 0.45]), L((i) => [HB[i] * 0.6, DE[i]]), L((i) => [0, DE[i] + (i > 3 ? 0.05 : 0)])])
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L((i) => [HB[i] + 0.012, RA[i]]).map((q) => new THREE.Vector3(...q))), 40, 0.03, 8), gummi)
    // Trittflächen, Zierstreifen, Spiegel
    add(new THREE.BoxGeometry(0.2, 0.02, 1.5).translate(s * 0.4, 0.4, -0.6), gummi); add(new THREE.BoxGeometry(0.02, 0.05, 0.9).rotateX(-0.13).translate(s * 0.555, 0.375, 0.05), dunkel)
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8).rotateZ(s * -0.7).translate(s * 0.36, 0.92, 0.72), dunkel); add(new THREE.SphereGeometry(0.075, 14, 10).scale(1.2, 0.75, 0.5).translate(s * 0.44, 0.98, 0.72), dunkel)
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10).rotateZ(Math.PI / 2).translate(s * 0.33, 1.02, 0.36), gummi); add(new THREE.BoxGeometry(0.05, 0.03, 0.02).translate(s * 0.2, 0.42, -1.55), rot)
  }
  haut(weiss, [[[-HB[0], RA[0], ZZ[0]], [HB[0], RA[0], ZZ[0]]], [[0, KI[0], ZZ[0]], [0, KI[0], ZZ[0]]]]); haut(lack, [[[-HB[0], RA[0], ZZ[0]], [HB[0], RA[0], ZZ[0]]], [[-HB[0] * 0.6, DE[0], ZZ[0]], [HB[0] * 0.6, DE[0], ZZ[0]]]])
  // Sitzbank, zweistufig
  const bank = (z0: number, z1: number, y: number, w: number) => add(new THREE.CapsuleGeometry(w, z1 - z0 - w * 2, 8, 18).rotateX(Math.PI / 2).scale(1, 0.72, 1).translate(0, y, (z0 + z1) / 2), polster)
  add(new THREE.BoxGeometry(0.34, 0.3, 1.5).translate(0, 0.5, -0.55), lack); bank(-1.36, -0.5, 0.72, 0.21); bank(-0.62, 0.3, 0.67, 0.19)
  // Haube, Windschild, Lenker, Anzeige
  add(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, 1.5).scale(0.29, 0.36, 0.55).translate(0, 0.6, 0.62), lack); add(new THREE.SphereGeometry(1, 20, 10, 0.35, Math.PI - 0.7, 0.5, 0.75).scale(0.27, 0.42, 0.45).translate(0, 0.72, 0.52), glas)
  add(new THREE.CylinderGeometry(0.035, 0.05, 0.26, 12).rotateX(-0.5).translate(0, 0.93, 0.42), dunkel); add(new THREE.CylinderGeometry(0.018, 0.018, 0.8, 10).rotateZ(Math.PI / 2).translate(0, 1.02, 0.36), stahl); add(new THREE.BoxGeometry(0.16, 0.02, 0.1).rotateX(0.6).translate(0, 1.0, 0.44), glas)
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 16).rotateX(Math.PI / 2).translate(0, -0.04, -1.6), stahl); add(new THREE.TorusGeometry(0.05, 0.015, 8, 16).translate(0, 0.36, -1.58), stahl)
  for (const [m, l] of teile) { const o = new THREE.Mesh(mergeLean(THREE, l) ?? l[0], m); o.castShadow = o.receiveShadow = true; lean.add(o) }
  // Fahrer mit Schwimmweste
  const rider = new THREE.Group(), man = makeWalkerModel(THREE, '#f97316', '#0f172a', 'zivil', 7), u = man.userData as Record<string, T.Object3D>, hip = u.legL.position.y
  man.position.y = -hip; rider.add(man); rider.userData.man = u; rider.visible = sitzt; lean.add(rider)
  const s = { r: 0, wb: 0, rear: 0, front: 0, seat: [-0.3, 0.8] as [number, number], bar: [0.36, 1.02] as [number, number], barW: 0.33, peg: [-0.05, 0.42] as [number, number], lean: 0.3, suit: '#f97316', helm: 0, head: [0, 0] as [number, number] }
  Object.assign(g.userData, { boat: true, jetski: true, wheels: [], lean, paint: lack, paint0: new THREE.Color(color), rider, len: 3.2, wid: 1.2, ride: { rider, s, hip, sh: u.armL.position.y, q: -1 } })
  poseRider(g, 0); return g
}
