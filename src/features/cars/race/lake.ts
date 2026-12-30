import { BAD, badDepth, inBath } from './freibad'
import { FLUSS_TIEF, flussUfer, imFluss, laufY } from './fluss'
import { JETSKIS } from './hafen'
import { aufPier, meerTiefe } from './meer'
import { inselH, inselLand } from './insel'
import { V_POOLS } from './villa'
import { T_POOL } from './bauwerk'

/** Der See im Südosten der Stadt: vier Häuserblöcke samt Innenstraßen sind Wasser; die Randstraßen (x = 360 / 720, z = -360 / -720) begrenzen das Gelände, das Ufer selbst ist unregelmäßig (lakeR). Reine Daten und Formeln (ohne three). */
export const LAKE = { x0: 372, x1: 708, z0: -708, z1: -372 }
export const LAKE_CX = (LAKE.x0 + LAKE.x1) / 2
export const LAKE_CZ = (LAKE.z0 + LAKE.z1) / 2
/** Der Hafenabschnitt des Meeres östlich der Stadt: Küste bei x = SEA.x0 (Kaimauer). Das Meer selbst ist nach Osten offen (coastX). */
export const SEA = { x0: 830, x1: 1500, z0: -700, z1: 700 }
/** Liegt der Punkt im Meer? m > 0 verkleinert das Rechteck (Abstand zur Küste), m < 0 vergrößert es. */
export const inSea = (x: number, z: number, m = 0): boolean => x > (Math.abs(z) <= SEA.z1 ? SEA.x0 : coastX(z) + BEACH) + m && !(x > 1900 && inselLand(x, z))
/** Küstenlinie: am Hafen gerade (Kaimauer), nördlich und südlich davon weicht sie als Bucht zurück und wird zum Sandstrand. Nach Osten ist das Meer offen. */
export function coastX(z: number): number {
  const a = Math.abs(z)
  if (a <= SEA.z1) return SEA.x0
  // im Norden bleibt die Küste vor der Hafenstadt gerade, erst dahinter weicht sie zurück
  const w = z > 0 ? Math.max(0, Math.min(1, (965 - z) / 90)) : 0, b = a - Math.min(a - SEA.z1, 150) * w * w * (3 - 2 * w), t = Math.min(1, (b - SEA.z1) / 900)
  return SEA.x0 + 640 * t * t * (3 - 2 * t) + Math.sin(z / 83) * 14 * Math.min(1, (b - SEA.z1) / 120)
}
/** Breite des Strandes bis zur Wasserlinie (das Gelände fällt mit 6 % ab) */
const BEACH = 15

/** Wasserhöhe über dem Boden (Spielfigur schwimmt knapp darunter) */
export const WATER_Y = -0.22
/** Meeresspiegel (die Kaimauer ragt darüber hinaus) */
export const SEA_Y = -0.9
export const waterLevel = (x: number, z: number): number => (inSea(x, z) ? SEA_Y : imFluss(x, z) ? laufY(x, z) : inBath(x, z) ? BAD.water : WATER_Y)

/** Grund unter dem Wasser (Höhe): Becken genau, See und Meer fallen vom Ufer her ab */
export function waterBed(x: number, z: number): number {
  const b = badDepth(x, z); if (b > 0) return -b
  if (inSea(x, z)) return Math.max(x > 1800 && x < 2300 ? inselH(x, z) - SEA_Y : -999, -meerTiefe(x - (Math.abs(z) <= SEA.z1 ? SEA.x0 : coastX(z) + BEACH), x, z, Math.abs(z) > SEA.z1))
  if (imFluss(x, z)) return -FLUSS_TIEF
  const dx = x - LAKE_CX, dz = z - LAKE_CZ, q = lakeR(Math.atan2(dz, dx)) - Math.hypot(dx, dz)
  return q < -20 ? -1.6 : -(q < 1.6 ? 0.3 : q < 7 ? 0.3 + (q - 1.6) * 0.222 : q < 20 ? 1.5 + (q - 7) * 0.115 : 3)
}

/** Größter Seeradius (halbe Breite des Seegeländes) */
export const LAKE_R = (LAKE.x1 - LAKE.x0) / 2
/** Uferlinie: natürliche, unregelmäßige Form mit Buchten und Landzungen – Abstand des Ufers von der Seemitte in Richtung a */
export const lakeR = (a: number): number => LAKE_R * Math.min(1, 0.875 + 0.075 * Math.sin(2 * a + 0.6) + 0.06 * Math.sin(3 * a - 1.1) + 0.035 * Math.sin(5 * a + 2.2) + 0.018 * Math.sin(9 * a))

/** Liegt der Punkt im Seegelände (altes Rechteck: dort gibt es weder Häuser noch Straßen)? m > 0 verkleinert, m < 0 vergrößert. */
export const inLakeArea = (x: number, z: number, m = 0): boolean => x > LAKE.x0 + m && x < LAKE.x1 - m && z > LAKE.z0 + m && z < LAKE.z1 - m

/** Liegt der Punkt im Wasser? m > 0 hält Abstand zum Ufer, m < 0 zählt den Uferstreifen mit. */
export const inLake = (x: number, z: number, m = 0): boolean => { const dx = x - LAKE_CX, dz = z - LAKE_CZ, d = Math.hypot(dx, dz); return d < LAKE_R - m && d < lakeR(Math.atan2(dz, dx)) - m }

/** Zieht einen Punkt auf Wasser zurück ans Ufer (Boote bleiben im See). Liefert die Normale der Wand, wenn korrigiert wurde. */
export function lakeClamp(x: number, z: number, m = 2.2): { x: number; z: number; nx: number; nz: number } | null {
  const dx = x - LAKE_CX, dz = z - LAKE_CZ, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), r = lakeR(a) - m
  if (d <= r) return null
  const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0
  return { x: LAKE_CX + ux * r, z: LAKE_CZ + uz * r, nx: -ux, nz: -uz }
}

/** Einfahrt der Häfen: Stege ragen vom Ufer ins Wasser. `side` = Ufer, `t` = Lage entlang des Ufers (Weltkoordinate), `len` = Stegläge. */
export type Dock = { id: 'police' | 'swat' | 'army' | 'rescue' | 'marina'; name: string; side: 'W' | 'N' | 'S' | 'E'; t: number; len: number; color: number }
export const DOCKS: ReadonlyArray<Dock> = [
  { id: 'police', name: 'Polizeihafen', side: 'W', t: -450, len: 30, color: 0x1e3a8a },
  { id: 'swat', name: 'SWAT-Hafen', side: 'W', t: -630, len: 30, color: 0x1f2937 },
  { id: 'army', name: 'Armeehafen', side: 'S', t: 450, len: 34, color: 0x4d5d3a },
  { id: 'rescue', name: 'Seewache', side: 'N', t: 540, len: 28, color: 0xdc2626 },
  { id: 'marina', name: 'Bootsverleih', side: 'E', t: -470, len: 36, color: 0x0ea5e9 },
]

/** Wurzel des Stegs am Ufer und Richtung ins Wasser (Einheitsvektor). */
export function dockRoot(d: Dock): { x: number; z: number; dx: number; dz: number } {
  // Die Wurzel liegt am Ufer: von außen auf der Linie t zum See laufen, bis das Wasser beginnt
  const [dx, dz] = d.side === 'W' ? [1, 0] : d.side === 'E' ? [-1, 0] : d.side === 'N' ? [0, -1] : [0, 1]
  const x0 = dx !== 0 ? LAKE_CX - dx * (LAKE_R + 1) : d.t, z0 = dz !== 0 ? LAKE_CZ - dz * (LAKE_R + 1) : d.t
  let s = 0
  while (s < LAKE_R && !inLake(x0 + dx * s, z0 + dz * s)) s += 0.5
  return { x: x0 + dx * s, z: z0 + dz * s, dx, dz }
}

export type BoatKind = 'boat' | 'policeboat' | 'swatboat' | 'armyboat' | 'rescueboat' | 'jetski'
export const BOAT_KINDS: ReadonlyArray<string> = ['boat', 'policeboat', 'swatboat', 'armyboat', 'rescueboat', 'jetski']
export const isBoat = (kind: string): boolean => BOAT_KINDS.includes(kind)

/** Liegeplätze der Boote an den Stegen: je Steg zwei (links/rechts vom Steg), Bug zeigt ins offene Wasser. */
export function boatSlots(): Array<{ kind: BoatKind; x: number; z: number; h: number; color: string; dock: Dock['id'] }> {
  const out: Array<{ kind: BoatKind; x: number; z: number; h: number; color: string; dock: Dock['id'] }> = []
  const kindOf: Record<Dock['id'], BoatKind> = { police: 'policeboat', swat: 'swatboat', army: 'armyboat', rescue: 'rescueboat', marina: 'boat' }
  const colors: Record<Dock['id'], string> = { police: '#1e3a8a', swat: '#1f2937', army: '#4d5d3a', rescue: '#dc2626', marina: '#f8fafc' }
  for (const d of DOCKS) {
    const r = dockRoot(d)
    // Heading: Fahrtrichtung dx = sin h, dz = cos h; Bug zeigt vom Ufer weg
    const h = Math.atan2(r.dx, r.dz)
    const px = -r.dz, pz = r.dx // quer zum Steg
    const n = d.id === 'marina' ? 3 : 2
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1, along = d.len - 7 - Math.floor(i / 2) * 9
      out.push({ kind: kindOf[d.id], x: r.x + r.dx * along + px * side * 3.6, z: r.z + r.dz * along + pz * side * 3.6, h, color: colors[d.id], dock: d.id })
    }
  }
  return out
}

/** Boote am Kai des Containerhafens (für Fahrten aufs offene Meer) */
export const SEA_BOATS: ReadonlyArray<{ kind: BoatKind; x: number; z: number; h: number; color: string }> = [
  { kind: 'armyboat', x: 846, z: -698, h: Math.PI / 2, color: '#4d5d3a' }, { kind: 'armyboat', x: 862, z: -698, h: Math.PI / 2, color: '#4d5d3a' },
  { kind: 'boat', x: SEA.x0 + 5, z: 215, h: 0, color: '#f8fafc' }, { kind: 'boat', x: SEA.x0 + 5, z: -215, h: Math.PI, color: '#0f766e' },
  ...JETSKIS.map((q) => ({ ...q, kind: 'jetski' as const })),
  // Stadthafen am Nordfluss und Anleger am Süd- und Westfluss
  { kind: 'boat', x: 676, z: 526, h: -Math.PI / 2, color: '#e11d48' }, { kind: 'boat', x: 676, z: 554, h: -Math.PI / 2, color: '#f8fafc' }, { kind: 'boat', x: -60, z: -534.4, h: Math.PI / 2, color: '#0ea5e9' }, { kind: 'boat', x: -534.4, z: 60, h: 0, color: '#f59e0b' },
]
/** Boot im Meer: bleibt vor der Kaimauer bzw. dem Strand */
export function seaClamp(x: number, z: number, m = 2.5): { x: number; z: number } | null {
  const c = (Math.abs(z) <= SEA.z1 ? SEA.x0 : coastX(z) + BEACH + 6) + m
  return x < c ? { x: c, z } : null
}

/** Feste Teile an den Stegen: Hafengebäude und Rettungsturm (Weltrechtecke) */
export function dockSolids(): Array<{ x0: number; x1: number; z0: number; z1: number }> {
  return (dockSolidCache ??= DOCKS.flatMap((d) => {
    const r = dockRoot(d)
    // lokal: +z = ins Wasser, +x = rechts vom Steg (wie in lakeMesh.ts)
    const rect = (lx: number, lz: number, w: number, l: number) => {
      const x = r.x + r.dx * lz + r.dz * lx, z = r.z + r.dz * lz - r.dx * lx, hx = r.dx !== 0 ? l / 2 : w / 2, hz = r.dx !== 0 ? w / 2 : l / 2
      return { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz }
    }
    const hut = rect(-4.2, 3.6, d.id === 'rescue' ? 5 : 5.4, 5)
    return d.id === 'rescue' ? [hut, rect(5.2, 2.8, 2, 2)] : [hut]
  }))
}
let dockSolidCache: Array<{ x0: number; x1: number; z0: number; z1: number }> | null = null
/** Rückschub an den Hafengebäuden (zu Fuß) */
export function dockPush(x: number, z: number, y: number): { nx: number; nz: number; depth: number } | null {
  if (y > 4 || !inLakeArea(x, z, -14)) return null
  for (const q of dockSolids()) {
    const d = [x - q.x0, q.x1 - x, z - q.z0, q.z1 - z], m = Math.min(...d)
    if (m > 0) return m === d[0] ? { nx: -1, nz: 0, depth: m } : m === d[1] ? { nx: 1, nz: 0, depth: m } : m === d[2] ? { nx: 0, nz: -1, depth: m } : { nx: 0, nz: 1, depth: m }
  }
  return null
}

/** Ausdauer beim Schwimmen (Sekunden), danach ertrinkt man. */
export const SWIM_SECONDS = 35

/** Breite des Stegs und der Plattform am Ufer (Meter) */
export const PIER_W = 5
export const PLATFORM = 14

/** Rechteck eines Stegs (Steg + Plattform am Ufer) in Weltkoordinaten */
export function dockRects(d: Dock): Array<{ x0: number; x1: number; z0: number; z1: number }> {
  const r = dockRoot(d)
  const box = (a: number, b: number, hw: number) => {
    // a..b = Strecke ab Ufer in Stegrichtung, hw = halbe Breite quer
    const xa = r.x + r.dx * a, xb = r.x + r.dx * b, za = r.z + r.dz * a, zb = r.z + r.dz * b
    return r.dx !== 0
      ? { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: r.z - hw, z1: r.z + hw }
      : { x0: r.x - hw, x1: r.x + hw, z0: Math.min(za, zb), z1: Math.max(za, zb) }
  }
  return [box(-1, d.len, PIER_W / 2), box(-1, PLATFORM, PLATFORM / 2)]
}

/** Steht der Punkt auf einem Steg (dann trägt der Boden, kein Schwimmen, Autos sinken nicht)? */
export function onPier(x: number, z: number): boolean {
  for (const d of DOCKS) for (const q of dockRects(d)) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) return true
  return false
}

/** Pools der Villen (Weltrechtecke), vom Haus-Modul gepflegt */
let pools: Array<{ x0: number; x1: number; z0: number; z1: number }> = []
export const setPools = (list: Array<{ x0: number; x1: number; z0: number; z1: number }>): void => { pools = list }
export const inPool = (x: number, z: number): boolean => inBath(x, z) || (x > T_POOL.x0 && x < T_POOL.x1 && z > T_POOL.z0 && z < T_POOL.z1) || (x < -1040 && V_POOLS.some((p) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)) || pools.some((p) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)
/** Schwimmt man hier? (im See, im Meer, nicht auf einem Steg, oder im Pool) */
export const inWater = (x: number, z: number): boolean => (!frozen && inLake(x, z) && !onPier(x, z)) || (inSea(x, z) && !aufPier(x, z)) || imFluss(x, z) || inPool(x, z)

/** Zugefrorener See: bei Schnee (Schneedecke) trägt das Eis – kein Schwimmen, kein Versinken, dafür glatt. Alle Spieler rechnen das aus der gemeinsamen Wetteruhr. */
let frozen = false
export const isLakeFrozen = (): boolean => frozen
export const setLakeFrozen = (f: boolean): void => { frozen = f }
/** Mit Trägheit: gefriert ab Schneedecke 0,3, taut erst unter 0,15 wieder auf */
export const lakeFrozenFor = (cover: number, was: boolean): boolean => (was ? cover > 0.15 : cover > 0.3)
/** Steht man auf dem Eis (See zugefroren, nicht auf einem Steg)? */
export const onIce = (x: number, z: number): boolean => frozen && inLake(x, z) && !onPier(x, z)
/** Rutschen auf Eis: die tatsächliche Bewegung folgt der gewünschten nur langsam (wenig Haftung). `st` merkt sich die Rutschgeschwindigkeit. */
export function iceSlide(prev: { x: number; z: number }, next: { x: number; z: number }, st: { vx: number; vz: number }, dt: number): { x: number; z: number } {
  if (dt <= 0) return next
  const dvx = (next.x - prev.x) / dt, dvz = (next.z - prev.z) / dt
  if (!onIce(prev.x, prev.z)) { st.vx = dvx; st.vz = dvz; return next }
  const k = 1 - Math.exp(-0.9 * dt)
  st.vx += (dvx - st.vx) * k; st.vz += (dvz - st.vz) * k
  return { x: prev.x + st.vx * dt, z: prev.z + st.vz * dt }
}

/** Wo die Seewache Gerettete an Land setzt (Steg der Seewache, Plattform) */
export function rescueLanding(): { x: number; z: number } {
  const d = DOCKS.find((q) => q.id === 'rescue')!, r = dockRoot(d)
  return { x: r.x + r.dx * 6, z: r.z + r.dz * 6 }
}

/** Setzt einen Punkt, der im Wasser (nicht auf einem Steg) liegt, ans nächste Ufer (Straße) – für Bots/Autos, die nicht schwimmen können. */
export function lakeEject(x: number, z: number): { x: number; z: number } | null {
  if (!inWater(x, z)) return null
  if (imFluss(x, z) && !inLake(x, z)) return flussUfer(x, z)
  if (inSea(x, z)) return { x: coastX(z) - 10, z } // Meer: an die Kaimauer bzw. den Strand
  const dx = x - LAKE_CX, dz = z - LAKE_CZ, d = Math.hypot(dx, dz) || 1, r = lakeR(Math.atan2(dz, dx)) + 8
  return { x: LAKE_CX + (dx / d) * r, z: LAKE_CZ + (dz / d) * r }
}

/** So lange schwimmt ein Auto, bevor es untergeht (s) */
export const SCHWIMM_ZEIT = 9
/** Lage eines Autos im Wasser: Höhe über der Wasserlinie, Nicken (Nase nach unten = +) und Rollen. `t` Sekunden seit dem Eintauchen, `v` Tempo dabei */
export function sinkLage(t: number, v: number): { y: number; nick: number; roll: number } {
  const w = Math.min(1, Math.abs(v) / 14), stoss = Math.exp(-1.5 * t), u = Math.max(0, Math.min(1, (t - 2) / (SCHWIMM_ZEIT - 2))), voll = u * u * (3 - 2 * u), ab = Math.max(0, t - SCHWIMM_ZEIT)
  return { y: -0.42 - voll * 0.55 - (0.25 + 0.7 * w) * stoss * Math.sin(Math.min(t * 3.4, 40)) + Math.sin(t * 1.7) * 0.05 * (1 - voll) - ab * 0.5 - ab * ab * 0.32, nick: 0.04 + voll * 0.42 + stoss * (0.1 + 0.3 * w) * Math.cos(t * 3.1) + Math.min(0.5, ab * 0.16), roll: Math.sin(t * 1.2) * 0.05 * (1 - 0.5 * voll) + voll * 0.09 }
}
