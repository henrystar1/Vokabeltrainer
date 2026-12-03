import { city, type Bld } from './city'
import { AIRPORT_BUILDINGS, PILOT_COCKPIT, PILOT_DESK, type AirBuilding } from './airport'
import { setSpecial, type Solid } from './interior'

let inited = false
export const airportBld = (id: AirBuilding['id']): Bld => {
  const ab = AIRPORT_BUILDINGS.find((a) => a.id === id)!
  return city().buildings.find((b) => b.kind === 'airport' && Math.abs(b.x - (ab.rect.x0 + ab.rect.x1) / 2) < 0.01 && Math.abs(b.z - (ab.rect.z0 + ab.rect.z1) / 2) < 0.01)!
}
const sol = (x0: number, x1: number, z0: number, z1: number, h: number, color: number): Solid => ({ x0, x1, z0, z1, h, color })
function terminalSolids(): Solid[] {
  const out: Solid[] = []
  // Pilotenschalter (blau) neben dem Eingang
  out.push(sol(PILOT_DESK.x - 3, PILOT_DESK.x + 3, PILOT_DESK.z + 0.8, PILOT_DESK.z + 2.2, 1.1, 0x1d4ed8))
  // Check-in-Schalter in der Hallenmitte
  for (let i = 0; i < 5; i++) out.push(sol(765 + i * 9, 771 + i * 9, 2036, 2037.4, 1.1, 0x94a3b8))
  // Sitzreihen
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) out.push(sol(762 + i * 10, 768 + i * 10, 2027 + r * 2.2, 2027.8 + r * 2.2, 0.8, 0x334155))
  // Kofferband
  out.push(sol(800, 816, 2039.2, 2040.6, 0.7, 0x111827))
  return out
}
function planeSolids(): Solid[] {
  const out: Solid[] = []
  // Sitzreihen links/rechts vom Gang, Platz an der Tür (z ≈ 1992) bleibt frei
  for (let z = 1973; z < 1999; z += 2) {
    if (z > 1989.5 && z < 1994.5) continue
    out.push(sol(788.3, 789.3, z, z + 1.1, 0.9, 0x1d4ed8), sol(790.7, 791.7, z, z + 1.1, 0.9, 0x1d4ed8))
  }
  // Cockpit: Armaturen und Pilotensitz
  out.push(sol(788.4, 791.6, 1966.4, 1967.6, 1.2, 0x0f172a))
  return out
}
export function initAirport(): void {
  if (inited) return
  inited = true
  setSpecial(airportBld('terminal'), terminalSolids(), { floors: 1, fh: 9, stair: 0 })
  setSpecial(airportBld('plane'), planeSolids(), { floors: 1, fh: 4.2, stair: 0 })
}
/** Pilotenschalter (Terminal) und Cockpit (Flugzeug) */
export function pilotSpotNear(x: number, z: number, y: number): { kind: 'desk' | 'cockpit' } | null {
  if (y > 4) return null
  if (Math.hypot(x - PILOT_DESK.x, z - PILOT_DESK.z) < 4) return { kind: 'desk' }
  if (Math.hypot(x - PILOT_COCKPIT.x, z - PILOT_COCKPIT.z) < 3.2) return { kind: 'cockpit' }
  return null
}
