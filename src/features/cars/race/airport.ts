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
  area: { x0: 440, x1: 1330, z0: 1860, z1: 2110 } as ARect,
  /** Start-/Landebahn (Mittellinie bei z), von West nach Ost */
  runway: { x0: 470, x1: 1300, z: 1930, w: 40 },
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
export const HANGAR = AIRPORT.hangars
/** Bodenfahrzeuge und Fracht (h nur 0 / ±90° / 180°) */
export const BODEN: ReadonlyArray<{ art: 'tank' | 'bus' | 'treppe' | 'zug' | 'fracht'; x: number; z: number; h: number }> = [
  { art: 'fracht', x: 748, z: 2006.4, h: 0 }, { art: 'fracht', x: 834, z: 2006.4, h: 0 }, { art: 'tank', x: 822, z: 1976, h: Math.PI }, { art: 'zug', x: 815, z: 1998, h: Math.PI / 2 }, { art: 'treppe', x: 762, z: 1972, h: Math.PI / 2 }, { art: 'bus', x: 868, z: 1990, h: 0 }, { art: 'zug', x: 730, z: 1985, h: 0 },
  { art: 'tank', x: 640, z: 1990, h: 0 },
]
const B_MASS = { tank: [2.6, 9.6], bus: [2.8, 11.1], treppe: [2, 6], zug: [1.8, 11.5], fracht: [6.9, 2.2] } as const
/** Hangars sind offen: Seiten, Rückwand und die Torflügel sind fest, dazu die Maschinen darin */
const hangarWand = (h: ARect, i: number): ARect[] => { const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2; return [{ ...h, x1: h.x0 + 0.5 }, { ...h, x0: h.x1 - 0.5 }, { ...h, z0: h.z1 - 1.9 }, { x0: h.x0, x1: cx - 20, z0: h.z0 - 0.7, z1: h.z0 + 0.5 }, { x0: cx + 20, x1: h.x1, z0: h.z0 - 0.7, z1: h.z0 + 0.5 }, ...(i ? [rc(cx - 10, cz + 3, 1.4, 6.4), rc(cx + 9, cz + 4, 1.4, 6.4)] : [rc(cx - 9, cz + 1, 2.4, 13.6), rc(cx - 9, cz + 3.2, 9.4, 4.4)])] }
/** Löschzüge der Flughafenfeuerwehr: echte Autos, mit denen man fahren kann (parkAutos.ts) */
export const FLUG_LOESCHER = [{ x: 660, z: 2044, h: Math.PI }, { x: 676, z: 2044, h: Math.PI }] as const
export const FLUG_WACHE = { x: 668, z: 2047 }
export const AIRPORT_SOLIDS: ReadonlyArray<ARect> = [...AIRPORT.hangars.flatMap(hangarWand), ...BODEN.map((b) => { const [w, l] = B_MASS[b.art], q = Math.abs(Math.sin(b.h)) > 0.5; return rc(b.x, b.z, q ? l : w, q ? w : l) }), AIRPORT.tower, AIRPORT.fuel, AIRPORT.fire, rc(790, 1984, 40, 6)]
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
  // Flugzeuge: von allen Seiten, gemessen am Umriss
  const ums = (cx: number, cz: number, hw: number, hd: number) => Math.hypot(Math.max(0, Math.abs(x - cx) - hw), Math.max(0, Math.abs(z - cz) - hd))
  for (const sp of AIRPORT.spots) { const j = /^jet(\d)/.exec(sp.id), s = j ? AIRPORT.jetSlots[Number(j[1])] : null, w = /^(?:xwing|tie)(\d)/.exec(sp.id), q = w ? AIRPORT_SW[Number(w[1])] : null, d = s ? Math.min(ums(s.x, s.z, 1.2, 7), ums(s.x, s.z + 2.2, 4.8, 2.4)) : q ? ums(q.x, q.z, 2.6, q.kind === 'tie' ? 2.4 : 5.6) : Math.hypot(x - sp.x, z - sp.z); if (d < bd) { bd = d; best = { kind: 'air', ...sp } } }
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

/** Rollfahrt vom Stellplatz über den Rollweg auf die Bahn: Punkte [x, z], am Ende steht die Maschine auf der Mittellinie in Startrichtung (Osten) */
export function rollWeg(id: string): Array<[number, number]> {
  const n = Number(id.replace(/\D/g, '')), s = id.startsWith('jet') ? AIRPORT.jetSlots[n] : AIRPORT_SW[n], r = AIRPORT.runway, tx = id.startsWith('jet') ? 484 : 710, y = 1957
  return [[s.x, s.z], [s.x, y + 9], [s.x - Math.sign(s.x - tx) * 9, y], [tx + Math.sign(s.x - tx) * 9, y], [tx, y - 9], [tx, r.z + 11], [tx + 11, r.z], [tx + 34, r.z]]
}
/** Lage auf einem Rollweg nach `d` Metern: Ecken sind rund (Catmull-Rom); `fertig` am Ende */
export interface Rollen { pts: Array<[number, number]>; acc: number[]; len: number }
export function rollen(weg: ReadonlyArray<[number, number]>): Rollen {
  const pts: Array<[number, number]> = [], P = (i: number) => weg[Math.max(0, Math.min(weg.length - 1, i))]
  for (let i = 0; i < weg.length - 1; i++) for (let k = 0; k < 12; k++) { const t = k / 12, q = [P(i - 1), P(i), P(i + 1), P(i + 2)], c = (j: 0 | 1) => 0.5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * t + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * t * t + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * t * t * t); pts.push([c(0), c(1)]) }
  pts.push(weg[weg.length - 1]); const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, acc, len: acc[acc.length - 1] }
}
export function rollOrt(r: Rollen, d: number): { x: number; z: number } { const e = Math.max(0, Math.min(r.len, d)); let i = 1; while (i < r.acc.length - 1 && r.acc[i] < e) i++; const t = (e - r.acc[i - 1]) / (r.acc[i] - r.acc[i - 1] || 1); return { x: r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * t, z: r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * t } }
