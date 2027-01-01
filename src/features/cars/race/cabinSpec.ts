import { getSpec } from '../customCar'
import { REAR_POST } from './swatDoors'

/** Innenräume (Update 212): Maße und Ausstattung je Fahrzeugart, ohne three. Koordinaten: Auge des Fahrers im Ursprung, x nach rechts, y hoch, z nach hinten. Gebaut wird in cockpitMesh.ts. */
export type Dash = 'stadt' | 'luxus' | 'familie' | 'sport' | 'renn' | 'alt' | 'laster' | 'wild' | 'militaer' | 'boot' | 'heli' | 'panzer'
export type Dial = 'rund' | 'digital' | 'renn' | 'alt'
export type Wheel = 'normal' | 'sport' | 'yoke' | 'holz' | 'bus' | 'knueppel'
export type Seat = 'stoff' | 'leder' | 'schale' | 'bank' | 'laster'
export type Hood = 'glatt' | 'sport' | 'muskel' | 'alt' | 'kantig' | 'boot'
export interface CabinSpec {
  dash: Dash; dial: Dial; wheel: Wheel; seat: Seat
  /** Augenhöhe über der Straße, Lage des Fahrers im Auto (links der Mitte, vor der Mitte) */ eye: number; side: number; fwd: number
  /** halbe Innenbreite, Dachhimmel, Fensterkante, Boden */ hw: number; roof: number; belt: number; floor: number
  /** Scheibe: Fuß und Oberkante */ ws: number; wt: number
  /** Haube: Länge, Höhe am Fuß, Abfall bis zur Nase */ hood: number; hoodY: number; drop: number; shape: Hood
  /** Sitzreihen, Rückwand */ rows: number; back: number
  /** offen (kein Dach), Überrollkäfig, nur ein Platz in der Mitte */ open: boolean; cage: boolean; solo: boolean
  /** Farben: Armaturen, Sitze, Naht/Akzent, Zierteile, Himmel */ c: { dash: number; seat: number; mid: number; line: number; trim: number; sky: number; led: number }
  /** Zierfläche */ trim: 'alu' | 'holz' | 'carbon' | 'lack' | 'gold'
  stripe: number | null; extra: ReadonlyArray<'schiebedach' | 'sirene' | 'schalter' | 'gurte' | 'funk' | 'ladeflaeche' | 'turbo' | 'plakette' | 'halo' | 'stangen' | 'trage' | 'helme' | 'griffe' | 'kabine' | 'navi'>
}
const C = (dash: number, seat: number, mid: number, line: number, trim: number, sky = 0x9a9c9e, led = 0x4cc9ff) => ({ dash, seat, mid, line, trim, sky, led })
const BASE: CabinSpec = { dash: 'stadt', dial: 'digital', wheel: 'normal', seat: 'stoff', eye: 1.18, side: 0.36, fwd: 0.1, hw: 0.8, roof: 0.36, belt: -0.3, floor: -1, ws: -1.02, wt: -0.45, hood: 1.15, hoodY: -0.5, drop: 0.16, shape: 'glatt', rows: 2, back: 1.35, open: false, cage: false, solo: false, c: C(0x23272e, 0x2c3038, 0x3a404a, 0x8f98a3, 0x8f98a3), trim: 'alu', stripe: null, extra: ['navi'] }
const T: Record<string, Partial<CabinSpec>> = {
  kleinwagen: { eye: 1.2, side: 0.35, fwd: 0.1, hw: 0.76, roof: 0.37, hood: 0.75, drop: 0.24, dial: 'rund', c: C(0x2a2d33, 0x3d4650, 0xd8d4c8, 0xf2efe6, 0xf0ede4, 0xc9c8c2, 0x7be0c0), trim: 'lack' },
  limousine: { dash: 'luxus', seat: 'leder', eye: 1.16, side: 0.38, fwd: 0, hw: 0.84, hood: 1.35, back: 1.45, c: C(0x241c18, 0xc9ad86, 0xd8c09c, 0x7a5a3a, 0x7a4a26, 0xd9d0c2, 0xffb35c), trim: 'holz', extra: ['navi', 'schiebedach'] },
  kombi: { dash: 'familie', eye: 1.2, side: 0.38, fwd: 0, hw: 0.84, roof: 0.4, hood: 1.2, back: 2.3, c: C(0x2b3038, 0x4a5563, 0x5f6c7c, 0x9fb3c8, 0xaab2ba, 0xb9bcc0, 0x7ab8ff), extra: ['navi', 'schiebedach', 'kabine'] },
  bohrfix: { dash: 'familie', eye: 1.2, side: 0.38, fwd: 0, hw: 0.84, roof: 0.4, hood: 1.2, back: 2.3, c: C(0x2b3038, 0x4a5563, 0x5f6c7c, 0x9fb3c8, 0xaab2ba, 0xb9bcc0, 0x7ab8ff), extra: ['navi', 'schiebedach', 'kabine'] },
  suv: { dash: 'familie', wheel: 'normal', seat: 'leder', eye: 1.52, side: 0.42, fwd: 0.15, hw: 0.9, roof: 0.44, belt: -0.34, floor: -1.08, hood: 1.15, hoodY: -0.46, drop: 0.08, shape: 'kantig', back: 1.7, c: C(0x1f1b18, 0x6b3f22, 0x7d4c2b, 0xe0b98a, 0xb8bec4, 0xa7a49d, 0xff9a3c), extra: ['navi', 'griffe', 'schiebedach'] },
  pickup: { dash: 'familie', dial: 'rund', seat: 'bank', eye: 1.56, side: 0.42, fwd: 0.65, hw: 0.9, roof: 0.42, belt: -0.34, floor: -1.08, ws: -0.98, hood: 1.2, hoodY: -0.46, drop: 0.06, shape: 'kantig', rows: 1, back: 0.62, c: C(0x2d2a26, 0x5b4634, 0x6d5642, 0xd9a55c, 0x9aa0a6, 0x9b968c, 0xffc44d), extra: ['funk', 'griffe', 'ladeflaeche'] },
  servicewagen: { dash: 'familie', dial: 'rund', seat: 'bank', eye: 1.56, side: 0.42, fwd: 0.65, hw: 0.9, roof: 0.42, belt: -0.34, floor: -1.08, ws: -0.98, hood: 1.2, hoodY: -0.46, drop: 0.06, shape: 'kantig', rows: 1, back: 0.62, c: C(0x2d2a26, 0x5b4634, 0x6d5642, 0xd9a55c, 0x9aa0a6, 0x9b968c, 0xffc44d), extra: ['funk', 'griffe', 'ladeflaeche'] },
  cabrio: { dash: 'luxus', dial: 'rund', wheel: 'sport', seat: 'leder', eye: 1.14, side: 0.37, fwd: 0, hw: 0.8, ws: -0.98, wt: -0.6, open: true, hood: 1.25, c: C(0x2a1512, 0xf1eadc, 0xffffff, 0xb3261e, 0xd4d8dc, 0, 0xff6b5c), extra: ['navi'] },
  sportwagen: { dash: 'sport', dial: 'rund', wheel: 'sport', seat: 'schale', eye: 1.04, side: 0.38, fwd: -0.05, hw: 0.82, roof: 0.33, belt: -0.27, ws: -1.12, wt: -0.36, hood: 1.25, hoodY: -0.46, drop: 0.24, shape: 'sport', back: 1.2, c: C(0x17181b, 0x1d1e22, 0xa81c1c, 0xe23a2e, 0x2b2e33, 0x2a2b2e, 0xff4a3d), trim: 'carbon' },
  bus: { dash: 'laster', dial: 'rund', wheel: 'bus', seat: 'laster', eye: 2.02, side: 0.6, fwd: 2.25, hw: 1.02, roof: 0.62, belt: -0.52, floor: -1.25, ws: -0.98, wt: -0.86, hood: 0, hoodY: -0.8, rows: 5, back: 5.2, c: C(0x34383f, 0x27477a, 0xd9682b, 0xf0c04a, 0xc4c9ce, 0xd4d3cc, 0x5ad1ff), extra: ['stangen', 'funk'] },
  oldtimer: { dash: 'alt', dial: 'alt', wheel: 'holz', seat: 'leder', eye: 1.42, side: 0.34, fwd: 0, hw: 0.74, roof: 0.42, belt: -0.32, ws: -0.82, wt: -0.66, hood: 1.5, hoodY: -0.42, drop: 0.05, shape: 'alt', back: 1.25, c: C(0x5a3218, 0x7a1f1c, 0x8c2a24, 0xe5c37a, 0x6b3a1c, 0xcabfa6, 0xffcf7a), trim: 'holz', extra: [] },
  buggy: { dash: 'wild', dial: 'digital', wheel: 'sport', seat: 'schale', eye: 1.22, side: 0.34, fwd: 0, hw: 0.78, ws: -0.92, wt: -0.6, open: true, cage: true, hood: 0.75, hoodY: -0.55, drop: 0.22, rows: 1, back: 0.75, c: C(0x2a2c2f, 0x1b1c1f, 0xf28c1e, 0xf28c1e, 0xb9bec4, 0, 0xffa53c), extra: ['gurte', 'schalter'] },
  monstertruck: { dash: 'wild', dial: 'rund', wheel: 'sport', seat: 'schale', eye: 2.52, side: 0.44, fwd: 0, hw: 0.95, roof: 0.46, belt: -0.34, floor: -1.1, hood: 1.3, hoodY: -0.42, drop: 0.04, shape: 'muskel', rows: 1, back: 0.85, cage: true, c: C(0x1b1d20, 0x141518, 0x4fd61f, 0x6bff2e, 0x3a3f45, 0x25272a, 0x6bff2e), extra: ['gurte', 'schalter', 'turbo'] },
  muscle: { dash: 'sport', dial: 'rund', wheel: 'sport', seat: 'leder', eye: 1.14, side: 0.38, fwd: -0.4, hw: 0.84, roof: 0.34, belt: -0.27, ws: -1.05, wt: -0.4, hood: 1.75, hoodY: -0.42, drop: 0.06, shape: 'muskel', back: 1.15, stripe: 0xf5f5f0, c: C(0x1a1a1c, 0x1f1f22, 0x2b2b2f, 0xf5f5f0, 0xc9ced3, 0x3a3a3c, 0xffb04a), extra: ['turbo'] },
  rallye: { dash: 'wild', dial: 'digital', wheel: 'sport', seat: 'schale', eye: 1.2, side: 0.36, fwd: 0, hw: 0.8, roof: 0.37, hood: 1.05, drop: 0.16, shape: 'muskel', rows: 1, back: 1.3, cage: true, c: C(0x222427, 0x17233f, 0x2456c9, 0xffd23a, 0x3a3f45, 0x3a3c40, 0xffd23a), extra: ['gurte', 'schalter', 'navi'] },
  gt: { dash: 'sport', dial: 'digital', wheel: 'sport', seat: 'schale', eye: 1.02, side: 0.39, fwd: -0.05, hw: 0.84, roof: 0.33, belt: -0.26, ws: -1.14, wt: -0.36, hood: 1.35, hoodY: -0.45, drop: 0.24, shape: 'sport', back: 1.1, rows: 1, stripe: 0xf1f1ec, c: C(0x16181c, 0x20242b, 0x2f6fd6, 0x5aa0ff, 0x24272c, 0x232428, 0x5aa0ff), trim: 'carbon', extra: ['schalter', 'navi'] },
  hypercar: { dash: 'sport', dial: 'renn', wheel: 'yoke', seat: 'schale', eye: 0.98, side: 0.4, fwd: 0.35, hw: 0.86, roof: 0.33, belt: -0.25, ws: -1.2, wt: -0.34, hood: 0.95, hoodY: -0.47, drop: 0.34, shape: 'sport', back: 0.9, rows: 1, stripe: 0x111214, c: C(0x101114, 0x15161a, 0xff7a18, 0xff9a3c, 0x1d1f24, 0x17181b, 0xff8a2a), trim: 'carbon', extra: ['schalter', 'navi'] },
  rennwagen: { dash: 'renn', dial: 'renn', wheel: 'yoke', seat: 'schale', eye: 0.98, side: 0, fwd: -0.2, hw: 0.44, belt: -0.3, floor: -0.85, ws: -0.75, wt: -0.6, open: true, solo: true, hood: 2.0, hoodY: -0.42, drop: 0.24, shape: 'glatt', rows: 1, back: 0.6, c: C(0x121316, 0x17181b, 0x202226, 0xff3b30, 0x1d1f24, 0, 0xff3b30), trim: 'carbon', extra: ['halo'] },
  roadster: { dash: 'sport', dial: 'digital', wheel: 'sport', seat: 'schale', eye: 1.06, side: 0.37, fwd: 0, hw: 0.8, ws: -0.98, wt: -0.62, open: true, hood: 1.3, hoodY: -0.46, drop: 0.2, shape: 'sport', rows: 1, back: 0.7, stripe: 0x101418, c: C(0x14202c, 0x1b2836, 0x1fb6e8, 0x5fe0ff, 0xbfc8d0, 0, 0x5fe0ff), extra: ['turbo', 'navi'] },
  supercar: { dash: 'sport', dial: 'digital', wheel: 'yoke', seat: 'schale', eye: 0.98, side: 0.39, fwd: 0, hw: 0.84, roof: 0.33, belt: -0.25, ws: -1.2, wt: -0.34, hood: 1.15, hoodY: -0.46, drop: 0.28, shape: 'sport', rows: 1, back: 0.95, c: C(0x15101c, 0x1a1522, 0x8a3ff0, 0xc08aff, 0x231c2e, 0x1b1822, 0xb06aff), trim: 'carbon', extra: ['turbo', 'schalter', 'navi'] },
  zweihundert: { dash: 'sport', dial: 'digital', wheel: 'yoke', seat: 'schale', eye: 1.0, side: 0.4, fwd: 0, hw: 0.86, roof: 0.33, belt: -0.25, ws: -1.2, wt: -0.34, hood: 1.2, hoodY: -0.46, drop: 0.28, shape: 'sport', rows: 1, back: 0.95, c: C(0x1a1113, 0x221416, 0xb3862f, 0xffd36a, 0x2a2020, 0x201618, 0xffc83a), trim: 'gold', extra: ['turbo', 'plakette', 'navi'] },
  zweigold: { dash: 'sport', dial: 'digital', wheel: 'yoke', seat: 'schale', eye: 1.0, side: 0.4, fwd: 0, hw: 0.86, roof: 0.33, belt: -0.25, ws: -1.2, wt: -0.34, hood: 1.2, hoodY: -0.46, drop: 0.28, shape: 'sport', rows: 1, back: 0.95, c: C(0x2a1f0a, 0xf3ead2, 0xffc83a, 0xffe08a, 0xffc83a, 0x3a2c10, 0xffe08a), trim: 'gold', extra: ['turbo', 'plakette', 'navi'] },
  kristall: { dash: 'sport', dial: 'digital', wheel: 'yoke', seat: 'schale', eye: 1.0, side: 0.4, fwd: 0, hw: 0.86, roof: 0.33, belt: -0.25, ws: -1.2, wt: -0.34, hood: 1.2, hoodY: -0.46, drop: 0.28, shape: 'sport', rows: 1, back: 0.95, c: C(0x2a1f0a, 0xf3ead2, 0xffc83a, 0xffe08a, 0xffc83a, 0x3a2c10, 0xffe08a), trim: 'gold', extra: ['turbo', 'plakette', 'navi'] },
  ambulance: { dash: 'laster', dial: 'digital', seat: 'laster', wheel: 'bus', eye: 1.86, side: 0.48, fwd: 1.45, hw: 0.98, roof: 0.52, belt: -0.42, floor: -1.18, ws: -0.98, wt: -0.6, hood: 0.7, hoodY: -0.62, drop: 0.3, shape: 'kantig', rows: 2, back: 3.6, c: C(0x3a4048, 0x2b4a63, 0x35617f, 0xe0e6ea, 0xd6dade, 0xe6e8e8, 0xff5a4a), extra: ['sirene', 'funk', 'trage'] },
  firetruck: { dash: 'laster', dial: 'rund', seat: 'laster', wheel: 'bus', eye: 2.36, side: 0.62, fwd: 3.45, hw: 1.12, roof: 0.62, belt: -0.5, floor: -1.25, ws: -0.98, wt: -0.84, hood: 0, hoodY: -0.8, rows: 2, back: 1.75, c: C(0x2c3036, 0x2a2d33, 0x8e1c18, 0xffd23a, 0xc4c9ce, 0xb9bab8, 0xff4a3d), extra: ['sirene', 'funk', 'helme'] },
  lkw: { dash: 'laster', dial: 'rund', seat: 'laster', wheel: 'bus', eye: 2.55, side: 0.62, fwd: 1.9, hw: 1.12, roof: 0.62, belt: -0.5, floor: -1.25, ws: -0.98, wt: -0.84, hood: 0, hoodY: -0.8, rows: 1, back: 1.75, c: C(0x2c3036, 0x2a2d33, 0x8e1c18, 0xffd23a, 0xc4c9ce, 0xb9bab8, 0xff4a3d), extra: ['funk'] },
  swat: { dash: 'laster', dial: 'digital', seat: 'laster', wheel: 'bus', eye: 1.94, side: 0.55, fwd: 0.62, hw: 1.08, roof: 0.52, belt: -0.2, floor: -1.2, ws: -1.33, wt: -1.33, hood: 1.25, hoodY: -0.24, drop: 0.08, shape: 'kantig', rows: 5, back: 3.72, c: C(0x15181d, 0x20262f, 0x20262f, 0xc62828, 0x9aa4ae), extra: [] },
  armycar: { dash: 'militaer', dial: 'rund', seat: 'laster', wheel: 'normal', eye: 1.5, side: 0.42, fwd: 0.05, hw: 0.88, ws: -0.95, wt: -0.82, open: true, hood: 1.25, hoodY: -0.45, drop: 0.04, shape: 'kantig', rows: 1, back: 0.95, c: C(0x3a4430, 0x454b36, 0x3a4030, 0x9aa07a, 0x59614a, 0, 0xb8ff6a), extra: ['schalter', 'funk', 'griffe'] },
  heli: { dash: 'heli', dial: 'digital', wheel: 'knueppel', seat: 'schale', eye: 2.35, side: 0, fwd: 1.2, hw: 0.78, roof: 0.5, belt: -0.42, floor: -1.05, ws: -1.3, wt: -0.35, solo: true, hood: 0, hoodY: -0.8, rows: 1, back: 0.75, c: C(0x1b1e22, 0x2a3024, 0x2a3024, 0x8f9a7a, 0x4a5058, 0x23262a, 0x6bff8a), extra: ['schalter'] },
  tank: { dash: 'panzer', dial: 'digital', wheel: 'yoke', seat: 'laster', eye: 2.2, side: 0, fwd: 1.4, hw: 0.72, roof: 0.4, belt: 0.02, floor: -0.95, ws: -0.8, wt: -0.72, solo: true, hood: 0, hoodY: -0.8, rows: 1, back: 0.75, c: C(0x3b4034, 0x2a2d26, 0x2a2d26, 0xb8c09a, 0x6b7060, 0xc9cbb8, 0x6bff8a), extra: ['schalter', 'funk'] },
}
const BOAT: Partial<CabinSpec> = { dash: 'boot', dial: 'rund', wheel: 'sport', seat: 'leder', eye: 1.42, side: -0.48, fwd: -0.1, hw: 0.98, open: true, belt: -0.5, floor: -1.2, ws: -1.0, wt: -0.78, hood: 2.2, hoodY: -0.42, drop: -0.28, shape: 'boot', rows: 1, back: 2.4, c: C(0xe9ecec, 0xf2eadb, 0xffffff, 0xc0392b, 0xd3d8dc, 0, 0x5fd0ff), extra: [] }
const boat = (o: Partial<CabinSpec>): Partial<CabinSpec> => ({ ...BOAT, ...o })
Object.assign(T, {
  boat: BOAT,
  policeboat: boat({ open: false, eye: 1.4, side: -0.3, hw: 0.74, roof: 0.36, belt: -0.42, back: 1.4, hood: 2.3, wheel: 'normal', seat: 'laster', dial: 'digital', c: C(0x23344f, 0x20262f, 0x2f6fe0, 0xffffff, 0xd3d8dc, 0xd8dde0, 0x5fa8ff), extra: ['sirene', 'funk'] }),
  swatboat: boat({ open: false, eye: 1.4, side: -0.3, hw: 0.74, roof: 0.36, belt: -0.42, back: 1.4, hood: 2.3, wheel: 'normal', seat: 'laster', dial: 'digital', c: C(0x15181d, 0x15181d, 0x20262f, 0xc62828, 0x5a626a, 0x23272c, 0xff4a3d), extra: ['sirene', 'funk'] }),
  armyboat: boat({ open: false, eye: 1.4, side: -0.4, hw: 0.9, roof: 0.32, belt: -0.42, back: 1.6, hood: 2.6, wheel: 'normal', seat: 'laster', dial: 'rund', c: C(0x39452b, 0x2f3626, 0x2f3626, 0x9aa07a, 0x59614a, 0x39452b, 0xb8ff6a), extra: ['funk', 'schalter'] }),
  rescueboat: boat({ open: false, eye: 1.55, side: -0.4, hw: 0.94, roof: 0.4, belt: -0.42, back: 2, hood: 2.6, wheel: 'normal', seat: 'laster', dial: 'digital', c: C(0xe4e7e8, 0x23272d, 0xff6a13, 0xff6a13, 0xd3d8dc, 0xf1f3f3, 0xff9a5a), extra: ['sirene', 'funk'] }),
})
/** Eigene Autos des Admins: Ausstattung fest aus der Kennung, Maße aus dem Bauplan */
function custom(kind: string): Partial<CabinSpec> {
  const sp = getSpec(kind); if (!sp) return {}
  let n = 0; for (const c of kind) n = (n * 31 + c.charCodeAt(0)) >>> 0
  const base = T[(['sportwagen', 'gt', 'supercar', 'hypercar'] as const)[n % 4]]!, hue = [0xe23a2e, 0x35d07f, 0xffc83a, 0x5aa0ff, 0xff5fb0, 0x5fe0ff][n % 6]
  return { ...base, stripe: null, hw: Math.max(0.74, Math.min(1.1, sp.wid / 2 - 0.13)), side: Math.min(0.5, sp.wid * 0.2), c: { ...base.c!, mid: hue, line: hue, led: hue } }
}
const memo = new Map<string, CabinSpec>()
export function cabinOf(kind: string): CabinSpec {
  let s = memo.get(kind); if (!s || getSpec(kind)) memo.set(kind, (s = { ...BASE, ...(T[kind] ?? custom(kind)) }))
  return s
}
export const CABIN_KINDS = Object.keys(T)

/** Sitzplatz: Kopf-Mitte im Innenraum, Sitzhöhe und Blickrichtung (0 = nach vorn) */
export interface Place { x: number; y: number; z: number; h: number }
export const SEAT_Y = -0.66
/** Alle Plätze: 0 = Fahrer. Reicht es für die Zahl der Mitfahrer nicht, sitzt der Rest unsichtbar dahinter. */
export function placesOf(kind: string): Place[] {
  const s = cabinOf(kind), p = (x: number, z: number, h = 0): Place => ({ x, y: SEAT_Y, z, h }), other = 2 * s.side
  if (kind === 'swat') return [p(0, 0.06), ...Array.from({ length: 8 }, (_, i): Place => ({ x: s.side - (i % 2 ? -1 : 1) * 0.8, y: -0.7, z: 0.62 + 0.72 + Math.floor(i / 2) * 0.66, h: (i % 2 ? 1 : -1) * Math.PI / 2 })), p(1.1, 0.06)]
  if (s.solo) return [p(0, 0.06)]
  if (kind === 'bus') return [p(0, 0.06), ...Array.from({ length: 4 }, (_, r) => [-0.62, 0.62, -0.18, 0.18].slice(0, 2).map((x) => p(s.side + x, 1.35 + r * 0.95))).flat()]
  if (kind === 'ambulance') return [p(0, 0.06), p(other, 0.06), { x: s.side + 0.72, y: SEAT_Y, z: 1.7, h: -Math.PI / 2 * -1 }, { x: s.side + 0.72, y: SEAT_Y, z: 2.4, h: Math.PI / 2 }]
  const back = s.rows > 1 ? [p(other, 0.98), p(0, 0.98), p(s.side, 1)] : []
  if (kind === 'boat') return [p(0, 0.06), p(other, 0.06), p(s.side + 0.45, 1.95), p(s.side - 0.45, 1.95)]
  return [p(0, 0.06), p(other, 0.06), ...back]
}
/** Platz an der offenen Hecktür des SWAT-Wagens (Slot 0 links, 1 rechts) */
export const rearPlace = (slot: number): Place => { const s = cabinOf('swat'), x = slot ? -REAR_POST.x : REAR_POST.x; return { x: s.side - x, y: REAR_POST.floor + REAR_POST.eye - s.eye - 0.66, z: s.fwd - REAR_POST.z + 0.06, h: Math.PI } }
