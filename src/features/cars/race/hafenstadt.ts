/** Hafenstadt nach Hamburger Vorbild, nördlich der Mole: Landungsbrücken mit Pegelturm und Ponton, Speicherstadt an zwei Fleeten, Konzerthaus mit Wellendach, Museumshafen mit U-Boot, Dreimaster und Stückgutfrachter. Reine Daten (ohne Importe, meer.ts baut darauf auf). */
export interface R4 { x0: number; x1: number; z0: number; z1: number }
export const HS = { x0: 806, x1: 1024, z0: 712, z1: 880 }
const r = (x0: number, x1: number, z0: number, z1: number): R4 => ({ x0, x1, z0, z1 })
/** Ufer, Speicherinsel, Kai; dazwischen die Fleete. Alles auf Höhe 0 und befahrbar */
export const UFER = r(822, 868, 722, 850), INSEL_S = r(880, 930, 722, 850), KAI_O = r(944, 990, 722, 850)
export const PONTON = r(1003, 1012, 716, 850)
/** Straße von der Ringstraße über beide Fleete */
export const STRASSE = r(808, 958, 736, 748)
/** Brücken vom Kai zum Ponton */
export const STEGE: ReadonlyArray<R4> = [r(990, 1003, 753, 757), r(990, 1003, 777, 781), r(990, 1003, 803, 807)]
export const HS_BODEN: ReadonlyArray<R4> = [UFER, INSEL_S, KAI_O, PONTON, r(808, 822, 736, 748), r(868, 880, 736, 748), r(930, 944, 736, 748), ...STEGE]
/** gewölbte Fußgängerbrücken über die Fleete: Boote und Jetskis fahren darunter durch */
export const BOGEN: ReadonlyArray<R4> = [r(867, 881, 783.4, 786.6), r(929, 945, 783.4, 786.6), r(867, 881, 819.4, 822.6), r(929, 945, 819.4, 822.6)]
export const BOGEN_H = 2.6
export const bogenY = (b: R4, x: number): number => 0.05 + BOGEN_H * Math.sin(Math.PI * Math.max(0, Math.min(1, (x - b.x0) / (b.x1 - b.x0))))
/** Speicherhäuser: Backstein, 5 Böden, Giebel mit Winden */
export interface Speicher extends R4 { h: number; f: number }
export const SPEICHER: ReadonlyArray<Speicher> = [[752, 781, 0], [789, 817, 1], [825, 848, 2]].flatMap(([z0, z1, f]): Speicher[] => [{ x0: 881.2, x1: 896, z0, z1, h: 21 + (f % 2) * 2, f }, { x0: 912, x1: 928.8, z0, z1: f === 2 ? 834 : z1, h: 23 - (f % 2) * 2, f: f + 3 }])
/** kleines Schloss auf der Spitze zwischen den Fleeten */
export const WASSERSCHLOSS = r(914, 926, 838.4, 847.6)
export const FISCHHALLE = r(832, 860, 764, 800)
/** langes Empfangsgebäude der Landungsbrücken mit zwei Durchgängen, Pegelturm am südlichen Ende */
export const LANDUNG = { x0: 972, x1: 984, z0: 728, z1: 801, h: 8.4, tore: [[752.4, 757.6], [776.4, 781.6]] as ReadonlyArray<readonly [number, number]>, turm: { x: 978, z: 733, w: 6.6, h: 27 } }
/** Konzerthaus: Backsteinsockel, darauf offene Plaza, darüber Glas mit Wellendach */
export const KONZERT = { ...r(960, 989, 808, 849), sockel: 24, rand: 4.2, dach: 47 }
export const wellen = (u: number, v: number): number => { const s = (q: number) => (1 - Math.abs(Math.sin(q))) ** 1.25; return KONZERT.dach + 13 * s(2.7 * u + 0.35) * (0.55 + 0.45 * v) + 10 * s(3.6 * v + 0.9) + 6 * u * v }
/** Aufzug zur Plaza: unten am Sockel, oben neben dem Glaskern */
export const PLAZA_LIFT = { unten: { x: 958.6, z: 828, y: 0.05 }, oben: { x: 962, z: 828, y: KONZERT.sockel + 0.05 } }
/** Fischbrötchen an der Promenade */
export const BUDE = { x: 965, z: 768, w: 5, d: 3 }
/** Dreimaster am Ponton und Stückgutfrachter an der Nordseite, beide begehbar. Rampe entlang x bzw. z */
export const SEGLER = { x: 1019, z: 742, L: 54, W: 8.6, deck: 2.5, h: 0 }, FRACHT = { x: 944, z: 868, L: 104, W: 14.4, deck: 5, h: Math.PI / 2 }
export const MUSEUM_SUB = { x: 1018.4, z: 814, h: 0 }
export interface HFlaeche extends R4 { y: number; y1?: number; quer?: 'x' | 'z' }
export const HS_FLAECHEN: ReadonlyArray<HFlaeche> = [
  { ...r(KONZERT.x0, KONZERT.x1, KONZERT.z0, KONZERT.z1), y: KONZERT.sockel },
  { ...r(SEGLER.x - 3.9, SEGLER.x + 3.9, SEGLER.z - 25, SEGLER.z + 19), y: SEGLER.deck }, { ...r(1009.4, 1015.4, 741, 743), y: 0, y1: SEGLER.deck, quer: 'x' },
  { ...r(FRACHT.x - 49, FRACHT.x + 36, FRACHT.z - 6.8, FRACHT.z + 6.8), y: FRACHT.deck }, { ...r(894, 910, 848.4, 850.4), y: 0, y1: FRACHT.deck, quer: 'x' }, { ...r(910, 913, 848.4, 861.6), y: FRACHT.deck },
]
export interface HWand extends R4 { y0: number; y1: number }
const w = (q: R4, y1: number, y0 = 0): HWand => ({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, y0, y1 })
const L = LANDUNG, K = KONZERT
export const HS_WAENDE: ReadonlyArray<HWand> = [
  ...SPEICHER.map((s) => w(s, s.h + 4)), w(WASSERSCHLOSS, 15), w(FISCHHALLE, 11),
  ...[[L.z0, L.tore[0][0]], [L.tore[0][1], L.tore[1][0]], [L.tore[1][1], L.z1]].map(([a, b]) => w(r(L.x0, L.x1, a, b), L.h)), ...L.tore.map(([a, b]) => w(r(L.x0, L.x1, a, b), L.h, 4.6)), w(r(L.turm.x - L.turm.w / 2, L.turm.x + L.turm.w / 2, L.turm.z - L.turm.w / 2, L.turm.z + L.turm.w / 2), L.turm.h),
  w(K, K.sockel), w(r(K.x0 + K.rand, K.x1 - K.rand, K.z0 + K.rand, K.z1 - K.rand), K.dach + 4, K.sockel), w(K, K.dach + 4, K.sockel + 4.6),
  w(r(BUDE.x - BUDE.w / 2, BUDE.x + BUDE.w / 2, BUDE.z - BUDE.d / 2, BUDE.z + BUDE.d / 2), 3.2),
  // Aufbauten der Museumsschiffe
  w(r(SEGLER.x - 2, SEGLER.x + 2, SEGLER.z - 21, SEGLER.z - 14), SEGLER.deck + 2.3), ...[-12, 2, 15].map((d) => w(r(SEGLER.x - 0.4, SEGLER.x + 0.4, SEGLER.z + d - 0.4, SEGLER.z + d + 0.4), 30)), w(r(FRACHT.x - 14, FRACHT.x + 6, FRACHT.z - 5, FRACHT.z + 5), FRACHT.deck + 11),
]
const drin = (q: R4, x: number, z: number, m = 0) => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m
export const inHafenstadt = (x: number, z: number, m = 0): boolean => drin(HS, x, z, m)
/** fester Boden über dem Wasser? */
export const hsBoden = (x: number, z: number, m = 0): boolean => inHafenstadt(x, z, m) && HS_BODEN.some((q) => drin(q, x, z, m))
const hoehe = (f: HFlaeche, x: number, z: number): number => (f.y1 === undefined ? f.y : f.y + (f.y1 - f.y) * (f.quer === 'x' ? (x - f.x0) / (f.x1 - f.x0) : (z - f.z0) / (f.z1 - f.z0)))
/** höchste Fläche, auf die man von y aus treten kann (−∞ = keine) */
export function hsTop(x: number, z: number, y: number): number {
  if (!inHafenstadt(x, z)) return -Infinity
  let t = hsBoden(x, z) && y > -1.25 ? 0.05 : -Infinity; for (const f of HS_FLAECHEN) if (drin(f, x, z)) { const h = hoehe(f, x, z); if (y >= h - 1.25 && h > t) t = h }
  for (const b of BOGEN) if (drin(b, x, z)) { const h = bogenY(b, x); if (y >= h - 1.25 && h > t) t = h } return t
}
/** höchstes Dach (Hubschrauber, Jets, Kamera) */
export function hsHoch(x: number, z: number): number { if (!inHafenstadt(x, z)) return 0; let t = 0; for (const q of HS_WAENDE) if (drin(q, x, z)) t = Math.max(t, q.y1); return t }
export type Stoss = { nx: number; nz: number; depth: number }
function kasten(x: number, z: number, q: R4, m: number): Stoss | null { const a = x - q.x0 + m, b = q.x1 + m - x, c = z - q.z0 + m, d = q.z1 + m - z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) return null; const k = Math.min(a, b, c, d); return k === a ? { nx: -1, nz: 0, depth: a } : k === b ? { nx: 1, nz: 0, depth: b } : k === c ? { nx: 0, nz: -1, depth: c } : { nx: 0, nz: 1, depth: d } }
/** Häuser, Türme, Aufbauten; dazu die Rümpfe der Museumsschiffe von außen. y ≤ −90: Auto */
export function hsPush(x: number, z: number, y: number, m: number): Stoss | null {
  if (!inHafenstadt(x, z, 3)) return null; const auto = y <= -90, fy = auto ? 0 : y
  for (const q of HS_WAENDE) if (fy < q.y1 - 0.4 && fy > q.y0 - 1.6) { const s = kasten(x, z, q, m); if (s) return s }
  if (fy < 1.1) for (const s of [SEGLER, FRACHT]) if (fy < s.deck - 1.3 && !HS_FLAECHEN.some((f) => f.y1 !== undefined && drin(f, x, z, 0.3)) && !hsBoden(x, z)) { const p = rumpf(s, x, z, m); if (p) return p }
  return null
}
const rumpf = (s: typeof SEGLER, x: number, z: number, m: number): Stoss | null => kasten(x, z, s.h ? r(s.x - s.L / 2, s.x + s.L / 2 - 6, s.z - s.W / 2, s.z + s.W / 2) : r(s.x - s.W / 2, s.x + s.W / 2, s.z - s.L / 2, s.z + s.L / 2 - 4), m)
/** Boote stoßen an Kaimauern, Ponton und Museumsschiffe; unter den Bogenbrücken ist frei */
export function hsBoot(x: number, z: number, m: number): Stoss | null { if (!inHafenstadt(x, z, m + 2)) return null; for (const q of HS_BODEN) { const s = kasten(x, z, q, m); if (s) return s } return rumpf(SEGLER, x, z, m) ?? rumpf(FRACHT, x, z, m) }
/** Wo trifft die Strecke a→b zuerst eine Wand (0 … 1)? */
export function hsStrahl(ax: number, ay: number, az: number, bx: number, by: number, bz: number): { t: number } | null {
  if (Math.max(ax, bx) < HS.x0 || Math.min(ax, bx) > HS.x1 || Math.max(az, bz) < HS.z0 || Math.min(az, bz) > HS.z1) return null
  const dx = bx - ax, dy = by - ay, dz = bz - az; let b = 2
  for (const q of HS_WAENDE) { let t0 = 0, t1 = 1; const slab = (o: number, d: number, lo: number, hi: number) => { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t0 = 2; return } const p = (lo - o) / d, e = (hi - o) / d; t0 = Math.max(t0, Math.min(p, e)); t1 = Math.min(t1, Math.max(p, e)) }; slab(ax, dx, q.x0, q.x1); slab(ay, dy, q.y0, q.y1); slab(az, dz, q.z0, q.z1); if (t0 < t1) b = Math.min(b, t0) }
  return b < 2 ? { t: b } : null
}
