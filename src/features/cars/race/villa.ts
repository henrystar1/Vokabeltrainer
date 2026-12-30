/** Die Admin-Villa westlich der Stadt: Grundriss, Mauern, Tor, Pools, Möbel. Reine Daten und Formeln (ohne three). */
import { kStand } from './keller'
export interface R4 { x0: number; x1: number; z0: number; z1: number }
export const VILLA = { name: 'Admin-Villa', x0: -1175, x1: -1005, z0: 35, z1: 195, cx: -1090, cz: 115 }
/** Haus: zwei Geschosse */
export const HAUS = { x0: -1124, x1: -1084, z0: 85, z1: 145, y0: 0.3, d0: 4.55, y1: 4.9, d1: 9.15, dach: 9.5, h0: 107, h1: 123 }
export const GARAGE = { x0: -1112, x1: -1062, z0: 160, z1: 179, h: 4.7 }
export const TOR = { x: -1005, z0: 110.2, z1: 119.8, z: 115 }
/** Wärterhaus neben der Einfahrt (Fenster zur Fahrbahn) */
export const PFORTE: R4 = { x0: -1004, x1: -998.6, z0: 121.4, z1: 126.4 }
/** hier hält man zur Kontrolle */
export const HALT = { x: -999.5, z: 115 }
export const ZUFAHRT: R4 = { x0: -1005, x1: -812, z0: 110, z1: 120 }
/** steht im Garten neben der Auffahrt, damit der Weg vom Tor zum Haus frei ist */
export const BRUNNEN = { x: -1040, z: 143, r: 4.6 }
/** Whirlpool auf der Terrasse, Feuerstelle mit Sofas und der Teich der Flamingos (hausSys.ts) */
export const WHIRL = { x: -1135.4, z: 139.6, r: 2.1 }, FEUER = { x: -1056, z: 82, r: 1.1 }, TEICH = { x: -1020, z: 49, r: 7.5 }
export const HELIPAD = { x: -1032, z: 168, r: 9 }
export const V_POOLS: ReadonlyArray<R4> = [{ x0: -1158, x1: -1146, z0: 94, z1: 136 }, { x0: -1066, x1: -1050, z0: 52, z1: 62 }]
export const TUERME: ReadonlyArray<{ x: number; z: number }> = [{ x: -1171, z: 39 }, { x: -1171, z: 191 }, { x: -1009, z: 39 }, { x: -1009, z: 191 }]
export const TURM_Y = 7.4
/** Zustand: Tor 0 zu … 1 offen, Rollläden 0 oben … 1 unten */
export const vStand = { tor: 0, kaputt: false, rollo: 0 }
/** auf dem Grundstück? */
export const inVilla = (x: number, z: number, m = 0): boolean => x > VILLA.x0 + m && x < VILLA.x1 - m && z > VILLA.z0 + m && z < VILLA.z1 - m
/** Gelände bleibt hier eben, keine Bäume */
export const villaFrei = (x: number, z: number, m = 0): boolean => inVilla(x, z, -m) || (x > ZUFAHRT.x0 - m && x < ZUFAHRT.x1 + m && z > ZUFAHRT.z0 - 6 - m && z < ZUFAHRT.z1 + 6 + m)

export type WandArt = 'putz' | 'glas' | 'innen' | 'mauer' | 'stein' | 'rollo'
export interface VWand extends R4 { y0: number; y1: number; art: WandArt }
const H = HAUS, T = 0.3
/** Wand entlang z (x fest) bzw. x (z fest) mit Öffnungen [von, bis] */
const laengs = (x: number, z0: number, z1: number, y0: number, y1: number, art: WandArt, auf: Array<[number, number]> = [], t = T): VWand[] => { const out: VWand[] = []; let a = z0; for (const [p, q] of [...auf, [z1, z1] as [number, number]]) { if (p > a + 0.01) out.push({ x0: x - t / 2, x1: x + t / 2, z0: a, z1: p, y0, y1, art }); a = q } return out }
const quer = (z: number, x0: number, x1: number, y0: number, y1: number, art: WandArt, auf: Array<[number, number]> = [], t = T): VWand[] => laengs(z, x0, x1, y0, y1, art, auf, t).map((w) => ({ x0: w.z0, x1: w.z1, z0: w.x0, z1: w.x1, y0, y1, art }))
/** Schiebetüren im Erdgeschoss und auf den Balkon */
export const TUEREN_O: Array<[number, number]> = [[112.4, 117.6]], TUEREN_W: Array<[number, number]> = [[94, 98], [112.6, 117.4], [132, 136]], DURCH: Array<[number, number]> = [[-1112, -1107.6]], BALKON_T: Array<[number, number]> = [[96, 99], [113, 117], [131, 134]]
/** Versteckter Lift hinter dem Weinregal in der Küche */
export const GEHEIM = { x0: -1103.4, x1: -1100.2, z0: 143.9, z1: 148.2 }
/** Waffenkammer: Anbau an der Küche, Tür in der Nordwand */
export const KAMMER = { x0: -1098, x1: -1085, z0: 145, z1: 153.5, t0: -1093.6, t1: -1090.6, h: 3.5 }
export const V_WAENDE: ReadonlyArray<VWand> = [
  // Erdgeschoss
  ...laengs(H.x1, H.z0, H.z1, 0, H.d0, 'glas', TUEREN_O), ...laengs(H.x0, H.z0, H.z1, 0, H.d0, 'glas', TUEREN_W), ...quer(H.z0, H.x0, H.x1, 0, H.dach, 'putz'), ...quer(H.z1, H.x0, H.x1, 0, 3, 'putz', [[GEHEIM.x0, GEHEIM.x1], [KAMMER.t0, KAMMER.t1]]), ...laengs(KAMMER.x0, KAMMER.z0, KAMMER.z1, 0, KAMMER.h, 'putz'), ...laengs(KAMMER.x1, KAMMER.z0, KAMMER.z1, 0, KAMMER.h, 'putz'), ...quer(KAMMER.z1, KAMMER.x0, KAMMER.x1, 0, KAMMER.h, 'putz'), ...quer(H.z1, H.x0, H.x1, 3, H.dach, 'putz'),
  { x0: GEHEIM.x0 - 0.3, x1: GEHEIM.x0, z0: H.z1, z1: GEHEIM.z1, y0: 0, y1: 3.3, art: 'putz' }, { x0: GEHEIM.x1, x1: GEHEIM.x1 + 0.3, z0: H.z1, z1: GEHEIM.z1, y0: 0, y1: 3.3, art: 'putz' }, { x0: GEHEIM.x0 - 0.3, x1: GEHEIM.x1 + 0.3, z0: GEHEIM.z1, z1: GEHEIM.z1 + 0.3, y0: 0, y1: 3.3, art: 'putz' },
  ...quer(H.h0, H.x0, H.x1, H.y0, H.d0, 'innen', DURCH), ...quer(H.h1, H.x0, H.x1, H.y0, H.d0, 'innen', DURCH),
  // Obergeschoss
  ...laengs(H.x1, H.z0, H.z1, H.y1, H.d1, 'glas'), ...laengs(H.x0, H.z0, H.z1, H.y1, H.d1, 'glas', BALKON_T), ...quer(H.h0, H.x0, H.x1, H.y1, H.d1, 'innen', DURCH), ...quer(H.h1, H.x0, H.x1, H.y1, H.d1, 'innen', DURCH), ...laengs(-1100, H.z0, H.h0, H.y1, H.d1, 'innen', [[99, 101.4]]),
  // Geländer: Treppenloch, Balkon
  { x0: -1102.6, x1: -1089, z0: 118.7, z1: 118.86, y0: H.y1, y1: H.y1 + 1.1, art: 'glas' }, { x0: -1089, x1: -1088.85, z0: 118.8, z1: 123, y0: H.y1, y1: H.y1 + 1.1, art: 'glas' }, { x0: -1130, x1: -1129.85, z0: 90, z1: 140, y0: H.y1, y1: H.y1 + 1.1, art: 'glas' }, { x0: -1130, x1: -1124, z0: 90, z1: 90.15, y0: H.y1, y1: H.y1 + 1.1, art: 'glas' }, { x0: -1130, x1: -1124, z0: 139.85, z1: 140, y0: H.y1, y1: H.y1 + 1.1, art: 'glas' },
  // Garage
  ...laengs(GARAGE.x0, GARAGE.z0, GARAGE.z1, 0, GARAGE.h, 'putz'), ...laengs(GARAGE.x1, GARAGE.z0, GARAGE.z1, 0, GARAGE.h, 'glas'), ...quer(GARAGE.z1, GARAGE.x0, GARAGE.x1, 0, GARAGE.h, 'putz'),
  // Grundstücksmauer mit Tor, Pforte, Türme
  ...laengs(VILLA.x1, VILLA.z0, VILLA.z1, 0, 3.3, 'mauer', [[TOR.z0, TOR.z1]], 0.6), ...laengs(VILLA.x0, VILLA.z0, VILLA.z1, 0, 3.3, 'mauer', [], 0.6), ...quer(VILLA.z0, VILLA.x0, VILLA.x1, 0, 3.3, 'mauer', [], 0.6), ...quer(VILLA.z1, VILLA.x0, VILLA.x1, 0, 3.3, 'mauer', [], 0.6),
  { ...PFORTE, y0: 0, y1: 3.1, art: 'stein' }, ...TUERME.map((t) => ({ x0: t.x - 1.7, x1: t.x + 1.7, z0: t.z - 1.7, z1: t.z + 1.7, y0: 0, y1: TURM_Y - 0.3, art: 'stein' as const })),
]
/** Waffenschrank zum Ablegen, gleich links neben der Tür (von innen gesehen) */
export const SCHRANK = { x: -1088, z: 145.62, w: 2.7, d: 0.62, h: 2.35, y: H.y0 }
/** Einrichtung der Waffenkammer, an der man nicht vorbei kommt: Werkbank in der Mitte, Regale an den Seiten */
export const KAMMER_FEST: ReadonlyArray<R4> = [{ x0: SCHRANK.x - SCHRANK.w / 2, x1: SCHRANK.x + SCHRANK.w / 2, z0: KAMMER.z0, z1: SCHRANK.z + SCHRANK.d / 2 }, { x0: -1093.4, x1: -1089.6, z0: 148.7, z1: 150 }, { x0: KAMMER.x0, x1: KAMMER.x0 + 0.65, z0: 146, z1: KAMMER.z1 }, { x0: KAMMER.x1 - 0.65, x1: KAMMER.x1, z0: 146, z1: KAMMER.z1 }, { x0: KAMMER.x0, x1: KAMMER.x1, z0: KAMMER.z1 - 0.55, z1: KAMMER.z1 }]
/** Boden zum Stehen; y1 = Rampe entlang x */
export interface VFlaeche extends R4 { y: number; y1?: number }
export const V_FLAECHEN: ReadonlyArray<VFlaeche> = [
  { x0: H.x0, x1: H.x1, z0: H.z0, z1: H.z1, y: H.y0 }, { x0: GEHEIM.x0, x1: GEHEIM.x1, z0: H.z1 - 0.2, z1: GEHEIM.z1, y: H.y0 }, { x0: KAMMER.x0, x1: KAMMER.x1, z0: KAMMER.z0 - 0.2, z1: KAMMER.z1, y: H.y0 }, { x0: KAMMER.x0 - 0.3, x1: KAMMER.x1 + 0.3, z0: KAMMER.z0, z1: KAMMER.z1 + 0.3, y: KAMMER.h + 0.3 }, { x0: H.x0, x1: H.x1, z0: H.z0, z1: 118.8, y: H.y1 }, { x0: H.x0, x1: -1102.4, z0: 118.8, z1: H.z1, y: H.y1 }, { x0: -1089, x1: H.x1, z0: 118.8, z1: H.z1, y: H.y1 }, { x0: -1102.4, x1: -1089, z0: H.h1, z1: H.z1, y: H.y1 },
  { x0: -1102.4, x1: -1090, z0: 119.2, z1: 122.7, y: H.y1, y1: H.y0 }, { x0: -1130, x1: H.x0, z0: 90, z1: 140, y: H.y1 }, { x0: H.x0 - 0.6, x1: H.x1 + 1.4, z0: H.z0 - 0.6, z1: H.z1 + 0.6, y: H.dach }, { x0: GARAGE.x0, x1: GARAGE.x1, z0: GARAGE.z0, z1: GARAGE.z1, y: GARAGE.h + 0.3 },
  ...TUERME.map((t) => ({ x0: t.x - 2.4, x1: t.x + 2.4, z0: t.z - 2.4, z1: t.z + 2.4, y: TURM_Y })),
]
export const V_RAEUME: ReadonlyArray<R4 & { y0: number; y1: number }> = [{ x0: H.x0, x1: H.x1, z0: H.z0, z1: H.h0, y0: H.y0, y1: H.d0 }, { x0: H.x0, x1: H.x1, z0: H.h0, z1: H.h1, y0: H.y0, y1: H.d0 }, { x0: H.x0, x1: H.x1, z0: H.h1, z1: H.z1, y0: H.y0, y1: H.d0 }, { x0: H.x0, x1: H.x1, z0: H.z0, z1: H.z1, y0: H.y1, y1: H.d1 }, { x0: KAMMER.x0, x1: KAMMER.x1, z0: KAMMER.z0, z1: KAMMER.z1, y0: H.y0, y1: KAMMER.h }, { ...GARAGE, y0: 0, y1: GARAGE.h }]

/** Möbel: r = Vierteldrehungen, `s` = kein Hindernis */
export interface VMoebel { k: string; x: number; z: number; o?: boolean; r?: number; w?: number; d?: number; h?: number; s?: boolean }
export const V_MOEBEL: ReadonlyArray<VMoebel> = [
  // Wohnzimmer
  { k: 'rug', x: -1114, z: 92.5, w: 7, d: 5, s: true }, { k: 'lsofa', x: -1114, z: 95.4, r: 2, w: 4.4, d: 2.4 }, { k: 'sofa', x: -1118.6, z: 91.6, r: 1, w: 2.8 }, { k: 'table', x: -1114, z: 92, w: 1.8, d: 1, h: 0.42 }, { k: 'tv', x: -1114, z: 86, w: 3.4, d: 0.4, h: 1.5 }, { k: 'fireplace', x: -1104, z: 86, w: 2.6 }, { k: 'piano', x: -1090, z: 90, w: 2, d: 2 }, { k: 'aquarium', x: -1097.5, z: 105.9, r: 2, w: 3.4, d: 0.7, h: 1.6 }, { k: 'pooltable', x: -1093.5, z: 98.5 }, { k: 'statue', x: -1086.4, z: 104.6 }, { k: 'plant', x: -1122.6, z: 105.4, w: 0.9, d: 0.9, h: 1.9 }, { k: 'plant', x: -1086, z: 86.8, w: 0.9, d: 0.9, h: 1.9 }, { k: 'lamp', x: -1119, z: 88 }, { k: 'sofa', x: -1103, z: 90.6, r: 2 },
  // Halle
  { k: 'rug', x: -1093, z: 115, w: 9, d: 3.4, s: true }, { k: 'statue', x: -1088, z: 109, h: 2.4 }, { k: 'statue', x: -1106, z: 121, h: 2.4 }, { k: 'plant', x: -1121.8, z: 109, w: 0.9, d: 0.9, h: 2 }, { k: 'plant', x: -1121.8, z: 121, w: 0.9, d: 0.9, h: 2 }, { k: 'sofa', x: -1097, z: 108.2, w: 2.8 },
  // Küche und Essen
  { k: 'kitchen', x: -1094, z: 134, w: 4.4, d: 1.3 }, { k: 'fridge', x: -1086, z: 143.9, r: 2, w: 1.1 }, { k: 'fridge', x: -1087.3, z: 143.9, r: 2, w: 1.1 }, { k: 'bar', x: -1097, z: 143.6, r: 2, w: 4 }, { k: 'table', x: -1114, z: 133, w: 5.4, d: 1.7 }, ...[-2, -0.7, 0.7, 2].flatMap((u): VMoebel[] => [{ k: 'chair', x: -1114 + u, z: 131.5 }, { k: 'chair', x: -1114 + u, z: 134.5, r: 2 }]), { k: 'plant', x: -1122.6, z: 143.4, w: 0.9, d: 0.9, h: 1.9 }, { k: 'rug', x: -1114, z: 133, w: 8, d: 5, s: true },
  // Obergeschoss: Schlafzimmer, Bad, Galerie, Büro
  { k: 'kingbed', x: -1112, z: 87, o: true, r: 1, w: 3, d: 3 }, { k: 'rug', x: -1112, z: 91, o: true, w: 6, d: 4, s: true }, { k: 'wardrobe', x: -1120, z: 85.8, o: true, w: 4 }, { k: 'wardrobe', x: -1104, z: 85.8, o: true, w: 4 }, { k: 'lamp', x: -1115, z: 86.2, o: true }, { k: 'tv', x: -1112, z: 105.9, o: true, r: 2, w: 2.6, h: 1.2 }, { k: 'jacuzzi', x: -1089, z: 90, o: true, w: 3.4, d: 3.4 }, { k: 'bath', x: -1096, z: 86.6, o: true }, { k: 'plant', x: -1085.8, z: 104.8, o: true, w: 0.8, d: 0.8, h: 1.7 },
  { k: 'lsofa', x: -1115, z: 112, o: true, w: 4, d: 2.2 }, { k: 'statue', x: -1086, z: 109, o: true }, { k: 'plant', x: -1086, z: 121.4, o: true, w: 0.8, d: 0.8, h: 1.7 },
  { k: 'desk', x: -1114, z: 140, o: true, r: 2, w: 3, d: 1.1 }, { k: 'shelf', x: -1121, z: 144.4, o: true, r: 2, w: 3 }, { k: 'shelf', x: -1107, z: 144.4, o: true, r: 2, w: 3 }, { k: 'sofa', x: -1093, z: 143.8, o: true, r: 2, w: 3 }, { k: 'pooltable', x: -1092, z: 135, o: true }, { k: 'bar', x: -1092, z: 125, o: true, w: 3.4 }, { k: 'aquarium', x: -1102, z: 144.3, o: true, r: 2, w: 3, h: 1.6 }, { k: 'rug', x: -1114, z: 138, o: true, w: 7, d: 5, s: true },
  // Mehr Einrichtung: zweite Sitzgruppe, Heimkino, Weinkeller-Ecke, Gästezimmer, Bibliothek
  { k: 'rug', x: -1099, z: 101.6, w: 6, d: 4.4, s: true }, { k: 'lsofa', x: -1099, z: 104, r: 2, w: 3.8, d: 2.2 }, { k: 'table', x: -1099, z: 101.4, w: 1.6, d: 1, h: 0.42 }, { k: 'lamp', x: -1102.4, z: 105.4, h: 1.9 },
  { k: 'rug', x: -1090.5, z: 92, w: 6, d: 5, s: true }, { k: 'plant', x: -1085.4, z: 105.4, w: 0.9, d: 0.9, h: 2.1 }, { k: 'plant', x: -1122.6, z: 86.4, w: 0.9, d: 0.9, h: 2.1 },
  { k: 'sofa', x: -1100.2, z: 108.4, w: 2.6 }, { k: 'sofa', x: -1115, z: 109, w: 2.6 }, { k: 'aquarium', x: -1117, z: 122.4, r: 2, w: 3.4, h: 1.6 },
  { k: 'rug', x: -1090, z: 127, w: 6, d: 4, s: true }, { k: 'lsofa', x: -1090, z: 125.4, w: 3.6, d: 2 }, { k: 'table', x: -1090, z: 128, w: 1.4, d: 0.9, h: 0.42 }, { k: 'plant', x: -1085.4, z: 124.4, w: 0.8, d: 0.8, h: 1.9 }, { k: 'plant', x: -1122.6, z: 124.4, w: 0.9, d: 0.9, h: 2 },
  { k: 'rug', x: -1092, z: 88.6, o: true, w: 6, d: 4, s: true }, { k: 'kingbed', x: -1086.8, z: 97, o: true, r: 3, w: 2.8, d: 2.8 }, { k: 'lsofa', x: -1112, z: 103.6, o: true, r: 2, w: 3.6, d: 2 }, { k: 'rug', x: -1112, z: 101.4, o: true, w: 5, d: 3.6, s: true }, { k: 'plant', x: -1122.6, z: 104.6, o: true, w: 0.8, d: 0.8, h: 1.8 },
  { k: 'rug', x: -1099, z: 133, o: true, w: 8, d: 6, s: true }, { k: 'lsofa', x: -1088, z: 127, o: true, w: 4, d: 2.2 }, { k: 'tv', x: -1088, z: 132, o: true, r: 2, w: 3.2, d: 0.5, h: 1.5 }, { k: 'aquarium', x: -1100, z: 124, o: true, w: 3, h: 1.5 }, { k: 'plant', x: -1085.4, z: 144, o: true, w: 0.9, d: 0.9, h: 2 }, { k: 'plant', x: -1122.6, z: 124.4, o: true, w: 0.9, d: 0.9, h: 2 },
]
/** Ausweise liegen auf dem Schreibtisch im Büro */
export const AUSWEISE = { x: -1114, z: 138.6, y: H.y1 }
/** Schalter für Rollläden neben der Treppe in der Halle */
export const SCHALTER = { x: -1103.6, z: 107.9, y: H.y0 }
/** Seltene Autos in der Garage */
export const V_AUTOS: ReadonlyArray<{ kind: string; color: string; x: number; z: number; h: number }> = [['zweigold', '#d4a017'], ['zweihundert', '#4c1d95'], ['hypercar', '#0f766e'], ['supercar', '#e11d48'], ['rennwagen', '#f8fafc'], ['gt', '#111827']].map(([kind, color], i) => ({ kind, color, x: GARAGE.x0 + 4.4 + i * 8.25, z: 170.5, h: Math.PI }))
/** Hecken im Garten und rund um die Auffahrt */
export const HECKEN: ReadonlyArray<R4> = [
  { x0: -1066, x1: -1010, z0: 104.6, z1: 105.8 }, { x0: -1066, x1: -1010, z0: 124.2, z1: 125.4 }, { x0: -1140, x1: -1070, z0: 74, z1: 75.2 }, { x0: -1078, x1: -1076.8, z0: 40, z1: 72 }, { x0: -1034, x1: -1032.8, z0: 40, z1: 98 }, { x0: -1140, x1: -1128, z0: 148, z1: 149.2 },
  // kleiner Irrgarten im Südwesten
  { x0: -1166, x1: -1132, z0: 42, z1: 43 }, { x0: -1166, x1: -1165, z0: 43, z1: 68 }, { x0: -1133, x1: -1132, z0: 43, z1: 62 }, { x0: -1160, x1: -1138, z0: 48, z1: 49 }, { x0: -1160, x1: -1159, z0: 49, z1: 63 }, { x0: -1139, x1: -1138, z0: 49, z1: 56 }, { x0: -1154, x1: -1138, z0: 62, z1: 63 }, { x0: -1154, x1: -1144, z0: 54.5, z1: 55.5 },
]
const G4 = (x: number, z: number, q: R4, r: number): { nx: number; nz: number; depth: number } | null => { const a = x - q.x0 + r, b = q.x1 + r - x, c = z - q.z0 + r, d = q.z1 + r - z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) return null; const m = Math.min(a, b, c, d); return m === a ? { nx: -1, nz: 0, depth: m } : m === b ? { nx: 1, nz: 0, depth: m } : m === c ? { nx: 0, nz: -1, depth: m } : { nx: 0, nz: 1, depth: m } }
const moebelR = V_MOEBEL.filter((m) => !m.s && m.k !== 'lamp').map((m) => { const M: Record<string, [number, number]> = { sofa: [2.2, 0.9], lsofa: [3.2, 1.9], table: [1.6, 0.9], tv: [1.2, 0.35], fireplace: [1.8, 0.6], piano: [1.5, 1.5], aquarium: [1.8, 0.5], pooltable: [2.4, 1.3], statue: [0.7, 0.7], plant: [0.5, 0.5], kitchen: [2.4, 1], fridge: [0.7, 0.7], bar: [2.4, 0.8], wine: [0.9, 0.5], chair: [0.5, 0.5], kingbed: [2.2, 2.1], wardrobe: [2, 0.6], jacuzzi: [2, 2], bath: [1.8, 0.8], desk: [1.8, 0.8], shelf: [1.6, 0.4] }, [w0, d0] = M[m.k] ?? [1, 1], w = m.w ?? w0, d = m.d ?? d0, q = (m.r ?? 0) % 2 === 1, y0 = m.o ? H.y1 : H.y0; return { x0: m.x - (q ? d : w) / 2, x1: m.x + (q ? d : w) / 2, z0: m.z - (q ? w : d) / 2, z1: m.z + (q ? w : d) / 2, y0, y1: y0 + 1.5 } })
export const V_MOEBEL_R: ReadonlyArray<R4 & { y0: number; y1: number }> = moebelR
/** Boden der Villa unter den Füßen (−∞ = nichts) */
export function villaTop(x: number, z: number, y: number): number {
  if (!inVilla(x, z, -1)) return -Infinity
  let g = -Infinity; for (const f of V_FLAECHEN) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) { const h = f.y1 === undefined ? f.y : f.y + (f.y1 - f.y) * ((x - f.x0) / (f.x1 - f.x0)); if (h <= y + 0.6) g = Math.max(g, h) } return g
}
/** höchste Fläche (Hubschrauber, Jets) */
export const villaHoch = (x: number, z: number): number => { if (!inVilla(x, z)) return 0; let g = 0; for (const f of V_FLAECHEN) if (f.y > 4 && x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) g = Math.max(g, f.y); return g }
/** Wände, Tor, Rollläden, Möbel, Hecken. y ≤ −90: Auto */
export function villaPush(x: number, z: number, y: number, r = 0.35): { nx: number; nz: number; depth: number } | null {
  if (x < VILLA.x0 - 3 || x > VILLA.x1 + 9 || z < VILLA.z0 - 3 || z > VILLA.z1 + 3) return null
  const auto = y <= -90, fy = auto ? 0 : y
  if (!vStand.kaputt && vStand.tor < 0.7 && fy < 2.9) { const s = G4(x, z, { x0: TOR.x - 0.3, x1: TOR.x + 0.3, z0: TOR.z0, z1: TOR.z1 }, r); if (s) return s }
  for (const w of V_WAENDE) if (fy < w.y1 - 0.4 && fy > w.y0 - 1.6) { const s = G4(x, z, w, r); if (s) return s }
  if (fy < 1.2 && fy > -0.5) for (const q of KAMMER_FEST) { const s = G4(x, z, q, r); if (s) return s }
  if (kStand.regal < 0.7 && fy < 3) { const s = G4(x, z, { x0: GEHEIM.x0 - 0.2, x1: GEHEIM.x1 + 0.2, z0: GEHEIM.z0, z1: H.z1 }, r); if (s) return s }
  if (vStand.rollo > 0.5) { for (const [zz, X, y0] of [...TUEREN_O.map((q) => [q, H.x1, 0] as const), ...TUEREN_W.map((q) => [q, H.x0, 0] as const), ...BALKON_T.map((q) => [q, H.x0, H.y1] as const)]) if (Math.abs(fy - y0) < 3) { const s = G4(x, z, { x0: X - 0.2, x1: X + 0.2, z0: zz[0], z1: zz[1] }, r); if (s) return s } if (fy < 4) { const s = G4(x, z, { x0: GARAGE.x0, x1: GARAGE.x1, z0: GARAGE.z0 - 0.2, z1: GARAGE.z0 + 0.2 }, r); if (s) return s } }
  if (!auto) for (const m of moebelR) if (y < m.y1 - 0.3 && y > m.y0 - 0.8) { const s = G4(x, z, m, r * 0.8); if (s) return s }
  if (fy < 1.2) for (const h of HECKEN) { const s = G4(x, z, h, r); if (s) return s }
  if (fy < 0.6) for (const q of [WHIRL, FEUER]) { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), R = q.r + 0.3 + r; if (d < R) return { nx: dx / (d || 1), nz: dz / (d || 1), depth: R - d } }
  if (fy < 1.4) { const dx = x - BRUNNEN.x, dz = z - BRUNNEN.z, d = Math.hypot(dx, dz), R = BRUNNEN.r + r; if (d < R) return { nx: dx / (d || 1), nz: dz / (d || 1), depth: R - d } }
  return null
}
export const villaRaum = (x: number, y: number, z: number): (R4 & { y0: number; y1: number }) | null => (y > -1 && y < 2 && z > H.z1 - 0.3 && z < GEHEIM.z1 && x > GEHEIM.x0 && x < GEHEIM.x1 ? { ...GEHEIM, y0: H.y0, y1: 3.1 } : inVilla(x, z) ? V_RAEUME.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y0 - 0.6 && y < r.y1 - 1) ?? null : null)
/** freie Schusslinie für die Wachen? Glas hält Kugeln nicht auf, geschlossene Rollläden schon */
export function sichtFrei(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const dx = bx - ax, dy = by - ay, dz = bz - az
  for (const w of V_WAENDE) {
    if (w.art === 'glas' && !(vStand.rollo > 0.5 && w.y1 > w.y0 + 2)) continue
    let t0 = 0.02, t1 = 0.98; const slab = (o: number, d: number, lo: number, hi: number) => { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t0 = 2; return } const p = (lo - o) / d, q = (hi - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)) }
    slab(ax, dx, w.x0, w.x1); slab(ay, dy, w.y0, w.y1); slab(az, dz, w.z0, w.z1); if (t0 < t1) return false
  }
  // Decke und Dach
  for (const f of V_FLAECHEN) if (f.y1 === undefined && f.y > 4 && Math.abs(dy) > 1e-6) { const t = (f.y - 0.1 - ay) / dy; if (t > 0.03 && t < 0.97) { const x = ax + dx * t, z = az + dz * t; if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return false } }
  return true
}
/** Tor rammen: ab diesem Tempo (m/s) hält es nicht */
export const RAMM_V = 8
export const rammt = (x: number, z: number, h: number, v: number, len: number): boolean => { if (vStand.kaputt || vStand.tor > 0.7 || Math.abs(v) < RAMM_V) return false; const s = Math.sign(v), fx = x + Math.sin(h) * s * (len / 2 + Math.abs(v) * 0.05), fz = z + Math.cos(h) * s * (len / 2); return Math.abs(fx - TOR.x) < 1.3 + Math.abs(v) * 0.05 && fz > TOR.z0 - 0.8 && fz < TOR.z1 + 0.8 }
