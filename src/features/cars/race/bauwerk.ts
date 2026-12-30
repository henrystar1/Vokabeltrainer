/** Hochhaus „Himmelblick“ (Hotel mit Hallenbad) und Schloss Falkenstein: Wände, Böden, Einrichtung. Reine Daten und Formeln (ohne three). */
export interface R4 { x0: number; x1: number; z0: number; z1: number }
export type Art = 'glas' | 'stein' | 'wand' | 'mauer' | 'moebel' | 'schacht' | 'gelaender'
export interface Kasten extends R4 { y0: number; y1: number; art: Art }
export interface Flaeche extends R4 { y: number; /** Rampe entlang x: Höhe bei x1 */ y1?: number }

/* ── Hochhaus ── */
export const TURM = { name: 'Himmelblick-Hotel', x: 180, z: 420, /** Sockel */ bx: 38, bz: 34, sockel: 10, /** Turm */ tx: 20, tz: 18, /** Etagen, in die man kommt */ zimmer: 120, bar: 216, dach: 240, spitze: 292 }
const X = TURM.x, Z = TURM.z
/** Becken im Hallenbad */
export const T_POOL: R4 = { x0: X - 27, x1: X + 17, z0: Z - 29, z1: Z - 11 }
/** Aufzugschacht aus Glas an der Ostseite des Turms */
export const LIFT = { x0: X + 20, x1: X + 23.4, z0: Z - 1.6, z1: Z + 1.6 }
export const HALTE: ReadonlyArray<{ y: number; name: string }> = [{ y: 0, name: 'Lobby und Hallenbad' }, { y: TURM.zimmer, name: 'Hotelzimmer' }, { y: TURM.bar, name: 'Himmelsbar' }, { y: TURM.dach, name: 'Dach: Wingsuit' }]
/** Absprungbrett an der Westkante des Dachs */
export const BRETT: R4 = { x0: X - 28, x1: X - 19.5, z0: Z - 1.4, z1: Z + 1.4 }
export const SUIT = { x: X - 13, z: Z + 6 }
/** wo die Kabine gerade steht */
export const liftStand = { y: 0, faehrt: false }
const k = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, art: Art): Kasten => ({ x0: X + x0, x1: X + x1, z0: Z + z0, z1: Z + z1, y0, y1, art })
const R = TURM.zimmer, B = TURM.bar, D = TURM.dach
/** Trennwände zwischen den Zimmern (u) und Türen */
export const Z_TEILER = [-7, 6.5] as const, Z_TUER = [-13.5, 0, 12.5] as const
export interface TMoebel { k: string; x: number; z: number; y: number; r?: number; w?: number; d?: number; h?: number; s?: boolean }
const zimmerM = (): TMoebel[] => [-1, 1].flatMap((s) => [[-20, -7], [-7, 6.5], [6.5, 20]].flatMap(([a, b], i): TMoebel[] => {
  const m = (a + b) / 2, r = s > 0 ? 2 : 0
  return [{ k: 'kingbed', x: X + m + 2.6 * (i === 2 ? -1 : 1), z: Z + s * 10.2, y: R, r: s > 0 ? 0 : 2, w: 2.6, d: 2.6 }, { k: 'rug', x: X + m, z: Z + s * 13.6, y: R, w: 6, d: 4, s: true }, { k: 'lsofa', x: X + m - 3.6 * (i === 2 ? -1 : 1), z: Z + s * 14, y: R, r: i === 2 ? 3 : 1, w: 3, d: 1.8 }, { k: 'tv', x: X + b - 1.7, z: Z + s * 2.6, y: R, r: s > 0 ? 0 : 2, w: 2, d: 0.35, h: 1.2 }, { k: 'plant', x: X + b - 1, z: Z + s * 16.8, y: R, w: 0.8, d: 0.8, h: 1.8 }, { k: 'jacuzzi', x: X + a + 1.7, z: Z + s * 5.2, y: R, r, w: 2.2, d: 2.2 }]
}))
export const T_MOEBEL: ReadonlyArray<TMoebel> = [
  // Lobby
  { k: 'rug', x: X, z: Z + 26, y: 0, w: 9, d: 7, s: true }, { k: 'lsofa', x: X - 16, z: Z + 22, y: 0, w: 4, d: 2.2 }, { k: 'lsofa', x: X - 26, z: Z + 22, y: 0, w: 4, d: 2.2 }, { k: 'table', x: X - 16, z: Z + 25, y: 0, w: 1.8, d: 1, h: 0.42 }, { k: 'table', x: X - 26, z: Z + 25, y: 0, w: 1.8, d: 1, h: 0.42 }, { k: 'rug', x: X - 21, z: Z + 24, y: 0, w: 15, d: 7, s: true },
  { k: 'aquarium', x: X - 21, z: Z + 32.6, y: 0, r: 2, w: 9, d: 1, h: 2 }, { k: 'piano', x: X + 27, z: Z + 24, y: 0, r: 2 }, { k: 'rug', x: X + 26, z: Z + 24, y: 0, w: 10, d: 8, s: true }, { k: 'statue', x: X, z: Z + 9, y: 0, w: 1.6, d: 1.6, h: 3.6 }, { k: 'lsofa', x: X - 14, z: Z + 2, y: 0, r: 0, w: 4, d: 2.2 }, { k: 'rug', x: X - 14, z: Z + 3, y: 0, w: 9, d: 6, s: true }, ...[-37, -37, 37, 37].map((u, i): TMoebel => ({ k: 'plant', x: X + u * 0.96, z: Z + (i % 2 ? 2 : 17), y: 0, w: 1.1, d: 1.1, h: 2.4 })), ...[-34, -8, 8, 34].flatMap((u): TMoebel[] => [{ k: 'plant', x: X + u, z: Z + 31, y: 0, w: 1.1, d: 1.1, h: 2.6 }]), { k: 'sofa', x: X + 31, z: Z + 10, y: 0, r: 3, w: 3 }, { k: 'sofa', x: X + 31, z: Z + 15, y: 0, r: 3, w: 3 },
  ...zimmerM(),
  // Himmelsbar
  ...[-14, -7, 0, 7].flatMap((u): TMoebel[] => [-13.5, 13.5].flatMap((v): TMoebel[] => [{ k: 'table', x: X + u, z: Z + v, y: B, w: 1.5, d: 1.5 }, { k: 'chair', x: X + u - 1.3, z: Z + v, y: B, r: 1 }, { k: 'chair', x: X + u + 1.3, z: Z + v, y: B, r: 3 }])),
  { k: 'piano', x: X + 14, z: Z + 11, y: B, r: 3 }, { k: 'rug', x: X + 13, z: Z + 11, y: B, w: 6, d: 5, s: true }, { k: 'plant', x: X + 18.4, z: Z + 16.4, y: B, w: 1, d: 1, h: 2.4 }, { k: 'plant', x: X + 18.4, z: Z - 16.4, y: B, w: 1, d: 1, h: 2.4 }, { k: 'lsofa', x: X - 16.6, z: Z, y: B, r: 1, w: 5, d: 2.2 },
]
const MASS: Record<string, [number, number]> = { piano: [1.5, 1.5], chair: [0.5, 0.5] }
/** Empfang, Bar, Schrank mit den Wingsuits */
export const T_THEKE: Kasten[] = [k(10, 20, 12, 13.2, 0, 1.1, 'moebel'), k(-6, 6, -1, 1, B, B + 1.1, 'moebel'), k(-15.4, -10.6, 6.6, 7.6, D, D + 2.2, 'moebel')]
const flur = (s: number): Kasten[] => { const out: Kasten[] = [], v0 = s > 0 ? 1.9 : -2.1, v1 = v0 + 0.2; let a = -20; for (const t of [...Z_TUER, 21]) { out.push(k(a, Math.min(20, t - 0.8), v0, v1, R, R + 3.4, 'wand')); a = t + 0.8 } return out.filter((q) => q.x1 > q.x0) }
export const T_WAENDE: ReadonlyArray<Kasten> = [
  // Sockel: Glasfront, Eingang nach Norden (+z)
  k(-38, -37.6, -34, 34, 0, 10, 'glas'), k(37.6, 38, -34, 34, 0, 10, 'glas'), k(-38, 38, -34, -33.6, 0, 10, 'glas'), k(-38, -4, 33.6, 34, 0, 10, 'glas'), k(4, 38, 33.6, 34, 0, 10, 'glas'), k(-4, 4, 33.6, 34, 3.6, 10, 'glas'),
  // Wand zwischen Lobby und Hallenbad mit zwei Durchgängen
  k(-38, -31, -4.2, -3.8, 0, 9.6, 'wand'), k(-26, 26, -4.2, -3.8, 0, 9.6, 'wand'), k(31, 38, -4.2, -3.8, 0, 9.6, 'wand'),
  // Turm
  k(-20, -19.6, -18, 18, 10, D, 'stein'), k(-20, 20, -18, -17.6, 10, D, 'stein'), k(-20, 20, 17.6, 18, 10, D, 'stein'), k(19.6, 20, -18, -1.6, 10, D, 'stein'), k(19.6, 20, 1.6, 18, 10, D, 'stein'),
  // Schacht: Glas außen, vorne Türen nur an den Halten
  k(20, 23.4, -1.8, -1.6, 0, D + 3.6, 'schacht'), k(20, 23.4, 1.6, 1.8, 0, D + 3.6, 'schacht'), k(23.4, 23.6, -1.8, 1.8, 0, D + 3.6, 'schacht'),
  ...[[2.8, R], [R + 2.8, B], [B + 2.8, D], [D + 2.8, D + 3.6]].map(([a, b]) => k(19.6, 20, -1.6, 1.6, a, b, 'schacht')), ...[0, D].flatMap((y) => [k(19.6, 20, -1.8, -1.1, y, y + 2.8, 'schacht'), k(19.6, 20, 1.1, 1.8, y, y + 2.8, 'schacht')]),
  // Zimmer-Etage
  ...flur(1), ...flur(-1), ...Z_TEILER.flatMap((u) => [k(u - 0.1, u + 0.1, 2, 18, R, R + 3.4, 'wand'), k(u - 0.1, u + 0.1, -18, -2, R, R + 3.4, 'wand')]),
  // Brüstung auf dem Dach mit Lücke zum Brett
  k(-20, 20, -18, -17.7, D, D + 1.2, 'gelaender'), k(-20, 20, 17.7, 18, D, D + 1.2, 'gelaender'), k(19.7, 20, -18, -1.8, D, D + 1.2, 'gelaender'), k(19.7, 20, 1.8, 18, D, D + 1.2, 'gelaender'), k(-20, -19.7, -18, -1.4, D, D + 1.2, 'gelaender'), k(-20, -19.7, 1.4, 18, D, D + 1.2, 'gelaender'),
  k(-1.2, 1.2, -1.2, 1.2, D, D + 40, 'stein'),
  ...T_THEKE,
  ...T_MOEBEL.filter((m) => !m.s).map((m): Kasten => { const [w0, d0] = MASS[m.k] ?? [2, 1], q = (m.r ?? 0) % 2 === 1, w = q ? m.d ?? d0 : m.w ?? w0, d = q ? m.w ?? w0 : m.d ?? d0, h = m.k === 'table' ? m.h ?? 0.75 : m.k === 'kingbed' ? 0.7 : m.k === 'jacuzzi' ? 0.75 : m.h ?? 1; return { x0: m.x - w / 2, x1: m.x + w / 2, z0: m.z - d / 2, z1: m.z + d / 2, y0: m.y, y1: m.y + h, art: 'moebel' } }),
]
export const T_FLAECHEN: ReadonlyArray<Flaeche> = [{ x0: X - 38, x1: X + 38, z0: Z - 34, z1: Z + 34, y: TURM.sockel }, ...[R, B, D].map((y) => ({ x0: X - 20, x1: X + 20, z0: Z - 18, z1: Z + 18, y })), { ...BRETT, y: D }, { ...LIFT, y: D + 3.8 }]
export const T_BETTEN = T_MOEBEL.filter((m) => m.k === 'kingbed')

/* ── Schloss ── */
/** Gebaut nach dem Vorbild von Schloss Neuschwanstein: rotes Torhaus im Osten, unterer Hof, Viereckturm, oberer Hof zwischen Ritterhaus (Norden) und Kemenate (Süden), dahinter der Palas mit dem hohen Treppenturm. Es steht auf einem Felsen.
 *  Alle Maße hier sind von der Mitte und vom unteren Hof aus gerechnet. */
export const BURG = { name: 'Schloss Falkenstein', x: -1090, z: -400, /** Höhe des unteren Hofs */ y: 16, /** oberer Hof darüber */ o: 3.2, rx: 74, rz: 28 }
const SX = BURG.x, SZ = BURG.z, SY = BURG.y, O = BURG.o
export const BURGWEG: R4 = { x0: SX + 66, x1: -905, z0: SZ - 4.5, z1: SZ + 4.5 }
/** Felsen unter dem Schloss und Rampe der Auffahrt (für das Gelände, Raster 20 m) */
export function burgFels(x: number, z: number): number {
  const u = Math.abs(x - SX), v = Math.abs(z - SZ), ab = (d: number, l: number) => { const t = Math.max(0, Math.min(1, 1 - d / l)); return t * t * (3 - 2 * t) }
  const plateau = SY * ab(Math.hypot(Math.max(0, u - 91), Math.max(0, v - 41)), 30), t = Math.max(0, Math.min(1, (x - (SX + 91)) / (-908 - SX - 91)))
  return Math.max(plateau, x > SX + 60 && x < -895 ? SY * (1 - t) * ab(Math.max(0, v - 21), 34) : 0)
}
const s = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, art: Art): Kasten => ({ x0: SX + x0, x1: SX + x1, z0: SZ + z0, z1: SZ + z1, y0: SY + y0, y1: SY + y1, art })
const f = (x0: number, x1: number, z0: number, z1: number, y: number, y1?: number): Flaeche => ({ x0: SX + x0, x1: SX + x1, z0: SZ + z0, z1: SZ + z1, y: SY + y, ...(y1 === undefined ? {} : { y1: SY + y1 }) })
export const TORBAU = { x0: SX + 52, x1: SX + 66, z0: SZ - 17, z1: SZ + 17, h: 17, gitter: SX + 64 }
export const TORTUERME = [-1, 1].map((k) => ({ x: SX + 66, z: SZ + k * 17, r: 3.9, h: 22 }))
export const VIERECK = { x0: SX + 8, x1: SX + 17, z0: SZ + 16, z1: SZ + 25, h: 41 }
/** Palas: Thronsaal vorn (Osten), Schatzkammer hinten */
export const PALAS = { x0: SX - 72, x1: SX - 26, z0: SZ - 19, z1: SZ + 19, h: 30, y: SY + O, saal: 14, wand: SX - 54.6, tuer: [SZ + 8, SZ + 12] as const }
export const THRON = { x: SX - 50.5, z: SZ }
export const TREPPENTURM = { x: SX - 30.5, z: SZ + 22.6, r: 4.5, h: 62 }, SUEDTURM = { x: SX - 70, z: SZ - 19, r: 3.4, h: 41 }
export const burgStand = { /** Tür der Schatzkammer 0 zu … 1 offen */ tuer: 0, /** Fallgitter 0 unten … 1 oben */ tor: 0 }
/** Treppen: zum oberen Hof und auf die Wehrterrasse */
export const B_TREPPEN: ReadonlyArray<Flaeche> = [f(6, 14, -5, 5, O, 0), f(26, 46, 12.6, 16, 10, 0)]
/** Winde für das Fallgitter auf der Terrasse */
export const WINDE = { x: SX + 47, z: SZ + 20, y: SY + 10 }
/** Truhen und Kostbarkeiten in der Schatzkammer */
export type SchatzArt = 'truhe' | 'krone' | 'pokal' | 'zepter' | 'kelch' | 'schwert'
export const SCHAETZE: ReadonlyArray<{ art: SchatzArt; name: string; x: number; z: number; wert: number }> = [
  { art: 'truhe', name: 'Goldtruhe', x: SX - 69, z: SZ - 14, wert: 130 }, { art: 'truhe', name: 'Silbertruhe', x: SX - 69, z: SZ - 6, wert: 90 }, { art: 'truhe', name: 'Truhe mit Edelsteinen', x: SX - 69, z: SZ + 6, wert: 170 }, { art: 'krone', name: 'Königskrone', x: SX - 63.5, z: SZ - 1, wert: 260 },
  { art: 'pokal', name: 'Goldpokal', x: SX - 58, z: SZ - 15, wert: 80 }, { art: 'zepter', name: 'Zepter', x: SX - 58, z: SZ - 9, wert: 120 }, { art: 'kelch', name: 'Rubinkelch', x: SX - 58, z: SZ - 2, wert: 110 }, { art: 'schwert', name: 'Prunkschwert', x: SX - 66, z: SZ + 15, wert: 140 },
]
/** Säulen im Thronsaal */
export const SAEULEN = [-47, -40, -33].flatMap((u) => [-10, 10].map((v) => ({ x: SX + u, z: SZ + v })))
const rund = (t: { x: number; z: number; r: number }, h: number): Kasten => ({ x0: t.x - t.r * 0.86, x1: t.x + t.r * 0.86, z0: t.z - t.r * 0.86, z1: t.z + t.r * 0.86, y0: SY, y1: SY + h, art: 'mauer' })
export const B_WAENDE: ReadonlyArray<Kasten> = [
  // Torbau mit Durchfahrt, zwei Rundtürme
  s(52, 66, 3, 17, 0, 24, 'mauer'), s(52, 66, -17, -3, 0, 24, 'mauer'), s(52, 66, -3, 3, 5.6, 24, 'mauer'), ...TORTUERME.map((t) => rund(t, t.h)),
  // Südmauer und Anschlüsse
  s(4, 66, -21.8, -20.2, 0, 7, 'mauer'), s(64, 66, -21, -16, 0, 7, 'mauer'), s(4, 6, -21, -14.5, 0, 12, 'mauer'), s(-26.5, -24, -21, -14.5, 0, 12, 'mauer'),
  // Verbindungsbau mit Wehrterrasse, Treppenabsatz, Viereckturm
  s(17, 58, 16, 24, 0, 10, 'mauer'), s(21, 26, 12.6, 16, 0, 10, 'mauer'), s(17, 52, 23.6, 24.2, 10, 11.4, 'gelaender'), s(17, 21, 15.8, 16.3, 10, 11.4, 'gelaender'), s(26, 52, 15.8, 16.3, 10, 11.4, 'gelaender'), s(21, 26, 12.4, 12.8, 10, 11.4, 'gelaender'), s(20.8, 21.2, 12.6, 16, 10, 11.4, 'gelaender'), s(8, 17, 16, 25, 0, 41, 'mauer'),
  // oberer Hof (steht höher), Ritterhaus, Kemenate
  s(-26, 6, -15, 14, 0, O, 'mauer'), s(-26, 8, 14, 26, 0, 24, 'mauer'), s(-24, 4, -27, -15, 0, 22, 'mauer'), ...[-17, -11, -5, 1].map((u) => s(u - 0.25, u + 0.25, 11.7, 12.2, O, O + 6.5, 'mauer')), s(-19, 3, 11.4, 11.7, O + 6.5, O + 7.7, 'gelaender'), s(-15, -5, -13.1, -12.8, O + 6.5, O + 7.7, 'gelaender'),
  // Palas: Boden, Außenwände mit Portal, Trennwand, Obergeschosse
  s(-72, -26, -19, 19, 0, O, 'mauer'), s(-72, -70.8, -19, 19, O, 30, 'mauer'), s(-72, -26, -19, -17.8, O, 30, 'mauer'), s(-72, -26, 17.8, 19, O, 30, 'mauer'), s(-27.2, -26, -19, -2.5, O, 30, 'mauer'), s(-27.2, -26, 2.5, 19, O, 30, 'mauer'), s(-27.2, -26, -2.5, 2.5, O + 5.4, 30, 'mauer'),
  s(-55.2, -54, -19, 8, O, O + 14, 'mauer'), s(-55.2, -54, 12, 19, O, O + 14, 'mauer'), s(-55.2, -54, 8, 12, O + 4.2, O + 14, 'mauer'), s(-72, -26, -19, 19, O + 14.3, 42, 'mauer'),
  rund(TREPPENTURM, TREPPENTURM.h), rund(SUEDTURM, SUEDTURM.h),
  // Thronsaal
  ...SAEULEN.map((q): Kasten => ({ x0: q.x - 0.6, x1: q.x + 0.6, z0: q.z - 0.6, z1: q.z + 0.6, y0: SY + O, y1: SY + O + 14, art: 'mauer' })), s(-52, -49.6, -1.3, 1.3, O, O + 3.4, 'moebel'),
  ...SCHAETZE.map((q): Kasten => { const a = q.art === 'truhe' ? 0.9 : 0.45; return { x0: q.x - a, x1: q.x + a, z0: q.z - a, z1: q.z + a, y0: SY + O, y1: SY + O + 1, art: 'moebel' } }),
  // Höfe: Kutsche, Fässer, Winde
  s(28, 34, -18.4, -15.6, 0, 2.6, 'moebel'), s(44, 47, -19, -16.6, 0, 1.3, 'moebel'), s(46.4, 47.6, 19.4, 20.6, 10, 11.2, 'moebel'),
]
export const B_FLAECHEN: ReadonlyArray<Flaeche> = [
  f(-72, 6, -21, 14, O), f(-72, -26, 14, 19, O), f(17, 58, 16, 24, 10), f(21, 26, 12.6, 16, 10), ...TORTUERME.map((t): Flaeche => ({ x0: t.x - t.r * 0.9, x1: t.x + t.r * 0.9, z0: t.z - t.r * 0.9, z1: t.z + t.r * 0.9, y: SY + t.h })), f(8, 17, 16, 25, 41), f(-19, 3, 11.4, 14, O + 6.5), f(-15, -5, -15, -12.8, O + 6.5),
  // Dächer, damit man nicht hindurchfällt
  f(52, 66, -17, 17, 24), f(-26, 8, 14, 26, 24), f(-24, 4, -27, -15, 22), f(-72, -26, -19, 19, 42), ...B_TREPPEN,
]

/* ── gemeinsame Regeln ── */
export const amTurm = (x: number, z: number, m = 0): boolean => Math.abs(x - X) < TURM.bx + m && Math.abs(z - Z) < TURM.bz + m
export const anBurg = (x: number, z: number, m = 0): boolean => Math.abs(x - SX) < BURG.rx + m && Math.abs(z - SZ) < BURG.rz + m
/** Gelände eben, keine Bäume */
export const burgFrei = (x: number, z: number, m = 0): boolean => anBurg(x, z, 6 + m) || (x > BURGWEG.x0 - m && x < BURGWEG.x1 + m && Math.abs(z - SZ) < 9 + m)
const T_ALLE = T_WAENDE, tuerK: Kasten = { x0: PALAS.wand - 0.3, x1: PALAS.wand + 0.3, z0: PALAS.tuer[0], z1: PALAS.tuer[1], y0: PALAS.y, y1: PALAS.y + 4.2, art: 'wand' }, gitterK: Kasten = s(63.7, 64.3, -3, 3, 0, 5.6, 'mauer')
const liste = (x: number, z: number, m: number): ReadonlyArray<Kasten> | null => (amTurm(x, z, m) ? T_ALLE : anBurg(x, z, m) ? burgL() : null)
/** Mauern mit Schatzkammertür und Fallgitter, je nachdem was gerade zu ist */
const B_L: ReadonlyArray<ReadonlyArray<Kasten>> = [B_WAENDE, [...B_WAENDE, tuerK], [...B_WAENDE, gitterK], [...B_WAENDE, tuerK, gitterK]], burgL = () => B_L[(burgStand.tuer < 0.7 ? 1 : 0) + (burgStand.tor < 0.7 ? 2 : 0)]
const flaechen = (x: number, z: number): ReadonlyArray<Flaeche> | null => (amTurm(x, z, 1) ? T_FLAECHEN : anBurg(x, z, 1) ? B_FLAECHEN : null)
const hoch = (f: Flaeche, x: number): number => (f.y1 === undefined ? f.y : f.y + (f.y1 - f.y) * ((x - f.x0) / (f.x1 - f.x0)))
const inR = (q: R4, x: number, z: number): boolean => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1
/** in der Kabine? */
export const imLift = (x: number, z: number, m = 0): boolean => x > LIFT.x0 - 0.3 - m && x < LIFT.x1 + m && z > LIFT.z0 - m && z < LIFT.z1 + m
/** Boden unter den Füßen (−∞ = nichts) */
export function bwTop(x: number, z: number, y: number): number {
  const l = flaechen(x, z); let g = -Infinity; if (l) for (const f of l) if (inR(f, x, z)) { const h = hoch(f, x); if (h <= y + 0.6 && h > g) g = h }
  if (l === T_FLAECHEN && x > LIFT.x0 - 0.05 && imLift(x, z) && liftStand.y <= y + 0.9) g = Math.max(g, liftStand.y)
  return g
}
/** höchste Stelle (Flugzeuge, Hubschrauber) */
export function bwHoch(x: number, z: number): number { const l = flaechen(x, z); let g = 0; if (l) for (const f of l) if (inR(f, x, z)) g = Math.max(g, hoch(f, x)); if (l === T_FLAECHEN && Math.hypot(x - X, z - Z) < 2) g = TURM.spitze; return g }
/** Ragt etwas mit dieser Oberkante in die Flugbahn auf Höhe y? 0 = hier steht nichts, auch am Boden kein Hindernis */
export const ragtAuf = (oben: number, y: number): boolean => oben > 0.5 && oben > y - 1
/** Wände. y ≤ −90: Auto */
export function bwPush(x: number, z: number, y: number, r = 0.35): { nx: number; nz: number; depth: number } | null {
  const l = liste(x, z, r + 1); if (!l) return null; const fy = y <= -90 ? (x < -900 ? SY : 0) : y; let best: { nx: number; nz: number; depth: number } | null = null
  for (const q of l) {
    if (fy >= q.y1 - 0.4 || fy <= q.y0 - 1.75) continue
    const a = x - q.x0 + r, b = q.x1 + r - x, c = z - q.z0 + r, d = q.z1 + r - z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue
    const m = Math.min(a, b, c, d); if (best && best.depth >= m) continue
    best = m === a ? { nx: -1, nz: 0, depth: m } : m === b ? { nx: 1, nz: 0, depth: m } : m === c ? { nx: 0, nz: -1, depth: m } : { nx: 0, nz: 1, depth: m }
  }
  return best
}
/** Seitlich an der Treppe vorbei: Wer unten steht, läuft nicht durch die Stufen */
export function treppenStoss(x: number, z: number, y: number): { nx: number; nz: number; depth: number } | null { if (!anBurg(x, z)) return null; for (const f of B_TREPPEN) if (inR(f, x, z)) { const h = hoch(f, x); if (h > y + 0.75) return z > SZ ? { nx: 0, nz: -1, depth: z - f.z0 + 0.02 } : { nx: 0, nz: -1, depth: z - f.z0 + 0.02 } } return null }
/** Erste Wand oder Decke auf der Strecke, t = 0…1. Glas hält Kugeln nicht auf (`glas` = zählt trotzdem, z. B. für die Kamera) */
export function bwStrahl(ax: number, ay: number, az: number, bx: number, by: number, bz: number, glas = false): { t: number } | null {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az) / 2; if (!amTurm(mx, mz, L + 1) && !anBurg(mx, mz, L + 1)) return null
  const dx = bx - ax, dy = by - ay, dz = bz - az; let best = 2
  for (const l of [amTurm(mx, mz, L + 1) ? T_ALLE : null, anBurg(mx, mz, L + 1) ? burgL() : null]) if (l) for (const q of l) {
    if (!glas && (q.art === 'glas' || q.art === 'schacht')) continue
    let t0 = 0, t1 = best; const O = [ax, ay, az], V = [dx, dy, dz], lo = [q.x0, q.y0, q.z0], hi = [q.x1, q.y1, q.z1]
    for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(V[i]) < 1e-9) { if (O[i] < lo[i] || O[i] > hi[i]) t0 = 9; continue } const p = (lo[i] - O[i]) / V[i], e = (hi[i] - O[i]) / V[i]; t0 = Math.max(t0, Math.min(p, e)); t1 = Math.min(t1, Math.max(p, e)) }
    if (t0 <= t1 && t0 < best) best = t0
  }
  if (Math.abs(dy) > 1e-6) for (const l of [amTurm(mx, mz, L + 1) ? T_DECKEN : null, anBurg(mx, mz, L + 1) ? B_FLAECHEN : null]) if (l) for (const f of l) if (f.y1 === undefined) for (const h of [f.y, f.y - 0.4]) { const t = (h - ay) / dy; if (t > 0.001 && t < best && inR(f, ax + dx * t, az + dz * t)) best = t }
  return best <= 1 ? { t: best } : null
}
const T_DECKEN: ReadonlyArray<Flaeche> = [...T_FLAECHEN, ...[R + 3.6, B + 5.4].map((y) => ({ x0: X - 20, x1: X + 20, z0: Z - 18, z1: Z + 18, y }))]
/** steckt der Punkt in einer Wand? */
export function bwIn(x: number, y: number, z: number, r = 0.15): boolean { const l = liste(x, z, r + 1); if (!l) return false; for (const q of l) if (x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r && y > q.y0 - r && y < q.y1 + r) return true; return y > (x < -900 ? SY : 0) + 1 && raumHoehe(x, y - 1.2, z) < y + r }
/** Decke über einem Punkt (∞ = im Freien) */
export function raumHoehe(x: number, y: number, z: number): number {
  if (amTurm(x, z)) { if (y < 9) return 9.6; if (Math.abs(x - X) < 20 && Math.abs(z - Z) < 18) return y > R - 1 && y < R + 3 ? R + 3.4 : y > B - 1 && y < B + 5 ? B + 5.2 : Infinity; return Infinity }
  if (inR(PALAS, x, z) && y > PALAS.y - 1 && y < PALAS.y + 13) return PALAS.y + 13.9
  if (x > TORBAU.x0 && x < TORBAU.x1 && Math.abs(z - SZ) < 3 && y < SY + 4) return SY + 5.6
  return Infinity
}
export const drinnenBw = (x: number, y: number, z: number): boolean => raumHoehe(x, y, z) < Infinity
