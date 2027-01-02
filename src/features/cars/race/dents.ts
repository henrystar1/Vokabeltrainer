import type * as T from 'three'
import { aufraeumen, ganz, schlaege, stauche, uebertrage } from './weich'
type THREE = typeof import('three')

/** Kurze Wege zur weichen Karosserie (weich.ts) für Autos ohne eigenen Zustand: Wracks, Verkehr, Kulisse */
/** (x, y, z) = Aufprallstelle im Auto (x links, z vorne), `depth` in Metern, `r` = Breite des Hindernisses */
export const dentCar = (THREE: THREE, g: T.Group, x: number, y: number, z: number, depth: number, r = 1.15, sofort = true): boolean => stauche(THREE, g, { x, y, z, t: depth, r }, sofort)
/** Wie neu (Werkstatt) */
export const undent = (g: T.Object3D): void => ganz(g)
export const dentsOf = (g: T.Object3D): number => schlaege(g).length
export const sweepDents = (): void => aufraeumen()

/** Räder als Bits: 1 vorne links, 2 vorne rechts, 4 hinten links, 8 hinten rechts */
export const wheelBit = (x: number, z: number): number => (z >= 0 ? 1 : 4) * (x >= 0 ? 1 : 2)
export const wheelCount = (w: number): number => (w & 1) + ((w >> 1) & 1) + ((w >> 2) & 1) + ((w >> 3) & 1)
/** Welches Rad reißt bei diesem Aufprall ab? 0 = keins. `dd` = Schaden dieses Aufpralls, `dmg` = Schaden gesamt */
export function wheelLoss(dd: number, dmg: number, lost: number, x: number, z: number, rnd = Math.random()): number {
  if (dmg < 45 || wheelCount(lost) >= 3) return 0
  if (rnd > (dd - 7) / 26 + (dmg - 45) / 260) return 0
  const b = wheelBit(x || 0.01, z || 0.01); return lost & b ? 0 : b
}
/** Dellen auf ein neues Modell desselben Autos übertragen (Ein- und Aussteigen baut das Auto neu) */
export function copyDents(THREE: THREE, from: T.Group, to: T.Group): void { uebertrage(THREE, from, to) }
