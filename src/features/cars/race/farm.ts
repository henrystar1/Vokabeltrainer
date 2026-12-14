import { codeOff } from './customData'
/** Martinshof: Bauernhof im Außenbereich (östlich der Hauptstraße, vor dem rechten Berg). Daten + Kollision; das Aussehen steht in farmMesh.ts. */
export const FARM_NAME = 'Martinshof'
export interface FRect { x0: number; x1: number; z0: number; z1: number }
const rc = (cx: number, cz: number, w: number, d: number): FRect => ({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 })

export const FARM = {
  /** Mitte des Hofes */
  x: 170, z: 880,
  /** Gelände des Hofes (Gras/Hofplatz) */
  area: { x0: 96, x1: 330, z0: 800, z1: 950 } as FRect,
  /** Weide mit Zaun */
  pen: { x0: 124, x1: 204, z0: 868, z1: 928 } as FRect,
  /** Lücke im Zaun (Tor) an der Westseite: z-Bereich */
  gate: { z0: 892, z1: 902 },
  barn: rc(132, 832, 30, 18),
  house: rc(214, 836, 18, 12),
  silo: rc(104, 846, 8, 8),
  field: { x0: 224, x1: 322, z0: 858, z1: 940 } as FRect,
  /** Schild-Bogen an der Zufahrt */
  arch: { x: 100, z: 897 },
}

/** Feste Rechtecke: Gebäude und Zaun (mit Tor-Lücke). */
export const FARM_SOLIDS: ReadonlyArray<FRect> = (() => {
  const p = FARM.pen, g = FARM.gate, t = 0.3
  return [
    FARM.barn, FARM.house, FARM.silo,
    { x0: p.x0 - t, x1: p.x1 + t, z0: p.z0 - t, z1: p.z0 + t },
    { x0: p.x0 - t, x1: p.x1 + t, z0: p.z1 - t, z1: p.z1 + t },
    { x0: p.x1 - t, x1: p.x1 + t, z0: p.z0, z1: p.z1 },
    { x0: p.x0 - t, x1: p.x0 + t, z0: p.z0, z1: g.z0 },
    { x0: p.x0 - t, x1: p.x0 + t, z0: g.z1, z1: p.z1 },
  ]
})()

/** Liegt (x,z) auf dem Hofgelände (+ Rand m)? Wald, Bäume usw. halten sich fern. */
export function farmClear(x: number, z: number, m = 0): boolean {
  const a = FARM.area
  return x > a.x0 - m && x < a.x1 + m && z > a.z0 - m && z < a.z1 + m
}

/** Kollision zu Fuß/mit Fahrzeug: Richtung weg vom Rechteck und Eindringtiefe (Kreis r gegen die festen Rechtecke). */
export function farmPush(x: number, z: number, r = 0.6): { nx: number; nz: number; depth: number } | null {
  if (codeOff.farm) return null
  if (!farmClear(x, z, 4)) return null
  for (const o of FARM_SOLIDS) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z))
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz)
    if (d < r) {
      if (d > 1e-6) return { nx: dx / d, nz: dz / d, depth: r - d }
      // mitten im Rechteck: zum nächsten Rand hinaus
      const l = x - o.x0, rr = o.x1 - x, t = z - o.z0, b = o.z1 - z, m = Math.min(l, rr, t, b)
      return m === l ? { nx: -1, nz: 0, depth: m + r } : m === rr ? { nx: 1, nz: 0, depth: m + r } : m === t ? { nx: 0, nz: -1, depth: m + r } : { nx: 0, nz: 1, depth: m + r }
    }
  }
  return null
}

/** Parkplatz des Traktors */
export const TRACTOR_HOME = { x: 180, z: 820 }

export type AnimalKind = 'cow' | 'pig' | 'sheep' | 'chicken' | 'horse'
export interface Animal { kind: AnimalKind; cx: number; cz: number; ax: number; az: number; w: number; ph: number }
/** Tiere auf der Weide: jedes läuft auf einer eigenen langsamen Bahn (aus der Uhrzeit berechnet, daher bei allen Spielern gleich). */
export const ANIMALS: ReadonlyArray<Animal> = (() => {
  const p = FARM.pen, out: Animal[] = []
  const mid = (a: number, b: number, k: number, n: number) => a + ((k + 0.5) / n) * (b - a)
  const spec: Array<[AnimalKind, number, number]> = [['cow', 4, 0.22], ['pig', 3, 0.3], ['sheep', 5, 0.26], ['chicken', 6, 0.5], ['horse', 2, 0.35]]
  let i = 0
  for (const [kind, n, w] of spec) for (let k = 0; k < n; k++, i++) {
    const cx = mid(p.x0 + 12, p.x1 - 12, (k * 7 + i * 3) % n, n), cz = mid(p.z0 + 10, p.z1 - 10, (i * 5) % 11, 11)
    out.push({ kind, cx, cz, ax: 7 + (i % 3) * 2, az: 5 + (i % 4), w: w * (0.8 + (i % 5) * 0.08), ph: i * 1.7 })
  }
  return out
})()

/** Tier in Reichweite (zum Füttern, Melken …) mit Tätigkeit */
export function farmSpotNear(x: number, z: number, y: number, t: number): { label: string; kind: AnimalKind; verb: string } | null {
  if (y > 3 || x < FARM.pen.x0 - 20 || x > FARM.pen.x1 + 20 || z < FARM.pen.z0 - 20 || z > FARM.pen.z1 + 20) return null
  let best: { a: Animal; d: number } | null = null
  for (const a of ANIMALS) { const p = animalAt(a, t), d = Math.hypot(p.x - x, p.z - z); if (d < 4.5 && (!best || d < best.d)) best = { a, d } }
  if (!best) return null
  const V: Record<AnimalKind, [string, string]> = { cow: ['Kuh melken (G)', 'Du melkst die Kuh und trinkst frische Milch.'], pig: ['Schwein füttern (G)', 'Das Schwein frisst gierig – es grunzt zufrieden.'], sheep: ['Schaf streicheln (G)', 'Das Schaf blökt und lässt sich kraulen.'], chicken: ['Eier einsammeln (G)', 'Du sammelst frische Eier ein und isst eins roh.'], horse: ['Pferd reiten (G)', 'Du sitzt auf dem Pferd! W/S reiten, A/D lenken, G steigt ab.'] }
  return { label: V[best.a.kind][0], kind: best.a.kind, verb: V[best.a.kind][1] }
}

/** Ort eines Tieres zur Zeit t (s): Position und Blickrichtung. */
export function animalAt(a: Animal, t: number): { x: number; z: number; h: number } {
  const u = a.w * t + a.ph
  const x = a.cx + a.ax * Math.cos(u), z = a.cz + a.az * Math.sin(u * 1.6)
  const dx = -a.ax * Math.sin(u), dz = a.az * 1.6 * Math.cos(u * 1.6)
  return { x, z, h: Math.atan2(dx, dz) }
}
