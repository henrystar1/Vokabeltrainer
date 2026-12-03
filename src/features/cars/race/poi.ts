import { POI_WALL } from './poiWall'
import { initSchool } from './schoolRooms'
import { initAirport } from './airportRooms'
import { ARMY, city, type Bld } from './city'
import { canon, layoutOf, setSpecial, type Solid } from './interior'

/** Besondere Häuser der Stadt mit Einrichtung: Bank (Tresen + Tresor), Shop (Theke), Fitnessstudio (Geräte), Krankenhaus (Betten, hier wacht man nach dem Tod auf). Feste Auswahl, überall gleich. */
export type PoiKind = 'bank' | 'shop' | 'gym' | 'hospital' | 'police' | 'weapons' | 'army' | 'fire' | 'bikes'
export type SpotKind = 'vault' | 'counter' | 'machine' | 'armory' | 'steal' | 'dress' | 'atm' | 'weapons' | 'vest' | 'tank' | 'heli' | 'armycar' | 'climb' | 'rifle' | 'sniper' | 'pole' | 'rest' | 'kitchen' | 'bikes' | 'testride'
export interface Spot { x: number; z: number; r: number; kind: SpotKind; label: string; /** Geschoss (0 unten, 1 oben) */ fl?: number }
export interface Poi {
  id: string; kind: PoiKind; name: string; b: Bld
  /** Tür (Welt) und Blick nach draußen */
  x: number; z: number; nx: number; nz: number
  solids: Solid[]; spots: Spot[]
  /** Tresortür (Welt): Mitte, Blickrichtung in den Raum, Breite */
  vault?: { x: number; z: number; nx: number; nz: number; w: number }
  /** Bett-Plätze (Aufwachen nach dem Tod): Standort neben dem Bett und Blickrichtung */
  beds?: Array<{ x: number; z: number; h: number }>
  /** Ausgestellte Fahrräder (Fahrradlädle): Standort, Blickrichtung, Bauart, Farbe */
  display?: Array<{ x: number; z: number; h: number; kind: string; color: string; y: number }>
}
export const POI_COLOR: Record<PoiKind, string> = { bank: '#facc15', shop: '#22d3ee', gym: '#f472b6', hospital: '#ef4444', police: '#3b82f6', weapons: '#f97316', army: '#65a30d', fire: '#f59e0b', bikes: '#84cc16' }
export const POI_LETTER: Record<PoiKind, string> = { bank: 'B', shop: 'S', gym: 'F', hospital: '+', police: 'P', weapons: 'W', army: 'A', fire: 'F', bikes: 'R' }
/** Reichweite um die Tür (Karte, Leuchtsäule) */
export const POI_RANGE = 7

let cache: Poi[] | null = null
export function pois(): Poi[] {
  if (cache) return cache
  initSchool()
  initAirport()
  const c = city()
  const ok = c.buildings.filter((b) => b.lo === undefined && Math.min(b.w, b.d) >= 33 && Math.abs(b.x) < 640 && Math.abs(b.z) < 640)
  const hash = (b: Bld, k = 0) => { const s = Math.sin(b.x * 12.9898 + b.z * 78.233 + k) * 43758.5453; return s - Math.floor(s) }
  const out: Poi[] = []
  const take = (kind: PoiKind, name: string, n: number, minGap: number, score: (b: Bld) => number) => {
    const list = [...ok].sort((a, b) => score(a) - score(b))
    let k = 0
    for (const b of list) {
      if (k >= n) break
      if (out.some((p) => Math.hypot(p.b.x - b.x, p.b.z - b.z) < minGap)) continue
      if (POI_WALL[kind]) b.col = POI_WALL[kind]
      out.push(furnish({ id: `${kind}${k}`, kind, name: n > 1 ? `${name} ${k + 1}` : name, b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] }))
      k++
    }
  }
  { const b = c.buildings.find((q) => q.kind === 'bank'); if (b) out.push(furnish({ id: 'bank0', kind: 'bank', name: 'Bank', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'hospital'); if (b) out.push(furnish({ id: 'hospital0', kind: 'hospital', name: 'Krankenhaus', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'police'); if (b) out.push(furnish({ id: 'police0', kind: 'police', name: 'Polizeiwache', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'fire'); if (b) out.push(furnish({ id: 'fire0', kind: 'fire', name: 'Feuerwache', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'army'); if (b) out.push(furnish({ id: 'army0', kind: 'army', name: 'Armee-Gelände', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  take('shop', 'Shop', 4, 260, (b) => hash(b))
  take('gym', 'Fitnessstudio', 2, 300, (b) => hash(b, 1) + 1)
  take('weapons', 'Waffenladen', 1, 260, (b) => hash(b, 2) + 2)
  take('bikes', 'Fahrradlädle', 1, 240, (b) => -Math.min(b.w, b.d) * 10 - b.w * b.d / 100 + hash(b, 3))
  cache = out
  return out
}

/** Einrichtung eines Hauses in kanonischen Koordinaten (u quer, v Tiefe, Tür bei u = −W+10, v = −D) planen und in Weltquader umrechnen */
function furnish(p: Poi): Poi {
  const { cw, cd, toW } = canon(p.b)
  const W = cw / 2, D = cd / 2
  const rect = (u0: number, u1: number, v0: number, v1: number, h: number, color: number, o: Partial<Solid> = {}): Solid => {
    const a = toW(u0, v0), b = toW(u1, v1)
    return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), h, color, ...o }
  }
  const solids: Solid[] = [], spots: Spot[] = []
  const spot = (u: number, v: number, r: number, kind: SpotKind, label: string, fl = 0) => { const w = toW(u, v); spots.push({ x: w.x, z: w.z, r, kind, label, fl }) }
  const wood = 0x8b5a2b
  if (p.kind === 'bank') {
    solids.push(rect(-W + 14, W - 13, -D + 11, -D + 12.4, 1.1, wood), rect(-W + 14, W - 13, -D + 11, -D + 12.4, 0.12, 0xfacc15, { y0: 1.1, deco: true }))
    solids.push(rect(W - 12, W - 1.5, D - 12, D - 1.5, 3.2, 0x4b5563))
    spot(W - 6.75, D - 14.4, 3.4, 'vault', 'Tresor öffnen')
    // Schalterhalle: Glasscheiben über dem Tresen, Absperrpfosten, Geldautomaten an der Westwand, Geldzähltisch
    solids.push(rect(-W + 14, W - 13, -D + 11.6, -D + 11.8, 1.1, 0x93c5fd, { y0: 1.2, deco: true }))
    for (let i = 0; i < 6; i++) solids.push(rect(-W + 8 + i * 3.2, -W + 8.2 + i * 3.2, -D + 6, -D + 6.2, 1.0, 0xfacc15), rect(-W + 8 + i * 3.2, -W + 11.2 + i * 3.2, -D + 6.05, -D + 6.15, 0.05, 0xdc2626, { y0: 0.85, deco: true }))
    for (let i = 0; i < 2; i++) {
      const v = 2 + i * 6
      solids.push(rect(-W + 0.5, -W + 1.7, v, v + 1.4, 2.0, 0x1e3a8a), rect(-W + 1.7, -W + 1.78, v + 0.2, v + 1.2, 0.5, 0x22c55e, { y0: 1.35, deco: true }), rect(-W + 1.7, -W + 1.78, v + 0.3, v + 1.1, 0.12, 0x111827, { y0: 0.95, deco: true }))
      spot(-W + 3.2, v + 0.7, 2.2, 'atm', 'Geldautomat knacken')
    }
    solids.push(rect(-W + 14, -W + 18, D - 8, D - 6, 0.9, 0x6b7280), rect(-W + 14.3, -W + 17.7, D - 7.7, D - 6.3, 0.3, 0x22c55e, { y0: 0.9, deco: true }), rect(-W + 15, -W + 16.2, D - 7.4, D - 6.6, 0.4, 0xfacc15, { y0: 1.2, deco: true }))
    // Geldautomaten vor dem Haus (Weltkoordinaten, links und rechts der Tür)
    for (const du of [8, 22]) spots.push({ x: p.b.x + du, z: p.b.z - p.b.d / 2 - 1.6, r: 2.2, kind: 'atm', label: 'Geldautomat knacken' })
    const m = toW(W - 6.75, D - 12), f = toW(W - 6.75, D - 13)
    const L = Math.hypot(f.x - m.x, f.z - m.z) || 1
    p.vault = { x: m.x, z: m.z, nx: (f.x - m.x) / L, nz: (f.z - m.z) / L, w: 5.4 }
  } else if (p.kind === 'shop') {
    solids.push(rect(-W + 12, W - 4, D - 9, D - 7.8, 1.1, wood), rect(-W + 12, W - 4, D - 9, D - 7.8, 0.12, 0xef4444, { y0: 1.1, deco: true }))
    for (const [u0, u1] of [[-W + 0.6, -W + 2], [W - 2, W - 0.6]] as const) {
      solids.push(rect(u0, u1, -D + 8, D - 12, 2.2, 0x64748b))
      const cols = [0xef4444, 0x22c55e, 0x3b82f6, 0xfacc15, 0xa855f7]
      for (let i = 0; i < 8; i++) solids.push(rect(u0 - 0.1, u1 + 0.1, -D + 9 + i * ((2 * D - 24) / 8), -D + 9.9 + i * ((2 * D - 24) / 8), 0.5, cols[i % cols.length], { y0: 0.4 + (i % 3) * 0.6, deco: true }))
    }
    spot(0, D - 11.5, 4.6, 'counter', 'Zur Theke')
  } else if (p.kind === 'gym') {
    for (let i = 0; i < 3; i++) {
      const u = -W + 8 + i * 5
      solids.push(rect(u, u + 1.0, D - 7.2, D - 4.8, 0.3, 0x1f2937), rect(u, u + 1.0, D - 4.9, D - 4.6, 1.5, 0x94a3b8), rect(u + 0.1, u + 0.9, D - 7.0, D - 5.0, 0.06, 0x111827, { y0: 0.3, deco: true }))
      spot(u + 0.5, D - 8.4, 2.4, 'machine', 'Laufband')
    }
    for (let i = 0; i < 2; i++) {
      const u = -W + 10 + i * 7
      solids.push(rect(u, u + 0.6, -1.1, 1.1, 0.5, 0x374151), rect(u - 0.5, u - 0.3, -0.9, -0.7, 1.4, 0x9ca3af), rect(u + 0.9, u + 1.1, -0.9, -0.7, 1.4, 0x9ca3af), rect(u - 0.8, u + 1.4, -0.9, -0.85, 0.06, 0x111827, { y0: 1.35, deco: true }), rect(u - 0.9, u - 0.6, -1.4, -0.9, 0.5, 0xef4444, { y0: 1.2, deco: true }), rect(u + 1.2, u + 1.5, -1.4, -0.9, 0.5, 0xef4444, { y0: 1.2, deco: true }))
      spot(u + 0.3, -2.8, 2.4, 'machine', 'Hantelbank')
    }
    for (let i = 0; i < 2; i++) {
      const u = W - 8 - i * 5
      solids.push(rect(u, u + 0.5, -D + 13, -D + 14.2, 1.1, 0x2563eb), rect(u + 0.1, u + 0.4, -D + 13, -D + 13.2, 1.5, 0x94a3b8))
      spot(u + 0.25, -D + 16, 2.4, 'machine', 'Fahrrad')
    }
    solids.push(rect(W - 2, W - 0.8, -D + 20, -D + 28, 0.9, 0x6b7280), rect(W - 2.1, W - 0.7, -D + 20.4, -D + 21.4, 0.3, 0x111827, { y0: 0.9, deco: true }))
    spot(W - 4, -D + 24, 2.6, 'machine', 'Hanteln')
  } else if (p.kind === 'police') {
    // Empfangstresen, Zellen an der Rückwand, Waffenkammer (Schlagstock) und Schlüsselbrett für den SWAT-Wagen
    solids.push(rect(-W + 14, W - 22, -D + 11, -D + 12.4, 1.1, 0x64748b), rect(-W + 14, W - 22, -D + 11, -D + 12.4, 0.12, 0x3b82f6, { y0: 1.1, deco: true }))
    for (let i = 0; i < 3; i++) {
      const u = -W + 6 + i * 9
      solids.push(rect(u, u + 6, D - 1.4, D - 0.6, 2.6, 0x475569), rect(u, u + 0.3, D - 6, D - 1.4, 2.6, 0x94a3b8), rect(u + 5.7, u + 6, D - 6, D - 1.4, 2.6, 0x94a3b8), rect(u, u + 6, D - 6, D - 5.7, 2.6, 0x94a3b8), rect(u + 1, u + 3.2, D - 3.2, D - 1.6, 0.5, 0x6b7280))
    }
    solids.push(rect(W - 12, W - 1.5, D - 12, D - 1.5, 2.4, 0x1e293b), rect(W - 11, W - 2.5, D - 12.1, D - 11.8, 1.2, 0x3b82f6, { y0: 1.0, deco: true }))
    spot(W - 6.75, D - 14.4, 3.4, 'armory', 'Waffenkammer aufbrechen')
    solids.push(rect(-W + 0.6, -W + 1.6, 4, 9, 1.8, 0x7c2d12), rect(-W + 0.5, -W + 1.7, 4.4, 8.6, 0.5, 0xfacc15, { y0: 1.0, deco: true }))
    spot(-W + 4, 6.5, 3.2, 'steal', 'SWAT-Wagen klauen')
    // Ankleidezimmer: Spinde an der Südwand, hier wird man Polizist (Dienst an/aus)
    for (let i = 0; i < 5; i++) solids.push(rect(W - 15 + i * 2.6, W - 13 + i * 2.6, -D + 0.6, -D + 1.8, 2.3, i % 2 ? 0x1e40af : 0x1d4ed8), rect(W - 14.6 + i * 2.6, W - 13.4 + i * 2.6, -D + 1.8, -D + 1.9, 0.3, 0xe5e7eb, { y0: 1.6, deco: true }))
    spot(W - 8, -D + 4.4, 3.2, 'dress', 'Ankleidezimmer: Polizei-Dienst')
  } else if (p.kind === 'fire') {
    // Erdgeschoss: Spindraum (Ankleidezimmer – hier wird man Feuerwehrmann), Atemschutz-Regale, Schlauchwand, Besprechungstisch
    for (let i = 0; i < 6; i++) solids.push(rect(-W + 12 + i * 2.6, -W + 14 + i * 2.6, -D + 0.6, -D + 1.8, 2.3, i % 2 ? 0xb91c1c : 0x991b1b), rect(-W + 12.4 + i * 2.6, -W + 13.6 + i * 2.6, -D + 1.8, -D + 1.9, 0.3, 0xfacc15, { y0: 1.4, deco: true }))
    spot(-W + 20, -D + 4.4, 3.2, 'dress', 'Ankleidezimmer: Feuerwehr-Dienst')
    solids.push(rect(W - 14, W - 2, -D + 8, -D + 9.4, 1.0, 0x64748b), rect(W - 14, W - 2, -D + 8, -D + 9.4, 0.1, 0xfacc15, { y0: 1.0, deco: true }))
    for (let i = 0; i < 4; i++) solids.push(rect(W - 13 + i * 2.8, W - 11.4 + i * 2.8, D - 1.6, D - 0.6, 2.2, 0x374151), rect(W - 12.8 + i * 2.8, W - 11.6 + i * 2.8, D - 1.7, D - 1.6, 0.7, 0xdc2626, { y0: 1.0, deco: true }))
    // Rutschstange: Loch im Obergeschoss (unten Matte), Stange von oben bis unten
    solids.push(rect(-W + 30, -W + 31, 0, 1, 5, 0xcbd5e1, { deco: true }), rect(-W + 28.6, -W + 32.4, -1.4, 2.4, 0.06, 0x1e293b, { deco: true }))
    // Obergeschoss (Höhe 5 m): Schlafsaal mit Stockbetten, Küche, Sofaecke, Tisch, Stangenzimmer
    const fl = 5
    for (let i = 0; i < 6; i++) {
      const u = -W + 6 + i * 5.5
      solids.push(rect(u, u + 1.6, D - 5.2, D - 0.8, 0.5, 0x1e3a8a, { y0: fl, deco: true }), rect(u, u + 1.6, D - 5.2, D - 0.8, 0.12, 0xf8fafc, { y0: fl + 0.5, deco: true }), rect(u + 0.2, u + 1.4, D - 4.9, D - 4.1, 0.2, 0xfde68a, { y0: fl + 0.62, deco: true }))
      spot(u + 0.8, D - 6.2, 2.0, 'rest', 'Im Bett ausruhen (Leben auffüllen)', 1)
    }
    solids.push(rect(W - 18, W - 2, D - 3.2, D - 1.6, 1.0, 0x6b7280, { y0: fl, deco: true }), rect(W - 18, W - 2, D - 3.2, D - 1.6, 0.1, 0xf8fafc, { y0: fl + 1.0, deco: true }), rect(W - 15, W - 12, D - 9, D - 7, 0.8, 0x8b5a2b, { y0: fl, deco: true }), rect(W - 8, W - 5, D - 14, D - 12, 0.5, 0xdc2626, { y0: fl, deco: true }), rect(W - 8, W - 5, D - 12.4, D - 12, 0.8, 0xb91c1c, { y0: fl, deco: true }))
    spot(W - 10, D - 5.5, 2.8, 'kitchen', 'Küche: etwas essen (Leben auffüllen)', 1)
    solids.push(rect(-W + 24, -W + 36, -3, 3, 0.1, 0xfacc15, { y0: fl, deco: true }), rect(-W + 28.6, -W + 32.4, -1.4, 2.4, 0.5, 0x1e293b, { y0: fl, deco: true }))
    spot(-W + 30.5, 0.5, 2.6, 'pole', 'Rutschstange: runter in die Fahrzeughalle', 1)
    for (let i = 0; i < 4; i++) solids.push(rect(-W + 4 + i * 2.4, -W + 5.6 + i * 2.4, -D + 0.6, -D + 1.8, 2.3, 0xb91c1c, { y0: fl, deco: true }))
  } else if (p.kind === 'army') {
    // Kaserne: Waffenregale, Westenständer (Spot), Kartentisch; draußen im Gelände die Fahrzeuge zum Klauen
    for (let i = 0; i < 4; i++) solids.push(rect(-W + 3 + i * 5, -W + 5.5 + i * 5, D - 1.6, D - 0.6, 2.2, 0x374151), rect(-W + 3.2 + i * 5, -W + 5.3 + i * 5, D - 1.7, D - 1.6, 0.12, 0x111827, { y0: 1.2, deco: true }))
    for (let i = 0; i < 3; i++) solids.push(rect(W - 12 + i * 3.2, W - 10.6 + i * 3.2, -D + 2, -D + 3.2, 1.7, 0x3f4a2f), rect(W - 11.8 + i * 3.2, W - 10.8 + i * 3.2, -D + 3.2, -D + 3.3, 0.5, 0x1f2937, { y0: 0.9, deco: true }))
    spot(W - 8, -D + 5.4, 3.0, 'vest', 'Schutzweste nehmen')
    spot(-W + 7, D - 4, 3.2, 'rifle', 'Sturmgewehr nehmen')
    spot(-W + 17, D - 4, 3.2, 'sniper', 'Scharfschützengewehr nehmen')
    // Schlüsselbrett: Fahrzeuge auch aus der Kaserne holen (nimmt das nächste freie draußen im Hof)
    spot(-W + 27, D - 4, 3.2, 'tank', 'Panzer holen (Schlüsselbrett)')
    spot(-W + 35, D - 4, 3.2, 'heli', 'Hubschrauber holen (Schlüsselbrett)')
    spot(-W + 43, D - 4, 3.2, 'armycar', 'Waffenauto holen (Schlüsselbrett)')
    solids.push(rect(-W + 10, -W + 16, -2, 2, 0.9, 0x78350f), rect(-W + 10.3, -W + 15.7, -1.7, 1.7, 0.05, 0xd1d5db, { y0: 0.9, deco: true }))
    for (let t = -40; t <= 40; t += 10) {
      const H = ARMY.half
      spots.push({ x: ARMY.cx + t, z: ARMY.cz + H, r: 3.4, kind: 'climb', label: 'Zaun überklettern' }, { x: ARMY.cx - H, z: ARMY.cz + t, r: 3.4, kind: 'climb', label: 'Zaun überklettern' }, { x: ARMY.cx + H, z: ARMY.cz + t, r: 3.4, kind: 'climb', label: 'Zaun überklettern' })
      if (Math.abs(t) > ARMY.gate + 3) spots.push({ x: ARMY.cx + t, z: ARMY.cz - H, r: 3.4, kind: 'climb', label: 'Zaun überklettern' })
    }
    for (const v of ARMY.vehicles) spots.push({ x: v.x, z: v.z, r: v.kind === 'heli' ? 6 : 5, kind: v.kind, label: v.kind === 'tank' ? 'Panzer klauen' : v.kind === 'heli' ? 'Hubschrauber klauen' : 'Waffenauto klauen' })
  } else if (p.kind === 'weapons') {
    // Verkaufstresen mit Glasvitrine, Wandregale (Pistolen, Schlagstöcke), Puppen mit Weste und Helm, Probierzone
    solids.push(rect(-W + 12, W - 10, D - 9, D - 7.8, 1.1, 0x1f2937), rect(-W + 12, W - 10, D - 9, D - 7.8, 0.12, 0xf97316, { y0: 1.1, deco: true }), rect(-W + 12.2, W - 10.2, D - 8.8, D - 8.0, 0.5, 0x93c5fd, { y0: 1.25, deco: true }))
    for (let i = 0; i < 5; i++) solids.push(rect(-W + 14 + i * 4, -W + 14.6 + i * 4, D - 8.6, D - 8.2, 0.12, i % 2 ? 0x111827 : 0x64748b, { y0: 1.4, deco: true }))
    solids.push(rect(-W + 0.6, -W + 1.8, -D + 8, D - 12, 2.4, 0x374151))
    for (let i = 0; i < 9; i++) {
      const v = -D + 9 + i * ((2 * D - 24) / 9)
      solids.push(rect(-W + 1.8, -W + 2.2, v, v + 1.1, 0.12, i % 3 === 0 ? 0x111827 : i % 3 === 1 ? 0x78350f : 0x475569, { y0: 0.5 + (i % 4) * 0.5, deco: true }))
    }
    solids.push(rect(W - 1.8, W - 0.6, -D + 8, D - 12, 2.4, 0x374151))
    for (let i = 0; i < 6; i++) {
      const v = -D + 9 + i * ((2 * D - 24) / 6)
      solids.push(rect(W - 2.2, W - 1.8, v, v + 1.3, 0.5, 0x1e3a8a, { y0: 0.6 + (i % 3) * 0.6, deco: true }), rect(W - 2.2, W - 1.8, v + 0.2, v + 1.1, 0.12, 0xfacc15, { y0: 1.0 + (i % 3) * 0.6, deco: true }))
    }
    for (const u of [-W + 12, -W + 17]) solids.push(rect(u, u + 0.9, -D + 9, -D + 9.9, 0.9, 0x6b7280), rect(u + 0.15, u + 0.75, -D + 9.15, -D + 9.75, 0.7, 0x1e293b, { y0: 0.9, deco: true }), rect(u + 0.2, u + 0.7, -D + 9.2, -D + 9.7, 0.3, 0xf97316, { y0: 1.6, deco: true }))
    spot(-W + 10, D - 11.5, 4.6, 'weapons', 'Waffenladen öffnen')
  } else if (p.kind === 'bikes') {
    // Fahrradlädle: 2 Etagen (Treppe links vom Eingang). EG: Rennräder und Gravel auf Podesten, Zubehör, Theke, Werkstatt.
    // OG (Höhe 5 m): Mountainbikes (Hardtail, Fully) und die Teststrecke (Rundkurs mit Kegeln, Wippe und Start/Ziel).
    const fl = 5, green = 0x84cc16
    const cols = ['#dc2626', '#2563eb', '#16a34a', '#facc15']
    // Boden: Holzparkett (Streifen) im EG, Läufer vom Eingang zur Theke
    solids.push(rect(-W + 8, -W + 12, -D + 0.5, D - 9, 0.02, 0x3b3f46, { deco: true }))
    for (let i = 0; i < 4; i++) solids.push(rect(-W + 8.6 + i, -W + 8.7 + i, -D + 0.5, D - 9, 0.025, 0xd1d5db, { deco: true }))
    // Theke mit Kasse
    solids.push(rect(-W + 12, W - 10, D - 9, D - 7.8, 1.1, 0x365314), rect(-W + 12, W - 10, D - 9, D - 7.8, 0.12, green, { y0: 1.1, deco: true }))
    solids.push(rect(-W + 14, -W + 15.4, D - 8.8, D - 8.0, 0.35, 0x111827, { y0: 1.22, deco: true }))
    // Werkstatt hinter der Theke: Werkbank, Montageständer, Werkzeugwand
    solids.push(rect(W - 24, W - 12, D - 3.2, D - 1.8, 1.0, 0x6b7280), rect(W - 24, W - 12, D - 3.2, D - 1.8, 0.1, 0xfacc15, { y0: 1.0, deco: true }))
    solids.push(rect(-W + 14, -W + 15, D - 3, D - 1.8, 1.5, 0x374151), rect(-W + 14.2, -W + 14.8, D - 3.2, D - 3, 0.5, 0xef4444, { y0: 1.5, deco: true }))
    solids.push(rect(W - 24, W - 12, D - 1.5, D - 1.2, 1.4, 0x9ca3af, { deco: true }))
    for (let i = 0; i < 10; i++) solids.push(rect(W - 23.6 + i * 1.15, W - 23.2 + i * 1.15, D - 1.5, D - 1.45, 0.5, i % 3 ? 0x1f2937 : 0xef4444, { y0: 1.5, deco: true }))
    // Zubehörwand (Ost): Helme, Taschen, Reifen in Regalen
    solids.push(rect(W - 1.8, W - 0.6, -D + 4, D - 12, 2.6, 0x3f6212))
    for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) { const v = -D + 5 + i * ((2 * D - 20) / 12); solids.push(rect(W - 2.5, W - 1.8, v, v + 1.2, 0.5, [0xef4444, 0x2563eb, 0xfacc15, 0x111827, 0x16a34a, 0xf8fafc][(i + k) % 6], { y0: 0.4 + k * 0.75, deco: true })) }
    // Schild „Fahrradlädle“ über der Theke und Rahmen-Podest in der Raummitte (Rennrad im Schnitt)
    solids.push(rect(-W + 12, W - 10, D - 1.0, D - 0.6, 1.0, 0x1f2937, { y0: 3.0, deco: true }), rect(-W + 13, W - 11, D - 1.1, D - 0.9, 0.5, green, { y0: 3.25, deco: true }))
    const display: NonNullable<Poi['display']> = []
    const place = (u: number, v: number, kind: string, color: string, y: number, turn: number) => {
      const w = toW(u, v), a = toW(u, v + 1)
      solids.push(rect(u - 0.7, u + 0.7, v - 1.2, v + 1.2, 0.16, 0x1e293b, { y0: y, deco: true }), rect(u - 0.7, u + 0.7, v - 1.2, v - 1.0, 0.5, green, { y0: y + 0.16, deco: true }))
      display.push({ x: w.x, z: w.z, h: Math.atan2(a.x - w.x, a.z - w.z) + turn, kind, color, y: y + 0.16 })
    }
    // EG: 2 Reihen à 4: Rennräder vorn, Gravel dahinter (Raster wächst mit der Hausgröße)
    const gUs: number[] = []
    for (let u = -W + 16; u <= W - 10 && gUs.length < 4; u += Math.max(5.5, (2 * W - 30) / 4)) gUs.push(u)
    gUs.forEach((u, i) => { place(u, -D + 16, 'rennrad', cols[i % 4], 0, i % 2 ? 0.35 : -0.35); place(u, -D + 25, 'gravel', cols[i % 4], 0, i % 2 ? -0.35 : 0.35) })
    // OG: Mountainbikes hinten, davor die Teststrecke
    gUs.forEach((u, i) => { place(u, D - 10, 'hardtail', cols[i % 4], fl, i % 2 ? 0.3 : -0.3); place(u, D - 17, 'fully', cols[i % 4], fl, i % 2 ? -0.3 : 0.3) })
    // Teststrecke (OG): Rundkurs aus dunklem Belag mit gelben Randlinien, Kegel, Wippe, Hindernisbrett, Start/Ziel
    const tu0 = -W + 12, tu1 = W - 12, tv0 = -D + 7, tv1 = D - 24, tw = 2.2
    if (tu1 - tu0 > 14 && tv1 - tv0 > 8) {
      solids.push(rect(tu0, tu1, tv0, tv0 + tw, 0.03, 0x1f2937, { y0: fl, deco: true }), rect(tu0, tu1, tv1 - tw, tv1, 0.03, 0x1f2937, { y0: fl, deco: true }), rect(tu0, tu0 + tw, tv0, tv1, 0.03, 0x1f2937, { y0: fl, deco: true }), rect(tu1 - tw, tu1, tv0, tv1, 0.03, 0x1f2937, { y0: fl, deco: true }))
      solids.push(rect(tu0, tu1, tv0 + tw - 0.1, tv0 + tw, 0.04, 0xfacc15, { y0: fl, deco: true }), rect(tu0, tu1, tv1 - tw, tv1 - tw + 0.1, 0.04, 0xfacc15, { y0: fl, deco: true }), rect(tu0 + tw - 0.1, tu0 + tw, tv0, tv1, 0.04, 0xfacc15, { y0: fl, deco: true }), rect(tu1 - tw, tu1 - tw + 0.1, tv0, tv1, 0.04, 0xfacc15, { y0: fl, deco: true }))
      for (let i = 0; i < 8; i++) { const u = tu0 + 3 + i * ((tu1 - tu0 - 6) / 7); solids.push(rect(u - 0.15, u + 0.15, tv0 + 1.0, tv0 + 1.3, 0.35, i % 2 ? 0xf97316 : 0xf8fafc, { y0: fl, deco: true })) }
      const mu = (tu0 + tu1) / 2
      solids.push(rect(mu - 1.6, mu + 1.6, tv1 - 1.4, tv1 - 0.8, 0.22, 0x8b5a2b, { y0: fl, deco: true }), rect(mu - 0.1, mu + 0.1, tv1 - 1.45, tv1 - 0.75, 0.3, 0x4b5563, { y0: fl + 0.22, deco: true }))
      for (let i = 0; i < 6; i++) solids.push(rect(tu0 + 8 + i * 0.9, tu0 + 8.5 + i * 0.9, tv0 + 0.4, tv0 + 1.9, 0.1 + (i % 2) * 0.06, 0x6b7280, { y0: fl, deco: true }))
      for (let i = 0; i < 6; i++) solids.push(rect(tu0 + 0.2, tu0 + 0.9, tv0 + 1 + i * 0.9, tv0 + 1.4 + i * 0.9, 0.04, i % 2 ? 0x111827 : 0xf8fafc, { y0: fl + 0.03, deco: true }))
      solids.push(rect(tu0 - 0.1, tu0 + 0.5, tv0 + tw + 0.5, tv0 + tw + 1.1, 1.8, 0x1f2937, { y0: fl, deco: true }), rect(tu0 - 0.1, tu0 + 0.5, tv0 + tw + 0.4, tv0 + tw + 1.2, 0.5, 0xf8fafc, { y0: fl + 1.3, deco: true }))
    }
    p.display = display
    spot(-W + 10, D - 11.5, 4.6, 'bikes', 'Fahrradlädle öffnen')
    spot(-W + 10, -D + 4, 3.2, 'testride', 'Probefahrt: Rad ausleihen')
  } else {
    const beds: NonNullable<Poi['beds']> = []
    let i = 0
    for (let u = -W + 8; u + 3 < W - 3 && i < 12; u += 5) for (let v = -D + 10; v + 3 < D - 3 && i < 12; v += 6) {
      const blanket = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15][i % 4]
      solids.push(rect(u, u + 1.0, v, v + 2.1, 0.55, 0xf8fafc), rect(u, u + 1.0, v + 2.1, v + 2.25, 1.1, 0x94a3b8), rect(u + 0.1, u + 0.9, v + 1.5, v + 2.0, 0.15, 0xdbeafe, { y0: 0.55, deco: true }), rect(u + 0.05, u + 0.95, v + 0.1, v + 1.4, 0.2, blanket, { y0: 0.55, deco: true }))
      if (i % 2 === 0) solids.push(rect(u + 1.3, u + 1.4, v, v + 2.1, 1.9, 0x93c5fd, { deco: true }))
      const w = toW(u - 1.1, v + 1.0)
      beds.push({ x: w.x, z: w.z, h: Math.atan2(toW(u, v + 1).x - w.x, toW(u, v + 1).z - w.z) })
      i++
    }
    solids.push(rect(W - 10, W - 2, -D + 4, -D + 5.2, 1.1, 0xe5e7eb), rect(W - 10, W - 2, -D + 4, -D + 5.2, 0.12, 0xef4444, { y0: 1.1, deco: true }))
    p.beds = beds
    // Wartebänke, Rotkreuz-Teppich und Ankleidezimmer (Sanitäter-Dienst) an der Südwand
    solids.push(rect(-W + 14, -W + 20, -D + 6.5, -D + 7.3, 0.5, 0x2563eb), rect(-W + 14, -W + 20, -D + 6.2, -D + 6.5, 1.0, 0x1d4ed8), rect(-W + 24, -W + 25.2, -D + 3, -D + 6, 0.02, 0xef4444, { deco: true }), rect(-W + 23.4, -W + 25.8, -D + 4.2, -D + 4.8, 0.02, 0xef4444, { deco: true }))
    for (let i = 0; i < 4; i++) solids.push(rect(-W + 28 + i * 2.6, -W + 30 + i * 2.6, -D + 0.6, -D + 1.8, 2.3, i % 2 ? 0xdc2626 : 0xf8fafc), rect(-W + 28.4 + i * 2.6, -W + 29.6 + i * 2.6, -D + 1.8, -D + 1.9, 0.3, 0xdc2626, { y0: 1.6, deco: true }))
    spot(-W + 33, -D + 4.4, 3.2, 'dress', 'Ankleidezimmer: Sanitäter-Dienst')
  }
  // Bank (Schalterhalle + Obergeschoss auf Höhe 8,15) und Kaserne (2 Stockwerke à 5 m) haben ein 2. Stockwerk mit Treppe
  setSpecial(p.b, solids, p.kind === 'bank' ? { floors: 2, fh: 8.15, stair: 15 } : p.kind === 'army' ? { floors: 2, fh: 5, stair: 11 } : p.kind === 'fire' ? { floors: 2, fh: 5, stair: 12 } : p.kind === 'bikes' ? { floors: 2, fh: 5, stair: 12 } : undefined)
  const d = layoutOf(p.b).door
  return { ...p, x: d.x, z: d.z, nx: d.nx, nz: d.nz, solids, spots }
}

/** Haus-Daten zu einem Gebäude (für die Innenansicht) */
export const poiOf = (b: Bld): Poi | null => pois().find((p) => p.b === b) ?? null

/** Nächstes Haus in Reichweite der Tür (Karte, Hinweis) */
export function poiNear(x: number, z: number, y = 0): Poi | null {
  for (const p of pois()) if (Math.hypot(p.x - x, p.z - z) < POI_RANGE && y < 4.5) return p
  return null
}

/** Bedienstelle (Tresor, Theke, Gerät) in Reichweite, wenn man im Haus steht */
export function spotNear(x: number, z: number, y = 0): { poi: Poi; spot: Spot } | null {
  if (y > 9) return null
  const fl = y > 3 ? 1 : 0
  let best: { poi: Poi; spot: Spot; d: number } | null = null
  for (const p of pois()) for (const s of p.spots) {
    if ((s.fl ?? 0) !== fl) continue
    const d = Math.hypot(s.x - x, s.z - z)
    if (d < s.r && (!best || d < best.d)) best = { poi: p, spot: s, d }
  }
  return best
}

/** Aufwachplatz im Krankenhaus (zufälliges Bett) */
export function hospitalBed(): { x: number; z: number; h: number } {
  const h = pois().find((p) => p.kind === 'hospital')
  const beds = h?.beds ?? []
  if (!beds.length) return { x: 0, z: 0, h: 0 }
  return beds[Math.floor(Math.random() * beds.length)]
}
