import { hillH } from './mountains'

/** Eisenbahn, Straßenbahn und U-Bahn: Linien mit Kurven, die Züge fahren nach der Uhr hin und her (bei allen Spielern gleich, wie die Seilbahn). Reine Daten und Rechnung – Aussehen: transitMesh.ts. */
export type TransitKind = 'rail' | 'tram' | 'metro'
export interface TransitStation { name: string; d: number }
type Pt = readonly [number, number]
export interface TransitLine {
  id: string; kind: TransitKind; name: string
  /** Gleismitte als dichter Linienzug mit Weglänge s je Punkt */
  path: ReadonlyArray<{ x: number; z: number; s: number }>
  /** Höhe der Gleise über dem Boden (U-Bahn: negativ = unter der Erde) */
  lift: number
  stations: TransitStation[]
  trains: number; cars: number; speed: number; dwell: number
  /** Abstand der Haltestelle zur Gleisachse (Bahnsteig/Eingang) */
  side: number
}

/** Eckpunkte → Linienzug mit abgerundeten Ecken (Radius r) und einem Punkt etwa alle 5 m */
function smoothPath(corners: ReadonlyArray<Pt>, r: number): TransitLine['path'] {
  const raw: Pt[] = [corners[0]]
  for (let i = 1; i < corners.length - 1; i++) {
    const [ax, az] = corners[i - 1], [bx, bz] = corners[i], [cx, cz] = corners[i + 1]
    const l1 = Math.hypot(ax - bx, az - bz), l2 = Math.hypot(cx - bx, cz - bz), k = Math.min(r, l1 / 2, l2 / 2)
    const p: Pt = [bx + ((ax - bx) / l1) * k, bz + ((az - bz) / l1) * k], q: Pt = [bx + ((cx - bx) / l2) * k, bz + ((cz - bz) / l2) * k]
    for (let t = 0; t <= 1.0001; t += 1 / 24) raw.push([(1 - t) * (1 - t) * p[0] + 2 * t * (1 - t) * bx + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * t * (1 - t) * bz + t * t * q[1]])
  }
  raw.push(corners[corners.length - 1])
  const out: Array<{ x: number; z: number; s: number }> = [{ x: raw[0][0], z: raw[0][1], s: 0 }]
  for (let i = 1; i < raw.length; i++) {
    const [ax, az] = raw[i - 1], [bx, bz] = raw[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 5)), s0 = out[out.length - 1].s
    if (l < 1e-6) continue
    for (let k = 1; k <= n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, s: s0 + (l * k) / n })
  }
  return out
}
const line = (id: string, kind: TransitKind, name: string, corners: ReadonlyArray<Pt>, stops: Array<[string, number]>, o: Partial<TransitLine> = {}): TransitLine => {
  const path = smoothPath(corners, 110), L = path[path.length - 1].s
  return { id, kind, name, path, lift: 0, trains: 2, cars: 3, speed: 28, dwell: 14, side: 7, stations: stops.map(([n, f]) => ({ name: n, d: f * L })), ...o }
}

/** Die Bahnen fahren um die Stadt herum, nicht hindurch: Eisenbahn außen um die Rennstrecke (Westen → Schule → Hafen), Straßenbahn auf eigener Trasse am Nordrand, U-Bahn tief unter der Straße x = 240 (unter den Autotunneln). */
export const LINES: ReadonlyArray<TransitLine> = [
  line('rail', 'rail', 'Eisenbahn', [[-862, 640], [-862, -852], [740, -852]], [['Nordbahnhof', 0.02], ['Weststadt', 0.26], ['Weststadion', 0.44], ['Schule', 0.785], ['Hafen Süd', 0.98]], { speed: 42, cars: 4, side: 4.25 }),
  line('tram', 'tram', 'Straßenbahn', [[-690, 752], [660, 752]], [['Westpark', 0.03], ['Nordtor', 0.46], ['Kaserne', 0.97]], { speed: 17, cars: 2, dwell: 10, side: -4.25 }),
  line('metro', 'metro', 'U-Bahn', [[240, -480], [240, 480]], [['Süd', 0], ['Mitte', 0.5], ['Nord', 1]], { lift: -15, speed: 26, cars: 3, side: 5 }),
]

export const lineLen = (l: TransitLine): number => l.path[l.path.length - 1].s
/** Punkt und Fahrtrichtung (Einheitsvektor) bei Weglänge d; über die Enden hinaus geradeaus verlängert */
export function pointOn(l: TransitLine, d: number): { x: number; z: number; ex: number; ez: number } {
  const p = l.path
  let lo = 0, hi = p.length - 2
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (p[m].s <= d) lo = m; else hi = m - 1 }
  const a = p[lo], b = p[lo + 1], sl = b.s - a.s, ex = (b.x - a.x) / sl, ez = (b.z - a.z) / sl
  return { x: a.x + ex * (d - a.s), z: a.z + ez * (d - a.s), ex, ez }
}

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
/** Lage des Wagens j (0 = vorn) des Zuges. y = Fußboden des Wagens. Die Richtung kommt aus den beiden Drehgestellen, so liegt der Wagen in Kurven richtig. */
export function carPose(l: TransitLine, st: TrainState, j: number): CarPose {
  const L = lineLen(l), d = Math.max(-30, Math.min(L + 30, st.d - st.dir * j * (CAR_LEN + CAR_GAP)))
  const a = pointOn(l, d + st.dir * CAR_LEN * 0.32), b = pointOn(l, d - st.dir * CAR_LEN * 0.32)
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2
  return { x, z, d, h: Math.atan2(a.x - b.x, a.z - b.z), y: (l.lift < 0 ? l.lift : hillH(x, z) + l.lift) + 0.95 }
}
export const roofY = (l: TransitLine, c: CarPose): number => c.y + (l.kind === 'tram' ? 2.9 : 3.3)

/** Halteplatz (Bahnsteig / U-Bahn-Eingang) einer Haltestelle */
export function stationSpot(l: TransitLine, i: number): { x: number; z: number; h: number } {
  const p = pointOn(l, l.stations[i].d)
  return { x: p.x - p.ez * l.side, z: p.z + p.ex * l.side, h: Math.atan2(p.ex, p.ez) }
}

/** Hitboxen aller oberirdischen Wagen zur Zeit tMs */
export interface TrainBox { x: number; z: number; h: number; y: number; v: number; len: number; wid: number }
let boxCache: { t: number; list: TrainBox[] } = { t: -1, list: [] }
export function trainBoxes(tMs: number): TrainBox[] {
  if (boxCache.t === tMs) return boxCache.list
  const list: TrainBox[] = []
  for (const l of LINES) if (l.lift >= 0) for (let k = 0; k < l.trains; k++) {
    const st = trainAt(l, k, tMs)
    for (let j = 0; j < l.cars; j++) { const c = carPose(l, st, j); list.push({ x: c.x, z: c.z, h: c.h, y: c.y - 0.95, v: st.v, len: CAR_LEN, wid: 2.9 }) }
  }
  boxCache = { t: tMs, list }
  return list
}
/** Rückschub an stehenden oder fahrenden Zügen (zu Fuß, seitlich gegen den Wagenkasten) */
export function transitPush(x: number, z: number, y: number, r = 0.1): { nx: number; nz: number; depth: number } | null {
  if (!(x < -840 || z < -830 || z > 735) || y > 6) return null
  for (const b of trainBoxes(Math.floor(Date.now() / 16) * 16)) {
    const dx = x - b.x, dz = z - b.z
    if (Math.abs(dx) > 9 || Math.abs(dz) > 9 || y > b.y + 3.6) continue
    const sn = Math.sin(b.h), cs = Math.cos(b.h), al = dx * sn + dz * cs, la = dx * cs - dz * sn
    const pa = b.len / 2 + r - Math.abs(al), pl = b.wid / 2 + r - Math.abs(la)
    if (pa <= 0 || pl <= 0) continue
    if (pl < pa) { const s = Math.sign(la) || 1; return { nx: cs * s, nz: -sn * s, depth: pl } }
    const s = Math.sign(al) || 1; return { nx: sn * s, nz: cs * s, depth: pa }
  }
  return null
}
/** Bahnsteig: Breite, Länge, Rampen an beiden Enden, Höhe */
export const PLATFORM = { w: 5, len: 44, ramp: 9, h: 0.95 }
/** Oberkante des Bahnsteigs (bzw. seiner Rampen), auf der man steht; sonst −Infinity */
export function transitTop(x: number, z: number, y: number): number {
  if (!(x < -840 || z < -830 || z > 735)) return -Infinity
  for (const l of LINES) if (l.lift >= 0) for (let i = 0; i < l.stations.length; i++) {
    const p = platforms(l)[i], dx = x - p.x, dz = z - p.z
    if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue
    const al = Math.abs(dx * Math.sin(p.h) + dz * Math.cos(p.h)), la = Math.abs(dx * Math.cos(p.h) - dz * Math.sin(p.h))
    if (la > PLATFORM.w / 2 || al > PLATFORM.len / 2 + PLATFORM.ramp) continue
    const top = hillH(p.x, p.z) + PLATFORM.h * Math.min(1, (PLATFORM.len / 2 + PLATFORM.ramp - al) / PLATFORM.ramp)
    if (y >= top - 1) return top
  }
  return -Infinity
}
const platCache = new Map<string, Array<{ x: number; z: number; h: number }>>()
const platforms = (l: TransitLine) => { let p = platCache.get(l.id); if (!p) platCache.set(l.id, (p = l.stations.map((_, i) => stationSpot(l, i)))); return p }
/** Bahnübergänge: hier kreuzt eine Straße das Gleis (Schranken) */
export const CROSSINGS: ReadonlyArray<{ x: number; z: number; /** Straße verläuft in dieser Richtung */ along: 'x' | 'z' }> = [
  { x: 0, z: -852, along: 'z' }, { x: 0, z: 752, along: 'z' },
]
/** Schranke geschlossen (0 offen … 1 zu)? Schließt, sobald ein Zug näher als 130 m ist. */
export function crossingClosed(c: { x: number; z: number }, tMs: number): number {
  let d = Infinity
  for (const b of trainBoxes(tMs)) d = Math.min(d, Math.hypot(b.x - c.x, b.z - c.z))
  return Math.max(0, Math.min(1, (130 - d) / 25))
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
