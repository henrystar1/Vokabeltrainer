import type * as T from 'three'
import { rigOf, type Aim } from './tankCtl'

/** Drehbares Zwillingsgeschütz auf dem Dach des SWAT-Wagens: dreht rundum, folgt der Kamera und feuert, solange man hält. */
export const SWAT_GUN = { /** Drehpunkt über dem Boden und in Längsrichtung */ y: 3.24, z: -0.65, /** Rohrlänge ab Drehpunkt */ muzzle: 1.85, /** Drehtempo (rad/s) */ rate: 4.2, botRate: 1.3, pr: 2.6, up: 1.05, down: 0.3, /** Schussfolge (ms) */ cd: 95, range: 400, /** Schaden je Kugel: Auto, Mitspieler zu Fuß */ car: 5, foot: 7, heli: 5 } as const
export interface GunRig { aim: (yaw: number, pitch: number, recoil?: number) => void; muzzle: T.Object3D }
/** Geschütz eines Fahrzeugs (Panzer oder SWAT-Wagen) */
export const aimRig = (m: T.Object3D | null | undefined): GunRig | undefined => rigOf(m) ?? (m?.userData.swatRig as GunRig | undefined)
export type P3 = { x: number; y: number; z: number }
/** Drehpunkt in der Welt für ein Auto an (x, y, z) mit Richtung h */
export const gunPivot = (c: P3 & { h: number }): P3 => ({ x: c.x + Math.sin(c.h) * SWAT_GUN.z, y: c.y + SWAT_GUN.y, z: c.z + Math.cos(c.h) * SWAT_GUN.z })
/** Winkel zum Ziel: y relativ zum Wagen, p zur Waagerechten */
export function gunAim(c: P3 & { h: number }, t: P3): Aim { const o = gunPivot(c), dx = t.x - o.x, dz = t.z - o.z, a = Math.atan2(dx, dz) - c.h; return { y: Math.atan2(Math.sin(a), Math.cos(a)), p: Math.atan2(t.y - o.y, Math.max(0.5, Math.hypot(dx, dz))) } }
/** Schussrichtung der Rohre */
export const gunDir = (h: number, a: Aim): P3 => ({ x: Math.sin(h + a.y) * Math.cos(a.p), y: Math.sin(a.p), z: Math.cos(h + a.y) * Math.cos(a.p) })
/** Zielhilfe: das vorderste Ziel, das der Blick (Richtung d, Länge 1) fast trifft; `min` überspringt alles vor dem eigenen Wagen */
export function pickTarget(o: P3, d: P3, list: ReadonlyArray<P3 & { r: number }>, min: number, max: number): P3 | null {
  let best: P3 | null = null, bt = max
  for (const t of list) { const x = t.x - o.x, y = t.y - o.y, z = t.z - o.z, al = x * d.x + y * d.y + z * d.z; if (al < min || al >= bt) continue; if (Math.hypot(x - d.x * al, y - d.y * al, z - d.z * al) < t.r + al * 0.012) { best = { x: t.x, y: t.y, z: t.z }; bt = al } }
  return best
}
/** Kamera auf den Straßenwellen: sie hebt sich mit dem Auto statt mit dem Boden unter ihr, sonst hüpft das Auto im Bild */
export const easeLift = (now: number, want: number, dt: number): number => Math.abs(want - now) > 3 ? want : now + (want - now) * (1 - Math.exp(-dt * 12))
/** Wackeln nach einem Aufprall: klingt schnell ab (0–1) */
export const easeShake = (now: number, hit: number, dt: number): number => { const k = now * Math.exp(-dt * 8); return hit > 0.12 ? Math.max(k, Math.min(1, hit)) : k < 0.01 ? 0 : k }
