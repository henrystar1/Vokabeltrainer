import { POI_WALL } from './poiWall'
import { initSchool } from './schoolRooms'
import { initAirport } from './airportRooms'
import { ARMY, city, type Bld } from './city'
import { canon, doorSide, layoutOf, setSpecial, type Solid } from './interior'
import { CS } from './casino'
import { POLICE_FIX, polSize } from './policePlan'
import { MU, MU_MOEBEL, MU_WALLS, STUECKE } from './museum'
import { ARMY_FIX, POLICE_UP, type StFix } from './stock'
import { BEDS, FIRE_FIX, HOSP_FIX } from './rescuePlan'
import { FIX, SHOP_SIZE, shopPlan, vaultRoom, type Fix, type LootKind } from './shopPlan'

/** Besondere Häuser der Stadt mit Einrichtung: Bank (Tresen + Tresor), Shop (Theke), Fitnessstudio (Geräte), Krankenhaus (Betten, hier wacht man nach dem Tod auf). Feste Auswahl, überall gleich. */
export type PoiKind = 'bank' | 'shop' | 'gym' | 'hospital' | 'police' | 'weapons' | 'army' | 'fire' | 'bikes' | 'jewel' | 'cars' | 'factory' | 'casino' | 'arcade' | 'paintball' | 'clothes' | 'museum'
export type SpotKind = 'vault' | 'loot' | 'counter' | 'machine' | 'armory' | 'steal' | 'dress' | 'atm' | 'weapons' | 'vest' | 'tank' | 'heli' | 'armycar' | 'climb' | 'rifle' | 'sniper' | 'pole' | 'rest' | 'kitchen' | 'bikes' | 'testride' | 'cars' | 'fab' | 'bag' | 'hub' | 'file' | 'kraft' | 'clothes'
export interface Spot { x: number; z: number; r: number; kind: SpotKind; label: string; /** Geschoss (0 unten, 1 oben) */ fl?: number; /** Bereich der Website, der sich hier öffnet (features/world) */ to?: string }
/** Gefängniszelle: Vorderseite von a nach b, Tür zwischen d0 und d1 (m ab a), Mitte und Blick zur Tür */
export interface Cell { a: { x: number; z: number }; b: { x: number; z: number }; d0: number; d1: number; x: number; z: number; h: number; gate: Solid }
/** Lüftungsweg vom Tunnel in den Tresor: Standplatz im Tunnel, Tunnelwand (z), Schachtmitte und Ausstieg im Tresorraum */
export interface Vent { stand: { x: number; z: number }; wall: number; duct: { x: number; z: number }; out: { x: number; z: number } }
export interface Poi {
  id: string; kind: PoiKind; name: string; b: Bld
  /** Tür (Welt) und Blick nach draußen */
  x: number; z: number; nx: number; nz: number
  solids: Solid[]; spots: Spot[]
  /** Einrichtung (kanonische Koordinaten), Drehung des Hauses, Beute und Tresortür-Hindernis (h = 0: offen) */
  fix?: Fix[]; rot?: number; loot?: Loot[]; gate?: Solid; /** Casino: Personaltür */ gate2?: Solid
  /** Tresortür (Welt): Mitte, Blickrichtung in den Raum, Breite */
  vault?: { x: number; z: number; nx: number; nz: number; w: number }
  /** Bett-Plätze (Aufwachen nach dem Tod): Standort neben dem Bett und Blickrichtung */
  beds?: Array<{ x: number; z: number; h: number }>
  /** Ausgestellte Fahrräder (Fahrradlädle): Standort, Blickrichtung, Bauart, Farbe */
  cells?: Cell[]
  vent?: Vent
  /** Kasse, die man ausrauben kann (Standort davor) */
  till?: { x: number; z: number }
  display?: Array<{ x: number; z: number; h: number; kind: string; color: string; y: number }>
}
export interface Loot { id: string; x: number; z: number; y: number; kind: LootKind; glass: boolean }
export const POI_COLOR: Record<PoiKind, string> = { bank: '#facc15', shop: '#22d3ee', gym: '#f472b6', hospital: '#ef4444', police: '#3b82f6', weapons: '#f97316', army: '#65a30d', fire: '#f59e0b', bikes: '#84cc16', jewel: '#e879f9', cars: '#38bdf8', factory: '#fb923c', casino: '#f43f5e', arcade: '#d946ef', paintball: '#f97316', clothes: '#fb7185', museum: '#d6b36a' }
export const POI_LETTER: Record<PoiKind, string> = { bank: 'B', shop: 'S', gym: 'F', hospital: '+', police: 'P', weapons: 'W', army: 'A', fire: 'F', bikes: 'R', jewel: 'J', cars: 'A', factory: '⚙', casino: 'C', arcade: 'G', paintball: 'L', clothes: 'K', museum: 'M' }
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
      shopLot(b, kind)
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
  { const b = c.buildings.find((q) => q.kind === 'jewel'); if (b) out.push(furnish({ id: 'jewel0', kind: 'jewel', name: 'Juwelier', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'cars'); if (b) out.push(furnish({ id: 'cars0', kind: 'cars', name: 'Autohaus', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'factory'); if (b) out.push(furnish({ id: 'factory0', kind: 'factory', name: 'Fabrik', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'arcade'); if (b) out.push(furnish({ id: 'arcade0', kind: 'arcade', name: 'Spielhalle', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'casino'); if (b) out.push(furnish({ id: 'casino0', kind: 'casino', name: 'Casino', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'paintball'); if (b) out.push(furnish({ id: 'halle0', kind: 'paintball', name: 'Paintball & Lasertag', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'clothes'); if (b) out.push(furnish({ id: 'mode0', kind: 'clothes', name: 'Klamottenladen', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  { const b = c.buildings.find((q) => q.kind === 'museum'); if (b) out.push(furnish({ id: 'museum0', kind: 'museum', name: 'Stadtmuseum', b, x: 0, z: 0, nx: 0, nz: 0, solids: [], spots: [] })) }
  cache = out
  return out
}

/** Aus dem Wohnblock wird ein flacher Ladenbau an der Straßenseite; dahinter bleibt ein Hof */
function shopLot(b: Bld, kind: PoiKind): void {
  const sz = SHOP_SIZE[kind]; if (!sz) return
  const rot = doorSide(b), { cw, cd, toW } = canon(b), w = Math.min(cw, sz[0]), d = Math.min(cd, sz[1]), p = toW(0, -(cd - d) / 2)
  b.door = rot; b.x = p.x; b.z = p.z; b.w = rot % 2 ? d : w; b.d = rot % 2 ? w : d; b.h = sz[2]; b.yd = 0; b.hid = true; b.shop = true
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
  const spot = (u: number, v: number, r: number, kind: SpotKind, label: string, fl = 0, to?: string) => { const w = toW(u, v); spots.push({ x: w.x, z: w.z, r, kind, label, fl, ...(to ? { to } : {}) }) }
  const moebel = (l: readonly StFix[]) => { for (const f of l) solids.push(rect(f.u - f.w / 2, f.u + f.w / 2, f.v - f.d / 2, f.v + f.d / 2, f.h, 0, { ghost: true, ...(f.f ? { y0: 5 } : {}) })) }
  const plan = shopPlan(p.kind, W, D)
  if (plan) {
    p.fix = plan.fix; p.rot = doorSide(p.b)
    for (const f of plan.fix) { if (f.k === 'arch') { for (const x of [-3.1, 3.1]) solids.push(rect(f.u + x - 0.42, f.u + x + 0.42, f.v - 0.42, f.v + 0.42, 4, 0, { ghost: true })); continue } const [w, d, h] = FIX[f.k], a = f.t % 2 ? d / 2 : w / 2, b = f.t % 2 ? w / 2 : d / 2; solids.push(rect(f.u - a, f.u + a, f.v - b, f.v + b, h, 0, { ghost: true })) }
    for (const q of plan.spots) spot(q.u, q.v, q.r, q.kind, q.label, 0, q.to)
    if (p.kind === 'gym') p.till = toW(-W + 17.6, -D + 4.6); else { const k = p.spots.concat(spots).find((q) => q.kind === 'counter' || q.kind === 'bikes' || q.kind === 'weapons'); if (k) p.till = { x: k.x, z: k.z } }
    if (plan.loot.length) p.loot = plan.loot.map((q, i) => { const w = toW(q.u, q.v); return { id: `${p.id}-${i}`, x: w.x, z: w.z, y: q.y, kind: q.kind, glass: q.glass } })
  }
  if (p.kind === 'bank') {
    // Tresorraum: massive Wände, die Tür ist ein eigenes Hindernis und verschwindet nach dem Bohren
    const vr = vaultRoom(W, D), g = vr.gate
    for (const w of vr.walls) solids.push(rect(w[0], w[1], w[2], w[3], vr.h, 0, { ghost: true }))
    p.gate = rect(g[0], g[1], g[2], g[3], vr.h, 0, { ghost: true }); solids.push(p.gate)
    const gu = (g[0] + g[1]) / 2; spot(gu, g[2] - 1.8, 3.2, 'vault', 'Tresor aufbohren')
    for (let i = 0; i < 2; i++) { const v = 1 + i * 5; solids.push(rect(-W + 0.5, -W + 1.7, v, v + 1.4, 2.0, 0x1e3a8a), rect(-W + 1.7, -W + 1.78, v + 0.2, v + 1.2, 0.5, 0x22c55e, { y0: 1.35, deco: true }), rect(-W + 1.7, -W + 1.78, v + 0.3, v + 1.1, 0.12, 0x111827, { y0: 0.95, deco: true })); spot(-W + 3.2, v + 0.7, 2.2, 'atm', 'Geldautomat knacken') }
    // Lüftungsschacht aus dem Tunnel unter der Straße hinter der Bank: endet in der vorderen Ecke des Tresorraums
    { const q = toW(W - 14.3, D - 13.1), o = toW(W - 11.2, D - 13.1); p.vent = { stand: { x: q.x, z: -125.8 }, wall: -127, duct: q, out: o }; solids.push(rect(W - 14.95, W - 13.65, D - 13.75, D - 12.45, 2.5, 0, { ghost: true })) }
    // Geldautomaten vor dem Haus (Weltkoordinaten, links und rechts der Tür)
    for (const du of [8, 22]) spots.push({ x: p.b.x + du, z: p.b.z - p.b.d / 2 - 1.6, r: 2.2, kind: 'atm', label: 'Geldautomat knacken' })
    const m = toW(gu, g[2]), f = toW(gu, g[2] - 1), L = Math.hypot(f.x - m.x, f.z - m.z) || 1
    p.vault = { x: m.x, z: m.z, nx: (f.x - m.x) / L, nz: (f.z - m.z) / L, w: g[1] - g[0] }
  } else if (p.kind === 'casino') {
    // Hinter dem Spielsaal: Lasergang und Tresorraum (casino.ts), gezeichnet in casinoMesh.ts
    const q = CS, wall = (u0: number, u1: number, v0: number, v1: number) => solids.push(rect(u0, u1, v0, v1, q.H - 0.5, 0, { ghost: true }))
    wall(-W + 0.4, q.door[0], q.v0, q.v1); wall(q.door[1], W - 0.4, q.v0, q.v1); wall(-W + 0.4, q.hall.u1, q.hall.v1, q.hall.v1 + 0.5); wall(q.hall.u1, q.vault.u0, q.v1, q.gate[0]); wall(q.hall.u1, q.vault.u0, q.gate[1], D - 0.4)
    p.gate2 = rect(q.door[0], q.door[1], q.v0, q.v1, q.H - 0.5, 0, { ghost: true }); p.gate = rect(q.hall.u1, q.vault.u0, q.gate[0], q.gate[1], q.H - 0.5, 0, { ghost: true }); solids.push(p.gate2, p.gate)
  } else if (p.kind === 'police') {
    moebel(POLICE_UP); spot(-14, -15.6, 3, 'kitchen', 'Pausenraum: etwas essen (Leben auffüllen)', 1); spot(-20.6, -13.8, 2.4, 'rest', 'Kurz hinsetzen (Leben auffüllen)', 1); spot(-26, 12.6, 2.8, 'kraft', 'Trainieren (90 Sekunden schneller rennen)', 1); spot(26, -10, 2.6, 'hub', 'Dienst-App am Rechner öffnen', 1, '/dienst'); spot(27.5, 15.6, 3, 'dress', 'Bereitschaft: Polizei-Dienst', 1)
    // Grundriss in policePlan.ts, Modelle in policeMesh.ts: hier nur Hindernisse, Zellen und Bedienstellen
    const gh = (u0: number, u1: number, v0: number, v1: number, h: number) => { const r = rect(u0, u1, v0, v1, h, 0, { ghost: true }); solids.push(r); return r }
    for (const f of POLICE_FIX) {
      const q = polSize(f); if (q) gh(f.u - q[0] / 2, f.u + q[0] / 2, f.v - q[1] / 2, f.v + q[1] / 2, q[2])
      if (f.k === 'glasraum') { const a = f.w! / 2, c = f.d! / 2; gh(f.u - a - 0.1, f.u - a + 0.1, f.v - c, f.v + c, 3); gh(f.u + a - 0.1, f.u + a + 0.1, f.v - c, f.v + c, 3); gh(f.u - a, f.u + a, f.v + c - 0.1, f.v + c + 0.1, 3); gh(f.u - a + 2, f.u + a, f.v - c - 0.1, f.v - c + 0.1, 3); gh(f.u - 0.95, f.u + 0.95, f.v - 0.5, f.v + 0.5, 0.8) }
      if (f.k === 'karte') for (let i = 0; i < 3; i++) gh(f.u - 3.75 + i * 2.6, f.u - 1.45 + i * 2.6, f.v - 2.95, f.v - 1.85, 1.3)
      if (f.k !== 'zelle') continue
      const u = f.u, gate = gh(u + 2, u + 3.6, D - 6, D - 5.8, 2.6), a = toW(u, D - 5.9), b = toW(u + 6, D - 5.9), m = toW(u + 3.4, D - 4.4), o = toW(u + 3.4, D - 9)
      ;(p.cells ??= []).push({ a, b, d0: 2, d1: 3.6, x: m.x, z: m.z, h: Math.atan2(o.x - m.x, o.z - m.z), gate })
      gh(u, u + 6, D - 1.4, D - 0.6, 2.6); gh(u, u + 0.3, D - 6, D - 1.4, 2.6); gh(u + 5.7, u + 6, D - 6, D - 1.4, 2.6); gh(u, u + 2, D - 6, D - 5.8, 2.6); gh(u + 3.6, u + 6, D - 6, D - 5.8, 2.6); gh(u + 0.4, u + 2.6, D - 2.4, D - 1.4, 0.5)
    }
    spot(W - 6.75, D - 14.4, 3.4, 'armory', 'Waffenkammer aufbrechen')
    spot(0.3, D - 3.6, 3, 'bag', 'Deine Tasche holen')
    spot(-W + 4, 6.5, 3.2, 'steal', 'SWAT-Wagen klauen')
    spot(W - 8, -D + 4.4, 3.2, 'dress', 'Ankleidezimmer: Polizei-Dienst')
    spot(3.6, -D + 7, 2.6, 'hub', 'Verwaltung öffnen', 0, '/verwaltung')
    spot(13, D - 5, 3.4, 'file', 'Eigene Akte löschen (Sterne weg)')
  } else if (p.kind === 'fire') {
    // Grundriss in rescuePlan.ts, Modelle in rescueMesh.ts: hier nur Hindernisse und Bedienstellen
    for (const f of FIRE_FIX) solids.push(rect(f.u - f.w / 2, f.u + f.w / 2, f.v - f.d / 2, f.v + f.d / 2, f.h, 0, { ghost: true, ...(f.f ? { y0: 5 } : {}), ...(f.deco ? { deco: true } : {}) }))
    spot(-W + 20, -D + 4.4, 3.2, 'dress', 'Ankleidezimmer: Feuerwehr-Dienst')
    for (let i = 0; i < 6; i++) spot(-W + 6.8 + i * 5.5, D - 6.2, 2.0, 'rest', 'Im Bett ausruhen (Leben auffüllen)', 1)
    spot(W - 10, D - 5.5, 2.8, 'kitchen', 'Küche: etwas essen (Leben auffüllen)', 1)
    spot(-W + 30.5, 0.5, 2.6, 'pole', 'Rutschstange: runter in die Fahrzeughalle', 1)
  } else if (p.kind === 'museum') {
    // Grundriss in museum.ts, Modell in museumMesh.ts: Wände, Ausstellung, Vitrinen und das Gitter der Schatzkammer
    for (const [u0, u1, v0, v1] of MU_WALLS) solids.push(rect(u0, u1, v0, v1, MU.H - 0.5, 0, { ghost: true }))
    for (const [u, v, w, d, h] of MU_MOEBEL) solids.push(rect(u - w / 2, u + w / 2, v - d / 2, v + d / 2, h, 0, { ghost: true }))
    for (const q of STUECKE) if (q.glas) { const r = q.art === 'diamant' ? 0.7 : 0.55; solids.push(rect(q.u - r, q.u + r, q.v - r, q.v + r, 1.9, 0, { ghost: true })) }
    p.gate = rect(MU.gitter[0], MU.gitter[1], MU.wand, MU.wand + 0.4, 4, 0, { ghost: true }); solids.push(p.gate)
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
    moebel(ARMY_FIX); spot(18.6, 2.4, 2.6, 'kitchen', 'Kantine: etwas essen (Leben auffüllen)'); spot(5.4, -6.7, 2, 'file', 'Funkraum: Alarm abschalten (Sterne weg)'); spot(-8, 4, 2.4, 'rest', 'Im Bett ausruhen (Leben auffüllen)', 1); spot(13, 5, 3, 'kraft', 'Trainieren (90 Sekunden schneller rennen)', 1); spot(8, -7.4, 2.4, 'clothes', 'Kleiderkammer: andere Kleidung', 1)
    for (let t = -40; t <= 40; t += 10) {
      const H = ARMY.half
      spots.push({ x: ARMY.cx + t, z: ARMY.cz + H, r: 3.4, kind: 'climb', label: 'Zaun überklettern' }, { x: ARMY.cx - H, z: ARMY.cz + t, r: 3.4, kind: 'climb', label: 'Zaun überklettern' }, { x: ARMY.cx + H, z: ARMY.cz + t, r: 3.4, kind: 'climb', label: 'Zaun überklettern' })
      if (Math.abs(t) > ARMY.gate + 3) spots.push({ x: ARMY.cx + t, z: ARMY.cz - H, r: 3.4, kind: 'climb', label: 'Zaun überklettern' })
    }
    for (const v of ARMY.vehicles) spots.push({ x: v.x, z: v.z, r: v.kind === 'heli' ? 6 : 5, kind: v.kind, label: v.kind === 'tank' ? 'Panzer klauen' : v.kind === 'heli' ? 'Hubschrauber klauen' : 'Waffenauto klauen' })
  } else if (p.kind === 'bikes') {
    // Fahrradlädle: 2 Etagen (Treppe links vom Eingang). EG: Rennräder und Gravel auf Podesten, Zubehör, Theke, Werkstatt.
    // OG (Höhe 5 m): Mountainbikes (Hardtail, Fully) und die Teststrecke (Rundkurs mit Kegeln, Wippe und Start/Ziel).
    const fl = 5, green = 0x84cc16
    const cols = ['#dc2626', '#2563eb', '#16a34a', '#facc15']
    const display: NonNullable<Poi['display']> = []
    const place = (u: number, v: number, kind: string, color: string, y: number, turn: number) => {
      const w = toW(u, v), a = toW(u, v + 1)
      solids.push(rect(u - 0.7, u + 0.7, v - 1.2, v + 1.2, 0.16, 0x1e293b, { y0: y, deco: true }), rect(u - 0.7, u + 0.7, v - 1.2, v - 1.0, 0.5, green, { y0: y + 0.16, deco: true }))
      display.push({ x: w.x, z: w.z, h: Math.atan2(a.x - w.x, a.z - w.z) + turn, kind, color, y: y + 0.16 })
    }
    // EG: ein Rennrad und ein Gravel, OG: ein Hardtail und ein Fully – Farben gibt es an der Theke
    const gUs: number[] = []
    for (let u = -W + 13.5; u <= W - 4.5 && gUs.length < 4; u += Math.max(4.4, (2 * W - 30) / 4)) gUs.push(u)
    { const a = gUs[0], b = gUs[gUs.length - 1]; place(a, -D + 16, 'rennrad', cols[0], 0, -0.35); place(b, -D + 16, 'gravel', cols[1], 0, 0.35) }
    // OG: Mountainbikes hinten, davor die Teststrecke
    { const a = gUs[0], b = gUs[gUs.length - 1]; place(a, D - 10, 'hardtail', cols[2], fl, -0.3); place(b, D - 10, 'fully', cols[3], fl, 0.3) }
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
  } else if (p.kind === 'cars') {
    // Ausstellung: fünf Autos auf flachen Podesten hinter der Glasfront
    const show: Array<[number, string, string]> = [[-6.5, 'sportwagen', '#c81e2b'], [0.5, 'suv', '#1f3f6e'], [7.5, 'oldtimer', '#e6dcc2'], [14.5, 'supercar', '#ef8b1f'], [21.5, 'limousine', '#20242a']], display: NonNullable<Poi['display']> = []
    show.forEach(([u, kind, color], i) => { const w = toW(u, -D + 9), a = toW(u, -D + 8), side = i % 2 ? 0.35 : -0.35; display.push({ x: w.x, z: w.z, h: Math.atan2(a.x - w.x, a.z - w.z) + side, kind, color, y: 0.42 }); solids.push(rect(u - 2.8, u + 2.8, -D + 5.6, -D + 12.4, 0.14, 0xd9dde0), rect(u - 1.5, u + 1.5, -D + 6.4, -D + 11.6, 1.5, 0, { ghost: true })) })
    p.display = display
  } else if (p.kind === 'hospital') {
    for (const f of HOSP_FIX) solids.push(rect(f.u - f.w / 2, f.u + f.w / 2, f.v - f.d / 2, f.v + f.d / 2, f.h, 0, { ghost: true, ...(f.deco ? { deco: true } : {}) }))
    p.beds = BEDS.map(([u, v]) => { const w = toW(u - 1.3, v - 0.4), a = toW(u - 1.3, v - 1.4); return { x: w.x, z: w.z, h: Math.atan2(a.x - w.x, a.z - w.z) } })
    spot(-W + 33, -D + 4.4, 3.2, 'dress', 'Ankleidezimmer: Sanitäter-Dienst')
  }
  // Bank (Schalterhalle + Obergeschoss auf Höhe 8,15) und Kaserne (2 Stockwerke à 5 m) haben ein 2. Stockwerk mit Treppe
  setSpecial(p.b, solids, p.kind === 'bank' ? { floors: 2, fh: 8.15, stair: 15 } : p.kind === 'hospital' ? { floors: 1, fh: 5, stair: 0 } : p.kind === 'army' ? { floors: 2, fh: 5, stair: 11 } : p.kind === 'fire' || p.kind === 'police' ? { floors: 2, fh: 5, stair: 12 } : p.kind === 'bikes' ? { floors: 2, fh: 5, stair: 12 } : SHOP_SIZE[p.kind] ? { floors: 1, fh: p.b.h - 0.4, stair: 0 } : undefined)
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
