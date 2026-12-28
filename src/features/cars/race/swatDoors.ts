import type * as T from 'three'
import type { DoorDims, DoorRig } from './carDoor'
import { carve, type Hole } from './carve'
import { Batch } from './gfx/meshKit'
import { armUp } from './gunMesh'
import { sitOn } from './jack'
import { poseWalker } from './walkerMesh'

type THREE = typeof T
/** SWAT-Wagen von innen: Fahrertür links vorn, Doppeltür hinten. Die Öffnungen werden beim Öffnen aus der Karosserie geschnitten, dahinter liegt ein ganzer Innenraum. */
const HL = 3.2, FLOOR = 0.72, TOP = 2.48, IN = 1.08
const REAR: Hole = { x0: -0.9, x1: 0.9, y0: FLOOR - 0.02, y1: 2.24, z0: -HL - 0.5, z1: -HL + 0.22 }
const FRONT: Hole = { x0: 0.95, x1: 1.45, y0: 0.62, y1: 2.36, z0: 0.33, z1: 1.37 }
/** alles, was sonst quer durch den Innenraum liefe (Deckel der Karosserie, Kasten) */
const ROOM: Hole = { x0: -IN - 0.01, x1: IN + 0.01, y0: FLOOR - 0.01, y1: TOP + 0.01, z0: -HL + 0.09, z1: 1.94 }
export const isSwat = (m: T.Object3D): boolean => !!m.userData.swatRig
let mats: Record<'wall' | 'floor' | 'dark' | 'seat' | 'steel' | 'plate' | 'pane' | 'red' | 'blue' | 'yel', T.Material> & { lamp: T.Material; screen: T.Material } | null = null
const M = (THREE: THREE) => {
  if (mats) return mats
  const s = (color: number, roughness: number, metalness = 0.1, glow = 0.35, side: T.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: glow, side })
  return (mats = { wall: s(0x59636f, 0.8, 0.15, 0.4, THREE.BackSide), floor: s(0x2a2e34, 0.95), dark: s(0x15181d, 0.7), seat: s(0x20262f, 0.9), steel: s(0x9aa4ae, 0.35, 0.7, 0.2), plate: s(0x2f3948, 0.45, 0.55, 0.05), pane: new THREE.MeshStandardMaterial({ color: 0x0d2333, roughness: 0.03, metalness: 0.85 }), red: s(0xc62828, 0.6), blue: s(0x1746b8, 0.4), yel: s(0xe9d32a, 0.6), lamp: new THREE.MeshBasicMaterial({ color: 0xfff4dc }), screen: new THREE.MeshBasicMaterial({ color: 0x49c6ff }) })
}
let room: T.Group | null = null
/** Scheiben, durch die man von innen hinausschaut: Front, Fahrerhaus, Schießscharten */
const VIEW: Hole[] = [{ x0: -0.98, x1: -0.03, y0: 1.72, y1: 2.38, z0: 1.8, z1: 2.1 }, { x0: 0.03, x1: 0.98, y0: 1.72, y1: 2.38, z0: 1.8, z1: 2.1 }, ...[-1, 1].flatMap((s): Hole[] => [[0.45, 1.5], [-1.05, -0.5], [-1.95, -1.4], [-2.85, -2.3]].map(([z0, z1], i) => ({ x0: s > 0 ? 0.9 : -1.3, x1: s > 0 ? 1.3 : -0.9, y0: i ? 1.98 : 1.76, y1: i ? 2.24 : 2.36, z0, z1 })))]
/** Innenraum: zwei Bänke mit Gurten, Waffenhalter, Funkpult, Kisten, Lampen; vorn zwei Sitze mit Lenkrad */
function interior(THREE: THREE, ego = false): T.Group {
  if (room && !ego) return room.clone()
  const m = M(THREE), b = new Batch(THREE), g = new THREE.Group(), zb = -HL + 0.1, zf = 1.95
  b.geo(carve(THREE, new THREE.BoxGeometry(IN * 2, TOP - FLOOR, zf - zb).translate(0, (TOP + FLOOR) / 2, (zf + zb) / 2), ego ? [REAR, ...VIEW] : [REAR, { ...FRONT, y0: FLOOR + 0.01, x0: 0.9 }]), m.wall)
  b.box(m.floor, IN * 2, 0.02, zf - zb, 0, FLOOR + 0.01, (zf + zb) / 2); for (let i = 0; i < 9; i++) b.box(m.dark, 0.9, 0.012, 0.03, 0, FLOOR + 0.026, zb + 0.3 + i * 0.32); b.box(m.yel, 1.7, 0.02, 0.07, 0, FLOOR + 0.03, zb + 0.05)
  for (const s of [-1, 1]) {
    // Bank mit Lehne; darunter verschwinden die Radkästen
    b.box(m.dark, 0.42, 0.42, 2.7, s * 0.86, FLOOR + 0.21, -1.65); b.box(m.seat, 0.46, 0.09, 2.7, s * 0.84, FLOOR + 0.46, -1.65); b.box(m.seat, 0.08, 0.5, 2.7, s * 1.03, FLOOR + 0.8, -1.65)
    for (let i = 0; i < 4; i++) { const z = -2.7 + i * 0.66; b.box(m.dark, 0.47, 0.012, 0.02, s * 0.84, FLOOR + 0.512, z + 0.33); for (const d of [-0.12, 0.12]) b.box(m.red, 0.012, 0.44, 0.035, s * 0.985, FLOOR + 0.8, z + d); b.box(m.steel, 0.02, 0.05, 0.05, s * 0.97, FLOOR + 0.6, z) }
    b.cyl(m.steel, 0.018, 0.018, 2.6, s * 0.5, TOP - 0.12, -1.65, 10, Math.PI / 2); for (let i = 0; i < 4; i++) b.box(m.dark, 0.03, 0.14, 0.09, s * 0.5, TOP - 0.2, -2.6 + i * 0.63)
    b.box(m.lamp, 0.1, 0.02, 1.0, s * 0.28, TOP - 0.02, -2.2); b.box(m.lamp, 0.1, 0.02, 0.8, s * 0.28, TOP - 0.02, -0.7)
    // Fahrer- und Beifahrersitz
    b.box(m.seat, 0.52, 0.16, 0.5, s * 0.55, FLOOR + 0.38, 0.72); b.box(m.seat, 0.5, 0.72, 0.13, s * 0.55, FLOOR + 0.8, 0.43, 0, -0.12); b.box(m.seat, 0.28, 0.18, 0.1, s * 0.55, FLOOR + 1.26, 0.37); b.box(m.dark, 0.4, 0.3, 0.4, s * 0.55, FLOOR + 0.16, 0.7)
  }
  // Waffenhalter links, Schilde rechts an der Wand
  for (let i = 0; i < 4; i++) { const z = -0.15 + i * 0.1; b.box(m.dark, 0.05, 0.62, 0.045, 1.02, FLOOR + 1.0, z); b.cyl(m.steel, 0.012, 0.012, 0.4, 1.0, FLOOR + 1.42, z, 8) } b.box(m.steel, 0.05, 0.05, 0.5, 1.03, FLOOR + 1.12, 0); b.box(m.dark, 0.06, 0.95, 0.48, -1.0, FLOOR + 0.98, -0.02); b.box(m.pane, 0.07, 0.16, 0.34, -1.0, FLOOR + 1.28, -0.02)
  // Funkpult und Kisten
  b.box(m.dark, 0.7, 0.5, 0.1, 0, FLOOR + 1.42, 0.25); b.box(m.screen, 0.28, 0.18, 0.012, -0.17, FLOOR + 1.46, 0.195); b.box(m.screen, 0.2, 0.12, 0.012, 0.2, FLOOR + 1.49, 0.195); for (let i = 0; i < 5; i++) b.box(i % 2 ? m.red : m.steel, 0.03, 0.03, 0.012, 0.11 + i * 0.05, FLOOR + 1.32, 0.195)
  b.box(m.plate, 0.44, 0.26, 0.34, 0.02, FLOOR + 0.14, -0.05); b.box(m.red, 0.26, 0.2, 0.12, -0.96, TOP - 0.2, -0.75); b.box(m.lamp, 0.012, 0.11, 0.035, -0.82, TOP - 0.2, -0.75); b.box(m.lamp, 0.012, 0.035, 0.11, -0.82, TOP - 0.2, -0.75)
  // Armaturenbrett, Lenkrad
  b.box(m.dark, IN * 2, 0.42, 0.45, 0, FLOOR + 0.72, 1.72); b.box(ego ? m.dark : m.screen, 0.34, 0.13, 0.012, 0.55, FLOOR + 0.98, 1.5, 0, -0.35); b.box(ego ? m.dark : m.screen, 0.26, 0.16, 0.012, 0, FLOOR + 0.98, 1.5, 0, -0.35); b.geo(new THREE.TorusGeometry(0.2, 0.02, 10, 26).rotateX(-0.5), m.dark, 0.55, FLOOR + 0.86, 1.28); b.cyl(m.dark, 0.03, 0.03, 0.3, 0.55, FLOOR + 0.8, 1.4, 10, Math.PI / 2 - 0.5)
  b.build(g); if (ego) return g; room = g; return g.clone()
}
/** Rahmen und zwei Türflügel am Heck */
function rearLeaves(THREE: THREE, b: Batch, to: T.Group): Array<{ g: T.Group; s: number }> {
  const m = M(THREE), out: Array<{ g: T.Group; s: number }> = []
    // Rahmen um die Öffnung, zwei Türflügel mit Fenster, Griff und Scharnieren
    for (const s of [-1, 1]) b.box(m.dark, 0.05, 1.56, 0.24, s * 0.92, 1.48, -HL + 0.08); b.box(m.dark, 1.88, 0.05, 0.24, 0, 2.26, -HL + 0.08); b.box(m.steel, 1.84, 0.04, 0.2, 0, FLOOR, -HL + 0.06); b.box(m.dark, 1.3, 0.05, 0.3, 0, 0.42, -HL - 0.22)
    for (const s of [-1, 1]) {
      const l = new THREE.Group(), q = new Batch(THREE); l.position.set(s * 0.92, 0, -HL - 0.03); const x = -s * 0.46
      q.box(m.plate, 0.9, 1.5, 0.08, x, 1.49, 0); q.box(m.pane, 0.42, 0.24, 0.1, x, 1.96, 0); q.box(m.dark, 0.78, 0.62, 0.03, x, 1.2, 0.05); q.box(m.steel, 0.05, 0.4, 0.05, -s * 0.8, 1.5, -0.06); q.box(m.steel, 0.3, 0.04, 0.04, x, 1.55, 0.07); for (const y of [1.0, 2.0]) q.cyl(m.steel, 0.04, 0.04, 0.16, 0, y, -0.03, 10); q.build(l); to.add(l); out.push({ g: l, s })
    }
  return out
}
/** Innenraum für die Ich-Ansicht (Autosystem): derselbe wie beim Einsteigen, mit Scheiben nach draußen und Hecktüren, die aufgehen */
export function swatCabin(THREE: THREE): { group: T.Group; set: (k: number) => void } {
  const g = interior(THREE, true), m = M(THREE), b = new Batch(THREE), l = rearLeaves(THREE, b, g)
  b.box(m.dark, 0.1, 0.72, 0.07, 0, 2.05, 1.96); b.box(m.dark, 2.2, 0.06, 0.09, 0, 2.4, 1.95); b.box(m.dark, 2.2, 0.05, 0.1, 0, 1.7, 1.95)
  for (const s of [-1, 1]) { b.box(m.dark, 0.08, 0.76, 0.1, s * 1.02, 2.05, 1.94); b.box(m.dark, 0.1, 0.05, 1.08, s * 1.08, 1.74, 0.97); b.box(m.plate, 0.08, 0.7, 1.05, s * 1.06, 1.3, 0.95); b.box(m.steel, 0.05, 0.04, 0.18, s * 1.0, 1.5, 0.7); for (const [z0, z1] of [[-1.05, -0.5], [-1.95, -1.4], [-2.85, -2.3]]) { for (const y of [1.965, 2.255]) b.box(m.dark, 0.08, 0.035, z1 - z0 + 0.07, s * 1.07, y, (z0 + z1) / 2); for (const z of [z0, z1]) b.box(m.dark, 0.08, 0.3, 0.035, s * 1.07, 2.11, z) } }
  b.build(g); const set = (k: number) => { for (const q of l) q.g.rotation.y = -q.s * 1.95 * k }; set(0); return { group: g, set }
}
export function swatRig(THREE: THREE, mesh: T.Object3D, back: boolean): DoorRig {
  ;(mesh.userData.doorRig as DoorRig | undefined)?.drop()
  const m = M(THREE), add = new THREE.Group(), cache = (mesh.userData.carved ??= new Map()) as Map<string, T.BufferGeometry>, old: Array<{ o: T.Mesh; g: T.BufferGeometry }> = [], hole = back ? REAR : FRONT, box = new THREE.Box3(new THREE.Vector3(hole.x0, hole.y0, hole.z0), new THREE.Vector3(hole.x1, hole.y1, hole.z1)), bb = new THREE.Box3(), inner = new THREE.Box3(new THREE.Vector3(ROOM.x0, ROOM.y0, ROOM.z0), new THREE.Vector3(ROOM.x1, ROOM.y1, ROOM.z1))
  const jets = mesh.userData.jets as T.Object3D | undefined
  for (const c of [...mesh.children]) {
    if (c.userData.buendel) continue // zusammengefasste Formen gehören dem Bündler, geschnitten werden die Einzelteile
    const o = c as T.Mesh; if (!o.isMesh || c === jets || !o.geometry.attributes.position || c.position.lengthSq() + Math.abs(c.rotation.x) + Math.abs(c.rotation.y) > 1e-6) { if (o.isMesh && c.visible && (back ? c.position.z < -HL - 0.04 : c.position.x > 1.2 && c.position.z > 0.9 && c.position.z < 1.4)) { c.visible = false; add.userData[`v${c.id}`] = c } continue }
    o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); if (!(bb.copy(o.geometry.boundingBox!), bb.intersectsBox(box) || bb.intersectsBox(inner))) continue
    const k = `${c.id}|${back}`; let g = cache.get(k); if (!g) cache.set(k, (g = carve(THREE, o.geometry, [hole, ROOM]))); old.push({ o, g: o.geometry }); o.geometry = g
  }
  add.add(interior(THREE))
  const leaves: Array<{ g: T.Group; s: number }> = [], b = new Batch(THREE)
  if (back) {
    leaves.push(...rearLeaves(THREE, b, add))
  } else {
    const zf = FRONT.z1, zm = (FRONT.z0 + FRONT.z1) / 2; b.box(m.dark, 0.2, 0.05, 1.04, 1.17, FRONT.y0 + 0.02, zm); b.box(m.dark, 0.2, 0.05, 1.04, 1.14, FRONT.y1 - 0.02, zm); for (const z of [FRONT.z0, zf]) b.box(m.dark, 0.2, 1.72, 0.04, 1.16, 1.49, z)
    const l = new THREE.Group(), q = new Batch(THREE); l.position.set(1.27, 0, zf)
    q.box(m.plate, 0.08, 1.12, 1.0, 0, 1.2, -0.52); q.box(m.plate, 0.05, 0.6, 1.0, -0.03, 2.03, -0.52); q.box(m.pane, 0.06, 0.34, 0.7, -0.02, 2.05, -0.52); q.box(m.blue, 0.09, 0.1, 1.0, 0, 1.685, -0.52); q.box(m.yel, 0.09, 0.035, 1.0, 0, 1.775, -0.52); q.box(m.dark, 0.03, 0.8, 0.84, -0.055, 1.15, -0.52); q.box(m.steel, 0.05, 0.04, 0.18, 0.05, 1.45, -0.86); q.build(l); add.add(l); leaves.push({ g: l, s: 0 })
  }
  b.build(add); mesh.add(add)
  const dims: DoorDims = { w: 1.25, zf: FRONT.z1, zb: FRONT.z0, seat: { x: 0.55, y: FLOOR + 0.46, z: 0.72, top: TOP } }
  const rig: DoorRig = { dims, set: (o) => { for (const { g, s } of leaves) g.rotation.y = s ? -s * 1.95 * o : -1.2 * o }, drop: () => { for (const q of old) q.o.geometry = q.g; for (const c of Object.values(add.userData)) (c as T.Object3D).visible = true; mesh.remove(add); if (mesh.userData.doorRig === rig) mesh.userData.doorRig = undefined } }
  mesh.userData.doorRig = rig; rig.set(0); return rig
}

// — Hinten einsteigen: um den Wagen herum, Türen auf, zwei Stufen hoch, auf die Bank —
export interface RearPose { x: number; y: number; z: number; h: number; sit: number; walk: number; door: number; done: boolean }
export const REAR_T = { open: 0.45, up: 1.15, in: 1.95, sit: 2.35, end: 2.75 }
const E = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Weg zur Hecktür (Autosystem), nie durch den Wagen */
export function rearRoute(from: { x: number; z: number }): Array<[number, number]> {
  const s = from.x < 0 ? -1 : 1, out: Array<[number, number]> = [[from.x, from.z]]
  if (from.z > -HL - 0.6) { const w = 1.75; if (from.z > HL + 0.3 && Math.abs(from.x) < w) out.push([s * w, HL + 0.5]); else if (Math.abs(from.x) < w) out.push([s * w, from.z]); out.push([s * w, -HL - 0.9]) }
  out.push([0, -HL - 1.35]); return out
}
export const rearWalk = (r: ReadonlyArray<readonly [number, number]>): number => Math.max(0.2, Math.min(2, r.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0) / 5.4))
/** Platz auf der Bank: abwechselnd links und rechts, vorn zuerst */
export const rearSeat = (i: number): { x: number; z: number; h: number } => { const s = i % 2 ? -1 : 1; return { x: s * 0.8, z: -0.72 - Math.min(3, Math.floor(i / 2)) * 0.66, h: -s * Math.PI / 2 } }
export function rearAt(t: number, r: ReadonlyArray<readonly [number, number]>, seat: number): RearPose {
  const w = rearWalk(r)
  if (t < w) {
    const seg = r.slice(1).map((p, i) => Math.hypot(p[0] - r[i][0], p[1] - r[i][1])); let d = (t / w) * seg.reduce((a, b) => a + b, 0), i = 0; while (i < seg.length - 1 && d > seg[i]) d -= seg[i++]
    const a = r[i], b = r[i + 1], k = seg[i] ? Math.min(1, d / seg[i]) : 1; return { x: mix(a[0], b[0], k), y: 0, z: mix(a[1], b[1], k), h: Math.atan2(b[0] - a[0], b[1] - a[1]), sit: 0, walk: 1, door: E(w - 0.25, w + 0.1, t), done: false }
  }
  t -= w; const s = rearSeat(seat), k1 = E(REAR_T.open - 0.15, REAR_T.up, t), k2 = E(REAR_T.up - 0.1, REAR_T.in, t), k3 = E(REAR_T.in - 0.05, REAR_T.sit, t)
  return { x: s.x * k3, y: FLOOR * (Math.min(1, E(0.5, 0.78, t)) * 0.5 + E(0.82, REAR_T.up, t) * 0.5), z: mix(mix(-HL - 1.35, -HL + 0.35, k1), s.z, k2), h: s.h * E(REAR_T.in - 0.25, REAR_T.sit - 0.1, t), sit: k3, walk: t > REAR_T.open - 0.15 && t < REAR_T.in ? 1 : 0, door: Math.max(E(-0.25, 0.1, t), 0) * (1 - E(REAR_T.sit - 0.1, REAR_T.end, t)), done: t >= REAR_T.end }
}
/** Figur an ihre Stelle am und im Wagen setzen */
export function poseRear(m: T.Group, car: T.Object3D, p: RearPose, ph: number, ground: number): void {
  const h = car.rotation.y, c = Math.cos(h), s = Math.sin(h), sc = p.y > 0.1 ? 0.93 : 1; m.scale.setScalar(sc)
  m.position.set(car.position.x + c * p.x + s * p.z, p.y > 0.02 ? car.position.y + p.y : ground, car.position.z - s * p.x + c * p.z); m.rotation.y = h + p.h; poseWalker(m, ph, p.walk ? (p.y > 0 ? 2.6 : 5) : 0, 0, false)
  if (p.sit > 0) sitOn(m, car.position.y + FLOOR + 0.5, p.sit)
}

// — Aus der offenen Hecktür schießen: zwei Plätze nebeneinander, kniend, Blick nach hinten —
/** Standort im Autosystem: Knie auf dem Boden kurz vor der Kante */
export const REAR_POST = { x: 0.42, z: -HL + 0.55, floor: FLOOR, eye: 1.16 }
/** Kniende Schützen an der Hecktür: hängen am Wagen (von außen) oder am Innenraum (Ich-Ansicht), die Türen bleiben so lange offen */
export class RearCrew {
  private men = new Map<string, { m: T.Group; key: string }>(); private rigs = new Map<T.Object3D, { rig: DoorRig; k: number; use: boolean }>()
  constructor(private THREE: THREE) {}
  begin(): void { for (const r of this.rigs.values()) r.use = false; this.seen.clear() }
  private seen = new Set<string>()
  /** `inside`: Innenraum-Gruppe mit Fahreraugpunkt [links, hoch, vorn], sonst null. `yaw` = Zielrichtung relativ zum Wagen, `make` baut die Figur mit Waffe */
  put(id: string, car: T.Object3D | null, inside: { root: T.Object3D; side: number; eye: number; fwd: number } | null, slot: number, yaw: number, pitch: number, key: string, make: () => T.Group): void {
    let q = this.men.get(id); if (!q || q.key !== key) { q?.m.parent?.remove(q.m); this.men.set(id, (q = { m: make(), key })) } this.seen.add(id)
    const to = inside?.root ?? car; if (!to) return; const m = q.m, x = slot ? -REAR_POST.x : REAR_POST.x; if (m.parent !== to) { to.add(m); m.traverse((o) => { o.frustumCulled = !inside }) }
    if (inside) { m.position.set(inside.side - x, REAR_POST.floor - inside.eye, inside.fwd - REAR_POST.z); m.rotation.y = Math.PI + yaw } else { m.position.set(x, REAR_POST.floor, REAR_POST.z); m.rotation.y = yaw }
    m.scale.setScalar(0.9); kneel(m, pitch); if (car) this.open(car)
  }
  open(car: T.Object3D): void { let r = this.rigs.get(car); if (!r || car.userData.doorRig !== r.rig) { if (car.userData.doorRig) return; this.rigs.set(car, (r = { rig: swatRig(this.THREE, car, true), k: r?.k ?? 0, use: true })) } r.use = true }
  end(dt: number): void {
    for (const [id, q] of [...this.men]) if (!this.seen.has(id)) { q.m.parent?.remove(q.m); this.men.delete(id) }
    for (const [car, r] of [...this.rigs]) { r.k = Math.max(0, Math.min(1, r.k + (r.use ? dt * 3 : -dt * 2.4))); if (car.userData.doorRig !== r.rig) { this.rigs.delete(car); continue } r.rig.set(r.k * r.k * (3 - 2 * r.k)); if (r.k <= 0) { r.rig.drop(); this.rigs.delete(car) } }
  }
  drop(): void { this.begin(); for (const q of this.men.values()) q.m.parent?.remove(q.m); this.men.clear(); for (const r of this.rigs.values()) r.rig.drop(); this.rigs.clear() }
}
/** Auf einem Knie, Waffe im Anschlag */
function kneel(m: T.Group, pitch: number): void {
  poseWalker(m, 0, 0, 0, false); const u = m.userData as Record<string, T.Group | undefined>, inner = m.children[0]; inner.position.y = -0.43
  if (u.legL) u.legL.rotation.x = -1.45; if (u.kneeL) u.kneeL.rotation.x = 1.5; if (u.legR) u.legR.rotation.x = 0.1; if (u.kneeR) u.kneeR.rotation.x = 1.62
  m.userData.aim = 1; m.userData.aimP = pitch; m.userData.load = null; armUp(m)
}
