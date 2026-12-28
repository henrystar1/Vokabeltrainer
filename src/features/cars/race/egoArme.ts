import type * as T from 'three'
import { nearCopy } from './egoBody'
import { bauMensch, finger, type Aussehen } from './menschMesh'
type THREE = typeof T
/** Arme und Hände der eigenen Figur vor der Kamera (Ich-Ansicht): dieselbe Haut, dieselben Ärmel wie außen. Schultern sitzen, wo sie wirklich sind, die Hände greifen dorthin, wo viewGun.ts sie haben will. */
export interface Griff { /** Mitte der geschlossenen Hand */ pos: T.Vector3; /** Richtung der Finger */ d: T.Vector3; /** Richtung der Handfläche */ n: T.Vector3; /** 0 gestreckt … 1 Faust */ faust: number; /** wie stark die Hand dem Unterarm folgt (0–1) */ folgt?: number }
interface Hand { ax: T.Vector3; nn: T.Vector3; d: T.Vector3; qh: T.Quaternion; len: number }
export class EgoArme {
  readonly root: T.Group; private fig: T.Group | null = null; private von: T.Group | null = null; private blick: unknown = null; private mats = new Map<T.Material, T.Material>()
  constructor(private THREE: THREE) { this.root = new THREE.Group() }
  /** Figur, deren Arme gezeigt werden. Liefert false, solange es nur die einfachen Hände gibt. */
  setze(m: T.Group | null): boolean {
    const a = m?.userData.aussehen as Aussehen | undefined, st = m?.userData.mats as Record<string, T.MeshStandardMaterial> | undefined; if (!a || !st) { this.root.visible = false; return false }
    if (this.von !== m || this.blick !== a) {
      const { THREE } = this; this.weg(); this.von = m; this.blick = a
      const f = bauMensch(THREE, { ...a, fein: true, arme: st }); f.position.set(0, -1.682, -0.02); this.fig = f; this.root.add(f)
    }
    const f = this.fig!; if ((f.userData.rig as { stufe: number }).stufe < 0) { this.root.visible = false; return false }
    if (!f.userData.fertig) { f.userData.fertig = true; f.traverse((o) => { const q = o as T.Mesh; o.frustumCulled = false; if (!q.isMesh) return; q.castShadow = false; const mt = q.material as T.Material; let k = this.mats.get(mt); if (!k) this.mats.set(mt, (k = nearCopy(mt))); q.material = k }); const kp = f.userData.kopf as T.Object3D | undefined; if (kp) kp.visible = false }
    this.root.visible = true; return true
  }
  private weg(): void { if (this.fig) this.root.remove(this.fig); this.fig = null; for (const m of this.mats.values()) m.dispose(); this.mats.clear() }
  /** Hand s (L = +1, R = −1) an ihren Griff führen: zwei Gelenke, der Ellbogen zeigt nach unten außen */
  greif(s: 1 | -1, g: Griff): void {
    const f = this.fig; if (!f) return
    const { THREE } = this, c = s > 0 ? 'L' : 'R', u = f.userData as Record<string, T.Group> & { masse: { up: number; fore: number }; finger: Record<string, Hand> }, arm = u[`arm${c}`], el = u[`elbow${c}`], ha = u[`hand${c}`], H = u.finger[c], l1 = u.masse.up, l2 = u.masse.fore - 0.062
    finger(f, c, g.faust)
    // Drehung der Hand: Fingerrichtung und Handfläche aus dem Modell auf den Griff legen
    const basis = (d: T.Vector3, n: T.Vector3) => { const y = d.clone().normalize(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)) }
    const S0 = (arm.userData.s0 ??= arm.position.clone()) as T.Vector3, S = S0.clone(), W = new THREE.Quaternion(), t = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Vector3(), r = new THREE.Vector3(), d = g.d.clone(), n = g.n
    // Zweiter Durchgang: Das Handgelenk folgt dem Unterarm, dann knickt es nicht ab
    for (let k = 0; k < (g.folgt ? 2 : 1); k++) {
      if (k) d.normalize().lerp(r, g.folgt!).normalize()
      W.copy(basis(d, n)).multiply(basis(H.d, H.nn).invert()); S.copy(S0)
      t.copy(g.pos).sub(f.position).sub(H.d.clone().normalize().multiplyScalar(H.len * 0.92).add(H.nn.clone().multiplyScalar(0.03 * Math.min(1, g.faust + 0.2))).applyQuaternion(W)); v.copy(t).sub(S)
      let L = v.length(); const max = (l1 + l2) * 0.985; if (L > max) { S.addScaledVector(v, (L - max) / L); v.copy(t).sub(S); L = max }
      const e = v.clone().normalize(), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = new THREE.Vector3(s * 0.75, -1, -0.15); p.addScaledVector(e, -p.dot(e)).normalize()
      const E = S.clone().addScaledVector(e, a).addScaledVector(p, h); o.copy(E).sub(S).normalize(); r.copy(t).sub(E).normalize()
    }
    const X = r.clone().cross(o); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize()
    const Y = o.clone().negate(), qa = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y))), qe = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.acos(Math.max(-1, Math.min(1, o.dot(r)))))
    const inn = f.children[0]; inn.position.set(0, 0, 0); arm.position.copy(S); arm.quaternion.copy(qa); el.quaternion.copy(qe)
    const qh = qa.clone().multiply(qe).invert().multiply(W).multiply(H.qh.clone().invert()); ha.quaternion.copy(qh)
    // Der Unterarm dreht sich zur Hälfte mit der Hand mit, sonst knickt die Haut am Handgelenk
    const roll = 2 * Math.atan2(qh.y, qh.w), dreh = Math.atan2(Math.sin(roll), Math.cos(roll)), f2 = el.children.find((q) => q.name === `farm2${c}`); if (f2) { f2.userData.q0 ??= f2.quaternion.clone(); f2.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dreh * 0.55).multiply(f2.userData.q0 as T.Quaternion) }
  }
  dispose(): void { this.weg() }
}
