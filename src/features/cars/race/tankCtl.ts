import type * as T from 'three'
import { poseWalker } from './walkerMesh'
import { TANK, type TankRig } from './armyMesh'

/** Turm und Rohr: laufen mit begrenztem Tempo zum Ziel nach (Winkel relativ zur Wanne) */
export interface Aim { y: number; p: number }
const wrap = (a: number): number => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a }
export function stepAim(a: Aim, wantY: number, wantP: number, dt: number, rate: number = TANK.rate): Aim {
  const d = wrap(wantY - a.y), p = Math.max(-TANK.down, Math.min(TANK.up, wantP))
  return { y: wrap(a.y + Math.max(-rate * dt, Math.min(rate * dt, d))), p: a.p + Math.max(-0.7 * dt, Math.min(0.7 * dt, p - a.p)) }
}
/** Winkel vom Panzer (Weltort, Richtung h) zu einem Ziel */
export function aimAt(c: { x: number; y: number; z: number; h: number }, t: { x: number; y: number; z: number }): Aim {
  const px = c.x + Math.sin(c.h) * TANK.tz, pz = c.z + Math.cos(c.h) * TANK.tz, dx = t.x - px, dz = t.z - pz
  return { y: wrap(Math.atan2(dx, dz) - c.h), p: Math.atan2(t.y - c.y - TANK.ty - TANK.gy, Math.max(1, Math.hypot(dx, dz))) }
}
export const aimOff = (a: Aim, w: Aim): number => Math.abs(wrap(w.y - a.y))

/** Rechteck eines Fahrzeugs: Abstand eines Punkts zur Außenkante (0 = drin) und Schieben nach draußen */
export interface Obb { x: number; z: number; h: number; hw: number; hl: number }
const local = (b: Obb, x: number, z: number) => { const dx = x - b.x, dz = z - b.z; return { u: Math.cos(b.h) * dx - Math.sin(b.h) * dz, v: Math.sin(b.h) * dx + Math.cos(b.h) * dz } }
export function obbDist(b: Obb, x: number, z: number): number { const { u, v } = local(b, x, z); return Math.hypot(Math.max(0, Math.abs(u) - b.hw), Math.max(0, Math.abs(v) - b.hl)) }
export function obbPush(b: Obb, x: number, z: number, r: number): { x: number; z: number } | null {
  let { u, v } = local(b, x, z); const pu = b.hw + r - Math.abs(u), pv = b.hl + r - Math.abs(v)
  if (pu <= 0 || pv <= 0) return null
  if (pu < pv) u = (Math.sign(u) || 1) * (b.hw + r); else v = (Math.sign(v) || 1) * (b.hl + r)
  return { x: b.x + Math.cos(b.h) * u + Math.sin(b.h) * v, z: b.z - Math.sin(b.h) * u + Math.cos(b.h) * v }
}

/** Aufsteigen: zur Seite, hochklettern, zur Luke, Luke auf, (Fahrer herauswerfen,) hinein, Luke zu */
export const BOARD = { walk: 0.4, up: 1.0, top: 1.4, open: 1.75, out: 2.6, sink: 0.6, shut: 0.25 }
export interface BoardPose { x: number; y: number; z: number; h: number; climb: number; walk: boolean; sink: number; hatch: number; /** Fahrer: −1 noch drin, 0–1 fliegt hinaus */ out: number; done: boolean }
const E = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
export function boardAt(t: number, from: { x: number; z: number }, side: 1 | -1, turY: number, enemy: boolean): BoardPose {
  // Luke dreht mit dem Turm mit
  const hx = TANK.hatch.x, hz = TANK.hatch.z - TANK.tz, lx = Math.cos(turY) * hx + Math.sin(turY) * hz, lz = TANK.tz - Math.sin(turY) * hx + Math.cos(turY) * hz
  const go = enemy ? BOARD.out : BOARD.open, P = [[from.x, 0, from.z], [side * 2.35, 0, -0.3], [side * 1.5, 1.42, -0.3], [lx + side * 0.42, 2.52, lz - 0.1], [lx, 2.5, lz]] as const
  const at = [0, BOARD.walk, BOARD.up, BOARD.top, go, go + 0.2]; let i = 0; while (i < 3 && t > at[i + 1]) i++
  const k = i === 3 ? E(go - 0.05, go + 0.2, t) : E(at[i], at[i + 1], t), a = P[i], b = P[i + 1], sink = E(go + 0.15, go + 0.15 + BOARD.sink, t), end = go + 0.15 + BOARD.sink
  const face = i === 0 ? Math.atan2(b[0] - a[0], b[2] - a[2]) : i < 3 ? -side * Math.PI / 2 : Math.atan2(lx - P[3][0], lz - P[3][2]) * (1 - sink)
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k - sink * 1.75, z: a[2] + (b[2] - a[2]) * k, h: face, climb: i === 1 || i === 2 ? Math.sin(k * Math.PI) : 0, walk: i === 0, sink, hatch: E(BOARD.top, BOARD.open, t) - E(end, end + BOARD.shut, t), out: enemy ? (t < BOARD.open ? -1 : E(BOARD.open, BOARD.out, t)) : -1, done: t >= end + BOARD.shut }
}
/** Figur an ihre Stelle auf dem Panzer setzen und klettern lassen */
export function poseBoard(m: T.Group, tank: T.Object3D, p: BoardPose, ph: number): void {
  const h = tank.rotation.y, c = Math.cos(h), s = Math.sin(h); m.position.set(tank.position.x + c * p.x + s * p.z, tank.position.y + p.y, tank.position.z - s * p.x + c * p.z); m.rotation.y = h + p.h
  poseWalker(m, ph, p.walk ? 5 : 0, 0, false); const u = m.userData as Record<string, T.Group>, w = Math.sin(ph * 1.6)
  if (p.climb > 0 && u.armL) { u.armL.rotation.x = -2.1 - w * 0.6 * p.climb; u.armR.rotation.x = -2.1 + w * 0.6 * p.climb; u.legL.rotation.x = -0.7 + w * 0.6 * p.climb; u.legR.rotation.x = -0.7 - w * 0.6 * p.climb; if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = 1.1 }
  else if (p.sink > 0 && u.armL) { u.armL.rotation.x = u.armR.rotation.x = -0.5 - p.sink * 1.8 }
  m.visible = p.sink < 0.97
}
/** Hinausgeworfener Fahrer: fliegt im Bogen von der Luke auf die andere Seite und bleibt liegen */
export function poseThrown(m: T.Group, tank: T.Object3D, k: number, side: 1 | -1, ph: number): void {
  const h = tank.rotation.y, c = Math.cos(h), s = Math.sin(h), x = 0.5 + (-side * 4 - 0.5) * k, z = -0.75 - k, y = 1.4 + Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) * 1.9 * (1 - k * 0.2) - k * k * 3
  m.position.set(tank.position.x + c * x + s * z, tank.position.y + Math.max(0, y), tank.position.z - s * x + c * z); m.rotation.y = h + side * Math.PI / 2; poseWalker(m, ph, 0, k * 0.35, k < 0.85); m.visible = true
}
export const rigOf = (m: T.Object3D | null | undefined): TankRig | undefined => m?.userData.tank as TankRig | undefined
