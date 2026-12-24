import { codeOff } from './customData'
/** Flughafen am südöstlichen Kartenrand (hinter den Bergen): Start-/Landebahn, Hangars, Tower, Terminal. Daten + Kollision; das Aussehen steht in airportMesh.ts. */
export interface ARect { x0: number; x1: number; z0: number; z1: number }
const rc = (cx: number, cz: number, w: number, d: number): ARect => ({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 })

/** Geparkte Star-Wars-Schiffe auf dem Vorfeld (Nase zur Bahn) */
export const AIRPORT_SW: ReadonlyArray<{ kind: 'xwing' | 'tie'; x: number; z: number }> = [
  { kind: 'xwing', x: 650, z: 1975 }, { kind: 'xwing', x: 678, z: 1975 },
  { kind: 'tie', x: 650, z: 1962 }, { kind: 'tie', x: 678, z: 1962 },
]

export const AIRPORT = {
  name: 'Flughafen Martinsfeld',
  /** Gelände */
  area: { x0: 440, x1: 890, z0: 1860, z1: 2110 } as ARect,
  /** Start-/Landebahn (Mittellinie bei z), von West nach Ost */
  runway: { x0: 470, x1: 880, z: 1930, w: 36 },
  /** Vorfeld mit den Jets */
  apron: { x0: 480, x1: 700, z0: 1955, z1: 1995 } as ARect,
  hangars: [rc(520, 2040, 56, 36), rc(600, 2040, 56, 36)],
  tower: rc(690, 2020, 10, 10),
  terminal: rc(780, 2030, 80, 24),
  /** Stellplätze der geparkten Kampfjets (Nase zur Bahn = −z) */
  jetSlots: [0, 1, 2, 3].map((i) => ({ x: 505 + i * 36, z: 1975 })),
  /** Startpunkt der Jets auf der Bahn */
  spawn: { x: 480, z: 1930 },
  /** zweites Vorfeld am Terminal mit Passagierflugzeug */
  apron2: { x0: 700, x1: 885, z0: 1955, z1: 2018 } as ARect,
  airliner: { x: 790, z: 1984 },
  fuel: rc(862, 2084, 36, 30),
  fire: rc(668, 2062, 26, 16),
  /** Orte, an denen man etwas stehlen kann (löst die Flugwache aus) */
  spots: [
    { id: 'cargo1', label: 'FRACHT STEHLEN (G) – Flugwache rückt an', x: 748, z: 2010 },
    { id: 'cargo2', label: 'FRACHT STEHLEN (G) – Flugwache rückt an', x: 834, z: 2010 },
    ...[0, 1, 2, 3].map((i) => ({ id: `jet${i}`, label: 'KAMPFJET KLAUEN (X) – Flugwache rückt an', x: 511 + i * 36, z: 1979 })),
    ...AIRPORT_SW.map((q, i) => ({ id: `${q.kind}${i}`, label: `${q.kind === 'xwing' ? 'X-FLÜGLER' : 'TIE-JÄGER'} KLAUEN (X) – Flugwache rückt an`, x: q.x, z: q.z + 4 })),
  ],
  /** Eingang der Wache (Terminal-Tür) – hier erscheint die Flugwache */
  guardPost: { x: 790, z: 2012 },
}
export const AIRPORT_SOLIDS: ReadonlyArray<ARect> = [...AIRPORT.hangars, AIRPORT.tower, AIRPORT.fuel, AIRPORT.fire, rc(790, 1984, 40, 6)]
/** Geparkte Flugzeuge: Rumpf und Flügel als Rechtecke (Nase zeigt nach −z) */
export const PARKED_JETS: ReadonlyArray<ARect> = [
  ...AIRPORT.jetSlots.flatMap((s) => [rc(s.x, s.z, 2.4, 13.6), rc(s.x, s.z + 2.2, 9.4, 4.4)]),
  ...AIRPORT_SW.map((q) => (q.kind === 'tie' ? rc(q.x, q.z, 5.4, 4.6) : rc(q.x, q.z, 3, 11))),
]

export interface AirSpot { kind: 'air'; id: string; label: string; x: number; z: number }
/** Diebstahlstelle in Reichweite (zu Fuß) */
export function airSpotNear(x: number, z: number, y: number): AirSpot | null {
  if (!airportClear(x, z) || y > 3) return null
  let best: AirSpot | null = null, bd = 4.2
  for (const sp of AIRPORT.spots) { const d = Math.hypot(x - sp.x, z - sp.z); if (d < bd) { bd = d; best = { kind: 'air', ...sp } } }
  return best
}

export function airportClear(x: number, z: number, m = 0): boolean {
  const a = AIRPORT.area
  return x > a.x0 - m && x < a.x1 + m && z > a.z0 - m && z < a.z1 + m
}
/** Kollision (Kreis gegen die festen Rechtecke) */
export function airportPush(x: number, z: number, r = 0.6): { nx: number; nz: number; depth: number } | null {
  if (codeOff.airport) return null
  if (!airportClear(x, z, 4)) return null
  for (const o of [...PARKED_JETS, ...AIRPORT_SOLIDS]) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z))
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz)
    if (d < r) {
      if (d > 1e-6) return { nx: dx / d, nz: dz / d, depth: r - d }
      const l = x - o.x0, rr = o.x1 - x, t = z - o.z0, b = o.z1 - z, m = Math.min(l, rr, t, b)
      return m === l ? { nx: -1, nz: 0, depth: m + r } : m === rr ? { nx: 1, nz: 0, depth: m + r } : m === t ? { nx: 0, nz: -1, depth: m + r } : { nx: 0, nz: 1, depth: m + r }
    }
  }
  return null
}

/** Begehbare Gebäude: Terminal (Tür nach Süden zum Vorfeld) und Passagierflugzeug (Tür an der Westseite, Rumpf liegt entlang z) */
export interface AirBuilding { id: 'terminal' | 'plane'; name: string; rect: ARect; h: number; door: 0 | 1 | 2 | 3 }
export const AIRPORT_BUILDINGS: ReadonlyArray<AirBuilding> = [
  { id: 'terminal', name: 'Terminal', rect: AIRPORT.terminal, h: 9, door: 0 },
  { id: 'plane', name: 'Passagierflugzeug', rect: { x0: 787.9, x1: 792.1, z0: 1966, z1: 2002 }, h: 4.2, door: 1 },
]
/** Pilotenschalter im Terminal und Cockpit im Flugzeug */
export const PILOT_DESK = { x: 752, z: 2024 }
export const PILOT_COCKPIT = { x: 790, z: 1969.2 }
/** Flugroute des Pilotenjobs (Checkpoints in der Luft), danach Landung am Flughafen */
export const PILOT_ROUTE: ReadonlyArray<{ x: number; z: number; name: string }> = [
  { x: -250, z: 1350, name: 'Berge' }, { x: 0, z: 0, name: 'Stadt' }, { x: 420, z: 1100, name: 'Wiesen' },
]
export const PILOT_LANDING = { x: 640, z: 1930 }
