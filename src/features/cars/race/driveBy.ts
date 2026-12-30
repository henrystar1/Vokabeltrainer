import type * as T from 'three'
import { poseWalker } from './walkerMesh'
import { armUp } from './gunMesh'
import { poseRider } from './bikeMesh'
type THREE = typeof T

/** Aus dem Auto schießen: Die Figur lehnt sich mit dem Oberkörper aus dem Seitenfenster und zielt in Blickrichtung. */
export interface LeanIn { on: boolean; /** Zielrichtung relativ zum Auto (rad, + = links) */ yaw: number; pitch: number; load: number | null; now: number; dt: number; /** sitzt auf Motorrad oder Jetski hinter dem Fahrer */ sozius?: boolean }
interface Ride { rider: T.Group; s: { lean: number }; hip: number; sh: number; q: number }
export interface Win { x: number; y: number; z: number }
/** Fensterseite passend zur Zielrichtung (+1 = links, −1 = rechts); geradeaus und nach hinten bleibt die bisherige */
export const leanSide = (yaw: number, cur: 1 | -1): 1 | -1 => { const s = Math.sin(yaw); return s > 0.2 ? 1 : s < -0.2 ? -1 : cur }
export const winOf = (mesh: T.Object3D | null | undefined, wid = 1.8): Win => (mesh?.userData.win as Win | undefined) ?? { x: wid * 0.45, y: 0.95, z: 0 }

/** Eigene Figur statt des Standard-Fahrers in den Sattel setzen */
export function setzFahrer(mesh: T.Object3D, man: T.Group): void {
  const r = mesh.userData.ride as Ride | undefined, u = man.userData as Record<string, T.Object3D | undefined>; if (!r?.rider || !u.legL || !u.armL) return
  r.rider.clear(); r.hip = u.legL.position.y; r.sh = u.armL.position.y; r.q = -1; man.position.set(0, -r.hip, 0); man.rotation.set(0, 0, 0); r.rider.add(man); r.rider.userData.man = u; poseWalker(man, 0, 0, 0, false); poseRider(mesh, 0)
}
export class LeanRig {
  private root: T.Group; private tilt: T.Group; private yaw: T.Group
  man: T.Group | null = null
  side: 1 | -1 = 1
  k = 0
  private key = ''
  constructor(THREE: THREE, private make: () => T.Group) { this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.yaw = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(this.yaw); this.root.visible = false }
  /** Auf Motorrad und Jetski gibt es kein Fenster: Die Figur bleibt im Sattel sitzen, dreht nur den Oberkörper und zielt mit beiden Händen */
  private sattel: { ride: Ride; man: T.Group } | null = null
  private absatteln(): void { const q = this.sattel; if (!q) return; q.man.parent?.remove(q.man); for (const c of q.ride.rider.children) c.visible = true; q.ride.q = -1; this.sattel = null }
  private imSattel(mesh: T.Object3D, ride: Ride, look: string, i: LeanIn): void {
    this.root.visible = false; this.k = Math.max(0, Math.min(1, this.k + (i.on ? 1 : -1) * i.dt * (i.on ? 6 : 3.4)))
    if (this.k <= 0 && !i.on) { this.absatteln(); return }
    if (!this.man || this.key !== look) { this.absatteln(); this.man?.parent?.remove(this.man); this.man = this.make(); this.key = look }
    const m = this.man, u = m.userData as Record<string, T.Object3D | undefined>, hip = u.legL?.position.y ?? ride.hip, sit = i.sozius ? 0.46 : 0
    if (!this.sattel || this.sattel.ride !== ride || m.parent === null) { this.absatteln(); (i.sozius ? mesh.userData.lean as T.Object3D | undefined ?? mesh : ride.rider).add(m); this.sattel = { ride, man: m } }
    if (u.legL) u.legL.visible = true; if (u.legR) u.legR.visible = true
    if (!i.sozius) for (const c of ride.rider.children) c.visible = c === m
    poseWalker(m, 0, 0, 0, false)
    // Beine und Sitz wie beim Fahren, nur aufrechter
    const q = this.k * this.k * (3 - 2 * this.k), auf = { ...ride.s, lean: ride.s.lean * (1 - 0.75 * q) }, huelle = { userData: { man: u }, position: { set: (_x: number, y: number, z: number) => m.position.set(0, y - hip * Math.cos(neig) + (i.sozius ? 0.06 : 0), z - hip * Math.sin(neig) - sit) }, rotation: { x: 0 } }
    const neig = i.sozius ? auf.lean : 0
    if (i.sozius) poseRider({ userData: { ride: { ...ride, rider: huelle, s: auf, hip, sh: u.armL?.position.y ?? ride.sh, q: -1, crank: undefined } } } as unknown as T.Object3D, 0)
    else { const alt = ride.rider.userData.man; ride.rider.userData.man = u; ride.q = -1; poseRider({ userData: { ride: { ...ride, s: auf, hip, sh: u.armL?.position.y ?? ride.sh, q: -1 } } } as unknown as T.Object3D, 0); ride.rider.userData.man = alt; m.position.set(0, -hip, 0) }
    const a = Math.max(-2, Math.min(2, i.yaw)) * q; m.rotation.order = 'YXZ'; m.rotation.y = a; m.rotation.x = i.sozius ? auf.lean : 0
    for (const b of [u.legL, u.legR]) if (b) { b.rotation.order = 'YXZ'; b.rotation.y = -a }
    if (q > 0.35) { m.userData.aim = 1; m.userData.load = i.load; m.userData.aimP = i.pitch + Math.cos(a) * auf.lean; armUp(m) }
  }
  drop(): void { this.absatteln(); this.root.parent?.remove(this.root); this.man?.parent?.remove(this.man); this.man = null; this.key = ''; this.k = 0; this.root.visible = false }
  /** `look`: ändert sich dieser Text (Waffe, Kleidung), wird die Figur neu gebaut */
  tick(mesh: T.Object3D | null, look: string, i: LeanIn): void {
    const ride = mesh?.userData.ride as Ride | undefined; if (mesh && ride?.rider) { this.imSattel(mesh, ride, look, i); return }
    if (this.sattel) { this.absatteln(); this.key = '' }
    const want = i.on && mesh ? 1 : 0, s = leanSide(i.yaw, this.side)
    // Fensterwechsel: erst wieder hineinsetzen, dann auf der anderen Seite heraus
    const go = want && s !== this.side && this.k > 0.05 ? 0 : want
    if (want && s !== this.side && this.k <= 0.05) this.side = s
    this.k = Math.max(0, Math.min(1, this.k + (go ? 1 : -1) * i.dt * (want ? 6 : 3.4)))
    if (this.k <= 0 && !want) { this.root.visible = false; return }
    if (!mesh) return
    if (this.root.parent !== mesh) mesh.add(this.root)
    if (!this.man || this.key !== look) { if (this.man) this.yaw.remove(this.man); this.man = this.make(); this.key = look; this.yaw.add(this.man); const u = this.man.userData as Record<string, T.Object3D | undefined>; if (u.legL) u.legL.visible = false; if (u.legR) u.legR.visible = false }
    if (this.man.parent !== this.yaw) this.yaw.add(this.man)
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
