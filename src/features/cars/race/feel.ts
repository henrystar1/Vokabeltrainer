import { kindDims, isBike } from '../stats'

/** Fahrgefühl je Auto: Masse in Tonnen, Halt der Reifen (1 = normal), Wanken in Kurven (1 = normal), wie gern das Heck kommt (0–1). */
export interface Feel { mass: number; grip: number; roll: number; tail: number }
const F: Record<string, [number, number, number, number]> = {
  kleinwagen: [1.0, 0.95, 1.2, 0.15], limousine: [1.6, 1, 1.1, 0.35], kombi: [1.7, 0.98, 1.2, 0.3], bohrfix: [1.7, 1.3, 0.6, 0.3], suv: [2.2, 0.92, 1.8, 0.25], pickup: [2.3, 0.85, 1.7, 0.65], cabrio: [1.4, 1.05, 0.9, 0.4], sportwagen: [1.4, 1.2, 0.55, 0.5],
  bus: [8.5, 0.78, 2.3, 0.05], oldtimer: [1.3, 0.72, 1.9, 0.6], buggy: [0.7, 0.95, 1.5, 0.75], monstertruck: [4.5, 0.85, 2.4, 0.35], muscle: [1.8, 0.88, 1.3, 1], rallye: [1.25, 1.08, 1.1, 0.8], gt: [1.6, 1.22, 0.55, 0.4], hypercar: [1.45, 1.38, 0.35, 0.3], rennwagen: [0.8, 1.6, 0.15, 0.2],
  roadster: [1.3, 1.15, 0.6, 0.5], supercar: [1.5, 1.35, 0.35, 0.3], zweihundert: [1.5, 1.3, 0.4, 0.4], zweigold: [1.8, 1.3, 0.4, 0.4], kristall: [1.8, 1.4, 0.35, 0.4], swat: [9, 0.82, 1.7, 0.05], ambulance: [4.2, 0.85, 1.9, 0.15], firetruck: [14, 0.75, 1.9, 0], lkw: [20, 0.78, 1.8, 0], servicewagen: [3, 0.85, 1.7, 0.3], armycar: [3.2, 0.95, 1.2, 0.2], quad: [0.4, 1, 0.8, 0.6],
}
/** Unbekannte und selbst gebaute Autos: aus Größe und Höchsttempo geschätzt */
export function feelOf(kind: string, top = 0): Feel {
  const k = F[kind]; if (k) return { mass: k[0], grip: k[1], roll: k[2], tail: k[3] }
  const d = kindDims(kind), mass = Math.max(0.7, d.len * d.wid * 0.18), fast = Math.max(0, Math.min(1, (top - 45) / 50)); return { mass, grip: 0.95 + fast * 0.35, roll: 1.2 - fast * 0.8, tail: 0.35 }
}
export const hasFeel = (kind: string): boolean => !isBike(kind) && kind !== 'tank' && kind !== 'heli' && !/boat$/.test(kind)
/** Wie schnell das Lenken ankommt (1/s): ein Rennwagen sofort, ein Feuerwehrauto träge */
export const steerRate = (f: Feel): number => Math.max(2.4, Math.min(9.5, 8 / f.mass ** 0.5 * f.grip ** 0.5))
/** Rutschen in schnellen Kurven: `lat` = Querbeschleunigung (m/s²) */
/** Haftung der Straße (1 = trocken); das Wetter setzt sie */
export const strasse = { haftung: 1 }
export const slideOf = (f: Feel, lat: number, gas: boolean): number => { const over = Math.abs(lat) - 17 * f.grip * strasse.haftung; return over <= 0 ? 0 : Math.min(0.26, over / 75) * (0.35 + f.tail * (gas ? 0.9 : 0.5)) }
/** Fehlende Räder: Anteil des Tempos, Zug zur Seite (+ = links), Rest der Lenkung */
export function wheelsGone(wl: number): { top: number; pull: number; steer: number } {
  const n = (wl & 1) + ((wl >> 1) & 1) + ((wl >> 2) & 1) + ((wl >> 3) & 1), l = (wl & 1) * 1 + ((wl >> 2) & 1) * 0.6, r = ((wl >> 1) & 1) * 1 + ((wl >> 3) & 1) * 0.6, front = (wl & 1) + ((wl >> 1) & 1)
  return { top: [1, 0.5, 0.3, 0.14, 0.05][n], pull: l - r, steer: [1, 0.55, 0.2][front] }
}
