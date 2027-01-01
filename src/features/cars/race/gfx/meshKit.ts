import type * as T from 'three'
import { mergeLean, needsUv } from './merge'
import { backen, festSofort } from '../menschMesh'

type THREE = typeof T

let wuerfel: { p: Float32Array; n: Float32Array; u: Float32Array; i: Uint16Array } | null = null
/** Sammelt Formen je Material und baut daraus wenige große Meshes (wenige Zeichenaufrufe). */
export class Batch {
  private parts = new Map<T.Material, T.BufferGeometry[]>()
  private m: T.Matrix4
  private q: T.Quaternion
  private e: T.Euler
  constructor(private THREE: THREE) { this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ') }
  geo(g: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]): this {
    const { THREE } = this
    const c = g.clone()
    this.m.compose(new THREE.Vector3(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), new THREE.Vector3(...s))
    c.applyMatrix4(this.m)
    for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') c.deleteAttribute(k)
    const l = this.parts.get(mat); if (l) l.push(c); else this.parts.set(mat, [c])
    return this
  }
  /** Quader gibt es zu Zehntausenden: direkt aus einer Vorlage rechnen, statt jedes Mal neu bauen und kopieren */
  box(mat: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): this {
    const { THREE } = this; if (!wuerfel) { const v = new THREE.BoxGeometry(1, 1, 1); wuerfel = { p: v.attributes.position.array as Float32Array, n: v.attributes.normal.array as Float32Array, u: v.attributes.uv.array as Float32Array, i: v.index!.array as Uint16Array } }
    const V = wuerfel, P = new Float32Array(72), N = new Float32Array(72), e = this.m.makeRotationFromEuler(this.e.set(rx, ry, rz)).elements
    for (let k = 0; k < 72; k += 3) { const a = V.p[k] * w, b = V.p[k + 1] * h, c = V.p[k + 2] * d, q = V.n[k], r = V.n[k + 1], s = V.n[k + 2]; P[k] = e[0] * a + e[4] * b + e[8] * c + x; P[k + 1] = e[1] * a + e[5] * b + e[9] * c + y; P[k + 2] = e[2] * a + e[6] * b + e[10] * c + z; N[k] = e[0] * q + e[4] * r + e[8] * s; N[k + 1] = e[1] * q + e[5] * r + e[9] * s; N[k + 2] = e[2] * q + e[6] * r + e[10] * s }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(V.u.slice(), 2)); g.setIndex(new THREE.BufferAttribute(V.i.slice(), 1)); const l = this.parts.get(mat); if (l) l.push(g); else this.parts.set(mat, [g]); return this
  }
  cyl(mat: T.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 12, rx = 0, rz = 0): this { return this.geo(new this.THREE.CylinderGeometry(r1, r0, h, seg), mat, x, y, z, 0, rx, rz) }
  build(parent: T.Object3D): T.Mesh[] {
    const out: T.Mesh[] = []
    for (const [mat, list] of this.parts) {
      const g = mergeLean(this.THREE, list, needsUv(mat)); if (!g) continue
      list.forEach((l) => l.dispose())
      const o = new this.THREE.Mesh(g, mat); parent.add(o); out.push(o)
    }
    this.parts.clear()
    return out
  }
}

const matKey = (m: T.Material): string | null => {
  const s = m as T.MeshStandardMaterial
  if (s.map || s.alphaMap || s.normalMap || s.transparent || s.vertexColors || s.userData.shared) return null
  return [m.type, s.color?.getHex(), s.roughness, s.metalness, s.emissive?.getHex(), s.emissiveIntensity, m.side].join('|')
}
/** Fasst unbewegte Einzelteile (direkte und verschachtelte Meshes ohne Textur) nach Material zusammen. Nur für Bauten benutzen, deren Teile später niemand mehr einzeln anfasst. */
export function bakeStatic(THREE: THREE, objs: T.Object3D[], parent: T.Object3D): void {
  const groups = new Map<string, { mat: T.Material; geos: T.BufferGeometry[]; meshes: T.Mesh[] }>()
  const inv = new THREE.Matrix4()
  parent.updateMatrixWorld(true); inv.copy(parent.matrixWorld).invert()
  for (const o of objs) { o.updateMatrixWorld(true); o.traverse((c) => {
    const m = c as T.Mesh
    if (!m.isMesh || (m as unknown as T.InstancedMesh).isInstancedMesh || (m as T.SkinnedMesh).isSkinnedMesh || (m.geometry as T.InstancedBufferGeometry).isInstancedBufferGeometry || !m.visible || m.userData.dynamic || Array.isArray(m.material)) return
    const k = matKey(m.material); if (!k) return
    const g = m.geometry.clone()
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a)
    if (!g.attributes.normal) g.computeVertexNormals()
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    let e = groups.get(k); if (!e) groups.set(k, (e = { mat: m.material, geos: [], meshes: [] }))
    e.geos.push(g); e.meshes.push(m)
  }) }
  for (const e of groups.values()) {
    if (e.meshes.length < 2) { e.geos.forEach((g) => g.dispose()); continue }
    const g = mergeLean(THREE, e.geos, false); if (!g) continue
    e.geos.forEach((q) => q.dispose())
    parent.add(new THREE.Mesh(g, e.mat))
    for (const m of e.meshes) { for (const ch of [...m.children]) m.parent?.attach(ch); m.parent?.remove(m) }
  }
}
/** Führt `build` aus und fasst alles, was dabei direkt in `scene` landet, zusammen */
export function baked<R>(THREE: THREE, scene: T.Object3D, build: () => R): R {
  const before = new Set(scene.children), r = build()
  bakeStatic(THREE, scene.children.filter((c) => !before.has(c)), scene)
  return r
}
/** Schattenwurf für einen Teilbaum einstellen (durchsichtige und selbstleuchtende Teile werfen keinen) */
export function setShadow(o: T.Object3D, cast = true, receive = true): void {
  o.traverse((c) => {
    const m = c as T.Mesh; if (!m.isMesh) return
    const mt = (Array.isArray(m.material) ? m.material[0] : m.material) as T.MeshStandardMaterial
    const solid = !mt.transparent && mt.type !== 'MeshBasicMaterial'
    m.castShadow = cast && solid; m.receiveShadow = receive && mt.type !== 'MeshBasicMaterial'
  })
}

/** Fasst alle Meshes eines unbewegten Teilbaums zusammen, die dasselbe Material-Objekt benutzen (auch mit Textur) */
export function mergeSame(THREE: THREE, root: T.Object3D): void {
  { const l: T.Object3D[] = []; root.traverse((o) => { if (o.userData.rig && o.children[0]?.userData === o.userData) l.push(o) }); for (const o of l) festSofort(THREE, o) }
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map<T.Material, T.BufferGeometry[]>(), gone: T.Object3D[] = [...root.children], extra: T.Object3D[] = []
  root.traverse((o) => {
    const m = o as T.Mesh; if (!m.isMesh || Array.isArray(m.material)) return
    for (let q: T.Object3D | null = m; q && q !== root; q = q.parent) if (!q.visible) return
    // Haarschichten lassen sich nicht zusammenfassen: einzeln an derselben Stelle behalten
    if ((m.geometry as T.InstancedBufferGeometry).isInstancedBufferGeometry) { const o = new THREE.Mesh(m.geometry, m.material); new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld).decompose(o.position, o.quaternion, o.scale); extra.push(o); return }
    const g = (m as T.SkinnedMesh).isSkinnedMesh ? backen(THREE, m as T.SkinnedMesh) : m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    const l = by.get(m.material); if (l) l.push(g); else by.set(m.material, [g])
  })
  for (const c of gone) root.remove(c)
  if (extra.length) root.add(...extra)
  for (const [mat, l] of by) { const g = mergeLean(THREE, l, needsUv(mat)); l.forEach((q) => q.dispose()); if (g) root.add(new THREE.Mesh(g, mat)) }
}
