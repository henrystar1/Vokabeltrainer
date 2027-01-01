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
  /** Abstand der Haltestelle zur Mitte der Gleise (Bahnsteig/Eingang) */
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
  line('rail', 'rail', 'Eisenbahn', [[-862, 640], [-862, -852], [740, -852]], [['Nordbahnhof', 0.02], ['Weststadt', 0.26], ['Weststadion', 0.44], ['Schule', 0.785], ['Hafen Süd', 0.98]], { speed: 42, cars: 4, trains: 3, side: 6.2 }),
  line('tram', 'tram', 'Straßenbahn', [[-690, 752], [660, 752]], [['Westpark', 0.03], ['Nordtor', 0.46], ['Kaserne', 0.97]], { speed: 17, cars: 2, dwell: 12, side: -6.2 }),
  line('metro', 'metro', 'U-Bahn', [[240, -480], [240, 480]], [['Süd', 0], ['Mitte', 0.5], ['Nord', 1]], { lift: -15, speed: 26, cars: 3, trains: 3, side: 5 }),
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

const sm = (u: number) => u * u * (3 - 2 * u)
/** Zwei Gleise: Abstand jedes Gleises zur Mitte. Hin- und Rückfahrt haben je ihr eigenes, an den Enden wechselt der Zug über eine Weiche. */
export const GLEIS = 1.95
/** Seitlicher Versatz des Zuges (m, in Richtung −ez/+ex) an der Stelle d */
export function gleisAt(l: TransitLine, d: number, dir: 1 | -1): number {
  const s = Math.sign(l.side), a = l.stations[0].d, b = l.stations[l.stations.length - 1].d, w = dir > 0 ? (d - a - 34) / 80 : (b - 34 - d) / 80, k = sm(Math.max(0, Math.min(1, w)))
  return s * dir * GLEIS * (k * 2 - 1)
}
/** An welchen Bahnsteigen hält ein Zug? 1 = auf der Seite von `side`, −1 = gegenüber. Am Ende der Strecke gibt es nur einen. */
export const seiten = (l: TransitLine, i: number): ReadonlyArray<1 | -1> => (l.lift < 0 ? [1] : i === 0 ? [-1] : i === l.stations.length - 1 ? [1] : [1, -1])
/** Halte-Reihenfolge einer Hin-und-her-Fahrt (0,1,…,n−1,n−2,…,1) */
const stopSeq = (l: TransitLine): number[] => { const n = l.stations.length, out: number[] = []; for (let i = 0; i < n; i++) out.push(i); for (let i = n - 2; i >= 1; i--) out.push(i); return out }
const legTime = (l: TransitLine, a: number, b: number): number => Math.abs(l.stations[b].d - l.stations[a].d) / l.speed * 1.3
/** Länge eines ganzen Umlaufs (s) */
export function cycleTime(l: TransitLine): number {
  const seq = stopSeq(l); let t = 0
  for (let i = 0; i < seq.length; i++) t += l.dwell + legTime(l, seq[i], seq[(i + 1) % seq.length])
  return t
}

export interface TrainState {
  /** Weg auf der Linie (m) der Zugmitte */
  d: number
  /** +1 Richtung Ende, −1 zurück */
  dir: 1 | -1
  /** Haltestelle, an der der Zug gerade steht, sonst null */
  stop: number | null
  /** Geschwindigkeit in m/s (vorzeichenlos) */
  v: number
  /** Türen: 0 zu … 1 offen */ auf: number
  /** nächste (oder gerade erreichte) Haltestelle und Sekunden bis zur Ankunft bzw. bis zur Abfahrt */ next: number; rest: number
  /** zerstört und entgleist seit … Sekunden */ wrack?: number
}
/** Abgeschossene Züge: Zeitpunkt und Lage beim Entgleisen. Die Uhr ist bei allen gleich, deshalb reicht der Zeitpunkt. */
const kaputt = new Map<string, number>()
/** so lange liegt der Zug neben dem Gleis (s) */
export const WRACK_S = 90
export const zugWeg = (id: string, k: number, tMs: number): boolean => { const t0 = kaputt.get(`${id}:${k}`); return t0 !== undefined && tMs - t0 < WRACK_S * 1000 && tMs >= t0 }
export function zugBruch(id: string, k: number, tMs: number): boolean {
  const l = LINES.find((q) => q.id === id); if (!l || l.lift < 0 || !Number.isInteger(k) || k < 0 || k >= l.trains || zugWeg(id, k, tMs)) return false
  kaputt.set(`${id}:${k}`, tMs); boxCache = { t: -1, list: [] }; return true
}
export const wracke = (tMs: number): Array<{ l: TransitLine; k: number; t0: number }> => [...kaputt].filter(([, t0]) => tMs - t0 < WRACK_S * 1000).map(([key, t0]) => { const [id, k] = key.split(':'); return { l: LINES.find((q) => q.id === id)!, k: Number(k), t0 } })
export const zuegeHeil = (): void => { kaputt.clear(); boxCache = { t: -1, list: [] } }
const tueren = (t: number, dwell: number): number => Math.max(0, Math.min(1, t / 1.1, (dwell - t) / 1.1))
/** Zustand des Zuges k der Linie zur Zeit tMs. */
export function trainAt(l: TransitLine, k: number, tMs: number): TrainState {
  const t0 = kaputt.get(`${l.id}:${k}`)
  if (t0 !== undefined && tMs >= t0 && tMs - t0 < WRACK_S * 1000) {
    const s = plan(l, k, t0), w = (tMs - t0) / 1000, B = 2.4, u = Math.min(1, w / B) // rutscht noch, bis er liegt
    return { ...s, d: s.d + s.dir * Math.min(s.v, 26) * B * (u - (u * u) / 2), v: Math.min(s.v, 26) * (1 - u), stop: null, auf: 0, wrack: w }
  }
  return plan(l, k, tMs)
}
function plan(l: TransitLine, k: number, tMs: number): TrainState {
  const seq = stopSeq(l), T = cycleTime(l)
  let t = (((tMs / 1000 + (k * T) / l.trains) % T) + T) % T
  for (let i = 0; i < seq.length; i++) {
    const a = seq[i], b = seq[(i + 1) % seq.length], da = l.stations[a].d, db = l.stations[b].d
    const dir: 1 | -1 = db >= da ? 1 : -1
    // Am Halt gilt noch die Ankunftsrichtung; der Zug sieht vorn und hinten gleich aus und fährt danach einfach andersherum
    if (t < l.dwell) return { d: da, dir: a === 0 ? -1 : a === l.stations.length - 1 ? 1 : dir, stop: a, v: 0, auf: tueren(t, l.dwell), next: a, rest: l.dwell - t }
    t -= l.dwell
    const lt = legTime(l, a, b)
    if (t < lt) {
      const u = t / lt
      return { d: da + (db - da) * sm(u), dir, stop: null, v: Math.abs(db - da) * 6 * u * (1 - u) / lt, auf: 0, next: b, rest: lt - t }
    }
    t -= lt
  }
  return { d: l.stations[0].d, dir: -1, stop: 0, v: 0, auf: 1, next: 0, rest: 1 }
}
export interface Halt { station: number; /** Sekunden bis zur Ankunft (0 = steht da) */ in: number; /** Bahnsteigseite */ g: 1 | -1; /** Endstation der Fahrt */ nach: number }
/** Die nächsten Halte eines Zuges, in Reihenfolge */
export function fahrplan(l: TransitLine, k: number, tMs: number, n = 8): Halt[] {
  const seq = stopSeq(l), st = trainAt(l, k, tMs), out: Halt[] = [], last = l.stations.length - 1; if (st.wrack !== undefined) return out
  const zur0 = st.dir < 0 && !(st.stop === 0), p0 = seq.findIndex((s, i) => s === st.next && (s === 0 || s === last || (i > last) === zur0)); let t = st.stop === null ? st.rest : 0
  for (let q = 0; q < n; q++) { const i = (Math.max(0, p0) + q) % seq.length, a = seq[i], rueck = i > last || i === last; out.push({ station: a, in: t, g: l.lift < 0 ? 1 : a === 0 ? -1 : a === last ? 1 : i > last ? -1 : 1, nach: rueck ? 0 : last }); t += (q === 0 && st.stop !== null ? st.rest : l.dwell) + legTime(l, a, seq[(i + 1) % seq.length]) }
  return out
}
/** Nächster Zug an einem Bahnsteig */
export function abfahrt(l: TransitLine, i: number, g: 1 | -1, tMs: number): { in: number; nach: number; k: number } | null {
  let b: { in: number; nach: number; k: number } | null = null
  for (let k = 0; k < l.trains; k++) for (const h of fahrplan(l, k, tMs, l.stations.length * 2)) if (h.station === i && h.g === g && (!b || h.in < b.in)) b = { in: h.in, nach: h.nach, k }
  return b
}

export interface CarPose { x: number; z: number; y: number; h: number; d: number; /** Neigung nach dem Entgleisen */ roll?: number }
export const CAR_LEN = 14, CAR_GAP = 1.2
const PITCH = CAR_LEN + CAR_GAP
/** Lage des Wagens j (0 = vorn) des Zuges. y = Fußboden des Wagens. Die Richtung kommt aus den beiden Drehgestellen, so liegt der Wagen in Kurven und Weichen richtig. */
/** Mitte eines fahrenden Zuges aus seiner Kennung `zug:Linie:Nummer` */
export const zugOrt = (id: string, t = Date.now()): { x: number; z: number; name: string } | null => { const [a, l, n] = id.split(':'), L = a === 'zug' ? LINES.find((q) => q.id === l) : undefined, q = Number(n); if (!L || !(q >= 0 && q < L.trains)) return null; const p = carPose(L, trainAt(L, q, t), L.cars >> 1); return { x: p.x, z: p.z, name: L.name } }
export function carPose(l: TransitLine, st: Pick<TrainState, 'd' | 'dir' | 'wrack'>, j: number): CarPose {
  const L = lineLen(l), d = Math.max(-34, Math.min(L + 34, st.d + st.dir * ((l.cars - 1) / 2 - j) * PITCH))
  const at = (q: number) => { const p = pointOn(l, q), o = gleisAt(l, q, st.dir); return { x: p.x - p.ez * o, z: p.z + p.ex * o } }
  const a = at(d + st.dir * CAR_LEN * 0.32), b = at(d - st.dir * CAR_LEN * 0.32)
  let x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, h = Math.atan2(a.x - b.x, a.z - b.z), roll = 0, auf = 0
  if (st.wrack !== undefined) {
    const u = Math.min(1, st.wrack / 2.4), k = u * (2 - u), s = j % 2 ? 1 : -1, w = [0.35, 1.32, 0.8, 1.45][j % 4]
    x += Math.cos(h) * s * 1.9 * k; z -= Math.sin(h) * s * 1.9 * k; h += s * 0.2 * k; roll = -s * w * k; auf = Math.sin(Math.min(1.4, w * k)) * 1.25 - 0.35 * k
  }
  return { x, z, d, h, y: (l.lift < 0 ? l.lift : hillH(x, z) + l.lift) + 0.95 + auf, ...(roll ? { roll } : {}) }
}
export const roofY = (l: TransitLine, c: CarPose): number => c.y + (l.kind === 'tram' ? 2.9 : 3.3)

/** Halteplatz (Bahnsteig / U-Bahn-Eingang) einer Haltestelle; g = Bahnsteigseite */
export function stationSpot(l: TransitLine, i: number, g: 1 | -1 = seiten(l, i)[0]): { x: number; z: number; h: number } {
  const p = pointOn(l, l.stations[i].d), o = l.side * g
  return { x: p.x - p.ez * o, z: p.z + p.ex * o, h: Math.atan2(p.ex, p.ez) }
}

/** Hitboxen aller oberirdischen Wagen zur Zeit tMs */
export interface TrainBox { x: number; z: number; h: number; y: number; v: number; len: number; wid: number; /** Linie, Zug und Wagen */ id: string; k: number; j: number; wrack: boolean }
let boxCache: { t: number; list: TrainBox[] } = { t: -1, list: [] }
export function trainBoxes(tMs: number): TrainBox[] {
  if (boxCache.t === tMs) return boxCache.list
  const list: TrainBox[] = []
  for (const l of LINES) if (l.lift >= 0) for (let k = 0; k < l.trains; k++) {
    const st = trainAt(l, k, tMs)
    for (let j = 0; j < l.cars; j++) { const c = carPose(l, st, j); list.push({ x: c.x, z: c.z, h: c.h, y: st.wrack === undefined ? c.y - 0.95 : hillH(c.x, c.z), v: st.v, len: CAR_LEN, wid: st.wrack === undefined ? 2.9 : 3.3, id: l.id, k, j, wrack: st.wrack !== undefined }) }
  }
  boxCache = { t: tMs, list }
  return list
}
/** Rückschub an stehenden oder fahrenden Zügen (zu Fuß, seitlich gegen den Wagenkasten) */
export function transitPush(x: number, z: number, y: number, r = 0.1): { nx: number; nz: number; depth: number } | null {
  if (!(x < -815 || z < -815 || z > 735) || y > 6) return null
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
/** Bohlen am Bahnübergang: Rampe auf Schienenhöhe */
export function uebergangTop(x: number, z: number): number {
  for (const c of CROSSINGS) { const q = c.along === 'z' ? Math.abs(x - c.x) : Math.abs(z - c.z), l = c.along === 'z' ? Math.abs(z - c.z) : Math.abs(x - c.x); if (q < 8.5 && l < 7.9) return hillH(c.x, c.z) + 0.5 * Math.min(1, (7.9 - l) / 3.4) }
  return -Infinity
}
/** Oberkante des Bahnsteigs (bzw. seiner Rampen), auf der man steht; sonst −Infinity */
export function transitTop(x: number, z: number, y: number): number {
  if (!(x < -840 || z < -830 || z > 735)) return -Infinity
  for (const l of LINES) if (l.lift >= 0) for (const p of platforms(l)) {
    const dx = x - p.x, dz = z - p.z
    if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue
    const al = Math.abs(dx * Math.sin(p.h) + dz * Math.cos(p.h)), la = Math.abs(dx * Math.cos(p.h) - dz * Math.sin(p.h))
    if (la > PLATFORM.w / 2 || al > PLATFORM.len / 2 + PLATFORM.ramp) continue
    const top = hillH(p.x, p.z) + PLATFORM.h * Math.min(1, (PLATFORM.len / 2 + PLATFORM.ramp - al) / PLATFORM.ramp)
    if (y >= top - 1) return top
  }
  return uebergangTop(x, z)
}
const platCache = new Map<string, Array<{ x: number; z: number; h: number }>>()
const platforms = (l: TransitLine) => { let p = platCache.get(l.id); if (!p) platCache.set(l.id, (p = l.stations.flatMap((_, i) => seiten(l, i).map((g) => stationSpot(l, i, g))))); return p }
/** Bahnübergänge: hier kreuzt eine Straße das Gleis (Schranken) */
export const CROSSINGS: ReadonlyArray<{ x: number; z: number; /** Straße verläuft in dieser Richtung */ along: 'x' | 'z' }> = [
  { x: 0, z: -852, along: 'z' }, { x: 0, z: 752, along: 'z' }, { x: -862, z: 115, along: 'x' },
]
/** Schranke geschlossen (0 offen … 1 zu)? Schließt, sobald ein Zug näher als 130 m ist. */
export function crossingClosed(c: { x: number; z: number }, tMs: number): number {
  let d = Infinity
  for (const b of trainBoxes(tMs)) d = Math.min(d, Math.hypot(b.x - c.x, b.z - c.z))
  return Math.max(0, Math.min(1, (130 - d) / 25))
}

export interface TransitSpot { kind: 'board' | 'jump'; label: string; line: string; station: number; train: number; car: number }
/** Restzeit gut lesbar */
export const dauer = (s: number): string => (s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} min`)
/** Was gibt es hier zu tun? Am Bahnsteig an jeder Tür einsteigen (Zug hält) oder neben einem fahrenden Zug auf ihn springen. */
export function transitSpotNear(x: number, z: number, y: number, tMs: number): TransitSpot | { kind: 'wait'; label: string } | null {
  let wait: { kind: 'wait'; label: string } | null = null
  for (const l of LINES) {
    for (let i = 0; i < l.stations.length; i++) for (const g of seiten(l, i)) {
      const s = stationSpot(l, i, g), b = hillH(s.x, s.z), dx = x - s.x, dz = z - s.z, al = Math.abs(dx * Math.sin(s.h) + dz * Math.cos(s.h)), la = Math.abs(dx * Math.cos(s.h) - dz * Math.sin(s.h))
      if (Math.abs(y - b) > 4 || (l.lift < 0 ? Math.hypot(dx, dz) > 5.5 : al > PLATFORM.len / 2 || la > PLATFORM.w / 2 + 0.6)) continue
      const q = abfahrt(l, i, g, tMs); if (!q) { wait = { kind: 'wait', label: `${l.name}: gerade fährt kein Zug` }; continue }
      const nach = l.stations[q.nach].name, st = trainAt(l, q.k, tMs)
      if (st.stop === i && st.auf > 0.4) {
        let car = 0, bd = 1e9; for (let j = 0; j < l.cars; j++) { const c = carPose(l, st, j), e = Math.hypot(c.x - x, c.z - z); if (e < bd) { bd = e; car = j } }
        return { kind: 'board', label: `${l.name} nach ${nach}: einsteigen (G)`, line: l.id, station: i, train: q.k, car }
      }
      wait = { kind: 'wait', label: `${l.name} nach ${nach} in ${dauer(q.in)}` }
    }
    if (l.lift < 0) continue
    for (let k = 0; k < l.trains; k++) {
      const st = trainAt(l, k, tMs)
      if (st.stop !== null || st.wrack !== undefined) continue
      for (let j = 0; j < l.cars; j++) {
        const c = carPose(l, st, j), dx = x - c.x, dz = z - c.z, sx = Math.sin(c.h), cz = Math.cos(c.h)
        const along = dx * sx + dz * cz, lat = dx * cz - dz * sx
        if (Math.abs(along) < CAR_LEN / 2 + 3 && Math.abs(lat) < 5 && y < roofY(l, c) + 0.5) return { kind: 'jump', label: `Auf den ${l.name === 'Eisenbahn' ? 'Zug' : 'Wagen'} springen (G)`, line: l.id, station: -1, train: k, car: j }
      }
    }
  }
  return wait
}
/** Im Wagen: Platz zum Gehen (längs, quer). Am Ende geht es durch die Tür in den nächsten Wagen. */
export function imWagen(l: TransitLine, car: number, al: number, la: number): { car: number; al: number; la: number } {
  const E = CAR_LEN / 2 - 0.35, tuer = Math.abs(la) < 0.5
  // Wagen 0 fährt vorn: nach vorn heißt zum kleineren Index
  if (al > E) { if (car > 0 && tuer) return { car: car - 1, al: -E + 0.05, la }; al = car === 0 ? Math.min(al, CAR_LEN / 2 - 2.9) : E } else if (al < -E) { if (car < l.cars - 1 && tuer) return { car: car + 1, al: E - 0.05, la }; al = -E }
  if (car === 0) al = Math.min(al, CAR_LEN / 2 - 2.9); if (car === l.cars - 1) al = Math.max(al, -(CAR_LEN / 2 - 2.9))
  // Sitze stehen an den Wänden, frei ist der Gang und der Raum an den Türen
  const w = Math.abs(((al % 4) + 6) % 4 - 2) < 0.85 ? 1.05 : 0.42; return { car, al, la: Math.max(-w, Math.min(w, la)) }
}
