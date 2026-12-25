import type * as T from 'three'
import { poseWalker } from './walkerMesh'
import { TANK, type OpenFn, type TankRig } from './armyMesh'

/** Turm und Rohr: laufen mit begrenztem Tempo zum Ziel nach (Winkel relativ zur Wanne) */
export interface Aim { y: number; p: number }
const wrap = (a: number): number => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a }
export function stepAim(a: Aim, wantY: number, wantP: number, dt: number, rate: number = TANK.rate, lim: { up: number; down: number; pr?: number } = TANK): Aim {
  const d = wrap(wantY - a.y), p = Math.max(-lim.down, Math.min(lim.up, wantP)), pr = lim.pr ?? 0.7
  return { y: wrap(a.y + Math.max(-rate * dt, Math.min(rate * dt, d))), p: a.p + Math.max(-pr * dt, Math.min(pr * dt, p - a.p)) }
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

/** Einsteigen in Armee-Fahrzeuge. Alle Wege laufen außen herum zur Einstiegsstelle, dann hinauf und hinein; Zeiten in Sekunden ab der Einstiegsstelle. */
export type BoardKind = 'tank' | 'heli' | 'armycar' | 'jet'
export const isBoardKind = (k: string | undefined): k is BoardKind => k === 'tank' || k === 'heli' || k === 'armycar' || k === 'jet'
/** Außenmaße (halb) und Einstiegsstelle neben dem Fahrzeug */
export const HULL: Record<BoardKind, { hw: number; hl: number; at: [number, number] }> = { tank: { hw: 1.85, hl: 3.65, at: [2.35, -0.3] }, heli: { hw: 1.25, hl: 2.9, at: [1.55, 1.75] }, armycar: { hw: 1.15, hl: 2.4, at: [1.75, -0.55] }, jet: { hw: 1.3, hl: 7.2, at: [1.85, 2.75] } }
/** Panzer: hochklettern, zur Luke, Luke auf, (Fahrer herauswerfen,) hinein, Luke zu */
export const BOARD = { up: 0.6, top: 1.0, open: 1.35, out: 2.2, sink: 0.6, shut: 0.25 }
type P2 = [number, number]
/** Weg am Boden um das Fahrzeug herum, nie hindurch */
export function boardRoute(kind: BoardKind, from: { x: number; z: number }, side: 1 | -1): P2[] {
  const { hw, hl, at } = HULL[kind], w = Math.max(hw + 0.5, at[0]), out: P2[] = [[from.x, from.z]], u = from.x * side
  // vor oder hinter dem Fahrzeug: erst um die Ecke; zu dicht dran: gerade heraus
  if (u < hw + 0.15) out.push([w * side, Math.abs(from.z) < hl ? from.z : Math.sign(from.z) * (hl + 0.5)])
  out.push([at[0] * side, at[1]]); return out
}
const segs = (r: P2[]) => r.slice(1).map((p, i) => Math.hypot(p[0] - r[i][0], p[1] - r[i][1]))
export const walkTime = (r: P2[]): number => { const l = segs(r).reduce((a, b) => a + b, 0); return Math.max(0.2, Math.min(l > 10 ? 2.4 : 1.5, l / 5.4)) }
/** Seite, auf der man einsteigt: die nächste */
export const boardSide = (from: { x: number }): 1 | -1 => (from.x >= 0 ? 1 : -1)

export interface BoardPose { x: number; y: number; z: number; h: number; climb: number; walk: boolean; sink: number; /** Luke, Haube, Tür */ hatch: number; /** sitzt */ sit: number; /** Figur kleiner, damit sie unter das Dach passt */ sc: number; /** Fahrer: −1 noch drin, 0–1 fliegt hinaus */ out: number; /** Rotor bzw. Motor läuft an */ spool: number; done: boolean }
const E = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
const REST = { climb: 0, walk: false, sink: 0, hatch: 0, sit: 0, sc: 1, out: -1, spool: 0, done: false }
/** Hubschrauber und Waffenauto: [Zeit, x (nach außen), y, z] – dazwischen weich */
const PATH: Record<'heli' | 'armycar' | 'jet', Array<[number, number, number, number]>> = {
  heli: [[0, 1.55, 0, 1.75], [0.45, 1.0, 0.8, 1.5], [0.95, 0.62, 1.75, 1.05], [1.4, 0, 2.3, 0.85], [1.95, 0, 1.2, 0.25]],
  armycar: [[0, 1.75, 0, -0.55], [0.4, 1.75, 0, -0.55], [0.72, 1.3, 0.45, 0], [1.2, 0.48, 0.38, 0.1]],
  // Haube auf und Leiter raus, Sprosse für Sprosse hoch, über den Rand, in den Schleudersitz
  jet: [[0, 1.85, 0, 2.75], [0.55, 1.5, 0, 2.75], [1.55, 1.02, 1.75, 2.75], [2.05, 0, 2.25, 2.6], [2.65, 0, 1.36, 2.3]],
}
const OPEN: Record<'heli' | 'armycar' | 'jet', [number, number, number, number]> = { heli: [0, 0.6, 1.85, 2.45], armycar: [0, 0.4, 1.15, 1.45], jet: [0, 0.7, 2.6, 3.3] }
export function boardAt(kind: BoardKind, t: number, route: P2[], side: 1 | -1, turY = 0, enemy = false): BoardPose {
  const w = walkTime(route)
  if (t < w) { const l = segs(route); let d = (t / w) * l.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && d > l[i]) d -= l[i++]; const a = route[i], b = route[i + 1], k = l[i] ? Math.min(1, d / l[i]) : 1; return { ...REST, x: a[0] + (b[0] - a[0]) * k, y: 0, z: a[1] + (b[1] - a[1]) * k, h: Math.atan2(b[0] - a[0], b[1] - a[1]), walk: true } }
  t -= w
  if (kind !== 'tank') {
    const P = PATH[kind], n = P.length - 1, o = OPEN[kind]; let i = 0; while (i < n - 1 && t > P[i + 1][0]) i++
    const a = P[i], b = P[i + 1], k = E(a[0], b[0], t), sit = E(P[n - 1][0], P[n][0], t), up = b[2] > a[2]
    return { ...REST, x: (a[1] + (b[1] - a[1]) * k) * side, y: a[2] + (b[2] - a[2]) * k + (kind !== 'armycar' && i === n - 2 ? Math.sin(k * Math.PI) * 0.18 : 0), z: a[3] + (b[3] - a[3]) * k, h: -side * (Math.PI / 2) * (1 - E(P[n - 1][0] - 0.25, P[n][0] - 0.1, t)), climb: up && kind !== 'armycar' ? Math.sin(k * Math.PI) : 0, sit, sc: kind === 'armycar' ? 1 - 0.16 * E(0.4, 1.0, t) : 1, sink: sit, hatch: E(o[0], o[1], t) - E(o[2], o[3], t), spool: E(P[n - 1][0], o[3] + 0.3, t), done: t >= o[3] + (kind === 'armycar' ? 0.05 : 0.3) }
  }
  // Luke dreht mit dem Turm mit
  const hx = TANK.hatch.x, hz = TANK.hatch.z - TANK.tz, lx = Math.cos(turY) * hx + Math.sin(turY) * hz, lz = TANK.tz - Math.sin(turY) * hx + Math.cos(turY) * hz
  const go = enemy ? BOARD.out : BOARD.open, P = [[side * HULL.tank.at[0], 0, HULL.tank.at[1]], [side * 1.5, 1.42, -0.3], [lx + side * 0.42, 2.52, lz - 0.1], [lx, 2.5, lz]] as const
  const at = [0, BOARD.up, BOARD.top]; let i = 0; while (i < 2 && t > at[i + 1]) i++
  const k = i === 2 ? E(go - 0.05, go + 0.2, t) : E(at[i], at[i + 1], t), a = P[i], b = P[i + 1], sink = E(go + 0.15, go + 0.15 + BOARD.sink, t), end = go + 0.15 + BOARD.sink
  const face = i < 2 ? -side * Math.PI / 2 : Math.atan2(lx - P[2][0], lz - P[2][2]) * (1 - sink)
  return { ...REST, x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k - sink * 1.75, z: a[2] + (b[2] - a[2]) * k, h: face, climb: i < 2 ? Math.sin(k * Math.PI) : 0, sink, hatch: E(BOARD.top, BOARD.open, t) - E(end, end + BOARD.shut, t), out: enemy ? (t < BOARD.open ? -1 : E(BOARD.open, BOARD.out, t)) : -1, spool: sink, done: t >= end + BOARD.shut }
}
/** Figur an ihre Stelle am Fahrzeug setzen und klettern lassen */
export function poseBoard(m: T.Group, tank: T.Object3D, p: BoardPose, ph: number): void {
  const h = tank.rotation.y, c = Math.cos(h), s = Math.sin(h); m.position.set(tank.position.x + c * p.x + s * p.z, tank.position.y - ((tank.userData.leg as number | undefined) ?? 0) + p.y, tank.position.z - s * p.x + c * p.z); m.rotation.y = h + p.h
  m.scale.setScalar(p.sc); poseWalker(m, ph, p.walk ? 5 : 0, 0, false); const u = m.userData as Record<string, T.Group>, w = Math.sin(ph * 1.6)
  if (p.climb > 0 && u.armL) { u.armL.rotation.x = -2.1 - w * 0.6 * p.climb; u.armR.rotation.x = -2.1 + w * 0.6 * p.climb; u.legL.rotation.x = -0.7 + w * 0.6 * p.climb; u.legR.rotation.x = -0.7 - w * 0.6 * p.climb; if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = 1.1 }
  else if (p.sit > 0 && u.armL) {
    const k = p.sit; for (const l of [u.legL, u.legR]) l.rotation.x = -1.42 * k; if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = 0.95 * k + Math.sin(k * Math.PI) * 0.5
    u.armL.rotation.x = u.armR.rotation.x = -0.95 * k - Math.sin(k * Math.PI) * 0.8; if (u.elbowL) u.elbowL.rotation.x = u.elbowR.rotation.x = -0.5 * k; m.children[0].rotation.x += Math.sin(k * Math.PI) * 0.4; m.visible = !p.done; return
  } else if (p.sink > 0 && u.armL) { u.armL.rotation.x = u.armR.rotation.x = -0.5 - p.sink * 1.8 }
  m.visible = p.sink < 0.97
}
/** Hinausgeworfener Fahrer: fliegt im Bogen von der Luke auf die andere Seite und bleibt liegen */
export function poseThrown(m: T.Group, tank: T.Object3D, k: number, side: 1 | -1, ph: number): void {
  const h = tank.rotation.y, c = Math.cos(h), s = Math.sin(h), x = 0.5 + (-side * 4 - 0.5) * k, z = -0.75 - k, y = 1.4 + Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) * 1.9 * (1 - k * 0.2) - k * k * 3
  m.position.set(tank.position.x + c * x + s * z, tank.position.y + Math.max(0, y), tank.position.z - s * x + c * z); m.rotation.y = h + side * Math.PI / 2; poseWalker(m, ph, 0, k * 0.35, k < 0.85); m.visible = true
}
export const openOf = (m: T.Object3D | null | undefined): OpenFn | undefined => m?.userData.open as OpenFn | undefined
export const rigOf = (m: T.Object3D | null | undefined): TankRig | undefined => m?.userData.tank as TankRig | undefined
