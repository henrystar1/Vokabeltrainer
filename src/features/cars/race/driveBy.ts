import type * as T from 'three'
import { poseWalker } from './walkerMesh'
import { armUp } from './gunMesh'
type THREE = typeof T

/** Aus dem Auto schießen: Die Figur lehnt sich mit dem Oberkörper aus dem Seitenfenster und zielt in Blickrichtung. */
export interface LeanIn { on: boolean; /** Zielrichtung relativ zum Auto (rad, + = links) */ yaw: number; pitch: number; load: number | null; now: number; dt: number }
export interface Win { x: number; y: number; z: number }
/** Fensterseite passend zur Zielrichtung (+1 = links, −1 = rechts); geradeaus und nach hinten bleibt die bisherige */
export const leanSide = (yaw: number, cur: 1 | -1): 1 | -1 => { const s = Math.sin(yaw); return s > 0.2 ? 1 : s < -0.2 ? -1 : cur }
export const winOf = (mesh: T.Object3D | null | undefined, wid = 1.8): Win => (mesh?.userData.win as Win | undefined) ?? { x: wid * 0.45, y: 0.95, z: 0 }

export class LeanRig {
  private root: T.Group; private tilt: T.Group; private yaw: T.Group
  man: T.Group | null = null
  side: 1 | -1 = 1
  k = 0
  private key = ''
  constructor(THREE: THREE, private make: () => T.Group) { this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.yaw = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(this.yaw); this.root.visible = false }
  drop(): void { this.root.parent?.remove(this.root); if (this.man) this.yaw.remove(this.man); this.man = null; this.key = ''; this.k = 0; this.root.visible = false }
  /** `look`: ändert sich dieser Text (Waffe, Kleidung), wird die Figur neu gebaut */
  tick(mesh: T.Object3D | null, look: string, i: LeanIn): void {
    const want = i.on && mesh ? 1 : 0, s = leanSide(i.yaw, this.side)
    // Fensterwechsel: erst wieder hineinsetzen, dann auf der anderen Seite heraus
    const go = want && s !== this.side && this.k > 0.05 ? 0 : want
    if (want && s !== this.side && this.k <= 0.05) this.side = s
    this.k = Math.max(0, Math.min(1, this.k + (go ? 1 : -1) * i.dt * (want ? 6 : 3.4)))
    if (this.k <= 0 && !want) { this.root.visible = false; return }
    if (!mesh) return
    if (this.root.parent !== mesh) mesh.add(this.root)
    if (!this.man || this.key !== look) { if (this.man) this.yaw.remove(this.man); this.man = this.make(); this.key = look; this.yaw.add(this.man); const u = this.man.userData as Record<string, T.Object3D | undefined>; if (u.legL) u.legL.visible = false; if (u.legR) u.legR.visible = false }
    const w = winOf(mesh), q = this.k * this.k * (3 - 2 * this.k), sd = this.side, m = this.man
    this.root.visible = this.k > 0.02
    this.root.position.set(sd * (w.x + 0.02 - 0.5 * (1 - q)), w.y - 0.02 - 0.5 * (1 - q), w.z)
    this.tilt.rotation.z = -sd * 0.5 * q
    this.yaw.rotation.y = i.yaw
    m.position.set(0, -0.86, 0); m.rotation.y = 0
    poseWalker(m, 0, 0, 0, false)
    // Oberkörperneigung ausgleichen, damit der Lauf wirklich zum Ziel zeigt
    m.userData.aim = 1; m.userData.load = i.load; m.userData.aimP = i.pitch + Math.sin(i.yaw) * sd * 0.5 * q * 0.9
    armUp(m)
  }
}
