import type * as T from 'three'
import { ICH, aus } from './gfx/ebene'
type THREE = typeof T

/** Tiefe zusammendrücken: Teile näher als die Nahgrenze der Kamera (0,3 m) werden nicht aufgeschnitten und stecken nie in einer Wand */
export function nearCopy<M extends T.Material>(src: M): M {
  const m = src.clone() as M, old = src.onBeforeCompile, key = src.customProgramCacheKey.bind(src)
  m.onBeforeCompile = (sh, r) => { old.call(src, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.004 - gl_Position.w * 0.98;') }
  m.customProgramCacheKey = () => `ich-waffe${Object.prototype.hasOwnProperty.call(src, 'customProgramCacheKey') ? key() : ''}`; return m
}
/** Eigener Körper in der Ich-Ansicht: dieselbe Figur, aber ohne Kopf, Helm und Arme (die zeigt viewGun.ts nah vor der Kamera).
 *  Ausgeblendet wird mit einem unsichtbaren Stoff, nicht über `visible`: Figuren wechseln im Hintergrund ihre Feinheit und schalten `visible` dabei selbst um (so kam früher der eigene Kopf ins Bild).
 *  Nebenbei bleibt der Schatten vollständig, mit Kopf und Armen. */
export class EgoBody {
  private on: T.Object3D | null = null; private was = new Map<T.Mesh, T.Material>(); private mats = new Map<T.Material, T.Material>(); private hoch = new Map<T.Object3D, boolean>(); private schild = new Set<T.Object3D>(); private nix: T.Material
  constructor(private THREE: THREE) { this.nix = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) }
  /** jedes Bild; `ganz` = nichts vom Körper zeigen (Blick geradeaus) */
  set(m: T.Group | null, ganz = false): void {
    if (m !== this.on) { this.clear(); this.on = m } if (!m) return
    const u = m.userData as Record<string, T.Object3D | undefined>
    if (m.userData.neu) for (const a of [u.armL, u.armR]) if (a) a.scale.setScalar(ganz ? 1 : 0.001) // Arme mit Skelett: Knochen zusammenziehen
    m.traverse((o) => {
      const q = o as T.Mesh, w = ganz || this.bleibtWeg(o, m); if ((o as T.Sprite).isSprite) { this.schild.add(o); aus(o, ICH, true); return } if (!q.isMesh || Array.isArray(q.material)) return
      const ist = q.material, alt = this.was.get(q), eigen = ist === this.nix || (!!alt && this.mats.get(alt) === ist), ur = eigen && alt ? alt : ist; if (!eigen) this.was.set(q, ist)
      if (w) { if (ist !== this.nix) q.material = this.nix; return } let k = this.mats.get(ur); if (!k) this.mats.set(ur, (k = nearCopy(ur))); if (ist !== k) q.material = k
    })
  }
  /** gehört zu Kopf, Armen, Ausrüstung in der Hand oder Namensschild */
  private bleibtWeg(o: T.Object3D, m: T.Group): boolean {
    const u = m.userData as Record<string, T.Object3D | undefined>, inner = m.children[0]
    for (let q: T.Object3D | null = o; q && q !== m; q = q.parent) { if (q.userData.kopf === true || q === u.armL || q === u.armR || q === u.kopf || q === u.gunMesh || (q.parent === m && q !== inner)) return true; if (q.parent === inner && q !== u.legL && q !== u.legR && !m.userData.neu && this.istHoch(q, inner)) return true }
    return false
  }
  /** einfache Figur: alles über dem Hals */
  private istHoch(o: T.Object3D, inner: T.Object3D): boolean {
    const da = this.hoch.get(o); if (da !== undefined) return da
    const { THREE } = this, b = new THREE.Box3(), v = new THREE.Vector3(); let y = -1; o.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(inner.matrixWorld).invert()
    o.traverse((q) => { const g = (q as T.Mesh).geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, q.matrixWorld)); y = Math.max(y, b.getCenter(v).y) }); this.hoch.set(o, y > 1.46); return y > 1.46
  }
  clear(): void {
    for (const o of this.schild) aus(o, ICH, false); this.schild.clear(); this.hoch.clear(); for (const [m, alt] of this.was) if (m.material === this.nix || m.material === this.mats.get(alt)) m.material = alt; this.was.clear()
    const u = this.on?.userData as Record<string, T.Object3D | undefined> | undefined; for (const a of [u?.armL, u?.armR]) if (a && a.scale.x < 0.01) a.scale.setScalar(1); this.on = null
  }
  dispose(): void { this.clear(); for (const m of this.mats.values()) m.dispose(); this.mats.clear(); this.nix.dispose() }
}
