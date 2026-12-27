import type * as T from 'three'
type THREE = typeof T

/** Tiefe zusammendrücken: Teile näher als die Nahgrenze der Kamera (0,3 m) werden nicht aufgeschnitten und stecken nie in einer Wand */
export function nearCopy<M extends T.Material>(src: M): M {
  const m = src.clone() as M, old = src.onBeforeCompile, key = src.customProgramCacheKey.bind(src)
  m.onBeforeCompile = (sh, r) => { old.call(src, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.004 - gl_Position.w * 0.98;') }
  m.customProgramCacheKey = () => `ich-waffe${Object.prototype.hasOwnProperty.call(src, 'customProgramCacheKey') ? key() : ''}`; return m
}
/** Eigener Körper in der Ich-Ansicht: dieselbe Figur, aber ohne Kopf, Helm und Arme (die zeigt viewGun.ts nah vor der Kamera) */
export class EgoBody {
  private on: T.Object3D | null = null; private n = 0; private hid: T.Object3D[] = []; private was: Array<[T.Mesh, T.Material | T.Material[]]> = []; private mats = new Map<T.Material, T.Material>()
  constructor(private THREE: THREE) {}
  set(m: T.Group | null): void {
    // Die Waffe in der Hand der Figur darf hier nie zu sehen sein: die zeigt viewGun.ts (sonst sieht man sie doppelt)
    const gun = m?.userData.gunMesh as T.Object3D | undefined; if (gun && m === this.on && gun.visible) { gun.visible = false; this.hid.push(gun) }
    if (m && m === this.on && m.children[0].children.length === this.n) return
    this.clear(); if (!m) return
    const { THREE } = this, u = m.userData as Record<string, T.Object3D | undefined>, inner = m.children[0], limbs = new Set([u.armL, u.armR, u.legL, u.legR]), b = new THREE.Box3(), v = new THREE.Vector3(); this.on = m; this.n = inner.children.length
    for (const a of [u.armL, u.armR]) if (a?.visible) { a.visible = false; this.hid.push(a); if (m.userData.neu) a.scale.setScalar(0.001) } // Arme mit Skelett: Knochen zusammenziehen
    const high = (o: T.Object3D) => { let y = -1; o.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(inner.matrixWorld).invert(); o.traverse((q) => { const g = (q as T.Mesh).geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, q.matrixWorld)); y = Math.max(y, b.getCenter(v).y) }); return y }
    const walk = (o: T.Object3D) => { for (const c of o.children) { if (limbs.has(c) || !c.visible) continue; if ((c as T.Mesh).isMesh || c.children.length) { if ((c as T.Mesh).isMesh || !c.children.some((k) => limbs.has(k))) { if (c.userData.kopf || high(c) > 1.46) { c.visible = false; this.hid.push(c) } } else walk(c) } } }
    if (gun) { gun.visible = false; this.hid.push(gun) }
    walk(inner)
    for (const c of m.children) if (c !== inner && c.visible) { c.visible = false; this.hid.push(c) } // Namensschild
    m.traverse((o) => { const q = o as T.Mesh; if (!q.isMesh || Array.isArray(q.material)) return; this.was.push([q, q.material]); let k = this.mats.get(q.material); if (!k) this.mats.set(q.material, (k = nearCopy(q.material))); q.material = k })
  }
  clear(): void { for (const o of this.hid) { o.visible = true; if (o.scale.x < 0.01) o.scale.setScalar(1) } for (const [m, k] of this.was) m.material = k; this.hid = []; this.was = []; this.on = null }
  dispose(): void { this.clear(); for (const m of this.mats.values()) m.dispose(); this.mats.clear() }
}
