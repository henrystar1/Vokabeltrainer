import { FLUG_LOESCHER } from './airport'
import { PARK } from './parkhaus'
import { buchten } from './parkhausMesh'

/** Geparkte Autos auf dem Parkhaus-Dach und in den Ebenen darunter. Jedes Gerät stellt dieselben Autos auf dieselben Plätze; wer eins nimmt, meldet nur den Platz. */
export interface ParkAuto { kind: string; color: string; x: number; y: number; z: number; h: number; /** Alarmanlage: beim Klauen gibt es einen Stern */ alarm: boolean; /** Platz am Flughafen: von weit her zu sehen */ flug?: boolean }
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
/** Flughafen: zwei Reihen Autos der Reisenden und die beiden Löschzüge vor der Flughafenfeuerwehr */
export const FLUG_MITTE = { x: 760, z: 2056 }, FLUG_NAH = 380, FLUG_FERN = 450
const FLUG_WAS: ReadonlyArray<readonly [string, string]> = [['limousine', '#64748b'], ['suv', '#f1f5f9'], ['kleinwagen', '#38bdf8'], ['kombi', '#1e3a5f'], ['sportwagen', '#b91c1c'], ['pickup', '#a16207'], ['limousine', '#111827'], ['cabrio', '#eab308'], ['suv', '#14532d'], ['oldtimer', '#0f766e'], ['muscle', '#ea580c'], ['kombi', '#e2e8f0'], ['gt', '#4c1d95'], ['kleinwagen', '#f8fafc']]
/** Parkbuchten von zwölf möglichen je Reihe, die belegt sind (x = 739,5 + Nummer · 9; die hintere Reihe steht drei Meter versetzt) */
const BELEGT = [[0, 1, 3, 4, 6, 8, 10], [0, 2, 3, 5, 7, 8, 10]]
export const flugAutos = (): ParkAuto[] => [
  ...BELEGT.flatMap((r, j) => r.map((n, i): ParkAuto => { const [kind, color] = FLUG_WAS[j * 7 + i]; return { kind, color, x: 739.5 + n * 9 + j * 3, y: 0, z: j ? 2066.3 : 2049.7, h: (j ? 0 : Math.PI) + (i % 3 === 1 ? Math.PI : 0), alarm: i % 3 === 0, flug: true } })),
  ...FLUG_LOESCHER.map((q): ParkAuto => ({ kind: 'firetruck', color: '#dc2626', ...q, y: 0, alarm: false, flug: true })),
]
