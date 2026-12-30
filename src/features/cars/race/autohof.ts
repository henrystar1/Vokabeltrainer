import type { HitBox } from './customData'
/** Autohaus mit Fahrradladen neben der Admin-Villa: Werkstatt mit Flachdach, Hof, Vorplatz und der Laden in der alten Tankstelle. Reine Daten (ohne three). Die Straße liegt im Süden (kleines z). */
export const HOF = { name: 'Autohaus an der Villa', x0: -992, x1: -905, z0: 120.4, z1: 169 }
/** Werkstatt: vorn Annahme und Büro, dahinter die Halle. Die Tore gehen zum Hof (kleines x) */
export const WERK = { x0: -930, x1: -908, z0: 127, z1: 164, h: 4.9, wand: 134 }
export const TUER = { z0: 128.3, z1: 130.9, h: 2.5 }, TORE: ReadonlyArray<[number, number]> = [[142.2, 148.2], [154.6, 160.6]], TOR_H = 3.7
/** Haus mit Laden im Erdgeschoss, davor der runde Glasbau unter dem alten Tankstellendach */
export const LADEN = { x0: -989, x1: -967, z0: 131, z1: 141, decke: 3.25, trauf: 6.3, first: 10.4 }
export const GLASBAU = { x0: -978.5, x1: -969.5, z0: 126.4, z1: 131, r: 1.3 }, LADENTUER: [number, number] = [-981.9, -979.3]
export const VORDACH = { x0: -984, x1: -965.4, z0: 122.6, z1: 131, y: 3.25, d: 0.5 }, STUETZEN: ReadonlyArray<[number, number]> = [[-968, 123.9], [-981.6, 123.9]]
export const ZELT = { x0: -964, x1: -957.6, z0: 125.6, z1: 131.6 }, CONTAINER = { x0: -956, x1: -950, z0: 164.6, z1: 167.1, h: 2.6 }
export const inHof = (x: number, z: number, m = 0): boolean => x > HOF.x0 - m && x < HOF.x1 + m && z > HOF.z0 - m && z < HOF.z1 + m
const T = 0.3, W = WERK, L = LADEN, G = GLASBAU
const b = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, oben = false): HitBox => ({ x0, x1, z0, z1, y0, y1, ...(oben ? { oben } : {}) })
/** Wand entlang z mit Öffnungen [von, bis, Höhe] */
const laengs = (x: number, z0: number, z1: number, h: number, auf: Array<[number, number, number]>): HitBox[] => { const o: HitBox[] = []; let a = z0; for (const [p, q, H] of auf) { o.push(b(x - T / 2, x + T / 2, a, p, 0, h), b(x - T / 2, x + T / 2, p, q, H, h, true)); a = q } o.push(b(x - T / 2, x + T / 2, a, z1, 0, h)); return o }
export const THEKE_A = { x0: -925.4, x1: -920.4, z0: 131.4, z1: 132.2 }, THEKE_R = { x0: -976.5, x1: -972.5, z0: 137.4, z1: 138.2 }
/** Schlafecke hinten im Fahrradladen: hier wacht der Besitzer auf */
export const BETT = { x0: -988.7, x1: -986.8, z0: 136, z1: 138.9 }, AUFWACHEN = { x: -985.4, z: 137.4, h: Math.PI / 2 }
/** abgeholte Fahrräder stehen vor dem Laden */
export const RAD_ABHOLEN: ReadonlyArray<{ x: number; z: number; h: number }> = [-970.5, -973.5, -976.5, -979.5].map((x) => ({ x, z: 124.6, h: Math.PI }))
export const FEST: ReadonlyArray<HitBox> = [
  ...laengs(W.x0, W.z0, W.z1, W.h, [[TUER.z0, TUER.z1, TUER.h], ...TORE.map(([p, q]): [number, number, number] => [p, q, TOR_H])]), b(W.x1 - T / 2, W.x1 + T / 2, W.z0, W.z1, 0, W.h), b(W.x0, W.x1, W.z0 - T / 2, W.z0 + T / 2, 0, W.h), b(W.x0, W.x1, W.z1 - T / 2, W.z1 + T / 2, 0, W.h),
  b(W.x0, -915.6, W.wand - 0.1, W.wand + 0.1, 0, W.h - 0.3), b(-912.8, W.x1, W.wand - 0.1, W.wand + 0.1, 0, W.h - 0.3), b(-915.6, -912.8, W.wand - 0.1, W.wand + 0.1, 2.5, W.h - 0.3, true), b(W.x0 - 0.2, W.x1 + 0.2, W.z0 - 0.2, W.z1 + 0.2, W.h - 0.3, W.h, true),
  b(THEKE_A.x0, THEKE_A.x1, THEKE_A.z0, THEKE_A.z1, 0, 1.1), b(-929, -918, 162.9, 163.8, 0, 1), b(-917.4, -909, 162.7, 163.8, 0, 2.2),
  // Laden
  b(L.x0 - T / 2, L.x0 + T / 2, L.z0, L.z1, 0, L.decke), b(L.x1 - T / 2, L.x1 + T / 2, L.z0, L.z1, 0, L.decke), b(L.x0, L.x1, L.z1 - T / 2, L.z1 + T / 2, 0, L.decke), b(L.x0, LADENTUER[0], L.z0 - 0.1, L.z0 + 0.1, 0, L.decke), b(LADENTUER[1], G.x0 + 0.2, L.z0 - 0.1, L.z0 + 0.1, 0, L.decke), b(G.x1 - 0.2, L.x1, L.z0 - 0.1, L.z0 + 0.1, 0, L.decke),
  b(G.x0 + 0.7, G.x1 - 0.7, G.z0, G.z0 + 0.2, 0, L.decke), b(G.x0, G.x0 + 0.2, G.z0 + 0.7, G.z1, 0, L.decke), b(G.x1 - 0.2, G.x1, G.z0 + 0.7, G.z1, 0, L.decke),
  b(L.x0, L.x1, L.z0, L.z1, L.decke, L.trauf, true), ...[0, 1, 2, 3].map((i) => b(L.x0, L.x1, L.z0 + i * 1.22, L.z1 - i * 1.22, L.trauf + i * 1.02, L.trauf + (i + 1) * 1.02, true)), b(VORDACH.x0, VORDACH.x1, VORDACH.z0, VORDACH.z1, VORDACH.y, VORDACH.y + VORDACH.d, true),
  ...STUETZEN.map(([x, z]) => b(x - 0.1, x + 0.1, z - 0.1, z + 0.1, 0, VORDACH.y)), b(THEKE_R.x0, THEKE_R.x1, THEKE_R.z0, THEKE_R.z1, 0, 1.1), b(L.x0 + 0.2, L.x1 - 0.2, L.z1 - 0.8, L.z1, 0, 2.3),
  b(BETT.x0, BETT.x1, BETT.z0, BETT.z1, 0, 0.75),
  b(CONTAINER.x0, CONTAINER.x1, CONTAINER.z0, CONTAINER.z1, 0, CONTAINER.h),
]
/** Räume mit Decke (Kamera bleibt darunter) */
export const RAEUME_H: ReadonlyArray<{ x0: number; x1: number; z0: number; z1: number; y1: number }> = [{ ...W, y1: W.h - 0.35 }, { ...L, y1: L.decke }, { ...G, y1: L.decke }]
export const hofRaum = (x: number, y: number, z: number): { y0: number; y1: number } | null => { const r = y > -1 && y < 2 ? RAEUME_H.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) : undefined; return r ? { y0: 0, y1: r.y1 } : null }
/** Steht dieser Punkt in einer Wand? (Kamera) */
export const hofFest = (x: number, y: number, z: number, r = 0.12): boolean => inHof(x, z, 1) && FEST.some((q) => y > q.y0 - r && y < q.y1 + r && x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r)

export interface Platz { x: number; z: number; h: number; /** auf der Hebebühne */ y?: number }
/** Ausstellung: erst der Vorplatz (die schnellsten), dann die Halle */
export const PLAETZE_H: ReadonlyArray<Platz> = [
  ...[-944.6, -949.1, -953.6].map((x): Platz => ({ x, z: 126.2, h: Math.PI })),
  ...[137.4, 141.6, 145.8, 150, 154.2, 158.4].map((z): Platz => ({ x: -912, z, h: -Math.PI / 2 })), { x: -920.4, z: 137.4, h: -Math.PI / 2 }, { x: -920.4, z: 151.4, h: -Math.PI / 2 }, { x: -920.4, z: 159.6, h: -Math.PI / 2, y: 1.55 },
]
/** Servicewagen und Anhänger des Hauses, stehen immer da */
export const SERVICE: Platz = { x: -940.1, z: 126.2, h: Math.PI }
/** hier steht das abgeholte Auto, Nase zur Straße */
export const ABHOLEN: ReadonlyArray<Platz> = [138, 145, 152, 159].map((z) => ({ x: -936.4, z, h: Math.PI }))
export interface Ort { id: 'auto' | 'rad'; x: number; z: number; r: number; t: string }
export const ORTE: ReadonlyArray<Ort> = [{ id: 'auto', x: -922.9, z: 130.4, r: 1.9, t: 'Auto abholen (G)' }, { id: 'rad', x: -974.5, z: 136.4, r: 1.9, t: 'Fahrräder ansehen (G)' }]
export const ortBei = (x: number, z: number, y: number): Ort | null => (y > 1.5 ? null : ORTE.find((o) => Math.hypot(o.x - x, o.z - z) < o.r) ?? null)

/** Tuner-Platz in der Halle, gleich hinter dem ersten Tor: Auto anhalten, dann geht es los */
export const TUNE_H = { x: -922.8, z: 145.2, r: 3 }
/** geschlossen: Tür, Tore und Ladentür */
export const ZU: ReadonlyArray<HitBox> = [b(W.x0 - 0.12, W.x0 + 0.12, TUER.z0, TUER.z1, 0, TUER.h), ...TORE.map(([p, q]) => b(W.x0 - 0.12, W.x0 + 0.12, p, q, 0, TOR_H)), b(LADENTUER[0], LADENTUER[1], L.z0 - 0.12, L.z0 + 0.12, 0, L.decke)]
/** Wer darf hinein und Autos holen? Der Besitzer und Admins immer */
export interface Einlass { m: 'alle' | 'liste' | 'zu'; l: Array<{ i: string; n: string }> }
export const einlassLesen = (x: unknown): Einlass | undefined => { const q = x as Partial<Einlass> | null; if (!q || typeof q !== 'object' || (q.m !== 'alle' && q.m !== 'liste' && q.m !== 'zu')) return undefined; return { m: q.m, l: (Array.isArray(q.l) ? q.l : []).slice(0, 40).flatMap((p) => { const o = p as { i?: unknown; n?: unknown } | null; return o && typeof o.i === 'string' && o.i ? [{ i: o.i.slice(0, 60), n: typeof o.n === 'string' ? o.n.replace(/\s+/g, ' ').trim().slice(0, 24) : '' }] : [] }) } }
export const darfRein = (s: HofStand, id: string, admin: boolean): boolean => !s.u || admin || s.u === id || !s.d || s.d.m === 'alle' || (s.d.m === 'liste' && s.d.l.some((p) => p.i === id))

/** Ein Auto in der Ausstellung */
export interface HofAuto { k: string; c: string; g?: string }
export interface HofStand { /** Besitzer (leer = niemand) */ u: string; n: string; c: HofAuto[]; d?: Einlass }
export const autosLesen = (x: unknown): HofAuto[] => (Array.isArray(x) ? x.slice(0, PLAETZE_H.length).flatMap((q) => { const a = q as Partial<HofAuto> | null; return a && typeof a.k === 'string' && /^[a-z0-9_]{2,30}$/.test(a.k) && typeof a.c === 'string' && /^#[0-9a-f]{3,8}$/i.test(a.c) ? [{ k: a.k, c: a.c, ...(typeof a.g === 'string' && a.g.length < 24 ? { g: a.g } : {}) }] : [] }) : [])
export const standLesen = (x: unknown): HofStand | null => { const q = x as Partial<HofStand> | null; return q && typeof q === 'object' && typeof q.u === 'string' && typeof q.n === 'string' ? { u: q.u.slice(0, 60), n: q.n.replace(/\s+/g, ' ').trim().slice(0, 24), c: autosLesen(q.c), ...(einlassLesen(q.d) ? { d: einlassLesen(q.d) } : {}) } : null }
/** Solange es niemandem gehört, stehen ein paar Vorführwagen da */
export const VORFUEHR: ReadonlyArray<HofAuto> = [{ k: 'gt', c: '#c0c5ca' }, { k: 'kombi', c: '#1f2933' }, { k: 'kleinwagen', c: '#e5e7eb' }, { k: 'oldtimer', c: '#9f1d20' }, { k: 'cabrio', c: '#1d4ed8' }, { k: 'suv', c: '#374151' }]
