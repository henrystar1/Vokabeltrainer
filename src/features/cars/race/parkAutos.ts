import { PARK } from './parkhaus'
import { buchten } from './parkhausMesh'

/** Geparkte Autos auf dem Parkhaus-Dach und in den Ebenen darunter. Jedes Gerät stellt dieselben Autos auf dieselben Plätze; wer eins nimmt, meldet nur den Platz. */
export interface ParkAuto { kind: string; color: string; x: number; y: number; z: number; h: number; /** Alarmanlage: beim Klauen gibt es einen Stern */ alarm: boolean }
const WAS: ReadonlyArray<readonly [string, string]> = [['sportwagen', '#dc2626'], ['suv', '#1f2937'], ['cabrio', '#0ea5e9'], ['muscle', '#f59e0b'], ['gt', '#0f766e'], ['kombi', '#94a3b8'], ['oldtimer', '#7f1d1d'], ['rallye', '#2563eb'], ['pickup', '#365314'], ['limousine', '#111827'], ['kleinwagen', '#f472b6'], ['supercar', '#a3e635']]
/** So lange bleibt ein geklauter Platz leer (ms) */
export const PARK_LEER = 240000
/** ab hier stehen die Autos da, dahinter werden sie wieder weggeräumt */
export const PARK_NAH = 150, PARK_FERN = 210
export const parkAutos = (): ParkAuto[] => {
  const bu = buchten(), je = [10, 2, 2, 2], out: ParkAuto[] = []
  je.forEach((n, e) => { for (let i = 0; i < n; i++) {
    const [x, z, r] = bu[(i * 13 + e * 7 + 2) % bu.length], [kind, color] = WAS[(out.length * 5 + e) % WAS.length], um = i % 3 === 1
    // Die Buchten: 0 = z−5…z, 1 = z…z+5, 2 = x−5…x (je 2,8 m breit)
    const q = r === 2 ? { x: x - 2.5, z: z + 1.4, h: Math.PI / 2 } : { x: x + 1.4, z: r ? z + 2.5 : z - 2.5, h: r ? Math.PI : 0 }
    out.push({ kind, color, x: q.x, y: PARK.floorH * (PARK.floors - e), z: q.z, h: q.h + (um ? Math.PI : 0), alarm: out.length % 3 === 0 })
  } })
  return out
}
