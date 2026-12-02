import { MOUNTAINS, hillH } from './mountains'
import { MTB_TRAIL, PISTE_W, SKI_PISTE, TRAIL_W, distLine } from './skislope'

/** Skigebiet am westlichen Berg: Talstation am Fuß, Bergstation oben, dazwischen die Seilbahn mit zwei Gondeln; Skipiste (weiß) und Mountainbike-Trail (braun) führen talwärts. */
export const SKI = {
  mt: MOUNTAINS[0],
  tal: { x: -800, z: 1250 },
  berg: { x: -515, z: 1250 },
  /** Fahrzeit einer Gondel (s), Wartezeit an der Station (s), Höhe des Seils über dem Boden */
  ride: 36, wait: 8, cableH: 15,
}
export type SkiStation = 'tal' | 'berg'
export const stationPos = (s: SkiStation) => (s === 'tal' ? SKI.tal : SKI.berg)

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Punkt auf der Seilbahn (s = 0 Tal … 1 Berg) samt Höhe (folgt dem Gelände). */
export function cablePoint(s: number): { x: number; y: number; z: number } {
  const x = lerp(SKI.tal.x, SKI.berg.x, s), z = lerp(SKI.tal.z, SKI.berg.z, s)
  return { x, z, y: hillH(x, z) + SKI.cableH }
}
/** Pylonen entlang der Seilbahn (s-Werte, ohne die Stationen) */
export const PYLONS: number[] = [0.2, 0.4, 0.6, 0.8]

export interface Cabin { s: number; docked: SkiStation | null }
/** Zustand der beiden Gondeln zur Zeit t (ms); sie fahren gegengleich und warten abwechselnd in den Stationen. Gleich für alle Spieler. */
export function cabinState(tMs: number, k: 0 | 1): Cabin {
  const { ride: D, wait: W } = SKI, P = 2 * (D + W)
  const ph = ((((tMs / 1000) + (k ? P / 2 : 0)) % P) + P) % P
  const ease = (u: number) => u * u * (3 - 2 * u)
  if (ph < W) return { s: 0, docked: 'tal' }
  if (ph < W + D) return { s: ease((ph - W) / D), docked: null }
  if (ph < 2 * W + D) return { s: 1, docked: 'berg' }
  return { s: 1 - ease((ph - 2 * W - D) / D), docked: null }
}
/** Gondel, die gerade in der Station steht (oder null) und Sekunden bis zur nächsten. */
export function dockedCabin(tMs: number, st: SkiStation): { k: 0 | 1 } | { wait: number } {
  for (const k of [0, 1] as const) if (cabinState(tMs, k).docked === st) return { k }
  for (let dt = 250; dt < 100000; dt += 250) for (const k of [0, 1] as const) if (cabinState(tMs + dt, k).docked === st) return { wait: Math.ceil(dt / 1000) }
  return { wait: SKI.wait }
}

export { MTB_TRAIL, PISTE_W, SKI_PISTE, TRAIL_W }
/** Was liegt hier am Boden? 'snow' = Skipiste, 'trail' = Mountainbike-Trail */
export function groundKind(x: number, z: number): 'snow' | 'trail' | null {
  if (x > -500 || x < -830 || z < 1100 || z > 1400) return null
  if (distLine(x, z, SKI_PISTE) < PISTE_W) return 'snow'
  if (distLine(x, z, MTB_TRAIL) < TRAIL_W) return 'trail'
  return null
}

export type SkiSpotKind = 'gondola' | 'ski' | 'mtb'
export interface SkiSpot { kind: SkiSpotKind; label: string; station: SkiStation; x: number; z: number }
/** Bedienstellen (Seilbahn, Ski leihen, Mountainbike leihen) an Tal- und Bergstation */
export function skiSpots(): SkiSpot[] {
  const out: SkiSpot[] = []
  for (const st of ['tal', 'berg'] as const) {
    const p = stationPos(st)
    out.push({ kind: 'gondola', label: 'Seilbahn fahren', station: st, x: p.x, z: p.z })
    out.push({ kind: 'ski', label: 'Ski leihen', station: st, x: p.x, z: p.z + 10 })
    out.push({ kind: 'mtb', label: 'Mountainbike leihen', station: st, x: p.x, z: p.z - 10 })
  }
  return out
}
export function skiSpotNear(x: number, z: number, y: number): SkiSpot | null {
  if (x > -480 || x < -830 || z < 1180 || z > 1320) return null
  let best: SkiSpot | null = null, bd = 4.6
  for (const s of skiSpots()) { if (Math.abs(y - hillH(s.x, s.z)) > 4) continue; const d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = s } }
  return best
}
/** Höhe des Gondelbodens (Fußhöhe der Fahrgäste) bei Seilposition s */
export const cabinFloorY = (s: number): number => cablePoint(s).y - 1.75

/** Freifläche fürs Skigebiet (keine Bäume): Pisten, Trail, Stationen und Seilbahn-Schneise */
export function skiClear(x: number, z: number): boolean {
  if (x > -495 || x < -830 || z < 1090 || z > 1410) return false
  if (distLine(x, z, SKI_PISTE) < PISTE_W + 5 || distLine(x, z, MTB_TRAIL) < TRAIL_W + 5) return true
  if (Math.abs(z - SKI.tal.z) < 8) return true
  for (const st of [SKI.tal, SKI.berg]) if (Math.hypot(x - st.x, z - st.z) < 22) return true
  return false
}
