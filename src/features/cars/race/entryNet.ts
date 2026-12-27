import type * as T from 'three'
import type { DoorDims, DoorRig } from './carDoor'
import { alongRoute, besideCar, driverSpot, enterAt, enterSpot, flip, jackAt, poseEntry } from './jack'
import { poseRear, rearAt } from './swatDoors'
import { boardAt, isBoardKind, openOf, poseBoard, poseThrown } from './tankCtl'

/** Einsteigen zeigen: Wer einsteigt, meldet einmal Fahrzeug, Weg und Seite. Die anderen spielen dieselbe Animation selbst ab.
 *  `b` = hochklettern (Panzer, Hubschrauber, Waffenauto), `t` = Autotür (`s` −1 = Beifahrerseite, `a` 1 = hintere Tür), `j` = Fahrer herausziehen, `h` = hinten in den SWAT-Wagen (`a` = Sitzplatz), `x` = abgebrochen */
export interface Entry { u: string; m: 'b' | 't' | 'j' | 'h' | 'x'; /** Fahrzeug */ k: string; c: string; x: number; y: number; z: number; h: number; /** Seite */ s: 1 | -1; /** Turm */ a: number; /** Weg im Fahrzeugsystem */ r: Array<[number, number]>; /** Fahrer fliegt hinaus */ e: boolean; /** schon vergangene Zeit, Dauer des Wegs, Breite */ o: number; w: number; b: number }
const r2 = (v: number) => Math.round(v * 100) / 100
export const packEntry = (e: Entry): Record<string, unknown> => ({ ...e, x: r2(e.x), y: r2(e.y), z: r2(e.z), h: r2(e.h), a: r2(e.a), o: r2(e.o), w: r2(e.w), b: r2(e.b), r: e.r.map((p) => p.map(r2)), e: e.e ? 1 : 0 })
/** Empfangenes prüfen, Unsinn fällt weg */
export function readEntry(p: Record<string, unknown>): Entry | null {
  const num = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max
  if (typeof p.u !== 'string' || !p.u) return null
  const nil: Entry = { u: p.u, m: 'x', k: '', c: '', x: 0, y: 0, z: 0, h: 0, s: 1, a: 0, r: [], e: false, o: 0, w: 0.3, b: 1.9 }
  if (p.m === 'x') return nil
  if ((p.m !== 'b' && p.m !== 't' && p.m !== 'j' && p.m !== 'h') || typeof p.k !== 'string' || (p.m === 'b' && !isBoardKind(p.k))) return null
  if (!num(p.x, 1e5) || !num(p.y, 1e5) || !num(p.z, 1e5) || !num(p.h, 1e4) || !num(p.a, 1e3) || !num(p.o, 5) || !num(p.w, 5) || !num(p.b, 6)) return null
  if (!Array.isArray(p.r) || p.r.length < 2 || p.r.length > 6 || !p.r.every((q) => Array.isArray(q) && q.length === 2 && num(q[0], 40) && num(q[1], 40))) return null
  return { ...nil, m: p.m, k: p.k.slice(0, 24), c: typeof p.c === 'string' && /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#94a3b8', x: p.x, y: p.y, z: p.z, h: p.h, s: p.s === -1 ? -1 : 1, a: p.a, r: p.r as Array<[number, number]>, e: p.e === 1, o: Math.max(0, p.o), w: Math.max(0.15, p.w), b: Math.max(0.6, p.b) }
}

export interface EntryCtx {
  scene: T.Object3D
  /** Figur des Mitspielers (null = nicht zu sehen); `gone`: er sitzt inzwischen im Fahrzeug oder ist weg */
  figure: (u: string) => T.Group | null; gone: (u: string) => boolean
  /** Fahrzeug, das hier schon steht; sonst wird für die Animation eins hingestellt */
  find: (e: Entry) => T.Group | null; car: (kind: string, color: string) => T.Group
  driver: (soldier: boolean) => T.Group
  rig: (m: T.Group, back: boolean, side: 1 | -1, second: boolean) => DoorRig | null
  ground: (x: number, z: number, y: number) => number
  /** eingestiegen: das Fahrzeug am Platz ist weg */ took: (e: Entry) => void
  sfx: (n: 'open' | 'punch', x: number, z: number) => void
}
interface Run { e: Entry; t: number; mesh: T.Group; own: boolean; drv: T.Group | null; rig: DoorRig | null; d: DoorDims; ph: number; snd: number; end: number }
export class EntryShow {
  readonly runs = new Map<string, Run>()
  constructor(private c: EntryCtx) {}
  add(e: Entry): void {
    this.stop(e.u); if (e.m === 'x') return
    const at = this.c.find(e), mesh = at ?? this.c.car(e.k, e.c); if (!at) { mesh.position.set(e.x, this.c.ground(e.x, e.z, e.y) + ((mesh.userData.leg as number | undefined) ?? 0), e.z); mesh.rotation.y = e.h; this.c.scene.add(mesh) }
    let drv: T.Group | null = null; if (e.e) { drv = this.c.driver(e.m === 'b'); drv.visible = false; this.c.scene.add(drv) }
    const rig = e.m === 'b' ? null : this.c.rig(mesh, e.m === 'h', e.m === 't' ? e.s : 1, e.m === 't' && e.a === 1)
    this.runs.set(e.u, { e, t: e.o, mesh, own: !at, drv, rig, d: rig?.dims ?? { w: e.b / 2, zf: 0.5, zb: -0.35, seat: { x: 0, y: 0.8, z: -0.15, top: 9 } }, ph: 0, snd: 0, end: 0 })
  }
  stop(u: string): void {
    const q = this.runs.get(u); if (!q) return
    this.runs.delete(u); q.rig?.drop(); if (q.e.m === 'b') openOf(q.mesh)?.(0, q.e.s); if (q.drv) this.c.scene.remove(q.drv); if (q.own) this.c.scene.remove(q.mesh)
    const f = this.c.figure(u); if (f) f.scale.setScalar(1)
  }
  drop(): void { for (const u of [...this.runs.keys()]) this.stop(u) }
  /** nach dem Setzen aller Figuren und Autos aufrufen */
  tick(dt: number): void {
    for (const [u, q] of [...this.runs]) {
      const { e } = q
      if (this.c.gone(u)) { this.c.took(e); this.stop(u); continue }
      const f = this.c.figure(u); q.ph += dt * 10
      const done = e.m === 'b' ? this.board(q, f, dt) : e.m === 'h' ? this.rear(q, f, dt) : this.door(q, f, dt)
      // fertig: Die Figur bleibt im Fahrzeug, bis die nächste Meldung sie als Fahrer zeigt
      if (done) { q.end += dt; if (f) f.visible = false; if (q.end > 1.6) this.stop(u) }
    }
  }
  private board(q: Run, f: T.Group | null, dt: number): boolean {
    const { e } = q; if (!isBoardKind(e.k)) return true
    q.t += dt; const p = boardAt(e.k, q.t, e.r, e.s, e.a, e.e)
    if (f) { const seen = f.visible; poseBoard(f, q.mesh, p, q.ph); f.visible = f.visible && seen }
    openOf(q.mesh)?.(p.hatch, e.s)
    if (p.climb > 0.5 && q.snd === 0) { q.snd = 1; this.c.sfx('punch', e.x, e.z) } if (p.hatch > 0.05 && q.snd < 2) { q.snd = 2; this.c.sfx('open', e.x, e.z) }
    const ro = q.mesh.userData.rotor as T.Object3D | undefined; if (ro && p.spool > 0) ro.rotation.y += dt * 36 * p.spool * p.spool
    if (q.drv && p.out >= 0) poseThrown(q.drv, q.mesh, p.out, e.s, q.ph)
    return p.done
  }
  private rear(q: Run, f: T.Group | null, dt: number): boolean {
    const { e } = q; q.t += dt; const p = rearAt(q.t, e.r, Math.max(0, Math.min(8, Math.round(e.a)))); q.rig?.set(p.door); if (p.door > 0.05 && !q.snd) { q.snd = 1; this.c.sfx('open', e.x, e.z) }
    if (f) { const h = q.mesh.rotation.y, x = q.mesh.position.x + Math.cos(h) * p.x + Math.sin(h) * p.z, z = q.mesh.position.z - Math.sin(h) * p.x + Math.cos(h) * p.z; poseRear(f, q.mesh, p, q.ph, this.c.ground(x, z, e.y)) }
    return p.done
  }
  private door(q: Run, f: T.Group | null, dt: number): boolean {
    const { e, d } = q, pull = e.m === 'j', W = pull ? 0.55 : 0.3
    q.t += q.t < W ? (dt * W) / e.w : dt; const p = (pull ? jackAt : enterAt)(q.t), route = e.r.map(([x, z]) => ({ x, z }))
    q.rig?.set(p.door); if (p.door > 0.05 && !q.snd) { q.snd = 1; this.c.sfx('open', e.x, e.z) }
    const car = { x: q.mesh.position.x, z: q.mesh.position.z, h: q.mesh.rotation.y }
    if (f) { const s = p.walk < 1 ? { ...alongRoute(route, p.walk), sit: 0 } : flip(enterSpot(p, d), e.m === 't' ? e.s : 1), at = besideCar(car, s.x, s.z); poseEntry(f, q.mesh, s, d, { ground: this.c.ground(at.x, at.z, e.y), ph: q.ph, sp: p.walk < 1 ? 5 : p.pull > 0 && p.pull < 1 ? 1.5 : 0, reach: p.reach, grab: p.grab }) }
    if (q.drv) {
      q.drv.visible = p.door > 0.04 || p.pull >= 0; const rd = q.mesh.userData.rider as T.Group | undefined; if (rd && !q.rig) rd.visible = !q.drv.visible
      const s = driverSpot(p.pull, d), at = besideCar(car, s.x, s.z); poseEntry(q.drv, q.mesh, s, d, { ground: this.c.ground(at.x, at.z, e.y), ph: q.ph, sp: p.pull > 0.3 && p.pull < 0.8 ? 3 : 0, struggle: p.grab && p.pull < 0.75 ? 1 : 0, fall: s.fall })
    }
    return p.done
  }
}
