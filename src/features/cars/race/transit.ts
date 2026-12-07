import { hillH } from './mountains'

/** Eisenbahn, Straßenbahn und U-Bahn: gerade Linien, die Züge fahren nach der Uhr hin und her (bei allen Spielern gleich, wie die Seilbahn). Reine Daten und Rechnung – Aussehen: transitMesh.ts. */
export type TransitKind = 'rail' | 'tram' | 'metro'
export interface TransitStation { name: string; d: number }
export interface TransitLine {
  id: string; kind: TransitKind; name: string
  /** Anfang und Ende der Strecke (Weltkoordinaten) */
  ax: number; az: number; bx: number; bz: number
  /** Höhe der Gleise über dem Boden (U-Bahn: negativ = unter der Erde) */
  lift: number
  stations: TransitStation[]
  trains: number; cars: number; speed: number; dwell: number
  /** Abstand der Haltestelle zur Gleisachse (Bahnsteig/Eingang) */
  side: number
}

const line = (id: string, kind: TransitKind, name: string, ax: number, az: number, bx: number, bz: number, stops: Array<[string, number]>, o: Partial<TransitLine> = {}): TransitLine => ({
  id, kind, name, ax, az, bx, bz, lift: 0, trains: 2, cars: 3, speed: 28, dwell: 14, side: 7,
  stations: stops.map(([n, f]) => ({ name: n, d: f * Math.hypot(bx - ax, bz - az) })), ...o,
})

/** Eisenbahn entlang der Straße x = 0 von der Nordstadt bis zur Schule; Straßenbahn in der Stadt; U-Bahn unter der Straße x = 240. */
export const LINES: ReadonlyArray<TransitLine> = [
  line('rail', 'rail', 'Eisenbahn', 0, 560, 0, -1135, [['Hauptbahnhof', 0], ['Stadtmitte', 0.36], ['Rennstrecke', 0.76], ['Schule', 1]], { speed: 42, cars: 4, side: 9 }),
  line('tram', 'tram', 'Straßenbahn', -480, 120, 480, 120, [['Westring', 0], ['Rathaus', 0.5], ['Ostring', 1]], { speed: 16, cars: 2, dwell: 10, side: 6 }),
  line('metro', 'metro', 'U-Bahn', 240, -480, 240, 480, [['Süd', 0], ['Mitte', 0.5], ['Nord', 1]], { lift: -6.5, speed: 26, cars: 3, side: 5 }),
]

export const lineLen = (l: TransitLine): number => Math.hypot(l.bx - l.ax, l.bz - l.az)
/** Einheitsvektor entlang der Linie und Seitenvektor */
export function axisOfLine(l: TransitLine): { ex: number; ez: number; nx: number; nz: number } {
  const L = lineLen(l), ex = (l.bx - l.ax) / L, ez = (l.bz - l.az) / L
  return { ex, ez, nx: -ez, nz: ex }
}
export const pointOn = (l: TransitLine, d: number): { x: number; z: number } => { const { ex, ez } = axisOfLine(l); return { x: l.ax + ex * d, z: l.az + ez * d } }

/** Halte-Reihenfolge einer Hin-und-her-Fahrt (0,1,…,n−1,n−2,…,1) */
const stopSeq = (l: TransitLine): number[] => { const n = l.stations.length, out: number[] = []; for (let i = 0; i < n; i++) out.push(i); for (let i = n - 2; i >= 1; i--) out.push(i); return out }
const sm = (u: number) => u * u * (3 - 2 * u)
const legTime = (l: TransitLine, a: number, b: number): number => Math.abs(l.stations[b].d - l.stations[a].d) / l.speed * 1.3
/** Länge eines ganzen Umlaufs (s) */
export function cycleTime(l: TransitLine): number {
  const seq = stopSeq(l); let t = 0
  for (let i = 0; i < seq.length; i++) t += l.dwell + legTime(l, seq[i], seq[(i + 1) % seq.length])
  return t
}

export interface TrainState {
  /** Weg auf der Linie (m) der Zugspitze */
  d: number
  /** +1 Richtung Ende, −1 zurück */
  dir: 1 | -1
  /** Haltestelle, an der der Zug gerade steht (Türen offen), sonst null */
  stop: number | null
  /** Geschwindigkeit in m/s (vorzeichenlos) */
  v: number
}
/** Zustand des Zuges k der Linie zur Zeit tMs. */
export function trainAt(l: TransitLine, k: number, tMs: number): TrainState {
  const seq = stopSeq(l), T = cycleTime(l)
  let t = (((tMs / 1000 + (k * T) / l.trains) % T) + T) % T
  for (let i = 0; i < seq.length; i++) {
    const a = seq[i], b = seq[(i + 1) % seq.length], da = l.stations[a].d, db = l.stations[b].d
    const dir: 1 | -1 = db >= da ? 1 : -1
    if (t < l.dwell) return { d: da, dir: (i === 0 ? 1 : (seq[i - 1] < a ? 1 : -1)) as 1 | -1, stop: a, v: 0 }
    t -= l.dwell
    const lt = legTime(l, a, b)
    if (t < lt) {
      const u = t / lt
      return { d: da + (db - da) * sm(u), dir, stop: null, v: Math.abs(db - da) * 6 * u * (1 - u) / lt }
    }
    t -= lt
  }
  return { d: 0, dir: 1, stop: 0, v: 0 }
}

export interface CarPose { x: number; z: number; y: number; h: number; d: number }
export const CAR_LEN = 14, CAR_GAP = 1.2
/** Lage des Wagens j (0 = vorn) des Zuges. y = Fußboden des Wagens. */
export function carPose(l: TransitLine, st: TrainState, j: number): CarPose {
  const L = lineLen(l), d = Math.max(-30, Math.min(L + 30, st.d - st.dir * j * (CAR_LEN + CAR_GAP)))
  const { ex, ez } = axisOfLine(l), x = l.ax + ex * d, z = l.az + ez * d
  const h = Math.atan2(ex * st.dir, ez * st.dir)
  return { x, z, d, h, y: (l.lift < 0 ? l.lift : hillH(x, z) + l.lift) + 0.35 }
}
export const roofY = (l: TransitLine, c: CarPose): number => c.y + (l.kind === 'tram' ? 3.0 : 3.4)

/** Halteplatz (Bahnsteig / U-Bahn-Eingang) einer Haltestelle */
export function stationSpot(l: TransitLine, i: number): { x: number; z: number } {
  const { nx, nz } = axisOfLine(l), p = pointOn(l, l.stations[i].d)
  return { x: p.x + nx * l.side, z: p.z + nz * l.side }
}

export interface TransitSpot { kind: 'board' | 'jump'; label: string; line: string; station: number; train: number; car: number }
/** Was gibt es hier zu tun? Am Bahnsteig einsteigen (Zug hält) oder neben einem fahrenden Zug auf ihn springen. */
export function transitSpotNear(x: number, z: number, y: number, tMs: number): TransitSpot | { kind: 'wait'; label: string } | null {
  let wait: { kind: 'wait'; label: string } | null = null
  for (const l of LINES) {
    for (let i = 0; i < l.stations.length; i++) {
      const s = stationSpot(l, i), g = hillH(s.x, s.z)
      if (Math.hypot(x - s.x, z - s.z) > 5.5 || Math.abs(y - g) > 4) continue
      for (let k = 0; k < l.trains; k++) { const st = trainAt(l, k, tMs); if (st.stop === i) return { kind: 'board', label: `${l.name} „${l.stations[i].name}“: einsteigen (G)`, line: l.id, station: i, train: k, car: 0 } }
      wait = { kind: 'wait', label: `${l.name} „${l.stations[i].name}“: der Zug kommt gleich` }
    }
    if (l.lift < 0) continue
    for (let k = 0; k < l.trains; k++) {
      const st = trainAt(l, k, tMs)
      if (st.stop !== null) continue
      for (let j = 0; j < l.cars; j++) {
        const c = carPose(l, st, j), dx = x - c.x, dz = z - c.z, sx = Math.sin(c.h), cz = Math.cos(c.h)
        const along = dx * sx + dz * cz, lat = dx * cz - dz * sx
        if (Math.abs(along) < CAR_LEN / 2 + 3 && Math.abs(lat) < 6 && y < roofY(l, c) + 0.5) return { kind: 'jump', label: `Auf den ${l.name === 'Eisenbahn' ? 'Zug' : 'Wagen'} springen (G)`, line: l.id, station: -1, train: k, car: j }
      }
    }
  }
  return wait
}
