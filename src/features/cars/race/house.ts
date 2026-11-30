import { GARAGES, city, type Bld } from './city'
import { layoutOf } from './interior'
import { PARK } from './parkhaus'
import { poiOf } from './poi'
import { yardSides } from './houseDecor'

/** Häuser kaufen: Preis (Server-Preis in supabase/migrations/0120 muss gleich sein), Hausnummer, Möbelkatalog und Garagentor. */
export const HOUSE_PRICE = 3000
/** Möbel pro Geschoss (Server: 0123 erlaubt insgesamt 400) */
export const MAX_FURN = 80
export const MAX_FURN_TOTAL = 400
export const MAX_GARAGE = 6

let ids: Map<Bld, number> | null = null
/** Stabile Hausnummer (Index in der Stadtliste; Stadt wird mit festem Startwert erzeugt) */
export function houseId(b: Bld): number {
  if (!ids) { ids = new Map(); city().buildings.forEach((x, i) => ids!.set(x, i)) }
  return ids.get(b) ?? -1
}
export const houseById = (id: number): Bld | null => city().buildings[id] ?? null

/** Normale Wohn-/Bürohäuser, keine Sonder- oder Garagenhäuser */
export function houseEligible(b: Bld): boolean {
  if (b.kind || b.hid || b.lo !== undefined || b.col !== undefined) return false
  if (b.w < 16 || b.d < 16 || b.h > 70) return false
  if (Math.abs(b.x - PARK.cx) < 60 && Math.abs(b.z - PARK.cz) < 60) return false
  if (GARAGES.some((g) => Math.abs(b.x - g.bx) < 60 && Math.abs(b.z - g.bz) < 60)) return false
  if (poiOf(b)) return false
  return houseId(b) >= 0
}

/** Garagentor an der Außenwand (Breite 5, Höhe 3,2), neben der Haustür auf derselben Wand */
export interface GarageDoor { x: number; z: number; nx: number; nz: number; /** Tangente (entlang der Wand) */ tx: number; tz: number; w: number; h: number }
export function garageDoor(b: Bld): GarageDoor {
  const d = layoutOf(b).door, tx = -d.nz, tz = d.nx
  const len = d.nz !== 0 ? b.w : b.d
  const ct = b.x * tx + b.z * tz, td = d.x * tx + d.z * tz // Tangentenkoordinate: Wandmitte und Haustür
  const lim = len / 2 - 3.4 // das Tor (5 m breit + Rahmen) muss ganz auf die Wand passen
  const pref = b.c % 2 ? 1 : -1
  for (const off of [9 * pref, -9 * pref, 7.5 * pref, -7.5 * pref, 6.5 * pref, -6.5 * pref]) {
    const t = td + off
    if (Math.abs(t - ct) <= lim) return { x: d.x + tx * off, z: d.z + tz * off, nx: d.nx, nz: d.nz, tx, tz, w: 5, h: 3.2 }
  }
  // Wand zu kurz: Tor mittig an der Rückseite
  const back = { nx: -d.nx, nz: -d.nz }
  const px = b.x + back.nx * (b.w / 2), pz = b.z + back.nz * (b.d / 2)
  return { x: d.nx !== 0 ? px : b.x, z: d.nz !== 0 ? pz : b.z, nx: back.nx, nz: back.nz, tx: -back.nz, tz: back.nx, w: 5, h: 3.2 }
}
/** Punkt 4 m vor dem Tor (Wagen rollt hier ein und wieder heraus) */
export const garageOut = (g: GarageDoor, dist = 4): { x: number; z: number } => ({ x: g.x + g.nx * dist, z: g.z + g.nz * dist })

export interface FurnDef { id: string; name: string; icon: string; w: number; d: number; h: number; color: number; /** nur in der Villa wählbar */ lux?: boolean; /** ohne Kollision (Teppich, Kronleuchter) */ deco?: boolean }
export const FURNITURE: ReadonlyArray<FurnDef> = [
  { id: 'bed', name: 'Bett', icon: '🛏️', w: 2, d: 1.5, h: 0.6, color: 0x93c5fd },
  { id: 'sofa', name: 'Sofa', icon: '🛋️', w: 2.2, d: 0.9, h: 0.8, color: 0xb45309 },
  { id: 'table', name: 'Tisch', icon: '🍽️', w: 1.6, d: 0.9, h: 0.75, color: 0x92400e },
  { id: 'chair', name: 'Stuhl', icon: '🪑', w: 0.5, d: 0.5, h: 0.9, color: 0x78350f },
  { id: 'shelf', name: 'Regal', icon: '📚', w: 1.6, d: 0.4, h: 2, color: 0x7c2d12 },
  { id: 'tv', name: 'Fernseher', icon: '📺', w: 1.2, d: 0.35, h: 0.8, color: 0x111827 },
  { id: 'fridge', name: 'Kühlschrank', icon: '🧊', w: 0.7, d: 0.7, h: 1.8, color: 0xe5e7eb },
  { id: 'plant', name: 'Pflanze', icon: '🪴', w: 0.5, d: 0.5, h: 1.1, color: 0x15803d },
  { id: 'rug', name: 'Teppich', icon: '🟥', w: 2.4, d: 1.6, h: 0.04, color: 0xb91c1c },
  { id: 'lamp', name: 'Stehlampe', icon: '💡', w: 0.4, d: 0.4, h: 1.7, color: 0xfde68a },
  // Luxus (nur Villa)
  { id: 'kingbed', name: 'Kingsize-Bett', icon: '🛏️', w: 2.2, d: 2.1, h: 1.1, color: 0x7c2d3a, lux: true },
  { id: 'lsofa', name: 'Ecksofa', icon: '🛋️', w: 3.2, d: 1.9, h: 0.85, color: 0xd6d3d1, lux: true },
  { id: 'wardrobe', name: 'Kleiderschrank', icon: '🚪', w: 2, d: 0.6, h: 2.3, color: 0xf5f5f4, lux: true },
  { id: 'piano', name: 'Flügel', icon: '🎹', w: 1.5, d: 1.5, h: 1.0, color: 0x0b0b0e, lux: true },
  { id: 'bar', name: 'Bar', icon: '🍸', w: 2.4, d: 0.8, h: 1.06, color: 0x2b1a10, lux: true },
  { id: 'jacuzzi', name: 'Whirlpool', icon: '🛁', w: 2, d: 2, h: 0.7, color: 0xf8fafc, lux: true },
  { id: 'fireplace', name: 'Kamin', icon: '🔥', w: 1.8, d: 0.6, h: 1.3, color: 0x78716c, lux: true },
  { id: 'pooltable', name: 'Billardtisch', icon: '🎱', w: 2.4, d: 1.3, h: 0.85, color: 0x15803d, lux: true },
  { id: 'wine', name: 'Weinschrank', icon: '🍷', w: 0.9, d: 0.5, h: 2, color: 0x2b1a10, lux: true },
  { id: 'statue', name: 'Marmorstatue', icon: '🗿', w: 0.7, d: 0.7, h: 1.9, color: 0xece8e1, lux: true },
  { id: 'aquarium', name: 'Aquarium', icon: '🐠', w: 1.8, d: 0.5, h: 1.3, color: 0x38bdf8, lux: true },
  { id: 'kitchen', name: 'Kochinsel', icon: '🍳', w: 2.4, d: 1, h: 0.96, color: 0x1f2937, lux: true },
  { id: 'bath', name: 'Badewanne', icon: '🛀', w: 1.8, d: 0.8, h: 0.6, color: 0xf8fafc, lux: true },
  { id: 'desk', name: 'Schreibtisch', icon: '🖥️', w: 1.8, d: 0.8, h: 0.78, color: 0x2b1a10, lux: true },
  { id: 'chandelier', name: 'Kronleuchter', icon: '✨', w: 1.2, d: 1.2, h: 0.9, color: 0xd4af37, lux: true, deco: true },
]
export const isLux = (id: string): boolean => !!furnDef(id)?.lux
export interface Furn { k: string; /** Abstand zur Hausmitte (m) */ x: number; z: number; /** gedreht um 90° */ r: 0 | 1; /** Geschoss (0 = Erdgeschoss, fehlt = 0) */ f?: number }
export const furnDef = (id: string): FurnDef | undefined => FURNITURE.find((f) => f.id === id)
export function sanitizeFurn(j: unknown, b: Bld): Furn[] {
  if (!Array.isArray(j)) return []
  const out: Furn[] = []
  const maxF = layoutOf(b).floors, perFloor = new Array<number>(maxF).fill(0)
  for (const o of j as Array<Record<string, unknown>>) {
    if (!o || typeof o.k !== 'string' || !furnDef(o.k) || typeof o.x !== 'number' || typeof o.z !== 'number') continue
    const fl = Math.max(0, Math.min(maxF - 1, Math.floor(Number(o.f) || 0)))
    if (perFloor[fl] >= MAX_FURN) continue
    perFloor[fl]++
    const it: Furn = { k: o.k, x: Math.max(-b.w / 2 + 0.5, Math.min(b.w / 2 - 0.5, o.x)), z: Math.max(-b.d / 2 + 0.5, Math.min(b.d / 2 - 0.5, o.z)), r: o.r === 1 ? 1 : 0 }
    if (fl > 0) it.f = fl
    out.push(it)
    if (out.length >= MAX_FURN_TOTAL) break
  }
  return out
}
export interface StoredCar { kind: string; color: string }
export function sanitizeGarage(j: unknown): StoredCar[] {
  if (!Array.isArray(j)) return []
  return (j as Array<Record<string, unknown>>).filter((o) => o && typeof o.kind === 'string' && typeof o.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.color)).slice(0, MAX_GARAGE).map((o) => ({ kind: o.kind as string, color: o.color as string }))
}
/** Wandfarben (Außen und Innen); null = Original mit Fenstertextur */
export const WALL_COLORS: ReadonlyArray<{ hex: string; name: string }> = [
  { hex: '#f1ead8', name: 'Creme' }, { hex: '#ffffff', name: 'Weiß' }, { hex: '#e5c07b', name: 'Sand' }, { hex: '#c2410c', name: 'Ziegelrot' },
  { hex: '#93c5fd', name: 'Himmelblau' }, { hex: '#86efac', name: 'Mintgrün' }, { hex: '#fca5a5', name: 'Rosé' }, { hex: '#a8a29e', name: 'Betongrau' },
  { hex: '#1f2937', name: 'Anthrazit' }, { hex: '#fde047', name: 'Gelb' },
]
export const sanitizeWall = (j: unknown): string | null => (typeof j === 'string' && /^#[0-9a-fA-F]{6}$/.test(j) ? j : null)
/** Wandfarben der gekauften Häuser (Hausnummer → Farbe), vom Spiel gepflegt und vom Innenraum gelesen */
export const wallColors = new Map<number, string>()
/** Haustypen (auswählbar beim Einrichten); die Villa braucht Admin oder über 1 Billion Koins (Server prüft mit) */
export type HouseStyle = 'standard' | 'landhaus' | 'villa'
export const HOUSE_STYLES: ReadonlyArray<{ id: HouseStyle; name: string; info: string }> = [
  { id: 'standard', name: 'Stadthaus', info: 'Das normale Haus mit Garten, Zaun und Balkonen.' },
  { id: 'landhaus', name: 'Landhaus', info: 'Rotes Satteldach mit Schornstein, Fensterläden, Holzzaun.' },
  { id: 'villa', name: 'Glas-Villa', info: 'Glasfassade, Pool im Garten, Terrasse, Marmor und Luxus-Möbel.' },
]
export const sanitizeStyle = (j: unknown): HouseStyle => (j === 'landhaus' || j === 'villa' ? j : 'standard')
/** Mindestvermögen für die Villa: 1 Billion Koins */
export const VILLA_MIN = 1_000_000_000_000n
export const villaAllowed = (total: bigint, admin: boolean): boolean => admin || total >= VILLA_MIN
/** Stil der gekauften Häuser (Hausnummer → Stil), vom Spiel gepflegt */
export const houseStyles = new Map<number, HouseStyle>()
export interface HouseData { bld: number; furn: Furn[]; garage: StoredCar[]; wall: string | null; style: HouseStyle }
export function parseHouses(j: unknown): HouseData[] {
  if (!Array.isArray(j)) return []
  const out: HouseData[] = []
  for (const o of j as Array<Record<string, unknown>>) {
    const bld = Number(o?.bld), b = Number.isInteger(bld) ? houseById(bld) : null
    if (b) out.push({ bld, furn: sanitizeFurn(o.furniture, b), garage: sanitizeGarage(o.garage), wall: sanitizeWall(o.wall), style: sanitizeStyle(o.style) })
  }
  return out
}

/** Überwachungskamera an einer Hauswand (Position, Blickrichtung nach außen) */
export interface WallCam { id: number; x: number; y: number; z: number; /** Blickrichtung (Gierwinkel) */ yaw: number }
let cams: WallCam[] | null = null
/** An (fast) jedem Haus hängt eine Kamera an der Eingangswand, in der Ecke */
export function wallCams(): WallCam[] {
  if (cams) return cams
  cams = []
  city().buildings.forEach((b, i) => {
    if (b.hid || b.lo !== undefined || b.w < 12 || b.d < 12) return
    const d = layoutOf(b).door, tx = -d.nz, tz = d.nx
    const len = d.nz !== 0 ? b.w : b.d
    const ct = b.x * tx + b.z * tz, td = d.x * tx + d.z * tz
    // Ecke der Eingangswand (Abstand von der Wandmitte), weit genug von der Tür; immer auf der Wand
    let t = ct + (len / 2 - 1.2) * (i % 2 ? 1 : -1)
    if (Math.abs(t - td) < 2.8) t = ct - (len / 2 - 1.2) * (i % 2 ? 1 : -1)
    t = Math.max(ct - len / 2 + 1, Math.min(ct + len / 2 - 1, t))
    const off = t - td
    cams!.push({ id: i, x: d.x + tx * off + d.nx * 0.5, y: Math.min(b.h - 1, 4.6), z: d.z + tz * off + d.nz * 0.5, yaw: Math.atan2(d.nx, d.nz) })
  })
  return cams
}

/** Kollisionsquader der Einrichtung (Teppich ausgenommen), in Weltkoordinaten; nur Erdgeschoss. */
export function furnRects(b: Bld, furn: Furn[]): Array<{ x0: number; x1: number; z0: number; z1: number; h: number; color: number; y0: number }> {
  const out: Array<{ x0: number; x1: number; z0: number; z1: number; h: number; color: number; y0: number }> = []
  const fh = layoutOf(b).fh
  for (const it of furn) {
    const d = furnDef(it.k); if (!d || d.h < 0.2 || d.deco) continue
    const w = it.r ? d.d : d.w, dd = it.r ? d.w : d.d, cx = b.x + it.x, cz = b.z + it.z
    out.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - dd / 2, z1: cz + dd / 2, h: d.h, color: d.color, y0: (it.f ?? 0) * fh + (it.f ? 0.06 : 0.3) })
  }
  return out
}

/** Pool der Villa (Welt): im größten Vorgarten, möglichst auf einer Seite ohne Haustür. null, wenn kein Vorgarten. */
export function poolRect(b: Bld): { x0: number; x1: number; z0: number; z1: number } | null {
  const sides = yardSides(b)
  if (!sides.length) return null
  const d = layoutOf(b).door
  const score = (s: (typeof sides)[number]) => s.len + s.gap * 2 - (d.nx === s.nx && d.nz === s.nz ? 40 : 0)
  const s = [...sides].sort((a, c) => score(c) - score(a))[0]
  const len = Math.min(16, s.len - 8), wid = Math.min(4.4, s.gap - 1.6)
  if (len < 5 || wid < 2.5) return null
  const cx = s.wx + s.nx * (s.gap * 0.5) , cz = s.wz + s.nz * (s.gap * 0.5)
  return s.tx ? { x0: cx - len / 2, x1: cx + len / 2, z0: cz - wid / 2, z1: cz + wid / 2 } : { x0: cx - wid / 2, x1: cx + wid / 2, z0: cz - len / 2, z1: cz + len / 2 }
}

/** Passt ein Möbelstück (Mitte relativ zur Hausmitte) frei ins Geschoss? Wände, Treppen, Türlücken, Haustür und andere Möbel bleiben frei. */
export function furnFits(b: Bld, floor: number, cur: Furn[], k: string, x: number, z: number, r: 0 | 1): boolean {
  const d = furnDef(k); if (!d) return false
  const L = layoutOf(b)
  const w = (r ? d.d : d.w) / 2 + 0.05, dd = (r ? d.w : d.d) / 2 + 0.05, cx = b.x + x, cz = b.z + z
  const box = { x0: cx - w, x1: cx + w, z0: cz - dd, z1: cz + dd }
  if (box.x0 < b.x - b.w / 2 + 0.9 || box.x1 > b.x + b.w / 2 - 0.9 || box.z0 < b.z - b.d / 2 + 0.9 || box.z1 > b.z + b.d / 2 - 0.9) return false
  const hit = (a: { x0: number; x1: number; z0: number; z1: number }, m: number) => box.x1 > a.x0 - m && box.x0 < a.x1 + m && box.z1 > a.z0 - m && box.z0 < a.z1 + m
  for (const q of L.inner) if (hit(q, 0.15)) return false
  for (const f of L.flights) if (hit(f.lane, 0.9)) return false
  for (const g of L.gaps) if (Math.hypot(g.x - cx, g.z - cz) < 2.0 + Math.max(w, dd) * 0.6) return false
  if (floor === 0 && Math.hypot(L.door.x - cx, L.door.z - cz) < 3.4 + Math.max(w, dd) * 0.5) return false
  if (d.deco || d.h < 0.2) return true
  for (const o of cur) {
    if ((o.f ?? 0) !== floor) continue
    const od = furnDef(o.k); if (!od || od.deco || od.h < 0.2) continue
    const ow = (o.r ? od.d : od.w) / 2, odd = (o.r ? od.w : od.d) / 2
    if (hit({ x0: b.x + o.x - ow, x1: b.x + o.x + ow, z0: b.z + o.z - odd, z1: b.z + o.z + odd }, 0.25)) return false
  }
  return true
}

/** Luxus-Einrichtung eines Geschosses: pro Zimmer ein Programm (Wohnen, Schlafen, Küche, Spa, Lounge) */
export function autoLuxury(b: Bld, floor: number): Furn[] {
  const L = layoutOf(b)
  const out: Furn[] = []
  const cells = L.nx * L.nz
  const programs: string[][] = [
    ['lsofa', 'fireplace', 'tv', 'piano', 'statue', 'plant', 'rug', 'chandelier'],
    ['kingbed', 'wardrobe', 'desk', 'lamp', 'plant', 'rug', 'chandelier'],
    ['kitchen', 'table', 'wine', 'fridge', 'plant', 'chandelier'],
    ['jacuzzi', 'bath', 'plant', 'statue', 'lamp'],
    ['bar', 'pooltable', 'aquarium', 'shelf', 'statue', 'chandelier'],
  ]
  // Raster der Kandidatenpunkte je Zimmerzelle
  const pts: Array<Array<{ x: number; z: number; wall: number }>> = Array.from({ length: cells }, () => [])
  for (let x = -b.w / 2 + 1; x <= b.w / 2 - 1; x += 0.5) for (let z = -b.d / 2 + 1; z <= b.d / 2 - 1; z += 0.5) {
    const c = L.cellOf(b.x + x, b.z + z)
    // Abstand zur nächsten Außen-/Zwischenwand dieser Zelle (grob: Hausrand und Innenwände)
    let wall = Math.min(b.w / 2 - Math.abs(x), b.d / 2 - Math.abs(z))
    for (const q of L.inner) { const dx = Math.max(q.x0 - (b.x + x), 0, b.x + x - q.x1), dz = Math.max(q.z0 - (b.z + z), 0, b.z + z - q.z1); wall = Math.min(wall, Math.hypot(dx, dz)) }
    pts[c].push({ x, z, wall })
  }
  for (let c = 0; c < cells; c++) {
    const prog = programs[(c + floor) % programs.length]
    const list = pts[c]; if (!list.length) continue
    const mid = list.reduce((a, p) => ({ x: a.x + p.x / list.length, z: a.z + p.z / list.length }), { x: 0, z: 0 })
    for (const k of prog) {
      const d = furnDef(k)!
      const center = d.deco || k === 'table' || k === 'pooltable' || k === 'jacuzzi'
      const order = [...list].sort((p, q) => (center ? Math.hypot(p.x - mid.x, p.z - mid.z) - Math.hypot(q.x - mid.x, q.z - mid.z) : p.wall - q.wall))
      let placed = false
      for (const p of order) {
        for (const r of [0, 1] as const) { if (furnFits(b, floor, out, k, p.x, p.z, r)) { const it: Furn = { k, x: p.x, z: p.z, r }; if (floor) it.f = floor; out.push(it); placed = true; break } }
        if (placed) break
      }
      if (placed && k === 'table') { const t = out[out.length - 1]; for (const [dx, dz] of [[-0.5, -0.75], [0.5, -0.75], [-0.5, 0.75], [0.5, 0.75]]) { const x = t.x + (t.r ? dz : dx), z = t.z + (t.r ? dx : dz); if (furnFits(b, floor, out.filter((o) => o !== t), 'chair', x, z, 0)) { const it: Furn = { k: 'chair', x, z, r: 0 }; if (floor) it.f = floor; out.push(it) } } }
    }
  }
  return out.slice(0, MAX_FURN)
}
