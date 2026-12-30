/** Offene Stadt: Häuserblöcke mit Straßen und Gassen, Parks mit Wäldchen (zum Verstecken), Tunnel unter der Erde, Stadtmauer und mehrere Brücken (Rampen an beiden Enden, mit Flugautos auch von der Seite erreichbar). */
export const CITY = {
  pitch: 120, street: 24, half: 720,
  /** Blöcke je Richtung: von -K bis K-1 */
  K: 6,
  /** Brücken: Fahrbahn ±bw breit, Höhe bh, Rampenlänge ramp */
  bw: 8, bh: 5, ramp: 60,
  /** Tunnel: Breite der Röhre und Tiefe unter der Straße */
  tw: 14, td: 6,
}

/** Brücken über den Straßen z = bz, von bx0 bis bx1 (Enden liegen auf Kreuzungen, damit Querstraßen frei bleiben). */
/** Tiefe des Vorgartens zwischen Haus und Gehweg (Meter) */
export const YARD = 7
export const BRIDGES: ReadonlyArray<{ bz: number; bx0: number; bx1: number }> = [
  { bz: 240, bx0: -360, bx1: 360 },
  { bz: -240, bx0: -600, bx1: 120 },
  { bz: 480, bx0: -240, bx1: 600 },
  { bz: -480, bx0: -120, bx1: 360 },
  { bz: 0, bx0: -240, bx1: 240 },
]

/** Autohaus-Block (Mitte) */
export const DEALER = { cx: 60, cz: -180 }
/** Fabrik: Block am Ostrand, nahe am Hafen */
export const FACTORY = { cx: 660, cz: 180 }
/** Casino (Update 200): Haus vorn an der Straße, dahinter der Hof mit Landeplatz und Lüftungsgitter */
export const CASINO = { cx: 180, cz: 180, pad: { x: 194, z: 206 } }
/** Hof des Hehlers: alte Garage (Tor nach Süden, breit genug zum Reinfahren) und Platz zum Landen */
export const HEHLER = { cx: 420, cz: -300, garage: { x: 404, z: -290, w: 18, d: 20, h: 5.6, gate: 8, lo: 4.8 }, /** Stellplatz fürs Auto */ stand: { x: 404, z: -292 }, /** Rudi */ man: { x: 410.4, z: -286.2 }, /** Tisch mit dem Plan */ table: { x: 397.6, z: -283 }, land: { x: 436, z: -312 } }
/** Höhe der befahrbaren Höfe (Hehler, Tuner): Bordsteinhöhe, am Rand sanft auf null – sonst stünden Autos bis zu den Felgen im Boden */
export const yardH = (x: number, z: number): number => { let h = 0; for (const q of [HEHLER, TUNER]) { const d = 43.4 - Math.max(Math.abs(x - q.cx), Math.abs(z - q.cz)); if (d > 0) h = 0.27 * Math.min(1, d / 1.6) } return h }
/** Nach einem Alarm im Casino starten die Streifen auf den Straßen ringsum (Fahrbahnmitte, Blick zum Casino) */
export const CASINO_COPS: ReadonlyArray<{ x: number; z: number; h: number }> = [{ x: 60, z: 126, h: Math.PI / 2 }, { x: 300, z: 114, h: -Math.PI / 2 }, { x: 114, z: 30, h: 0 }, { x: 246, z: 330, h: Math.PI }, { x: 10, z: 126, h: Math.PI / 2 }, { x: 350, z: 114, h: -Math.PI / 2 }]
/** Tuner-Werkstatt (Update 201) direkt gegenüber vom Casino: Halle mit offenem Tor nach Süden, Hebebühne in der Mitte */
export const TUNER = { cx: 180, cz: 60, garage: { x: 164, z: 78, w: 26, d: 24, h: 6.4, gate: 10, lo: 5.2 }, /** Stellplatz auf der Bühne */ stand: { x: 164, z: 78 }, man: { x: 171.5, z: 81 } }
export interface Bld { /** Vorgarten-Seiten (Bit 1 = +x, 2 = −x, 4 = +z, 8 = −z): dort ist das Haus um YARD eingerückt, der Garten liegt davor */ yd?: number; x: number; z: number; w: number; d: number; h: number; /** Unterkante (Sturz über einer Garageneinfahrt): darunter kann man durchfahren */ lo?: number; /** Farbvariante 0–5 */ c: number; /** feste Wandfarbe (Polizei) */ col?: number; /** Tür-Seite erzwingen (0 Süd, 1 West, 2 Nord, 3 Ost) */ door?: 0 | 1 | 2 | 3; /** Sonderhaus */ kind?: 'police' | 'hospital' | 'bank' | 'weapons' | 'army' | 'fire' | 'school' | 'airport' | 'jewel' | 'cars' | 'factory' | 'casino' | 'arcade' | 'paintball' | 'clothes' | 'museum'; /** Ladenbau mit eigenem Modell (shopMesh.ts) */ shop?: boolean; /** nicht als Kasten zeichnen (eigenes Modell), aber solide */ hid?: boolean }
import { TURM } from './bauwerk'
import { PARK, PARK_TUNNEL } from './parkhaus'
import { SCHOOL_BUILDINGS, WORLD_SOUTH, inSchoolArea } from './school'
import { inLakeArea } from './lake'
import { amUfer, imKanal } from './fluss'
import { badBoxes, inBad } from './freibad'
import { AIRPORT_BUILDINGS, airportClear } from './airport'
export interface CityData { buildings: Bld[]; parks: Array<{ x: number; z: number; size: number }>; grid: Map<string, number[]> }

export const CELL = 40

/** Sonderblock (Polizei, Krankenhaus): Haus hinten (Tür nach Süden zum Hof), davor der Parkplatz, rechts die offene Garage mit Startplätzen. Maße relativ zur Blockmitte. */
function blockLayout(cx: number, cz: number) {
  return {
    cx, cz,
    station: { x: cx, z: cz + 25, w: 70, d: 38 },
    lot: { x0: cx - 46, x1: cx - 4, z0: cz - 44, z1: cz + 5 },
    garage: { x0: cx + 8, x1: cx + 42, z0: cz - 42, z1: cz - 10 },
    /** Startplätze der Fahrzeuge in der Garage (Blick nach Westen, zum Hof) */
    slots: [16, 32].flatMap((dx) => [-35, -26, -17].map((dz) => ({ x: cx + dx, z: cz + dz, h: -Math.PI / 2 }))),
  }
}
export const POLICE = blockLayout(-420, 300)
export const HOSPITAL = blockLayout(300, 300)
export const BANK = blockLayout(180, -180)
/** Feuerwache: Haus mit Obergeschoss (Schlafsaal, Küche, Rutschstange) und offene Fahrzeughalle mit Löschzügen */
export const FIRE = blockLayout(-300, -420)
/** Armee-Gelände am Nordrand der Stadt (zur Rennstrecke hin): Zaun mit Tor im Süden, Kaserne, Panzer, Hubschrauber, Waffenautos, Wachposten */
const AX = 420, AZ = 660
export const ARMY = {
  cx: AX, cz: AZ, half: 44, gate: 7,
  barracks: { x: AX - 18, z: AZ + 30, w: 48, d: 20 },
  vehicles: [
    { kind: 'tank', x: AX + 28, z: AZ + 31, h: -Math.PI / 2 }, { kind: 'tank', x: AX + 28, z: AZ + 16, h: -Math.PI / 2 }, { kind: 'tank', x: AX + 28, z: AZ + 1, h: -Math.PI / 2 },
    { kind: 'heli', x: AX - 22, z: AZ - 8, h: 0 }, { kind: 'heli', x: AX + 12, z: AZ - 8, h: 0 },
    { kind: 'armycar', x: AX - 32, z: AZ + 8, h: 0 }, { kind: 'armycar', x: AX - 20, z: AZ + 8, h: 0 },
  ] as Array<{ kind: 'tank' | 'heli' | 'armycar'; x: number; z: number; h: number }>,
  /** Rundgang der Wachen (innerhalb des Zauns) */
  patrol: [{ x: AX - 36, z: AZ - 36 }, { x: AX + 36, z: AZ - 36 }, { x: AX + 36, z: AZ + 8 }, { x: AX - 36, z: AZ + 8 }, { x: AX, z: AZ - 10 }],
}
/** Feste Teile der Basis (Hindernisse für Leute, Autos und Kugeln): Kommandobunker, Panzerhalle, Tanks, Wachhaus, Kisten, Funkmast, Schutzkörbe */
/** Neue Häuser von Update 200: Casino, dann die Teile der alten Garage und des Schrottplatzes */
/** Spielhalle (Update 202) neben der Tuner-Box, Tür nach Süden */
export const ARCADE = { x: 205, z: 78, w: 30, d: 28, h: 6.2 }
export const update202 = (): Bld[] => [{ ...ARCADE, c: 0, col: 0x241447, door: 0, kind: 'arcade', hid: true, shop: true }]
/** Paintball- und Lasertag-Halle (Update 205) auf einem ehemaligen Park, Tür nach Süden zum Vorplatz */
export const HALLE = { cx: -300, cz: 60, x: -300, z: 72, w: 70, d: 50, h: 9.5 }
export const update205 = (): Bld[] => [{ x: HALLE.x, z: HALLE.z, w: HALLE.w, d: HALLE.d, h: HALLE.h, c: 0, col: 0x1c2230, door: 0, kind: 'paintball', hid: true, shop: true }]
/** Klamottenladen (Update 207) auf einem ehemaligen Park */
export const MODE = { cx: -300, cz: -180, x: -300, z: -166, w: 36, d: 28, h: 6.6 }
export const update207 = (): Bld[] => [{ x: MODE.x, z: MODE.z, w: MODE.w, d: MODE.d, h: MODE.h, c: 0, col: 0xe9dcd6, door: 0, kind: 'clothes', hid: true, shop: true }]
/** Freibad (Update 211) auf einem ehemaligen Park: Zaun, Kasse, Umkleiden, Kiosk, Drehkreuze (unsichtbar, gezeichnet in freibadMesh.ts) */
export const update211 = (): Bld[] => badBoxes().map((q) => ({ ...q, c: 0, col: 0xe8e4da, hid: true }))
/** Stadtmuseum (Update 218) auf einem ehemaligen Park, Tür nach Süden zum Vorplatz */
export const MUSEUM = { cx: -300, cz: -60, x: -300, z: -44, w: 64, d: 44, h: 11 }
export const update218 = (): Bld[] => [{ x: MUSEUM.x, z: MUSEUM.z, w: MUSEUM.w, d: MUSEUM.d, h: MUSEUM.h, c: 0, col: 0xd8cdb6, door: 0, kind: 'museum', hid: true, shop: true }]
/** Neue Häuser von Update 201: die Tuner-Werkstatt (Rückwand, Seiten, Torpfosten, Dach, Werkbank, Reifenregal) */
export const update201 = (): Bld[] => {
  const g = TUNER.garage, side = (g.w - g.gate) / 2, box = (x: number, z: number, w: number, d: number, h: number, lo?: number): Bld => ({ x, z, w, d, h, c: 0, col: 0x2b2f36, hid: true, ...(lo ? { lo } : {}) })
  return [
    box(g.x, g.z + g.d / 2 - 0.4, g.w, 0.8, g.h), box(g.x - g.w / 2 + 0.4, g.z, 0.8, g.d, g.h), box(g.x + g.w / 2 - 0.4, g.z, 0.8, g.d, g.h),
    box(g.x - (g.gate + side) / 2, g.z - g.d / 2 + 0.4, side, 0.8, g.h), box(g.x + (g.gate + side) / 2, g.z - g.d / 2 + 0.4, side, 0.8, g.h), box(g.x, g.z, g.w, g.d, g.h, g.lo),
    box(g.x + 10.4, g.z + 4, 1.4, 9, 1.05), box(g.x - 11, g.z + 5, 1.2, 8, 2.6),
  ]
}
export const update200 = (): Bld[] => {
  const g = HEHLER.garage, side = (g.w - g.gate) / 2, box = (x: number, z: number, w: number, d: number, h: number, lo?: number): Bld => ({ x, z, w, d, h, c: 0, col: 0x6b5a4a, hid: true, ...(lo ? { lo } : {}) })
  return [
    { x: CASINO.cx, z: CASINO.cz - 19, w: 56, d: 40, h: 8.5, c: 0, col: 0x4a1024, door: 0, kind: 'casino', hid: true, shop: true },
    box(g.x, g.z + g.d / 2 - 0.5, g.w, 1, g.h), box(g.x - g.w / 2 + 0.5, g.z, 1, g.d, g.h), box(g.x + g.w / 2 - 0.5, g.z, 1, g.d, g.h),
    box(g.x - (g.gate + side) / 2, g.z - g.d / 2 + 0.5, side, 1, g.h), box(g.x + (g.gate + side) / 2, g.z - g.d / 2 + 0.5, side, 1, g.h), box(g.x, g.z, g.w, g.d, g.h, g.lo),
    box(HEHLER.table.x, HEHLER.table.z, 3.2, 1.6, 0.95), box(g.x + 5.6, g.z + 8, 4.6, 1.2, 1.1),
    // Hof: Container, zwei Schrottautos, Reifenstapel
    box(448, -282, 3, 12, 2.8), box(424, -272, 4.6, 2, 1.3), box(433, -270, 2, 4.6, 1.5), box(389, -304, 2.6, 2.6, 1.6),
  ]
}
export const ARMY_PROPS: ReadonlyArray<{ x: number; z: number; w: number; d: number; h: number; look?: 'korb' }> = [
  { x: AX - 34, z: AZ - 24, w: 14.6, d: 9.2, h: 3.8 }, { x: AX + 40, z: AZ + 16, w: 0.6, d: 44, h: 5.6 }, { x: AX + 29.7, z: AZ - 6, w: 20.6, d: 0.6, h: 5.6 }, { x: AX + 29.7, z: AZ + 38, w: 20.6, d: 0.6, h: 5.6 },
  { x: AX + 14, z: AZ + 37.5, w: 4.6, d: 4.6, h: 5.6 }, { x: AX + 24, z: AZ - 30, w: 4.6, d: 4.6, h: 5.6 }, { x: AX + 11.5, z: AZ - 41, w: 4, d: 4, h: 3.3 }, { x: AX + 36.8, z: AZ - 12.3, w: 3.2, d: 2.8, h: 1.3 }, { x: AX + 37.5, z: AZ - 20, w: 5, d: 2.4, h: 2.4 },
  { x: AX - 11.5, z: AZ - 35, w: 6, d: 1.1, h: 1.4, look: 'korb' }, { x: AX + 11.5, z: AZ - 34, w: 6, d: 1.1, h: 1.4, look: 'korb' }, { x: AX - 20, z: AZ - 35, w: 1.1, d: 6, h: 1.4, look: 'korb' }, { x: AX + 24, z: AZ - 20, w: 7.2, d: 1.1, h: 1.4, look: 'korb' },
]
let cache: CityData | null = null

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

export function city(): CityData {
  if (cache) return cache
  const r = rng(20261115)
  const buildings: Bld[] = [], parks: CityData['parks'] = []
  const SZ = 90, ALLEY = 8
  for (let kx = -CITY.K; kx < CITY.K; kx++) for (let kz = -CITY.K; kz < CITY.K; kz++) {
    const cx = CITY.pitch * kx + CITY.pitch / 2, cz = CITY.pitch * kz + CITY.pitch / 2
    const t = r()
    const hgt = () => Math.round(10 + r() * r() * 50)
    if (t < 0.17) { parks.push({ x: cx, z: cz, size: SZ }); continue }
    if (t < 0.38) { buildings.push({ x: cx, z: cz, w: SZ - 10, d: SZ - 10, h: 25 + Math.round(r() * 40), c: Math.floor(r() * 6) }); continue }
    const lot = (SZ - ALLEY) / 2
    if (t < 0.65) {
      // zwei Gebäude, eine Gasse dazwischen (Richtung zufällig)
      const alongX = r() < 0.5
      for (const s of [-1, 1]) buildings.push(alongX
        ? { x: cx, z: cz + s * (ALLEY / 2 + lot / 2), w: SZ, d: lot, h: hgt(), c: Math.floor(r() * 6) }
        : { x: cx + s * (ALLEY / 2 + lot / 2), z: cz, w: lot, d: SZ, h: hgt(), c: Math.floor(r() * 6) })
      continue
    }
    // vier Gebäude, Gassen kreuzen sich in der Mitte
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) buildings.push({ x: cx + sx * (ALLEY / 2 + lot / 2), z: cz + sz * (ALLEY / 2 + lot / 2), w: lot, d: lot, h: hgt(), c: Math.floor(r() * 6) })
  }
  // Garagen-Häuser (Einfahrt mit Sturz über der Rampe) und Parkhaus-Block: die zufälligen Häuser dort werden ersetzt
  const clearBlock = (bx: number, bz: number) => {
    for (let i = buildings.length - 1; i >= 0; i--) if (Math.abs(buildings[i].x - bx) < 46 && Math.abs(buildings[i].z - bz) < 46) buildings.splice(i, 1)
    for (let i = parks.length - 1; i >= 0; i--) if (parks[i].x === bx && parks[i].z === bz) parks.splice(i, 1)
  }
  for (const g of GARAGES) {
    clearBlock(g.bx, g.bz)
    const t = TUNNELS[g.seg], hw = 9, S = 45, hgt = 22
    if (t.dir === 'z') {
      buildings.push({ x: (g.bx - S + t.c - hw) / 2, z: g.bz, w: t.c - hw - (g.bx - S), d: 2 * S, h: hgt, c: 0 }, { x: (t.c + hw + g.bx + S) / 2, z: g.bz, w: g.bx + S - (t.c + hw), d: 2 * S, h: hgt, c: 0 }, { x: t.c, z: g.bz, w: 2 * hw, d: 2 * S, h: hgt, lo: 6, c: 0 })
    } else {
      buildings.push({ x: g.bx, z: (g.bz - S + t.c - hw) / 2, w: 2 * S, d: t.c - hw - (g.bz - S), h: hgt, c: 0 }, { x: g.bx, z: (t.c + hw + g.bz + S) / 2, w: 2 * S, d: g.bz + S - (t.c + hw), h: hgt, c: 0 }, { x: g.bx, z: t.c, w: 2 * S, d: 2 * hw, h: hgt, lo: 6, c: 0 })
    }
  }
  clearBlock(PARK.cx, PARK.cz)
  {
    // Armee-Gelände: Zaun (niedrig genug zum Überklettern), Tor im Süden, Wachtürme, Kaserne
    clearBlock(ARMY.cx, ARMY.cz)
    const A = ARMY, H = A.half, fence = 0x6b7280, ft = 1
    buildings.push(
      { x: A.cx, z: A.cz + H, w: 2 * H, d: ft, h: 2.6, c: 0, col: fence, hid: true },
      { x: A.cx - H, z: A.cz, w: ft, d: 2 * H, h: 2.6, c: 0, col: fence, hid: true },
      { x: A.cx + H, z: A.cz, w: ft, d: 2 * H, h: 2.6, c: 0, col: fence, hid: true },
      { x: A.cx - (H + A.gate) / 2, z: A.cz - H, w: H - A.gate, d: ft, h: 2.6, c: 0, col: fence, hid: true },
      { x: A.cx + (H + A.gate) / 2, z: A.cz - H, w: H - A.gate, d: ft, h: 2.6, c: 0, col: fence, hid: true },
      { x: A.barracks.x, z: A.barracks.z, w: A.barracks.w, d: A.barracks.d, h: 10, c: 2, col: 0x4d5d3a, door: 0, kind: 'army', hid: true },
    )
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) buildings.push({ x: A.cx + sx * H, z: A.cz + sz * H, w: 4, d: 4, h: 9, c: 0, col: 0x3f4a2f, hid: true })
  }
  for (const [L, kind, body, trim] of [[POLICE, 'police', 0x1e3a8a, 0xe5e7eb], [HOSPITAL, 'hospital', 0xf1f5f9, 0xdc2626], [FIRE, 'fire', 0xb91c1c, 0xfacc15], [BANK, 'bank', 0xd8c9a0, 0]] as const) {
    // Sonderblock: zufällige Häuser raus, Haus + offene Garage (Wände, Dach mit Sturz) hinein
    clearBlock(L.cx, L.cz)
    const st = L.station, g = L.garage
    buildings.push({ x: st.x, z: st.z, w: st.w, d: st.d, h: 16, c: 3, col: body, door: 0, kind, hid: true })
    if (kind === 'bank') continue // die Bank hat nur den Parkplatz, keine Garage
    const gx = (g.x0 + g.x1) / 2, gz = (g.z0 + g.z1) / 2
    buildings.push(
      { x: gx, z: g.z1 - 1, w: g.x1 - g.x0, d: 2, h: 7, c: 0, col: 0xe5e7eb },
      { x: gx, z: g.z0 + 1, w: g.x1 - g.x0, d: 2, h: 7, c: 0, col: 0xe5e7eb },
      { x: g.x1 - 1, z: gz, w: 2, d: g.z1 - g.z0, h: 7, c: 0, col: 0xe5e7eb },
      { x: gx, z: gz, w: g.x1 - g.x0, d: g.z1 - g.z0, h: 7.4, lo: 5, c: 3, col: trim === 0xe5e7eb ? 0x1e3a8a : trim },
    )
  }
  // See: Häuser und Parks im Wasser fallen weg. Die Hausliste behält ihre Reihenfolge (Haus-Nummern gespeichert!): die Einträge werden nur winzig und unsichtbar.
  for (const b of buildings) if (inLakeArea(b.x, b.z, -1)) { b.w = 0.1; b.d = 0.1; b.h = 0.1; b.hid = true; b.c = 0 }
  for (let i = parks.length - 1; i >= 0; i--) if (inLakeArea(parks[i].x, parks[i].z, -1)) parks.splice(i, 1)
  // Schule (hinten angehängt, damit die gespeicherten Haus-Nummern gleich bleiben): eigenes Modell, Innenräume wie bei Stadthäusern
  for (const sb of SCHOOL_BUILDINGS) buildings.push({ x: (sb.rect.x0 + sb.rect.x1) / 2, z: (sb.rect.z0 + sb.rect.z1) / 2, w: sb.rect.x1 - sb.rect.x0, d: sb.rect.z1 - sb.rect.z0, h: sb.h, c: 0, col: 0xe8e4da, door: sb.door, kind: 'school', hid: true })
  // Flughafen: Terminal und Passagierflugzeug (begehbar)
  for (const ab of AIRPORT_BUILDINGS) buildings.push({ x: (ab.rect.x0 + ab.rect.x1) / 2, z: (ab.rect.z0 + ab.rect.z1) / 2, w: ab.rect.x1 - ab.rect.x0, d: ab.rect.z1 - ab.rect.z0, h: ab.h, c: 0, col: 0xe2e8f0, door: ab.door, kind: 'airport', hid: true })
  // Juwelier neben der Bank (ganz hinten angehängt, damit die gespeicherten Haus-Nummern gleich bleiben)
  buildings.push({ x: BANK.cx + 27, z: BANK.cz - 33, w: 31, d: 21, h: 5.8, c: 0, col: 0x2a2140, door: 0, kind: 'jewel', hid: true, shop: true })
  // Autohaus auf dem Block westlich der Bank (Park raus; ebenfalls ganz hinten angehängt): vorne ein großer Hof, auf dem abgeholte Autos stehen
  for (let i = parks.length - 1; i >= 0; i--) if (parks[i].x === DEALER.cx && parks[i].z === DEALER.cz) parks.splice(i, 1)
  buildings.push({ x: DEALER.cx, z: DEALER.cz + 22, w: 56, d: 32, h: 7.2, c: 0, col: 0xe8eaec, door: 0, kind: 'cars', hid: true, shop: true })
  // Fabrik auf einem ehemaligen Park (ebenfalls ganz hinten angehängt)
  for (let i = parks.length - 1; i >= 0; i--) if (parks[i].x === FACTORY.cx && parks[i].z === FACTORY.cz) parks.splice(i, 1)
  buildings.push({ x: FACTORY.cx, z: FACTORY.cz + 18, w: 72, d: 44, h: 9.5, c: 0, col: 0x8a9096, door: 0, kind: 'factory', hid: true, shop: true })
  // Feste Teile der Militärbasis (unsichtbare Hausblöcke, gezeichnet in armyBase.ts); ebenfalls hinten angehängt
  for (const q of ARMY_PROPS) buildings.push({ x: q.x, z: q.z, w: q.w, d: q.d, h: q.h, c: 0, col: 0x3f4a2f, hid: true })
  // Casino und Hof des Hehlers (Update 200), wieder ganz hinten angehängt
  for (const L of [CASINO, HEHLER, TUNER, HALLE, MODE, MUSEUM, { cx: TURM.x, cz: TURM.z }]) for (let i = parks.length - 1; i >= 0; i--) if (parks[i].x === L.cx && parks[i].z === L.cz) parks.splice(i, 1)
  buildings.push(...update200(), ...update201(), ...update202(), ...update205(), ...update207(), ...update211(), ...update218())
  // Flüsse (Update 224): Häuser am Wasser rücken an den Rand ihres Blocks. Reihenfolge und Nummern bleiben.
  { const bl = new Map<string, Bld[]>(); for (const b of buildings) { if (b.kind || b.hid || b.lo !== undefined || b.col !== undefined || b.w < 30) continue; const k = `${Math.floor(b.x / CITY.pitch)},${Math.floor(b.z / CITY.pitch)}`, l = bl.get(k); if (l) l.push(b); else bl.set(k, [b]) }
    for (const l of bl.values()) l.forEach((b, i) => { const q = amUfer(b, i, l.length); if (q) Object.assign(b, q) })
    // Eckblöcke, in denen zwei Flüsse zusammentreffen: was im Wasser stünde, fällt weg
    for (const b of buildings) if (!b.hid && !b.kind && b.w > 1 && [[b.x - b.w / 2, b.z - b.d / 2], [b.x + b.w / 2, b.z - b.d / 2], [b.x - b.w / 2, b.z + b.d / 2], [b.x + b.w / 2, b.z + b.d / 2], [b.x, b.z]].some(([x, z]) => imKanal(x, z, -4))) { b.w = b.d = b.h = 0.1; b.hid = true; b.c = 0 } }
  // Vorgärten: normale Wohnhäuser rücken an den Straßenseiten um YARD ein (Platz für Rasen, Zaun, Hecke)
  for (const b of buildings) {
    if (b.kind || b.hid || b.lo !== undefined || b.col !== undefined || b.w < 30 || b.d < 30) continue
    const cx = CITY.pitch * Math.floor(b.x / CITY.pitch) + CITY.pitch / 2, cz = CITY.pitch * Math.floor(b.z / CITY.pitch) + CITY.pitch / 2
    let x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, yd = 0
    if (x1 - cx >= 44) { x1 -= YARD; yd |= 1 }
    if (cx - x0 >= 44) { x0 += YARD; yd |= 2 }
    if (z1 - cz >= 44) { z1 -= YARD; yd |= 4 }
    if (cz - z0 >= 44) { z0 += YARD; yd |= 8 }
    if (!yd) continue
    b.x = (x0 + x1) / 2; b.z = (z0 + z1) / 2; b.w = x1 - x0; b.d = z1 - z0; b.yd = yd
  }
  const grid = new Map<string, number[]>()
  buildings.forEach((b, i) => {
    for (let gx = Math.floor((b.x - b.w / 2) / CELL); gx <= Math.floor((b.x + b.w / 2) / CELL); gx++)
      for (let gz = Math.floor((b.z - b.d / 2) / CELL); gz <= Math.floor((b.z + b.d / 2) / CELL); gz++) {
        const k = `${gx},${gz}`; const a = grid.get(k); if (a) a.push(i); else grid.set(k, [i])
      }
  })
  cache = { buildings, parks, grid }
  return cache
}

/** Dachhöhe des Hauses an diesem Punkt (0 = kein Haus): darauf kann man mit dem Flugmodus landen und fahren. */
export function roofH(x: number, z: number): number {
  if ((Math.abs(x) > CITY.half || Math.abs(z) > CITY.half) && !inSchoolArea(x, z) && !airportClear(x, z) && !inBad(x, z, 3)) return 0
  const c = city()
  const list = c.grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)
  if (!list) return 0
  let top = 0
  for (const i of list) { const b = c.buildings[i]; if (Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) top = Math.max(top, b.h) }
  return top
}

/** Außenbereich hinter der Nordmauer (Maße; Details und Berge in mountains.ts). */
/** x1 = Westgrenze (dort steigen die Randberge an), xe = weit draußen im Meer */
export const OUTLAND = { x1: 1400, xe: 3400, z1: 2500, gate: 14, zs: -WORLD_SOUTH }

/** Liegt der Punkt in einem Gebäude (oder jenseits der Stadtmauer)? Gibt die Richtung nach draußen (Normale) und die Eindringtiefe zurück. */
export function cityPush(x: number, z: number): { nx: number; nz: number; depth: number; /** Dachhöhe bei Häusern: oberhalb davon ist nichts im Weg */ top?: number; /** Unterkante (Sturz): darunter kann man durchfahren */ lo?: number } | null {
  const H = CITY.half
  const o = OUTLAND
  // Außenwelt: Rechteck um die Stadt (Rennstrecke, Wiesen, Berge); Grenzen ringsum
  if (x > o.xe) return { nx: -1, nz: 0, depth: x - o.xe }
  if (x < -o.x1) return { nx: 1, nz: 0, depth: -o.x1 - x }
  if (z > o.z1) return { nx: 0, nz: -1, depth: z - o.z1 }
  if (z < -o.zs) return { nx: 0, nz: 1, depth: -o.zs - z }
  // Keine Stadtmauer mehr: aus der Stadt kommt man überall hinaus zur Rennstrecke
  if (Math.max(Math.abs(x), Math.abs(z)) > H + 2 && !inSchoolArea(x, z) && !airportClear(x, z) && !inBad(x, z, 3)) return null
  const c = city()
  const list = c.grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)
  if (!list) return null
  for (const i of list) {
    const b = c.buildings[i]
    const px = b.w / 2 - Math.abs(x - b.x), pz = b.d / 2 - Math.abs(z - b.z)
    if (px > 0 && pz > 0) return px < pz ? { nx: Math.sign(x - b.x) || 1, nz: 0, depth: px, top: b.h, lo: b.lo } : { nx: 0, nz: Math.sign(z - b.z) || 1, depth: pz, top: b.h, lo: b.lo }
  }
  return null
}

/** Brücke, deren Fahrbahn (Länge von bx0 bis bx1, Breite ±bw) den Punkt enthält. */
export function bridgeAt(x: number, z: number): { bz: number; bx0: number; bx1: number } | null {
  for (const b of BRIDGES) if (x >= b.bx0 && x <= b.bx1 && Math.abs(z - b.bz) <= CITY.bw) return b
  return null
}
/** Höhe der Brückenfahrbahn bei x auf der Brücke in der Straße z (0 außerhalb): sanfte Rampen, in der Mitte eben. */
export function bridgeH(x: number, z: number): number {
  const b = bridgeAt(x, z)
  if (!b) return 0
  const t = Math.min(1, Math.min(x - b.bx0, b.bx1 - x) / CITY.ramp)
  return CITY.bh * t * t * (3 - 2 * t)
}
/** Untergrund-Netz unter der Stadt: Röhren in Ost-West (dir 'x', c = z) und Nord-Süd (dir 'z', c = x) mit Kreuzungen; Einfahrten (Rampen) an den Enden. */
/** r0/r1 = false: Ende ohne Rampe (geschlossen bzw. mündet in eine andere Röhre). Zufahrten gibt es nur als Garagen (siehe GARAGES). */
export interface TunnelSeg { dir: 'x' | 'z'; c: number; a0: number; a1: number; r0?: boolean; r1?: boolean }
const CLOSED = { r0: false, r1: false } as const
export const TUNNELS: ReadonlyArray<TunnelSeg> = [
  { dir: 'x', c: 120, a0: -480, a1: 480, ...CLOSED },
  { dir: 'x', c: -120, a0: -240, a1: 600, ...CLOSED },
  { dir: 'x', c: 360, a0: -480, a1: 120, ...CLOSED },
  { dir: 'x', c: -360, a0: -240, a1: 600, ...CLOSED },
  { dir: 'z', c: -360, a0: -480, a1: 480, ...CLOSED },
  { dir: 'z', c: -120, a0: -480, a1: 480, ...CLOSED },
  { dir: 'z', c: 0, a0: -480, a1: 480, ...CLOSED },
  { dir: 'z', c: 240, a0: -480, a1: 480, ...CLOSED },
  // Garagen: Einfahrt in ein Haus (Block), Rampe unter dem Haus nach unten, mündet in eine Straßenröhre
  { dir: 'z', c: 60, a0: 113, a1: 225, r0: false },
  { dir: 'z', c: -180, a0: 15, a1: 127, r1: false },
  { dir: 'z', c: 300, a0: -225, a1: -113, r1: false },
  { dir: 'z', c: -420, a0: 353, a1: 465, r0: false },
  { dir: 'z', c: 420, a0: -465, a1: -353, r1: false },
  { dir: 'x', c: -300, a0: -7, a1: 105, r0: false },
  { dir: 'x', c: 180, a0: -353, a1: -255, r0: false },
  // Parkhaus: Ostwand der Tiefgarage (Ebene −1) → Straßenröhre unter x = −120
  { dir: 'x', c: PARK_TUNNEL.z, a0: -165, a1: -120, ...CLOSED },
]
/** Garagen-Häuser: Block (Mitte), Achse und Tür (Blockkante, an der man von der Straße hineinfährt). */
export const GARAGES: ReadonlyArray<{ bx: number; bz: number; seg: number; door: { x: number; z: number }; out: { x: number; z: number }; inn: { x: number; z: number } }> = [
  { bx: 60, bz: 180, seg: 8, door: { x: 60, z: 225 }, out: { x: 60, z: 240 }, inn: { x: 60, z: 190 } },
  { bx: -180, bz: 60, seg: 9, door: { x: -180, z: 15 }, out: { x: -180, z: 0 }, inn: { x: -180, z: 50 } },
  { bx: 300, bz: -180, seg: 10, door: { x: 300, z: -225 }, out: { x: 300, z: -240 }, inn: { x: 300, z: -190 } },
  { bx: -420, bz: 420, seg: 11, door: { x: -420, z: 465 }, out: { x: -420, z: 480 }, inn: { x: -420, z: 430 } },
  { bx: 420, bz: -420, seg: 12, door: { x: 420, z: -465 }, out: { x: 420, z: -480 }, inn: { x: 420, z: -430 } },
  { bx: 60, bz: -300, seg: 13, door: { x: 105, z: -300 }, out: { x: 120, z: -300 }, inn: { x: 70, z: -300 } },
  { bx: -300, bz: 180, seg: 14, door: { x: -255, z: 180 }, out: { x: -240, z: 180 }, inn: { x: -290, z: 180 } },
]
const segIn = (t: TunnelSeg, x: number, z: number, m = 0): boolean => {
  const a = t.dir === 'x' ? x : z, p = t.dir === 'x' ? z : x
  return a >= t.a0 && a <= t.a1 && Math.abs(p - t.c) <= CITY.tw / 2 - m
}
/** Röhre (irgendeine), in der der Punkt liegt. */
export function tunnelAt(x: number, z: number): TunnelSeg | null {
  for (const t of TUNNELS) if (segIn(t, x, z)) return t
  return null
}
const segU = (t: TunnelSeg, x: number, z: number): number => {
  const a = t.dir === 'x' ? x : z
  const u = Math.min(1, t.r0 === false ? 1 : (a - t.a0) / CITY.ramp, t.r1 === false ? 1 : (t.a1 - a) / CITY.ramp)
  return u * u * (3 - 2 * u)
}
/** Röhre, aber nur im Rampenbereich an den Enden (dort ist die Straße offen); in der Mitte fährt man oben ganz normal über sie. */
export function tunnelRamp(x: number, z: number): TunnelSeg | null {
  for (const t of TUNNELS) {
    if (!segIn(t, x, z)) continue
    const a = t.dir === 'x' ? x : z
    if ((t.r0 !== false && a - t.a0 < CITY.ramp) || (t.r1 !== false && t.a1 - a < CITY.ramp)) return t
  }
  return null
}
/** Tiefe der Tunnelsohle unter der Straße bei (x, z): 0 außerhalb, an den Enden Rampen, dazwischen eben (tiefste aller Röhren am Punkt). */
export function tunnelD(x: number, z: number): number {
  let d = 0
  for (const t of TUNNELS) if (segIn(t, x, z)) d = Math.max(d, CITY.td * segU(t, x, z))
  return d
}
/** Wandbegrenzung unter der Erde: nächster erlaubter Punkt innerhalb der Vereinigung aller Röhren (0.8 m Wandabstand); null wenn der Punkt schon frei ist. */
export function tunnelClamp(x: number, z: number): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null, bd = Infinity
  for (const t of TUNNELS) {
    const hw = CITY.tw / 2 - 0.8
    const ax = t.dir === 'x' ? Math.max(t.a0, Math.min(t.a1, x)) : Math.max(t.c - hw, Math.min(t.c + hw, x))
    const az = t.dir === 'z' ? Math.max(t.a0, Math.min(t.a1, z)) : Math.max(t.c - hw, Math.min(t.c + hw, z))
    const d = Math.hypot(ax - x, az - z)
    if (d < bd) { bd = d; best = { x: ax, z: az } }
  }
  return bd > 1e-6 ? best : null
}
export const onDeck = (x: number, z: number): boolean => bridgeAt(x, z) !== null
/** Liegt der Punkt in einem Park (Wäldchen)? Dort ist man zwischen den Bäumen versteckt. */
export function inPark(x: number, z: number): boolean {
  for (const p of city().parks) if (Math.abs(x - p.x) < p.size / 2 - 4 && Math.abs(z - p.z) < p.size / 2 - 4) return true
  return false
}
