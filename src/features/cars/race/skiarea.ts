import { MOUNTAINS, hillH } from './mountains'
import { AREA_CFG, AREA_PISTE, AREA_TRAIL, MTB_TRAIL, PISTE_W, SKI_PISTE, TRAIL_W, distLine, type Pt } from './skislope'

/**
 * Skigebiete: jeder der drei Berge hat Talstation, Bergstation, eine umlaufende Gondelbahn (Kabinen hängen in einer Seilschleife und fahren
 * ununterbrochen: hoch auf der einen, hinunter auf der anderen Seite, in den Stationen um die Umlenkscheibe herum), eine Skipiste (weiß) und einen Mountainbike-Trail (braun).
 */
export interface SkiAreaDef { i: number; tal: { x: number; z: number }; berg: { x: number; z: number }; piste: Pt[]; trail: Pt[] }
const TAL_R = 320, BERG_R = 35
export const AREAS: SkiAreaDef[] = AREA_CFG.map((c, i) => {
  const dir = c.mirror ? 1 : -1
  return { i, tal: { x: c.cx + dir * TAL_R, z: c.cz }, berg: { x: c.cx + dir * BERG_R, z: c.cz }, piste: AREA_PISTE[i], trail: AREA_TRAIL[i] }
})
/** Gebiet 0 (westlicher Berg) – Kurzform wie früher */
export const SKI = {
  mt: MOUNTAINS[0],
  tal: AREAS[0].tal,
  berg: AREAS[0].berg,
  /** Höhe des Seils über dem Boden (Streckenmitte), Seitenabstand der beiden Seilstränge (Radius der Umlenkscheibe) */
  cableH: 15, loopR: 4.5,
  /** Fahrzeit (s) einer Kabine von einer Station zur anderen, Umlaufzeit um die Station (Ein-/Ausstieg), Kabinen pro Bahn */
  ride: 44, turn: 14, cabins: 7,
}
export type SkiStation = 'tal' | 'berg'
export const stationPos = (s: SkiStation, a = 0) => (s === 'tal' ? AREAS[a].tal : AREAS[a].berg)

const sm = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Länge der Bahn und Achse (Einheitsvektor Tal→Berg) und Seitenvektor */
export function axisOf(a = 0): { L: number; ex: number; ez: number; nx: number; nz: number } {
  const A = AREAS[a], dx = A.berg.x - A.tal.x, dz = A.berg.z - A.tal.z, L = Math.hypot(dx, dz)
  return { L, ex: dx / L, ez: dz / L, nx: -dz / L, nz: dx / L }
}
/** Umlaufzeit der Seilschleife (s) */
export const LOOP_T = 2 * (SKI.ride + SKI.turn)

export interface Cabin { s: number; docked: SkiStation | null; x: number; y: number; z: number; h: number }
/** Seilhöhe über dem Boden: in der Station liegt der Kabinenboden genau auf Bahnsteighöhe (man läuft hinein), nach ~45 m auf Reisehöhe */
const cableLift = (distStation: number) => lerp(2.25, SKI.cableH, sm(Math.min(1, distStation / 45)))

/** Punkt der Seilschleife zur Zeit τ (s im Umlauf): Position, Höhe, Fahrtrichtung, Station, in der die Kabine gerade um die Scheibe läuft */
export function loopAt(tau: number, a = 0): Cabin {
  const A = AREAS[a], { L, ex, ez, nx, nz } = axisOf(a), R = SKI.loopR, T = SKI.turn, D = SKI.ride
  const t = ((tau % LOOP_T) + LOOP_T) % LOOP_T
  let x: number, z: number, docked: SkiStation | null = null, s: number, hx: number, hz: number
  if (t < T) { // Tal: Halbkreis von der Abfahrtsseite (−n) zur Auffahrtsseite (+n), hinten herum
    const f = t / T, ph = Math.PI * f
    x = A.tal.x - nx * R * Math.cos(ph) - ex * R * Math.sin(ph); z = A.tal.z - nz * R * Math.cos(ph) - ez * R * Math.sin(ph)
    hx = nx * Math.sin(ph) - ex * Math.cos(ph); hz = nz * Math.sin(ph) - ez * Math.cos(ph); docked = 'tal'; s = 0
  } else if (t < T + D) { // bergauf (+n)
    const u = (t - T) / D; s = u
    x = A.tal.x + ex * L * u + nx * R; z = A.tal.z + ez * L * u + nz * R; hx = ex; hz = ez
  } else if (t < 2 * T + D) { // Berg: Halbkreis von +n nach −n, vorn herum
    const f = (t - T - D) / T, ph = Math.PI * f
    x = A.berg.x + nx * R * Math.cos(ph) + ex * R * Math.sin(ph); z = A.berg.z + nz * R * Math.cos(ph) + ez * R * Math.sin(ph)
    hx = -nx * Math.sin(ph) + ex * Math.cos(ph); hz = -nz * Math.sin(ph) + ez * Math.cos(ph); docked = 'berg'; s = 1
  } else { // bergab (−n)
    const u = (t - 2 * T - D) / D; s = 1 - u
    x = A.tal.x + ex * L * s - nx * R; z = A.tal.z + ez * L * s - nz * R; hx = -ex; hz = -ez
  }
  const dSt = docked ? 0 : Math.min(Math.hypot(x - A.tal.x, z - A.tal.z), Math.hypot(x - A.berg.x, z - A.berg.z))
  return { s, docked, x, z, y: hillH(x, z) + cableLift(docked ? 0 : dSt), h: Math.atan2(hx, hz) }
}
/** Zustand der Kabine k zur Zeit t (ms); gleichmäßig auf der Schleife verteilt, für alle Spieler gleich. */
export function cabinState(tMs: number, k: number, a = 0): Cabin {
  return loopAt(tMs / 1000 + (k * LOOP_T) / SKI.cabins, a)
}
/** Kabine, die gerade in der Station um die Scheibe läuft (oder null) und Sekunden bis zur nächsten. */
export function dockedCabin(tMs: number, st: SkiStation, a = 0): { k: number } | { wait: number } {
  for (let k = 0; k < SKI.cabins; k++) if (cabinState(tMs, k, a).docked === st) return { k }
  for (let dt = 250; dt < 100000; dt += 250) for (let k = 0; k < SKI.cabins; k++) if (cabinState(tMs + dt, k, a).docked === st) return { wait: Math.ceil(dt / 1000) }
  return { wait: SKI.turn }
}
/** Sitzplätze der Gondel: zwei Bänke, je drei nebeneinander, Blick zur Mitte. u = quer, v = längs (Fahrtrichtung) */
export const CABIN_SEATS: ReadonlyArray<readonly [number, number]> = [[-0.62, -1.12], [0, -1.12], [0.62, -1.12], [-0.62, 1.12], [0, 1.12], [0.62, 1.12]]
/** Sitzhöhe über dem Kabinenboden */
export const SEAT_Y = 0.5
/** Platz in der Welt; mehr als sechs Leute stehen in der Mitte */
export function cabinSeat(c: { x: number; z: number; h: number }, i: number): { x: number; z: number; h: number; sit: boolean } {
  const s = CABIN_SEATS[i], [u, v] = s ?? [((i % 3) - 1) * 0.55, i % 2 ? 0.22 : -0.22]
  return { x: c.x + Math.cos(c.h) * u + Math.sin(c.h) * v, z: c.z - Math.sin(c.h) * u + Math.cos(c.h) * v, h: c.h + (v > 0 ? Math.PI : 0), sit: !!s }
}
/** Freier Platz: der erste, auf dem niemand sitzt. Sitzen zwei auf demselben, rückt der mit der größeren Kennung weiter. */
export function pickSeat(mine: number | null, me: string, others: ReadonlyArray<{ id: string; seat: number }>): number {
  if (mine !== null && !others.some((o) => o.seat === mine && o.id < me)) return mine
  for (let i = 0; i < 24; i++) if (!others.some((o) => o.seat === i)) return i
  return 0
}
/** Gondel, in der jemand steckt (für die Sitzhaltung der Mitspieler) */
export function cabinAt(x: number, z: number, y: number, tMs: number): { k: number; area: number; seat: number } | null {
  if (z < 780) return null
  for (const A of AREAS) for (let k = 0; k < SKI.cabins; k++) { const c = cabinState(tMs, k, A.i); if (Math.hypot(c.x - x, c.z - z) < 1.75 && Math.abs(cabinFloorY(c) - y) < 1.4) return { k, area: A.i, seat: seatAt(c, x, z) } }
  return null
}
/** Auf welchem Platz ist jemand, der sich an (x, z) meldet? */
export function seatAt(c: Cabin, x: number, z: number): number {
  let b = 0, bd = 9; for (let i = 0; i < 12; i++) { const s = cabinSeat(c, i), d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = i } } return b
}
/** Höhe des Kabinenbodens (Fußhöhe der Fahrgäste) – die Kabine hängt 1,75 m unter dem Seil */
export const cabinFloorY = (c: { y: number }): number => c.y - 1.75
/** Seil bei Bogenlänge s (0 Tal … 1 Berg) auf dem Auffahrt-Strang, für Pylonen */
export function cablePoint(s: number, a = 0): { x: number; y: number; z: number } {
  const A = AREAS[a], { L, ex, ez, nx, nz } = axisOf(a)
  const x = A.tal.x + ex * L * s + nx * SKI.loopR * 0, z = A.tal.z + ez * L * s + nz * SKI.loopR * 0
  return { x, z, y: hillH(x, z) + cableLift(Math.min(s, 1 - s) * L) }
}
/** Pylonen entlang der Seilbahn (s-Werte, ohne die Stationen) */
export const PYLONS: number[] = [0.2, 0.4, 0.6, 0.8]

export { MTB_TRAIL, PISTE_W, SKI_PISTE, TRAIL_W }
const inBox = (x: number, z: number, a: number, m = 0): boolean => { const c = AREA_CFG[a]; return Math.abs(x - c.cx) < 350 + m && Math.abs(z - c.cz) < 350 + m }
/** Was liegt hier am Boden? 'snow' = Skipiste, 'trail' = Mountainbike-Trail */
export function groundKind(x: number, z: number): 'snow' | 'trail' | null {
  for (let a = 0; a < AREAS.length; a++) {
    if (!inBox(x, z, a)) continue
    if (distLine(x, z, AREAS[a].piste) < PISTE_W) return 'snow'
    if (distLine(x, z, AREAS[a].trail) < TRAIL_W) return 'trail'
  }
  return null
}

export type SkiSpotKind = 'gondola' | 'ski' | 'mtb'
export interface SkiSpot { kind: SkiSpotKind; label: string; station: SkiStation; x: number; z: number; area: number }
/** Bedienstellen (Seilbahn, Ski anziehen, Mountainbike leihen) an Tal- und Bergstation jedes Gebiets */
export function skiSpots(): SkiSpot[] {
  const out: SkiSpot[] = []
  for (const A of AREAS) for (const st of ['tal', 'berg'] as const) {
    const p = stationPos(st, A.i), { nx, nz } = axisOf(A.i)
    out.push({ kind: 'gondola', label: 'Seilbahn fahren', station: st, x: p.x, z: p.z, area: A.i })
    out.push({ kind: 'ski', label: 'Ski anziehen', station: st, x: p.x + nx * 17, z: p.z + nz * 17, area: A.i })
    out.push({ kind: 'mtb', label: 'Mountainbike leihen', station: st, x: p.x - nx * 17, z: p.z - nz * 17, area: A.i })
  }
  return out
}
const SPOTS = skiSpots()
export function skiSpotNear(x: number, z: number, y: number): SkiSpot | null {
  if (!AREAS.some((A) => inBox(x, z, A.i))) return null
  let best: SkiSpot | null = null, bd = 4.6
  for (const s of SPOTS) { if (Math.abs(y - hillH(s.x, s.z)) > 4) continue; const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s } }
  return best
}

/** Freifläche fürs Skigebiet (keine Bäume): Pisten, Trails, Stationen und Seilbahn-Schneise */
export function skiClear(x: number, z: number): boolean {
  for (const A of AREAS) {
    if (!inBox(x, z, A.i, 20)) continue
    if (distLine(x, z, A.piste) < PISTE_W + 5 || distLine(x, z, A.trail) < TRAIL_W + 5) return true
    const { L, ex, ez } = axisOf(A.i), px = x - A.tal.x, pz = z - A.tal.z, al = px * ex + pz * ez
    if (al > -30 && al < L + 30 && Math.abs(-px * ez + pz * ex) < 14) return true
    for (const st of [A.tal, A.berg]) if (Math.hypot(x - st.x, z - st.z) < 34) return true
  }
  return false
}

// ───────── Hitbox der Gondelstationen ─────────
/** Offene Station (lokal, +z zeigt zur Bahn; siehe stationModel): Bahnsteig x ±13, z −30…6, Oberkante +0,5. Die Kabinen laufen vorn durch das offene Tor ein und um die Seilscheibe herum.
 *  Fest sind Betriebsgebäude (hinten), Seitenwände (mit breiten Eingängen links und rechts) und der Antrieb in der Mitte. */
const ST_PLAT = { x0: -13, x1: 13, z0: -30, z1: 6 }
export const ST_WALLS: ReadonlyArray<{ x0: number; x1: number; z0: number; z1: number; h: number }> = [
  { x0: -12, x1: 12, z0: -30, z1: -15, h: 6 },
  ...[-1, 1].flatMap((s) => [{ x0: s * 12.3 - 0.25, x1: s * 12.3 + 0.25, z0: -15, z1: -12.5, h: 5 }, { x0: s * 12.3 - 0.25, x1: s * 12.3 + 0.25, z0: -7, z1: 5.5, h: 5 }]),
  { x0: -1.3, x1: 1.3, z0: -1.3, z1: 1.3, h: 5 },
]
const ST_TOP = 0.5
interface StInfo { px: number; pz: number; gy: number; ox: number; oz: number }
let stInfos: StInfo[] | null = null
function stationInfos(): StInfo[] {
  if (stInfos) return stInfos
  const out: StInfo[] = []
  for (const A of AREAS) {
    const { ex, ez } = axisOf(A.i)
    for (const st of ['tal', 'berg'] as const) { const p = stationPos(st, A.i); out.push({ px: p.x, pz: p.z, gy: hillH(p.x, p.z), ox: st === 'tal' ? ex : -ex, oz: st === 'tal' ? ez : -ez }) }
  }
  return (stInfos = out)
}
const stLocal = (s: StInfo, x: number, z: number) => ({ lx: (x - s.px) * s.oz - (z - s.pz) * s.ox, lz: (x - s.px) * s.ox + (z - s.pz) * s.oz })
/** Oberkante des Bahnsteigs (Weltkoordinaten), wenn man (Füße auf Höhe y) darauf steht oder höchstens ~1,2 m darunter ist; sonst −Infinity. */
export function stationTop(x: number, z: number, y: number): number {
  for (const s of stationInfos()) {
    if (Math.abs(x - s.px) > 40 || Math.abs(z - s.pz) > 40) continue
    const { lx, lz } = stLocal(s, x, z)
    if (lx >= ST_PLAT.x0 && lx <= ST_PLAT.x1 && lz >= ST_PLAT.z0 && lz <= ST_PLAT.z1 && y >= s.gy + ST_TOP - 1.2) return s.gy + ST_TOP
  }
  return -Infinity
}
/** Rückschub von Bahnsteig-Fundament (unterhalb der Platte) und Halle (darüber); y ≤ −90: Auto (immer fest). */
export function stationPush(x: number, z: number, y: number, r = 0.6): { nx: number; nz: number; depth: number } | null {
  for (const s of stationInfos()) {
    if (Math.abs(x - s.px) > 40 || Math.abs(z - s.pz) > 40) continue
    const top = s.gy + ST_TOP, car = y <= -90, { lx, lz } = stLocal(s, x, z)
    let best: { nx: number; nz: number; depth: number } | null = null
    const list = car || y < top - 1.2 ? [ST_PLAT] : ST_WALLS.filter((w) => y < top + w.h)
    for (const R of list) {
      const d = [lx - (R.x0 - r), R.x1 + r - lx, lz - (R.z0 - r), R.z1 + r - lz]
      if (d.some((v) => v <= 0)) continue
      let k = 0; for (let i = 1; i < 4; i++) if (d[i] < d[k]) k = i
      const nlx = k === 0 ? -1 : k === 1 ? 1 : 0, nlz = k === 2 ? -1 : k === 3 ? 1 : 0
      if (!best || d[k] > best.depth) best = { nx: nlx * s.oz + nlz * s.ox, nz: -nlx * s.ox + nlz * s.oz, depth: d[k] }
    }
    if (best) return best
  }
  return null
}
/** Kabine mit offener Tür, in die man gerade hineingelaufen ist (Füße auf dem Bahnsteig) */
export function cabinWalkIn(x: number, z: number, y: number, tMs: number): { k: number; area: number; st: SkiStation } | null {
  for (const A of AREAS) for (const st of ['tal', 'berg'] as const) {
    const p = stationPos(st, A.i); if (Math.hypot(x - p.x, z - p.z) > 9) continue
    for (let k = 0; k < SKI.cabins; k++) { const c = cabinState(tMs, k, A.i); if (c.docked !== st || Math.abs(cabinFloorY(c) - y) > 1) continue; const dx = x - c.x, dz = z - c.z, al = dx * Math.sin(c.h) + dz * Math.cos(c.h), la = dx * Math.cos(c.h) - dz * Math.sin(c.h); if (Math.abs(al) < 1.45 && Math.abs(la) < 1.05) return { k, area: A.i, st } }
  }
  return null
}
