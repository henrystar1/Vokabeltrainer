import { SEA } from './lake'
import { PORT, SHIPS, SHIP, SHIP_X, CT, ROWS, codeOf, containerPos, warehouseOf, setBotPush, yardStacks, type Ship } from './port'

/**
 * Hafenbetrieb ohne Spieler: ein geschlossener Kreislauf, der nur von der Uhrzeit abhängt (alle sehen dasselbe).
 * Kran hebt einen Container vom Schiff → Lkw steht am Kai darunter → fährt zur Halle → Stapler holt den Container ab und bringt ihn hinein → Lkw fährt außen herum zurück zum Kran.
 */
export const LANE_X = SEA.x0 - 2.2, STOP = 14, TRUCKS = 3, SPEED = 8.5
const WEST_X = PORT.x0 + 7, GATE_X = 752, R = 10
type P = readonly [number, number]
export interface Loop { pts: Array<[number, number]>; acc: number[]; len: number; /** Strecke, bei der der Lkw unter dem Kran bzw. vor der Halle steht */ dCrane: number; dGate: number; period: number; /** Takt des Krans (s) */ beat: number; zGate: number; zLane: number }

/** Mitte der freien Gasse zwischen zwei Stapelreihen, die `z` am nächsten liegt */
function gap(ship: Ship, rel: number): number {
  let best = rel, bd = 1e9
  for (let r = rel - 40; r <= rel + 40; r++) { const z = ship.z + r, free = Math.min(99, ...yardStacks().map((q) => Math.abs(q.z - z) - CT.len / 2)); if (free < 11) continue; const s = Math.abs(r - rel) - Math.min(19, free) * 2; if (s < bd) { bd = s; best = r } }
  return ship.z + best
}
const loops = new Map<Ship['id'], Loop>()
export function loopOf(ship: Ship): Loop {
  const have = loops.get(ship.id); if (have) return have
  const zE = gap(ship, -85), zW = gap(ship, 164), c: P[] = [[LANE_X, zE], [LANE_X, zW], [WEST_X, zW], [WEST_X, zE]], pts: Array<[number, number]> = []
  c.forEach((q, i) => {
    // Ecke abrunden
    const a = c[(i + 3) % 4], b = c[(i + 1) % 4], ua = [Math.sign(a[0] - q[0]), Math.sign(a[1] - q[1])], ub = [Math.sign(b[0] - q[0]), Math.sign(b[1] - q[1])]
    for (let k = 0; k <= 10; k++) { const t = (k / 10) * Math.PI / 2, u = 1 - Math.sin(t), v = 1 - Math.cos(t); pts.push([q[0] + ua[0] * R * u + ub[0] * R * v, q[1] + ua[1] * R * u + ub[1] * R * v]) }
  })
  pts.push(pts[0])
  const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const len = acc[acc.length - 1], near = (x: number, z: number) => { let b = 0, bd = 1e9; for (let d = 0; d < len; d += 0.25) { const p = along({ pts, acc, len }, d), e = Math.hypot(p.x - x, p.z - z); if (e < bd) { bd = e; b = d } } return b }
  // Sattelzug: die Ladefläche (Mitte des Aufliegers) soll unter dem Haken bzw. vor dem Tor stehen, die Zugmaschine ist LOAD_BACK weiter vorn
  const dCrane = near(LANE_X, ship.z) + LOAD_BACK, dGate = near(GATE_X, zW) + LOAD_BACK
  // Umlauf auf ein Vielfaches der Lkw-Zahl runden, damit der Kran einen festen Takt hat
  const beat = Math.ceil((len / SPEED + 2 * STOP) / TRUCKS), period = beat * TRUCKS
  const l: Loop = { pts, acc, len, dCrane, dGate, period, beat, zGate: warehouseOf(ship).z1, zLane: zW }; loops.set(ship.id, l); return l
}
export const LOAD_BACK = 7.2
export function along(l: Pick<Loop, 'pts' | 'acc' | 'len'>, d: number): { x: number; z: number } {
  d = ((d % l.len) + l.len) % l.len
  let a = 0, b = l.acc.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.acc[m] <= d) a = m; else b = m }
  const t = (d - l.acc[a]) / (l.acc[b] - l.acc[a] || 1); return { x: l.pts[a][0] + (l.pts[b][0] - l.pts[a][0]) * t, z: l.pts[a][1] + (l.pts[b][1] - l.pts[a][1]) * t }
}
/** Weg-Anteil einer Fahrt mit sanftem Anfahren und Bremsen (u = Zeit-Anteil) */
export const ease = (u: number, a = 0.12): number => { const v = 1 / (1 - a); return u <= 0 ? 0 : u >= 1 ? 1 : u < a ? (v * u * u) / (2 * a) : u > 1 - a ? 1 - (v * (1 - u) * (1 - u)) / (2 * a) : v * (u - a / 2) }

export interface TruckPose { /** Zugmaschine */ x: number; z: number; h: number; /** Auflieger (Mitte der Ladefläche) */ tx: number; tz: number; th: number; loaded: boolean; /** gefahrene Strecke (für die Räder) */ d: number; stopped: boolean }
/** Abstand zur Spitze: Kran-Takt beginnt, wenn der Lkw unter dem Kran hält; nach DROP s liegt der Container auf, an der Halle hebt ihn der Stapler nach PICK s ab */
export const DROP = 6, PICK = 3
export function truckPose(ship: Ship, i: number, sec: number): TruckPose {
  const l = loopOf(ship), t = (((sec + ship.z * 0.031 - i * l.beat) % l.period) + l.period) % l.period
  const L1 = l.dGate - l.dCrane, drive = l.period - 2 * STOP, T1 = (drive * L1) / l.len, T2 = drive - T1
  let d: number, loaded: boolean, stopped = false
  if (t < STOP) { d = l.dCrane; loaded = t >= DROP; stopped = true }
  else if (t < STOP + T1) { d = l.dCrane + L1 * ease((t - STOP) / T1, 0.2); loaded = true }
  else if (t < 2 * STOP + T1) { d = l.dGate; loaded = t - STOP - T1 < PICK; stopped = true }
  else { d = l.dGate + (l.len - L1) * ease((t - 2 * STOP - T1) / T2, 0.08); loaded = false }
  const p = along(l, d), f = along(l, d + 1.6), b = along(l, d - 1.6), c = along(l, d - LOAD_BACK), e = along(l, d - LOAD_BACK - 4.5), k = along(l, d - 1.2)
  return { x: p.x, z: p.z, h: Math.atan2(f.x - b.x, f.z - b.z), tx: c.x, tz: c.z, th: Math.atan2(k.x - e.x, k.z - e.z), loaded, d, stopped }
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t, sm = (t: number): number => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }
const prog = (t: number, a: number, b: number): number => sm((t - a) / (b - a))
/** Containerplatz auf dem Schiff, den der Kran in diesem Takt leert */
export const pickOf = (ship: Ship, sec: number): { code: string; x: number } => { const l = loopOf(ship), n = Math.floor((sec + ship.z * 0.031) / l.beat), row = (ROWS.length - 1) / 2, col = ((n % 5) + 5) % 5; return { code: codeOf(row, col), x: containerPos(ship, row, col).x } }
/** Kran: Katze (Welt-x), Höhe der Greifer-Mitte, ob er einen Container trägt */
export function cranePose(ship: Ship, sec: number): { x: number; sy: number; carry: boolean } {
  const l = loopOf(ship), B = l.beat, t = (((sec + ship.z * 0.031) % B) + B) % B, top = 20, bed = 1.5 + CT.hei + 0.3, deck = SHIP.hull + 0.4 + CT.hei
  const px = pickOf(ship, sec).x
  // 0–6 auf den Lkw absenken, 6–10 heben, 10–18 zum Schiff, 18–22 senken und greifen, 22–26 heben, 26–34 zurück, warten
  if (t < 10) return { x: LANE_X, sy: t < DROP ? mix(top, bed, prog(t, 1, DROP)) : mix(bed, top, prog(t, DROP + 0.4, 10)), carry: t < DROP }
  const x = t < 26 ? mix(LANE_X, px, prog(t, 10, 18)) : mix(px, LANE_X, prog(t, 26, 34))
  return { x, sy: t < 22 ? mix(top, deck, prog(t, 18, 21.5)) : mix(deck, top, prog(t, 22, 26)), carry: t >= 21.8 }
}
export interface ForkPose { x: number; z: number; h: number; carry: boolean; lift: number; hidden: boolean }
/** Stapler: kommt leer aus der Halle, nimmt den Container vom Lkw, setzt zurück, wendet und fährt hinein */
export function forkPose(ship: Ship, sec: number): ForkPose {
  const l = loopOf(ship), B = l.beat, L1 = l.dGate - l.dCrane, tU = STOP + ((l.period - 2 * STOP) * L1) / l.len
  const t = (((sec + ship.z * 0.031 - tU) % B) + B) % B // 0 = ein Lkw hält vor der Halle
  const inZ = l.zGate - 9, at = l.zLane - 4.6, back = at - 13, out = B - 10, x = GATE_X
  if (t < PICK) return { x, z: at, h: 0, carry: false, lift: mix(0.5, 1.45, prog(t, 0, PICK - 0.5)), hidden: false }
  if (t < 5) return { x, z: at, h: 0, carry: true, lift: mix(1.45, 2, prog(t, PICK, 5)), hidden: false }
  if (t < 10) return { x, z: mix(at, back, prog(t, 5, 10)), h: 0, carry: true, lift: mix(2, 0.5, prog(t, 7, 10)), hidden: false }
  if (t < 14) return { x, z: back, h: Math.PI * prog(t, 10, 14), carry: true, lift: 0.5, hidden: false }
  if (t < 22) return { x, z: mix(back, inZ, prog(t, 14, 22)), h: Math.PI, carry: true, lift: 0.5, hidden: false }
  if (t < out) return { x, z: inZ, h: 0, carry: false, lift: 0.5, hidden: true }
  return { x, z: mix(inZ, at, ease((t - out) / (B - out - 0.5), 0.25)), h: 0, carry: false, lift: 0.5, hidden: false }
}
/** vom Spieler übernommene Lkw fahren nicht mehr mit (lkwSys.ts) */
export const truckWeg: { f: (ship: Ship['id'], i: number) => boolean } = { f: () => false }
/** Fährt oder steht hier gerade ein Lkw oder Stapler? Rückschub (Kreise entlang der Fahrzeuge) */
let off: (ship: Ship['id']) => boolean = () => false
export const setBotsOff = (f: (ship: Ship['id']) => boolean): void => { off = f }
export function portBotPush(x: number, z: number, r = 0.6, sec = Date.now() / 1000): { nx: number; nz: number; depth: number } | null {
  if (x < PORT.x0 || x > SHIP_X) return null
  for (const s of SHIPS) {
    if (Math.abs(z - s.z) > 230 || off(s.id)) continue
    const c: Array<[number, number, number]> = []
    for (let i = 0; i < TRUCKS; i++) { if (truckWeg.f(s.id, i)) continue; const t = truckPose(s, i, sec); for (const q of [-1.2, 1.4]) c.push([t.x + Math.sin(t.h) * q, t.z + Math.cos(t.h) * q, 1.4]); for (const q of [-5, -2.5, 0, 2.5, 5]) c.push([t.tx + Math.sin(t.th) * q, t.tz + Math.cos(t.th) * q, 1.4]) }
    const f = forkPose(s, sec); if (!f.hidden) for (const q of [-0.9, 0.9]) c.push([f.x, f.z + q * Math.cos(f.h), 1.2])
    for (const [cx, cz, cr] of c) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), R2 = cr + Math.min(r, 0.6); if (d < R2 && d > 1e-3) return { nx: dx / d, nz: dz / d, depth: R2 - d } }
  }
  return null
}
setBotPush((x, z, r) => portBotPush(x, z, r))
