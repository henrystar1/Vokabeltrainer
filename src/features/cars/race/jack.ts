import type * as T from 'three'
import { poseWalker } from './walkerMesh'
import type { DoorDims } from './carDoor'

/** Auto klauen: Zeitplan (s) – zum Auto, Tür auf, zupacken, Fahrer herausziehen, einsteigen, Tür zu */
export const JACK = { walk: 0.55, open: 0.95, hold: 1.2, pull: 2.0, enter: 2.7, end: 3.0 }
/** Normal einsteigen: zur Tür, Tür auf, hinsetzen, Tür zu */
export const ENTER = { walk: 0.3, open: 0.64, enter: 1.22, end: 1.5 }
const ease = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
export interface JackPose { /** 0 = Start, 1 = an der Tür */ walk: number; door: number; /** Fahrer: 0 = im Sitz, 1 = draußen am Boden; −1 = noch nicht zu sehen */ pull: number; enter: number; /** Hand am Griff */ reach: number; grab: boolean; done: boolean }
export function jackAt(t: number): JackPose {
  const door = ease(JACK.walk, JACK.open, t) - ease(JACK.enter - 0.05, JACK.end, t)
  return { walk: ease(0, JACK.walk, t), door, pull: t < JACK.open ? -1 : ease(JACK.hold, JACK.pull, t), enter: ease(JACK.pull - 0.05, JACK.enter, t), reach: ease(JACK.walk - 0.15, JACK.walk, t) - ease(JACK.open - 0.1, JACK.open, t) + ease(JACK.enter - 0.1, JACK.enter, t), grab: t > JACK.open - 0.05 && t < JACK.pull, done: t >= JACK.end }
}
export function enterAt(t: number): JackPose {
  return { walk: ease(0, ENTER.walk, t), door: ease(ENTER.walk, ENTER.open, t) - ease(ENTER.enter - 0.08, ENTER.end, t), pull: -1, enter: ease(ENTER.open - 0.08, ENTER.enter, t), reach: ease(ENTER.walk - 0.12, ENTER.walk, t) - ease(ENTER.open - 0.08, ENTER.open, t) + ease(ENTER.enter - 0.1, ENTER.enter, t), grab: false, done: t >= ENTER.end }
}
/** Punkt neben dem Auto (Fahrerseite links = +x im Autosystem): `side` m nach links, `fwd` m nach vorn */
export const besideCar = (c: { x: number; z: number; h: number }, side: number, fwd = 0): { x: number; z: number } => ({ x: c.x + Math.cos(c.h) * side + Math.sin(c.h) * fwd, z: c.z - Math.sin(c.h) * side + Math.cos(c.h) * fwd })
export const toCar = (c: { x: number; z: number; h: number }, x: number, z: number): { x: number; z: number } => { const dx = x - c.x, dz = z - c.z; return { x: Math.cos(c.h) * dx - Math.sin(c.h) * dz, z: Math.sin(c.h) * dx + Math.cos(c.h) * dz } }

type P2 = { x: number; z: number }
/** Hier steht man zum Öffnen: hinter der Türkante, damit das Türblatt frei schwingt */
export const standAt = (d: DoorDims): P2 => ({ x: d.w + 0.5, z: d.zb - 0.12 })
/** Weg zur Fahrertür um das Auto herum statt hindurch (Autosystem) */
export function routeTo(from: P2, d: DoorDims, len: number): P2[] {
  const st = standAt(d), hl = len / 2 + 0.55, out: P2[] = [from]
  if (from.x < d.w + 0.2) { const s = from.z >= st.z ? 1 : -1; if (Math.abs(from.z) < hl && from.x < 0) out.push({ x: Math.min(from.x, -d.w - 0.5), z: s * hl }); out.push({ x: d.w + 0.6, z: s * hl }) }
  out.push(st); return out
}
export const routeLen = (r: P2[]) => r.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - r[i].x, p.z - r[i].z), 0)
export function alongRoute(r: P2[], k: number): P2 & { h: number } {
  let left = k * routeLen(r)
  for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (left <= l || i === r.length - 1) { const q = l ? Math.min(1, left / l) : 1; return { x: mix(a.x, b.x, q), z: mix(a.z, b.z, q), h: Math.atan2(b.x - a.x, b.z - a.z) } } left -= l }
  return { ...r[0], h: 0 }
}

/** Stelle, Blickrichtung (relativ zum Auto) und Sitzhaltung der Figur, die einsteigt */
export interface Spot3 { x: number; z: number; h: number; sit: number }
export function enterSpot(p: JackPose, d: DoorDims): Spot3 {
  const st = standAt(d), k = p.enter, back = p.pull > 0 && p.pull < 1 ? Math.sin(p.pull * Math.PI) * 0.3 : 0, mx = d.w + 0.2, q = 1 - k
  return { x: q * q * st.x + 2 * q * k * mx + k * k * d.seat.x + back, z: q * q * st.z + 2 * q * k * d.seat.z + k * k * d.seat.z - back * 0.4, h: mix(-Math.PI / 2 + (p.grab ? 0.4 : 0), 0, ease(0.15, 0.8, k)), sit: ease(0.2, 0.95, k) }
}
/** Der Fahrer: aus dem Sitz über die Schwelle, stolpert nach draußen und fällt auf den Rücken */
export function driverSpot(pull: number, d: DoorDims): Spot3 & { fall: number } {
  const k = Math.max(0, pull), a = ease(0, 0.5, k), b = ease(0.4, 1, k)
  return { x: mix(mix(d.seat.x, d.w + 0.35, a), d.w + 1.95, b), z: mix(d.seat.z, d.zb + 0.2, b), h: mix(0, -Math.PI / 2, ease(0.1, 0.7, k)), sit: 1 - ease(0.05, 0.5, k), fall: ease(0.62, 1, k) }
}

/** Hinsetzen: Hüfte auf Höhe `y`, Knie angewinkelt (Bank, Gondel, SWAT-Wagen) */
export function sitOn(m: T.Group, y: number, k = 1): void {
  const u = m.userData as Record<string, T.Group>; if (!u.legL) return
  m.position.y = mix(m.position.y, y - u.legL.position.y * m.scale.y + 0.06, k)
  for (const s of ['L', 'R']) { u[`leg${s}`].rotation.x = mix(u[`leg${s}`].rotation.x, -1.5, k); if (u[`knee${s}`]) u[`knee${s}`].rotation.x = mix(u[`knee${s}`].rotation.x, 1.45, k); u[`arm${s}`].rotation.x = mix(u[`arm${s}`].rotation.x, -0.55, k); if (u[`elbow${s}`]) u[`elbow${s}`].rotation.x = mix(u[`elbow${s}`].rotation.x, -0.75, k) }
}
/** Beifahrerseite: Stellen und Wege an der Mittelebene spiegeln */
export const flip = <P extends { x: number; z: number; h?: number }>(p: P, side: 1 | -1): P => (side > 0 ? p : { ...p, x: -p.x, ...(p.h !== undefined ? { h: -p.h } : {}) })
/** Weg zur Tür auf der gewünschten Seite */
export const routeSide = (from: P2, d: DoorDims, len: number, side: 1 | -1): P2[] => routeTo(flip(from, side), d, len).map((p) => flip(p, side))
/** Tür zum Sitzplatz (Fahrerauge im Ursprung, x nach rechts, z nach hinten): Beifahrertür, dahinter die hinteren Türen */
export const doorOf = (at: { x: number; z: number }): { side: 1 | -1; second: boolean } => ({ side: at.x > 0.25 ? -1 : 1, second: at.z > 0.5 })
/** Setzt eine Figur an ihre Stelle im Autosystem und bringt sie in Haltung: gehen, zum Griff greifen, zupacken, hinsetzen, fallen */
export function poseEntry(m: T.Group, car: T.Object3D, s: Spot3, d: DoorDims, o: { ground: number; ph?: number; sp?: number; reach?: number; grab?: boolean; struggle?: number; fall?: number }): void {
  poseWalker(m, o.ph ?? 0, o.sp ?? 0, (o.fall ?? 0) * 0.34, false)
  const u = m.userData as Record<string, T.Group>, k = s.sit, inner = m.children[0] as T.Group, hip = u.legL ? u.legL.position.y : 0.7
  const fit = Math.max(0.7, Math.min(1, (d.seat.top - 0.05 - d.seat.y) / Math.max(0.6, 1.84 - hip))), sc = mix(1, fit, k)
  m.scale.setScalar(sc)
  const h = car.rotation.y, at = besideCar({ x: car.position.x, z: car.position.z, h }, s.x, s.z)
  m.position.set(at.x, mix(o.ground, car.position.y + d.seat.y - hip * sc, k), at.z); m.rotation.y = h + s.h
  if (k > 0 && u.legL) {
    const e = Math.sin(k * Math.PI)
    u.legL.rotation.x = mix(u.legL.rotation.x, -1.42, k) - e * 0.35; u.legR.rotation.x = mix(u.legR.rotation.x, -1.42, Math.min(1, k * 1.4)) - e * 0.2
    if (u.kneeL) { u.kneeL.rotation.x = mix(u.kneeL.rotation.x, 0.95, k) + e * 0.5; u.kneeR.rotation.x = mix(u.kneeR.rotation.x, 0.95, k) + e * 0.3 }
    u.armL.rotation.x = mix(u.armL.rotation.x, -0.95, k); u.armR.rotation.x = mix(u.armR.rotation.x, -0.95, k)
    if (u.elbowL) { u.elbowL.rotation.x = mix(u.elbowL.rotation.x, -0.55, k); u.elbowR.rotation.x = mix(u.elbowR.rotation.x, -0.55, k) }
    // unter dem Dach durch: Oberkörper vorgebeugt, sitzend leicht zurückgelehnt
    inner.rotation.x += e * 0.55 - k * 0.12
  }
  if (o.struggle && u.armL) { const w = Math.sin((o.ph ?? 0) * 2.2) * 0.35 * o.struggle; u.armL.rotation.x = -1.5 + w; u.armR.rotation.x = -1.5 - w; inner.rotation.x += 0.35 * o.struggle }
  if (o.grab && u.armL) { u.armL.rotation.x = u.armR.rotation.x = -1.3; if (u.elbowL) u.elbowL.rotation.x = u.elbowR.rotation.x = -0.3; inner.rotation.x += 0.28; if (u.kneeL) { u.legL.rotation.x = -0.45; u.kneeL.rotation.x = 0.5; u.legR.rotation.x = 0.3 } }
  else if (o.reach && u.armL) { const a = k > 0.5 ? u.armL : u.armR, e = k > 0.5 ? u.elbowL : u.elbowR; a.rotation.x = mix(a.rotation.x, k > 0.5 ? -1.0 : -1.05, o.reach); if (k > 0.5) a.rotation.z = 0.9 * o.reach; if (e) e.rotation.x = mix(e.rotation.x, -0.2, o.reach) }
  else if (u.armL.rotation.z > 0.5) u.armL.rotation.z = 0
}
