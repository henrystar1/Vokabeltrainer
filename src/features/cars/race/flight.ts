/** Flugphysik der Flugzeuge: Schub, Auftrieb, Strömungsabriss, Querlage in Kurven, Rollen am Boden, Landen und Abstürzen. Reine Rechnung (ohne three). */
export interface Air {
  x: number; y: number; z: number
  /** Richtung (0 = +z, wächst gegen den Uhrzeigersinn), Nase hoch (+) in rad, Querlage nach links (+) in rad */
  h: number; pitch: number; roll: number
  /** Geschwindigkeit entlang der Flugbahn (m/s), Sinken durch fehlenden Auftrieb (m/s) */
  v: number; sink: number
  /** Schubhebel 0–1 */
  thr: number
  ground: boolean
  /** Fahrwerk: 1 = ausgefahren */
  gear: number
  stall: boolean
  /** Kunstflug: Drehraten (Nicken, Rollen in rad/s), aufgerichtet nach einfacher Kurve, gezählte Winkel für Looping und Schraube */
  wq?: number; wp?: number; lv?: boolean; qa?: number; pa?: number
}
export interface AirIn { /** Schubumkehr: am Boden aus dem Stand rückwärts rollen */ rueck?: boolean; /** freies Rollen wie am Steuerknüppel: −1 rechts … +1 links (nur Kunstflugzeuge) */ roll?: number; /** Stellung des Schubhebels 0–1 (statt up/down) */ hebel?: number; /** Autopilot: keine Kunstflug-Steuerung */ auto?: boolean; /** Schubhebel vor/zurück */ up: boolean; down: boolean; /** Kurve −1 rechts … +1 links */ turn: number; /** Höhenruder −1 Nase runter … +1 Nase hoch */ pull: number }
export interface AirSpec { name: string; /** fliegt Loopings und Schrauben */ kunst?: boolean; /** Höchsttempo, Abhebetempo, Strömungsabriss (m/s) */ max: number; rot: number; stall: number; /** Schubkraft (m/s²) */ acc: number; /** Rollrate und größte Querlage (rad) */ rollRate: number; bank: number; /** Nicken */ pitchRate: number; climb: number; /** Kurvenfreude (1 = echt) */ agile: number; /** Höhe des Rumpfs über den Rädern */ leg: number; ceil: number }
export type PlaneKind = 'jet' | 'xwing' | 'tie' | 'airliner'
export const PLANES: Record<PlaneKind, AirSpec> = {
  jet: { name: 'Kampfjet', kunst: true, max: 170, rot: 46, stall: 36, acc: 21, rollRate: 2.6, bank: 1.25, pitchRate: 1.1, climb: 0.85, agile: 2.6, leg: 1.75, ceil: 500 },
  xwing: { name: 'X-Flügler', kunst: true, max: 185, rot: 38, stall: 28, acc: 24, rollRate: 2.8, bank: 1.25, pitchRate: 1.2, climb: 0.9, agile: 2.8, leg: 1.6, ceil: 500 },
  tie: { name: 'TIE-Jäger', kunst: true, max: 195, rot: 36, stall: 26, acc: 26, rollRate: 3.0, bank: 1.3, pitchRate: 1.3, climb: 0.9, agile: 3.0, leg: 3.2, ceil: 500 },
  airliner: { name: 'Passagierflugzeug', max: 125, rot: 50, stall: 38, acc: 8.5, rollRate: 0.8, bank: 0.62, pitchRate: 0.4, climb: 0.34, agile: 2.0, leg: 3.9, ceil: 480 },
}
const G = 9.81
/** Tempo beim Rückwärtsrollen (m/s) */
export const RUECK = 6
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const toward = (v: number, t: number, d: number) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d))

export const parkAir = (x: number, y: number, z: number, h: number): Air => ({ x, y, z, h, pitch: 0, roll: 0, v: 0, sink: 0, thr: 0, ground: true, gear: 1, stall: false })
type V3 = [number, number, number]
/** Achsen des Flugzeugs in der Welt: vorn, oben, links */
export function achsen(a: { h: number; pitch: number; roll: number }): { f: V3; u: V3; l: V3 } {
  const sh = Math.sin(a.h), ch = Math.cos(a.h), sp = Math.sin(a.pitch), cp = Math.cos(a.pitch), sr = Math.sin(a.roll), cr = Math.cos(a.roll)
  const f: V3 = [sh * cp, sp, ch * cp], u: V3 = [sr * ch - sp * cr * sh, cp * cr, -sr * sh - sp * cr * ch]
  return { f, u, l: [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]] }
}
/** Lage aus den Achsen zurückrechnen (senkrecht: alte Richtung behalten) */
export function lage(f: V3, u: V3, h0: number): { h: number; pitch: number; roll: number } {
  const n = Math.hypot(...f) || 1, pitch = Math.asin(clamp(f[1] / n, -1, 1)), h = Math.hypot(f[0], f[2]) > 1e-4 ? Math.atan2(f[0], f[2]) : h0
  const sh = Math.sin(h), ch = Math.cos(h), sp = Math.sin(pitch), cp = Math.cos(pitch)
  return { h, pitch, roll: Math.atan2(u[0] * ch - u[2] * sh, -u[0] * sp * sh + u[1] * cp - u[2] * sp * ch) }
}
const mix = (a: V3, b: V3, ca: number, cb: number): V3 => [a[0] * ca + b[0] * cb, a[1] * ca + b[1] * cb, a[2] * ca + b[2] * cb]
/** Kunstflug: Der Knüppel dreht das Flugzeug um seine eigenen Achsen – jede Lage ist möglich. A/D (`turn`) fliegt eine einfache Kurve und richtet danach wieder auf. */
function kunstflug(a: Air, inp: AirIn, s: AirSpec, dt: number, v: number, lift: number, stall: boolean): { h: number; pitch: number; roll: number; wq: number; wp: number; lv: boolean; qa: number; pa: number; figur: Figur | null } {
  const rollIn = clamp(inp.roll ?? 0, -1, 1), turn = rollIn ? 0 : clamp(inp.turn, -1, 1), pull = clamp(inp.pull, -1, 1), kraft = 0.35 + 0.65 * lift
  const lv = rollIn ? false : turn ? true : a.lv ?? false
  // gewünschte Drehraten; losgelassen hält die Maschine ihre Lage (kleine Schräglagen richten sich auf)
  let zp = rollIn * s.rollRate * 1.35 * kraft, zq = pull * s.pitchRate * (pull < 0 ? 0.75 : 1.15) * kraft
  if (!rollIn) { if (turn) zp = clamp((turn * s.bank - a.roll) * 3.2, -s.rollRate, s.rollRate); else if (lv || (Math.abs(a.roll) < 0.35 && Math.abs(a.pitch) < 1)) zp = clamp(-a.roll * 2.4, -s.rollRate * 0.7, s.rollRate * 0.7) }
  if (!pull && !rollIn && Math.abs(a.pitch) < 0.16 && Math.abs(a.roll) < 1.3) zq = -a.pitch * 1.4
  const wp = (a.wp ?? 0) + (zp - (a.wp ?? 0)) * Math.min(1, dt * 7), wq = (a.wq ?? 0) + (zq - (a.wq ?? 0)) * Math.min(1, dt * 6)
  let { f, u, l } = achsen(a)
  const cq = Math.cos(wq * dt), sq = Math.sin(wq * dt); [f, u] = [mix(f, u, cq, sq), mix(u, f, cq, -sq)]
  const cp = Math.cos(wp * dt), sp = Math.sin(wp * dt); [u, l] = [mix(u, l, cp, sp), mix(l, u, cp, -sp)]
  // Schräglage zieht herum (nicht mitten in der Schraube)
  const dreh = (G * Math.sin(a.roll) * (lv ? 3.2 : 2) * Math.cos(a.pitch) / Math.max(v, 22)) * s.agile * 0.8 * (1 - Math.min(1, Math.abs(wp) / 1.6) * (lv ? 0 : 1)) * dt
  if (dreh) { const c = Math.cos(dreh), n = Math.sin(dreh), um = (q: V3): V3 => [q[0] * c + q[2] * n, q[1], q[2] * c - q[0] * n]; f = um(f); u = um(u) }
  // Strömungsabriss: Die Nase kippt nach unten weg
  if (stall) { const k = 0.75 * dt, g: V3 = [f[0], f[1] - k, f[2]], n = Math.hypot(...g), d = (g[0] * u[0] + g[1] * u[1] + g[2] * u[2]) / (n * n); f = [g[0] / n, g[1] / n, g[2] / n]; const w: V3 = [u[0] - g[0] * d, u[1] - g[1] * d, u[2] - g[2] * d], m = Math.hypot(...w) || 1; u = [w[0] / m, w[1] / m, w[2] / m] }
  // Figuren zählen: eine volle Drehung ohne Pause
  const zahl = (alt: number, w: number, an: boolean) => (!an || alt * w < 0 ? 0 : alt + w * dt)
  let qa = zahl(a.qa ?? 0, wq, Math.abs(wq) > 0.3), pa = zahl(a.pa ?? 0, wp, Math.abs(wp) > 0.8), figur: Figur | null = null
  if (Math.abs(qa) >= Math.PI * 2) { figur = 'looping'; qa = 0; pa = 0 } else if (Math.abs(pa) >= Math.PI * 2) { figur = 'schraube'; pa -= Math.sign(pa) * Math.PI * 2 }
  return { ...lage(f, u, a.h), wq, wp, lv: lv && !(!turn && Math.abs(a.roll) < 0.02), qa, pa, figur }
}
export type Figur = 'looping' | 'schraube'
/** Steiggeschwindigkeit (m/s) */
export const climbOf = (a: Air): number => Math.sin(a.pitch) * a.v - a.sink

export interface AirWorld { /** Boden- bzw. Wasserhöhe */ ground: (x: number, z: number) => number; /** Wasser? */ water: (x: number, z: number) => boolean; /** Dachhöhe eines Hauses (0 = frei) */ roof: (x: number, z: number) => number; /** anderes festes Hindernis in dieser Höhe */ solid?: (x: number, z: number, y: number) => boolean }
export type Crash = 'boden' | 'haus' | 'wasser' | 'hindernis'

/** Ein Zeitschritt. `a.y` ist die Höhe der Räder. Liefert den neuen Zustand und ggf. den Absturzgrund. */
export function stepAir(a: Air, inp: AirIn, s: AirSpec, dt: number, w: AirWorld): { a: Air; crash: Crash | null; landed: boolean; figur?: Figur | null } {
  let { h, pitch, roll, v, sink, thr, ground, gear } = a
  if (inp.hebel !== undefined && !inp.up && !inp.down) thr = toward(thr, clamp(inp.hebel, 0, 1), 1.6 * dt)
  thr = clamp(thr + ((inp.up ? 0.75 : 0) - (inp.down ? 0.9 : 0)) * dt, 0, 1)
  const frei = !!s.kunst && !inp.auto && !ground, turn = clamp(inp.turn + (frei ? 0 : inp.roll ?? 0), -1, 1), pull = clamp(inp.pull, -1, 1)
  // Schub gegen Luftwiderstand (bei vollem Schub stellt sich das Höchsttempo ein) und Schwerkraft entlang der Bahn
  const drag = s.acc * (v / s.max) * (v / s.max) * (1 + 0.5 * Math.abs(Math.sin(roll)) + (gear > 0.5 && !ground ? 0.12 : 0))
  let dv = s.acc * thr - drag - (ground ? 0 : G * Math.sin(pitch) * 0.85)
  if (ground) dv -= v > 0.05 ? 0.5 + (inp.down && thr < 0.02 ? 11 : thr < 0.02 ? 1.6 : 0) : 0
  else if (inp.down && thr < 0.02) dv -= 5 // Luftbremse
  if (ground && inp.rueck && thr < 0.02 && a.v < 0.8) v = Math.max(-RUECK, Math.min(a.v, 0.3) - 2.6 * dt)
  else if (a.v < 0) v = Math.min(0, a.v + (thr > 0.02 ? 6 : 3) * dt)
  else v = Math.max(0, v + dv * dt)
  const lift = clamp((v - s.stall * 0.75) / (s.rot - s.stall * 0.75), 0, 1)
  let stall = false, neu: Partial<Air> = { wq: 0, wp: 0, lv: false, qa: 0, pa: 0 }, figur: Figur | null = null
  if (ground) {
    // Rollen: Bugrad lenkt, bei hohem Tempo sanfter; ab der Abhebegeschwindigkeit hebt die Nase
    h += turn * clamp(v / (v < 0 ? 3 : 6), -1, 1) * (0.9 / (1 + Math.abs(v) * 0.045)) * dt
    roll = toward(roll, 0, 2 * dt)
    pitch = toward(pitch, v > s.rot * 0.85 ? Math.max(0, pull) * 0.24 : 0, 0.35 * dt)
    sink = 0
    if (v >= s.rot && pitch > 0.05) ground = false
  } else if (frei) {
    stall = v < s.stall
    const { figur: fg, ...k } = kunstflug(a, inp, s, dt, v, lift, stall); h = k.h; pitch = k.pitch; roll = k.roll; neu = { wq: k.wq, wp: k.wp, lv: k.lv, qa: k.qa, pa: k.pa }; figur = fg
    sink = Math.max(0, sink + (Math.max(0, 1 - lift) * G * 1.1 - sink * (0.35 + lift * 2.4)) * dt)
  } else {
    // Kurve: Querlage aufbauen, daraus folgt die Drehung; ohne Eingabe richtet sich die Maschine auf
    roll = toward(roll, turn * s.bank, s.rollRate * (turn !== 0 ? 1 : 0.7) * dt)
    h += (G * Math.tan(clamp(roll, -1.32, 1.32)) / Math.max(v, 22)) * s.agile * dt
    stall = v < s.stall
    const want = stall ? -0.32 : pull * s.climb
    pitch += (want - pitch) * Math.min(1, s.pitchRate * (0.35 + 0.65 * lift) * dt * (pull !== 0 || stall ? 1.6 : 1.1))
    // zu wenig Auftrieb: durchsacken
    const need = Math.max(0, 1 - lift)
    sink = Math.max(0, sink + (need * G * 1.1 - sink * (0.35 + lift * 2.4)) * dt)
    if (a.y > s.ceil - 60) pitch = Math.min(pitch, ((s.ceil - a.y) / 60) * 0.4) // dünne Luft
  }
  const vy0 = Math.sin(pitch) * v - sink, vy = frei && vy0 > 0 ? vy0 * clamp((s.ceil - a.y) / 60, 0, 1) : vy0, vh = Math.cos(pitch) * v
  const x = a.x + Math.sin(h) * vh * dt, z = a.z + Math.cos(h) * vh * dt
  let y = a.y + (ground ? 0 : vy * dt)
  gear = clamp(gear + (ground || y - w.ground(x, z) < 45 ? 1 : -1) * dt * 0.7, 0, 1)
  const out = (q: Partial<Air>): Air => ({ x, y, z, h, pitch, roll, v, sink, thr, ground, gear, stall, ...neu, ...q })
  const roof = w.roof(x, z), g0 = w.ground(a.x, a.z), g1 = w.ground(x, z)
  if (roof > 0.5 && y < roof - 0.4 && v > 3) {
    if (v < 14 && ground) return { a: { ...out({}), x: a.x, z: a.z, v: 0 }, crash: null, landed: false }
    return { a: out({}), crash: 'haus', landed: false }
  }
  if (w.solid?.(x, z, y) && v > 3) {
    if (v < 14 && ground) return { a: { ...out({}), x: a.x, z: a.z, v: 0 }, crash: null, landed: false }
    return { a: out({}), crash: 'hindernis', landed: false }
  }
  // rückwärts gegen etwas oder ins Wasser: einfach stehen bleiben
  if (ground && v < 0 && ((roof > 0.5 && y < roof - 0.4) || w.solid?.(x - Math.sin(h) * 6, z - Math.cos(h) * 6, y) || w.water(x, z) || Math.abs(g1 - a.y) > 0.8)) return { a: { ...out({}), x: a.x, z: a.z, y: a.y, v: 0 }, crash: null, landed: false }
  const floor = roof > 0.5 ? Math.max(g1, roof) : g1
  if (ground) {
    y = floor
    if (w.water(x, z)) return { a: out({ y }), crash: 'wasser', landed: false }
    // über eine Kante hinaus: ab in die Luft
    if (a.y - floor > 1.2) return { a: out({ y: a.y, ground: false }), crash: null, landed: false }
    if (floor - a.y > 1.5 + v * 0.3 * dt * 3) return { a: out({ y }), crash: 'hindernis', landed: false }
    return { a: out({ y }), crash: null, landed: false }
  }
  if (y <= floor) {
    // Aufsetzen: Sinkrate gegenüber dem Boden, Querlage und Nase entscheiden zwischen Landung und Absturz
    const rel = -(vy - (g1 - g0) / Math.max(dt, 1e-4))
    if (w.water(x, z)) return { a: out({ y: floor }), crash: 'wasser', landed: false }
    if (rel > 11 || Math.abs(roll) > 0.5 || pitch < -0.3) return { a: out({ y: floor }), crash: 'boden', landed: false }
    return { a: out({ y: floor, ground: true, sink: 0, pitch: Math.max(0, pitch), v: v * 0.985 }), crash: null, landed: true }
  }
  return { a: out({}), crash: null, landed: false, figur }
}

/** Automatische Landung: Anflug von der Seeseite auf die Bahn (West-Ost, Mittellinie z), Gleitpfad, Abfangen, Bremsen. */
export interface Runway { x0: number; x1: number; z: number; y: number }
export type Approach = { leg: 0 | 1 | 2 }
const norm = (d: number) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d }
export function autoLand(a: Air, s: AirSpec, r: Runway, ap: Approach): { inp: AirIn; ap: Approach; done: boolean; text: string } {
  const vApp = s.rot * 1.18
  if (a.ground) return { inp: { auto: true, up: false, down: true, turn: clamp(norm(-Math.PI / 2 + clamp((a.z - r.z) * 0.02, -0.3, 0.3) - a.h) * 3, -1, 1), pull: 0 }, ap, done: a.v < 1, text: 'Ausrollen' }
  let leg = ap.leg
  const FIX = r.x1 + 1500, alt = a.y - r.y
  if (leg === 0 && Math.hypot(a.x - (FIX + 500), a.z - r.z) < 320) leg = 1
  // Ziel je Abschnitt: erst weit vor die Bahn, dann auf die verlängerte Mittellinie
  const tx = leg === 0 ? FIX + 500 : Math.max(r.x0, a.x - 330), tz = r.z
  const want = Math.atan2(tx - a.x, tz - a.z), dh = norm(want - a.h)
  const dist = a.x - (r.x1 - 40)
  const path = leg === 0 ? Math.max(150, r.y) : clamp(dist * 0.075, 0, 150)
  if (leg === 1 && dist < -260) leg = 0 // verpasst: durchstarten
  const flare = leg === 1 && alt < 7
  const vyWant = flare ? -1.1 : clamp((path - alt) * 0.35, -9, 12), vy = climbOf(a)
  const speed = leg === 0 ? s.max * 0.62 : vApp
  return { inp: { auto: true, up: a.v < speed && !flare, down: a.v > speed + 3 || flare, turn: clamp(dh * 2.4, -1, 1) * (flare ? 0.4 : 1), pull: clamp((Math.asin(clamp(vyWant / Math.max(a.v, 20), -0.5, 0.5)) + (vyWant - vy) * 0.02) / s.climb, -0.6, 1) }, ap: { leg }, done: false, text: leg === 0 ? 'Anflug: zum Anflugpunkt' : flare ? 'Aufsetzen' : 'Landeanflug auf die Bahn' }
}

/** Raumschiff: schwebt, beschleunigt träge, neigt sich in Kurven; prallt an Planeten ab statt hindurchzufliegen. */
export interface Hover { vx: number; vy: number; vz: number; yaw: number; pitch: number; roll: number }
export const newHover = (): Hover => ({ vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0 })
export interface HoverIn { fwd: number; turn: number; lift: number }
export function stepHover(p: { x: number; y: number; z: number; h: number }, s: Hover, inp: HoverIn, dt: number, o: { speed: number; climb: number; ceil: number; ground: (x: number, z: number, y: number) => number; roof: (x: number, z: number) => number; bodies: ReadonlyArray<{ x: number; y: number; z: number; r: number }> }): { p: { x: number; y: number; z: number; h: number }; s: Hover; bump: number } {
  const k = (r: number) => Math.min(1, r * dt)
  const yaw = s.yaw + (inp.turn * 1.5 - s.yaw) * k(4), h = p.h + yaw * dt
  const g = o.ground(p.x, p.z, p.y), low = p.y < g + 0.3 && inp.lift <= 0
  const sp = (inp.fwd > 0 ? inp.fwd : inp.fwd * 0.4) * o.speed * (low ? 0 : 1), rate = Math.abs(sp) > 0.1 ? 1.1 : 1.8
  let vx = s.vx + (Math.sin(h) * sp - s.vx) * k(rate), vz = s.vz + (Math.cos(h) * sp - s.vz) * k(rate), vy = s.vy + (inp.lift * o.climb - s.vy) * k(2.2)
  let x = p.x + vx * dt, y = Math.min(o.ceil, p.y + vy * dt), z = p.z + vz * dt, bump = 0
  const inside = (px: number, pz: number) => { const r = o.roof(px, pz); return r > 0.5 && y < r - 0.3 }
  if (inside(x, z) && !inside(p.x, p.z)) { bump = Math.hypot(vx, vz); x = p.x; z = p.z; vx *= -0.2; vz *= -0.2 }
  for (const b of o.bodies) {
    const dx = x - b.x, dy = y - b.y, dz = z - b.z, d = Math.hypot(dx, dy, dz)
    if (d >= b.r || d < 1e-6) continue
    const nx = dx / d, ny = dy / d, nz = dz / d, vn = vx * nx + vy * ny + vz * nz
    x = b.x + nx * b.r; y = b.y + ny * b.r; z = b.z + nz * b.r
    if (vn < 0) { bump = Math.max(bump, -vn); const e = 1.15; vx -= vn * nx * e; vy -= vn * ny * e; vz -= vn * nz * e }
  }
  const g1 = o.ground(x, z, y)
  if (y <= g1) { y = g1; if (vy < -14) bump = Math.max(bump, -vy); vy = Math.max(0, vy); vx *= 1 - k(5); vz *= 1 - k(5) }
  const fw = vx * Math.sin(h) + vz * Math.cos(h)
  return { p: { x, y, z, h }, s: { vx, vy, vz, yaw, pitch: s.pitch + ((vy / Math.max(40, o.climb)) * 0.25 - (fw / o.speed) * 0.12 - s.pitch) * k(3), roll: s.roll + (yaw * 0.38 * Math.min(1, Math.abs(fw) / 40) - s.roll) * k(4) }, bump }
}
