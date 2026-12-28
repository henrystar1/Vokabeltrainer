import { isBike, seatsOf } from '../stats'
import { placesOf } from './cabinSpec'
import { isBoat } from './lake'
/** Sitzplatz selbst wählen: 1 = Fahrer, 2 = Beifahrer, 3 und mehr = hinten. Im SWAT-Wagen gibt es Fahrer und hinten. */
export type Wahl = 0 | 1 | 2 | 3
/** Was kann man an diesem Fahrzeug wählen? 0 = nur fahren, 1 = Beifahrer, 2 = Beifahrer und hinten, 3 = hinten (SWAT) */
export const wahlVon = (kind: string): Wahl => {
  if (kind === 'swat') return 3
  if (/^(tank|heli|jet|quad|ski|armycar|firetruck|bus|ambulance|horse|swatman)$/.test(kind)) return 0
  if (isBike(kind) || isBoat(kind)) return 0
  const n = Math.min(seatsOf(kind), placesOf(kind).length); return n >= 4 ? 2 : n >= 2 ? 1 : 0
}
/** Taste (2, 3, 4 …) in die Platznummer im Fahrzeug umrechnen (0 = Fahrer) */
export const platzVon = (kind: string, taste: number): number => { const w = wahlVon(kind); return taste < 2 || !w ? 0 : w === 3 ? Math.max(1, Math.min(8, taste - 2)) : Math.min(seatsOf(kind) - 1, placesOf(kind).length - 1, taste - 1) }
export const platzName = (kind: string, i: number): string => (i <= 0 ? 'am Steuer' : kind === 'swat' ? 'hinten im SWAT-Wagen' : i === 1 ? 'auf dem Beifahrersitz' : 'auf der Rückbank')
