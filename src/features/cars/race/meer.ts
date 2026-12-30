import { hafenStoss, hafenTop } from './hafen'
import { MUSEUM_SUB, hsBoden, hsBoot, hsHoch, hsPush, hsTop } from './hafenstadt'
import { FLUSS } from './fluss'
import { inselBoot } from './insel'

/** Militärhafen, Schiffe, Meeresgrund, Minen und U-Boot-Fahrt: reine Daten und Rechnungen (ohne three, ohne lake.ts – das Modul wird von dort benutzt). */
export interface R4 { x0: number; x1: number; z0: number; z1: number }
const KAI = 830
/** Gelände des Militärhafens am Kai (südlich des Kanals); die Rennstrecke läuft hindurch */
export const MARINE = { x0: 736, x1: KAI, z0: -698, z1: -572 }
export const PIERS: ReadonlyArray<R4> = [{ x0: KAI - 2, x1: 968, z0: -641, z1: -631 }, { x0: KAI - 2, x1: 925, z0: -693, z1: -686 }]
/** Gebäude: Kommandantur, Bootshalle, Unterkunft, Wachhäuschen, Radarturm, Munitionsbunker */
export interface MBau extends R4 { h: number; /** begehbar */ innen?: boolean; art: 'kommando' | 'halle' | 'kaserne' | 'wache' | 'radar' | 'bunker' }
export const M_BAUTEN: ReadonlyArray<MBau> = [
  { art: 'kommando', x0: 742, x1: 764, z0: -596, z1: -580, h: 8.4, innen: true }, { art: 'halle', x0: 740, x1: 776, z0: -640, z1: -612, h: 12, innen: true }, { art: 'kaserne', x0: 740, x1: 772, z0: -668, z1: -656, h: 7, innen: true },
  { art: 'bunker', x0: 742, x1: 754, z0: -694, z1: -684, h: 3.4 }, { art: 'radar', x0: 766, x1: 771, z0: -692, z1: -687, h: 21 }, { art: 'wache', x0: 776, x1: 779, z0: -576, z1: -573, h: 3 },
]
export const aufPier = (x: number, z: number, m = 0): boolean => (LIFT.y < 2 && aufLift(x, z)) || hafenTop(x, z, 1) > 0 || hsBoden(x, z, m) || PIERS.some((p) => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m)

/* ---------- Schiffe ---------- */
export type SchiffArt = 'fregatte' | 'forschung' | 'uboot' | 'traeger' | 'frachter' | 'schnellboot' | 'schmuggler'
/** begehbare Fläche in Schiffskoordinaten; mit `y1` eine Treppe, die entlang z von y (bei z0) auf y1 (bei z1) steigt */
export interface Flaeche extends R4 { y: number; y1?: number }
/** feste Wand oder Einrichtung zwischen zwei Höhen (Weltmaß) */
export interface Wand extends R4 { y0: number; y1: number }
/** Innenraum: dort bleibt die Kamera zwischen den Wänden */
export interface Raum extends R4 { y0: number; y1: number }
export interface Plan { L: number; W: number; deck: number; tief: number; /** begehbares Hauptdeck (lokal: z = Bug, x = links) */ gehen: { z0: number; z1: number } | null; flaechen?: ReadonlyArray<Flaeche>; waende: ReadonlyArray<Wand>; raeume?: ReadonlyArray<Raum> }
/** Zimmer mit Tür in der Rückwand (z0), 0,3 m starke Wände */
const zimmer = (x: number, z0: number, z1: number, y0: number, y1: number, tuer = 0.95): Wand[] => [{ x0: -x, x1: -tuer, z0, z1: z0 + 0.3, y0, y1 }, { x0: tuer, x1: x, z0, z1: z0 + 0.3, y0, y1 }, { x0: -x, x1: -x + 0.3, z0, z1, y0, y1 }, { x0: x - 0.3, x1: x, z0, z1, y0, y1 }, { x0: -x, x1: x, z0: z1 - 0.3, z1, y0, y1 }]
/** Brücken und Decks der begehbaren Schiffe (Höhen in Weltmaß) */
export const FB = { y: 10.2, x: 4.6, z0: 2, z1: 19.4, h: 3 }, RB = { y1: 6.2, y: 8.9, x: 4.1, z0: 6, z1: 15, h: 2.6 }
export const CB = { y: 25.65, x: 17.6, z0: -82, z1: -74.2, h: 2.75 }
export const TB = { deck: 17, y: 27, x0: -30, x1: -20.4, z0: -22, z1: 8, h: 3.2 }
export const PLAN: Record<SchiffArt, Plan> = {
  fregatte: { L: 118, W: 14.4, deck: 5.2, tief: 4.2, gehen: { z0: -57, z1: 50 },
    flaechen: [{ x0: -5.05, x1: 5.05, z0: -19, z1: 21, y: FB.y }, { x0: -6.7, x1: -5, z0: -12, z1: -1, y: 5.2, y1: FB.y }, { x0: -6.7, x1: -4.9, z0: -1, z1: 1, y: FB.y }],
    waende: [{ x0: -5, x1: 5, z0: -35, z1: -19, y0: 5.2, y1: 11.4 }, { x0: -5, x1: 5, z0: -19, z1: 21, y0: 5.2, y1: 10.2 }, { x0: -1.9, x1: 1.9, z0: 32.6, z1: 36.6, y0: 5.2, y1: 8.2 }, { x0: -2.6, x1: 2.6, z0: -14, z1: -5, y0: 10.2, y1: 15.2 }, ...zimmer(FB.x, FB.z0, FB.z1, FB.y, FB.y + FB.h), { x0: -4.3, x1: 4.3, z0: 17.6, z1: 19.2, y0: 10.2, y1: 11.3 }, { x0: -1.1, x1: 1.1, z0: 6.2, z1: 8.2, y0: 10.2, y1: 11.2 }],
    raeume: [{ x0: -FB.x + 0.3, x1: FB.x - 0.3, z0: FB.z0 + 0.3, z1: FB.z1 - 0.3, y0: FB.y, y1: FB.y + FB.h }] },
  forschung: { L: 62, W: 12.6, deck: 3.3, tief: 3.4, gehen: { z0: -29.5, z1: 25 },
    flaechen: [{ x0: -4.6, x1: 4.6, z0: -6, z1: 2, y: RB.y1 }, { x0: -4.5, x1: -3.1, z0: -11.8, z1: -6, y: 3.3, y1: RB.y1 }, { x0: -4.3, x1: 4.3, z0: 2, z1: 15.6, y: RB.y }, { x0: 2.9, x1: 4.4, z0: -4.6, z1: 2, y: RB.y1, y1: RB.y }],
    waende: [{ x0: -4.6, x1: 4.6, z0: -6, z1: 17, y0: 3.3, y1: RB.y1 }, { x0: -4.3, x1: 4.3, z0: 2, z1: 15.6, y0: RB.y1, y1: RB.y }, { x0: 3.1, x1: 5.6, z0: -13, z1: -8.5, y0: 3.3, y1: 5.9 }, { x0: -1.2, x1: 1.2, z0: -0.6, z1: 2, y0: RB.y1, y1: 12 }, ...zimmer(RB.x, RB.z0, RB.z1, RB.y, RB.y + RB.h), { x0: -3.8, x1: 3.8, z0: 13.5, z1: 14.8, y0: RB.y, y1: RB.y + 1.1 }],
    raeume: [{ x0: -RB.x + 0.3, x1: RB.x - 0.3, z0: RB.z0 + 0.3, z1: RB.z1 - 0.3, y0: RB.y, y1: RB.y + RB.h }] },
  uboot: { L: 66, W: 7.6, deck: 1.5, tief: 5, gehen: null, waende: [] },
  traeger: { L: 300, W: 66, deck: TB.deck, tief: 9, gehen: null,
    flaechen: [{ x0: -33, x1: 33, z0: -146, z1: 104, y: TB.deck }, { x0: -21, x1: 25, z0: 104, z1: 149, y: TB.deck }, { x0: TB.x0, x1: TB.x1, z0: TB.z0, z1: TB.z1, y: TB.y }],
    waende: [{ x0: -31, x1: -20, z0: -36, z1: 16, y0: TB.deck, y1: TB.y - 0.2 }, { x0: TB.x0, x1: TB.x1, z0: TB.z0 - 0.3, z1: TB.z0, y0: TB.y, y1: 31 }, { x0: TB.x0, x1: TB.x1, z0: TB.z1, z1: TB.z1 + 0.3, y0: TB.y, y1: 31 }, { x0: TB.x0 - 0.3, x1: TB.x0, z0: TB.z0, z1: TB.z1, y0: TB.y, y1: 31 }, { x0: TB.x1, x1: TB.x1 + 0.3, z0: TB.z0, z1: TB.z1, y0: TB.y, y1: 31 }, { x0: -22, x1: -20.8, z0: -12, z1: 5, y0: TB.y, y1: 28.1 }, { x0: -26.6, x1: -24.4, z0: -18, z1: -14.5, y0: TB.y, y1: 28 }],
    raeume: [{ x0: TB.x0, x1: TB.x1, z0: TB.z0, z1: TB.z1, y0: TB.y, y1: TB.y + TB.h }] },
  frachter: { L: 82, W: 14, deck: 5, tief: 4.5, gehen: null, waende: [] },
  schnellboot: { L: 11, W: 3.2, deck: 1.1, tief: 0.8, gehen: null, waende: [] },
  schmuggler: { L: 19, W: 3.4, deck: 1, tief: 2.4, gehen: null, waende: [] },
}
const klemm = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
/** halbe Breite des Decks an der Stelle z (Bug läuft spitz zu, Heck fast voll) */
export function halbBreite(p: Plan, z: number): number { const t = klemm(z / p.L + 0.5), b = p.W / 2; return b * (t < 0.12 ? 0.86 + 0.14 * Math.sin((t / 0.12) * Math.PI / 2) : t < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2.4))) }

export interface Lage { art: SchiffArt; x: number; z: number; h: number; v: number }
/** Liegeplätze: Bug zum offenen Meer (Osten) */
type Gross = 'fregatte' | 'forschung' | 'uboot' | 'traeger'
export const LIEGE: Record<Gross, Lage> = { fregatte: { art: 'fregatte', x: 898, z: -622.4, h: Math.PI / 2, v: 0 }, /** das Museums-U-Boot im Hafen */ uboot: { art: 'uboot', ...MUSEUM_SUB, v: 0 }, forschung: { art: 'forschung', x: 872, z: -678.4, h: Math.PI / 2, v: 0 }, traeger: { art: 'traeger', x: 1640, z: 780, h: 0, v: 0 } }
/** Schiffe, die gerade da sind (bewegt sie der Spieler, ändern sich die Werte an Ort und Stelle) */
export const SCHIFFE: Record<Gross, Lage> = { fregatte: { ...LIEGE.fregatte }, uboot: { ...LIEGE.uboot }, forschung: { ...LIEGE.forschung }, traeger: { ...LIEGE.traeger } }
/** Außenaufzug des Flugzeugträgers: fährt zwischen Wasserlinie und Flugdeck (y in Weltmaß) */
export const LIFT = { x0: 33, x1: 47, z0: -62, z1: -40, y: 0.1, ziel: 0.1, unten: 0.1 }
/** Stellplätze der Jets auf dem Träger (lokal: links, vorn, Blickrichtung), Katapult */
export const T_JETS: ReadonlyArray<{ s: number; f: number; h: number }> = [{ s: -24, f: -58, h: 0.9 }, { s: -24, f: -76, h: 0.9 }, { s: -24, f: -94, h: 0.9 }, { s: -24, f: -112, h: 0.9 }, { s: 26, f: -100, h: -0.9 }, { s: 26, f: -120, h: -0.9 }]
export const KATAPULT = { s: 9, f0: 30, f1: 146 }
/** Räume an Land: Kommandantur, Bootshalle mit Tauchzentrum, Unterkunft (Weltmaß) */
const lw = (x0: number, x1: number, z0: number, z1: number, y1: number, y0 = 0): Wand => ({ x0, x1, z0, z1, y0, y1 })
export const BASIS: { waende: ReadonlyArray<Wand>; raeume: ReadonlyArray<Raum> } = {
  waende: [
    // Kommandantur: Tür an der Südseite
    lw(742, 757.7, -596, -595.7, 8), lw(760.3, 764, -596, -595.7, 8), lw(742, 742.3, -596, -580, 8), lw(763.7, 764, -596, -580, 8), lw(742, 764, -580.3, -580, 8), lw(748.5, 753.5, -590, -587, 1), lw(743, 744, -594, -582, 1.9), lw(757, 762.5, -583, -582, 1.1),
    // Bootshalle: großes Tor nach Osten
    lw(740, 776, -640, -639.6, 11), lw(740, 776, -612.4, -612, 11), lw(740, 740.4, -640, -612, 11), lw(775.6, 776, -640, -636.5, 11), lw(775.6, 776, -615.5, -612, 11), lw(741, 742.2, -622, -614, 2.2), lw(744.5, 750, -619.4, -618.4, 1.1), lw(752, 764, -634.6, -630.4, 3.2), lw(756, 772, -614.4, -613, 2),
    // Unterkunft: Tür nach Osten
    lw(740, 772, -668, -667.7, 6), lw(740, 772, -656.3, -656, 6), lw(740, 740.3, -668, -656, 6), lw(771.7, 772, -668, -663.2, 6), lw(771.7, 772, -660.8, -656, 6), ...[0, 1, 2, 3, 4].flatMap((i) => [lw(743 + i * 5.4, 745.1 + i * 5.4, -667.6, -664.8, 1.9), lw(743 + i * 5.4, 745.1 + i * 5.4, -659.2, -656.4, 1.9)]),
  ],
  raeume: [{ x0: 742.3, x1: 763.7, z0: -595.7, z1: -580.3, y0: 0, y1: 4 }, { x0: 740.4, x1: 775.6, z0: -639.6, z1: -612.4, y0: 0, y1: 8.6 }, { x0: 740.3, x1: 771.7, z0: -667.7, z1: -656.3, y0: 0, y1: 3.4 }],
}
/** Containerschiffe im Handelshafen (Mitte): nur die Brücke gehört hierher, Deck und Gangway regelt port.ts */
export const CONTAINER: Array<{ x: number; z: number; h: number; da: boolean }> = [{ x: 854, z: 440, h: 0, da: true }, { x: 854, z: 0, h: 0, da: true }, { x: 854, z: -440, h: 0, da: true }, { x: 2600, z: 220, h: 0, da: false }]
const cNah = (c: { x: number; z: number; h: number; da: boolean }, x: number, z: number): { s: number; f: number } | null => (c.da && Math.abs(x - c.x) < 100 && Math.abs(z - c.z) < 100 ? insSchiff({ ...c, art: 'frachter', v: 0 }, x, z) : null)
const cWaende = zimmer(CB.x, CB.z0, CB.z1, CB.y, CB.y + CB.h, 0).concat([{ x0: -14, x1: 14, z0: CB.z1 - 1.7, z1: CB.z1 - 0.3, y0: CB.y, y1: CB.y + 1.1 }])
export const amLiegeplatz = (k: keyof typeof SCHIFFE): boolean => Math.hypot(SCHIFFE[k].x - LIEGE[k].x, SCHIFFE[k].z - LIEGE[k].z) < 1
/** Welt → Schiff (s = links, f = vorn) und zurück */
export const insSchiff = (q: Lage, x: number, z: number): { s: number; f: number } => { const dx = x - q.x, dz = z - q.z, sh = Math.sin(q.h), ch = Math.cos(q.h); return { s: dx * ch - dz * sh, f: dx * sh + dz * ch } }
export const vomSchiff = (q: Lage, s: number, f: number): { x: number; z: number } => { const sh = Math.sin(q.h), ch = Math.cos(q.h); return { x: q.x + s * ch + f * sh, z: q.z - s * sh + f * ch } }

/** Treppen vom Pier aufs Deck: Rampe entlang x, oben eine Plattform bis an die Bordwand */
export interface Treppe { k: 'fregatte' | 'forschung'; x0: number; x1: number; z0: number; z1: number; y: number; steg: R4 }
export const TREPPEN: ReadonlyArray<Treppe> = [
  { k: 'fregatte', x0: 866, x1: 879, z0: -632.9, z1: -631.1, y: PLAN.fregatte.deck, steg: { x0: 879, x1: 881.6, z0: -632.9, z1: -628.4 } },
  { k: 'forschung', x0: 848, x1: 856, z0: -686.2 - 1.7, z1: -686.2, y: PLAN.forschung.deck, steg: { x0: 856, x1: 858.4, z0: -688, z1: -683.4 } },
]
const in4 = (r: R4, x: number, z: number, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m
const BEGEHBAR = ['fregatte', 'forschung', 'traeger'] as const
/** Aufzugplattform des Trägers an dieser Stelle? */
export const aufLift = (x: number, z: number, m = 0): boolean => { const q = SCHIFFE.traeger; if (Math.abs(x - q.x) > 90 || Math.abs(z - q.z) > 110) return false; const { s, f } = insSchiff(q, x, z); return in4(LIFT, s, f, m) }
/** Oberkante von Pier, Treppe oder Deck unter der Figur (−Infinity = keine) */
export function deckTop(x: number, z: number, y: number): number {
  if (x < 700) return -Infinity
  let t = -Infinity; const nimm = (h: number) => { if (y >= h - 1.25 && h > t) t = h }
  if (aufPier(x, z)) nimm(Math.max(0, hafenTop(x, z, 1)))
  t = Math.max(t, hsTop(x, z, y))
  for (const q of TREPPEN) if (amLiegeplatz(q.k)) { if (in4(q, x, z)) nimm(((x - q.x0) / (q.x1 - q.x0)) * q.y); if (in4(q.steg, x, z)) nimm(q.y) }
  for (const k of BEGEHBAR) {
    const s = SCHIFFE[k], p = PLAN[k], w = p.L / 2 + 20; if (Math.abs(x - s.x) > w || Math.abs(z - s.z) > w) continue; const { s: u, f } = insSchiff(s, x, z)
    if (p.gehen && Math.abs(f) < p.L / 2 && Math.abs(u) < halbBreite(p, f)) nimm(p.deck)
    for (const q of p.flaechen ?? []) if (in4(q, u, f)) nimm(q.y1 === undefined ? q.y : q.y + ((f - q.z0) / (q.z1 - q.z0)) * (q.y1 - q.y))
    if (k === 'traeger' && in4(LIFT, u, f)) nimm(LIFT.y)
  }
  if (y > 20) for (const c of CONTAINER) { const l = cNah(c, x, z); if (l && Math.abs(l.s) < CB.x && l.f > CB.z0 && l.f < CB.z1) nimm(CB.y) }
  return t
}
/** höchstes Flug- oder Hubschrauberdeck an dieser Stelle, egal wie hoch man ist (0 = keins): Hubschrauber, Jets, Kamera */
export function deckHoch(x: number, z: number): number {
  if (x < 830) return 0; let t = hsHoch(x, z)
  for (const k of BEGEHBAR) { const s = SCHIFFE[k], p = PLAN[k], w = p.L / 2 + 2; if (Math.abs(x - s.x) > w || Math.abs(z - s.z) > w) continue; const { s: u, f } = insSchiff(s, x, z); if (p.gehen && Math.abs(f) < p.L / 2 && Math.abs(u) < halbBreite(p, f)) t = Math.max(t, p.deck); for (const q of p.flaechen ?? []) if (q.y1 === undefined && in4(q, u, f)) t = Math.max(t, q.y); for (const q of p.waende) if (in4(q, u, f)) t = Math.max(t, q.y1) }
  return t
}
/** Steht der Punkt auf dem Flugdeck des Trägers? */
export const aufTraeger = (x: number, z: number): boolean => { const q = SCHIFFE.traeger; if (Math.abs(x - q.x) > 170 || Math.abs(z - q.z) > 170) return false; const { s, f } = insSchiff(q, x, z); return PLAN.traeger.flaechen!.slice(0, 2).some((r) => in4(r, s, f)) }
/** Innenraum, in dem die Figur steht: Grenzen in Schiffskoordinaten und die Lage des Schiffs (an Land: 0) */
const LAND: Lage = { art: 'fregatte', x: 0, z: 0, h: 0, v: 0 }
export function raumVon(x: number, y: number, z: number): { r: Raum; q: Lage } | null {
  if (x < 700) return null
  if (x < KAI) { for (const r of BASIS.raeume) if (in4(r, x, z) && y < r.y1 - 1) return { r, q: LAND }; return null }
  for (const k of BEGEHBAR) { const q = SCHIFFE[k]; if (Math.hypot(x - q.x, z - q.z) > 160) continue; const { s, f } = insSchiff(q, x, z); for (const r of PLAN[k].raeume ?? []) if (in4(r, s, f) && y > r.y0 - 0.6 && y < r.y1 - 0.6) return { r, q } }
  if (y > 20) for (const c of CONTAINER) { const r = { x0: -CB.x + 0.3, x1: CB.x - 0.3, z0: CB.z0 + 0.3, z1: CB.z1 - 0.3, y0: CB.y, y1: CB.y + CB.h }; const l = cNah(c, x, z); if (l && in4(r, l.s, l.f)) return { r, q: { ...LAND, x: c.x, z: c.z, h: c.h } } }
  return null
}
export type Stoss = { nx: number; nz: number; depth: number }
const kasten = (x: number, z: number, r: R4, m: number): Stoss | null => { const d = [x - (r.x0 - m), r.x1 + m - x, z - (r.z0 - m), r.z1 + m - z]; if (d.some((v) => v <= 0)) return null; let k = 0; for (let i = 1; i < 4; i++) if (d[i] < d[k]) k = i; return { nx: k === 0 ? -1 : k === 1 ? 1 : 0, nz: k === 2 ? -1 : k === 3 ? 1 : 0, depth: d[k] } }
/** Rumpf von außen (Boote, Schwimmer) */
export function rumpfStoss(q: Lage, x: number, z: number, r: number): Stoss | null {
  const p = PLAN[q.art], W = q.art === 'traeger' ? 0.62 : 1; if (Math.hypot(x - q.x, z - q.z) > p.L / 2 + r + 2) return null
  const { s, f } = insSchiff(q, x, z), hb = halbBreite(p, klemm(f, -p.L / 2, p.L / 2)) * W + r; if (Math.abs(f) > p.L / 2 + r || Math.abs(s) > hb) return null
  const quer = hb - Math.abs(s), laengs = p.L / 2 + r - Math.abs(f), sh = Math.sin(q.h), ch = Math.cos(q.h)
  if (quer <= laengs) { const v = s >= 0 ? 1 : -1; return { nx: v * ch, nz: -v * sh, depth: quer } } const v = f >= 0 ? 1 : -1; return { nx: v * sh, nz: v * ch, depth: laengs }
}
const dreh = (d: Stoss, h: number): Stoss => ({ nx: d.nx * Math.cos(h) + d.nz * Math.sin(h), nz: -d.nx * Math.sin(h) + d.nz * Math.cos(h), depth: d.depth })
/** Aufbauten und Reling an Bord, Gebäude am Kai. y ≤ −90: Auto */
export function deckPush(x: number, z: number, y: number, r = 0.35): Stoss | null {
  if (x < 700 || x > 3000) return null
  const auto = y <= -90; { const s = hsPush(x, z, y, Math.min(r, 0.35)); if (s) return s }
  if (x < KAI && z < MARINE.z1 + 3 && z > MARINE.z0 - 3) {
    for (const b of M_BAUTEN) if (!b.innen && (auto || y < b.h - 0.5)) { const s = kasten(x, z, b, r); if (s) return s }
    for (const w of BASIS.waende) if (auto || y < w.y1 - 0.4) { const s = kasten(x, z, w, Math.min(r, 0.3)); if (s) return s }
  }
  if (auto) return null
  for (const k of ['fregatte', 'forschung', 'uboot', 'traeger'] as const) {
    const q = SCHIFFE[k], p = PLAN[k]; if (Math.hypot(x - q.x, z - q.z) > p.L / 2 + 20) continue
    if (y < p.deck - 1.25) { const s = rumpfStoss(q, x, z, r); if (s && !(k === 'traeger' && aufLift(x, z, 0.2)) && !TREPPEN.some((t) => t.k === k && amLiegeplatz(k) && in4(t.steg, x, z, 0.3))) return s; continue }
    const { s, f } = insSchiff(q, x, z)
    for (const o of p.waende) if (y < o.y1 - 0.4 && y > o.y0 - 1.5) { const d = kasten(s, f, o, r); if (d) return dreh(d, q.h) }
    if (!p.gehen || y > p.deck + 0.75) continue
    // Reling: innen halten, außer an der Treppe; wer springt, kommt darüber
    const sh = Math.sin(q.h), ch = Math.cos(q.h), hb = halbBreite(p, f) - 0.3, t = TREPPEN.find((v) => v.k === k); if (t && amLiegeplatz(k) && x > t.steg.x0 && x < t.steg.x1 && Math.abs(z - (t.steg.z0 + t.steg.z1) / 2) < 5) continue
    if (Math.abs(f) < p.L / 2 && Math.abs(s) > hb && Math.abs(s) < hb + 0.7) { const v = s > 0 ? -1 : 1; return { nx: v * ch, nz: -v * sh, depth: Math.abs(s) - hb } }
    if (f < p.gehen.z0 && f > p.gehen.z0 - 1.5) return { nx: sh, nz: ch, depth: p.gehen.z0 - f }; if (f > p.gehen.z1 && f < p.gehen.z1 + 1.5) return { nx: -sh, nz: -ch, depth: f - p.gehen.z1 }
  }
  if (y > 20 && x > 830) for (const c of CONTAINER) { const l = cNah(c, x, z); if (l) for (const w of cWaende) if (y < w.y1 - 0.4) { const d = kasten(l.s, l.f, w, r); if (d) return dreh(d, c.h) } }
  return null
}
/** Kurs des Flugzeugträgers: langsame Runde auf offener See, für alle gleich (nur von der Uhrzeit abhängig). Zwei Geraden, zwei Halbkreise. */
export const T_KURS = { x: 1960, z: 1010, a: 360, r: 225, v: 6.5 }
export function traegerLage(sec: number): Lage {
  const { x, z, a, r, v } = T_KURS, g = 2 * a, b = Math.PI * r; let s = (((sec * v) % (2 * (g + b))) + 2 * (g + b)) % (2 * (g + b))
  const q = (qx: number, qz: number, h: number): Lage => ({ art: 'traeger', x: x + qx, z: z + qz, h, v })
  if (s < g) return q(-a + s, -r, Math.PI / 2); s -= g
  if (s < b) { const w = s / r; return q(a + Math.sin(w) * r, -Math.cos(w) * r, Math.PI / 2 - w) } s -= b
  if (s < g) return q(a - s, r, -Math.PI / 2); s -= g
  const w = s / r; return q(-a - Math.sin(w) * r, Math.cos(w) * r, -Math.PI / 2 - w)
}
/** Boote stoßen an Piers und Schiffe */
export function bootStoss(x: number, z: number, r = 2.2): Stoss | null {
  if (x > 1880) { const i = inselBoot(x, z); if (i) return i }
  if (x < KAI - 4) return null
  { const s = hafenStoss(x, z, r); if (s) return s }
  for (const p of PIERS) { const s = kasten(x, z, p, r); if (s) return s }
  { const s = hsBoot(x, z, r); if (s) return s }
  for (const k of ['fregatte', 'forschung', 'uboot', 'traeger'] as const) { const s = rumpfStoss(SCHIFFE[k], x, z, r); if (s) return s }
  if (aufLift(x, z, r)) { const q = SCHIFFE.traeger, { s, f } = insSchiff(q, x, z), d = kasten(s, f, LIFT, r); if (d) return dreh(d, q.h) }
  return null
}

/* ---------- Meeresgrund ---------- */
const wrack0 = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
const huegel = (x: number, z: number) => Math.sin(x / 61 + 1.3 * Math.sin(z / 97)) * 0.5 + Math.sin(z / 47 + x / 133) * 0.35 + Math.sin((x + z) / 29) * 0.15
/** Tiefe unter der Wasserlinie: am Kai 1–6 m, dann ein Hang hinab auf rund 40 m */
export function meerTiefe(vomUfer: number, x: number, z: number, strand = false): number {
  const d = Math.max(0, vomUfer), a = strand ? Math.min(6.5, 0.1 + d * 0.064) : Math.min(6.5, 1.2 + d * 0.12), k = klemm((d - 70) / 420), s = k * k * (3 - 2 * k)
  return a + s * 33 + huegel(x, z) * ((strand ? Math.min(0.4, d * 0.004) : 0.4) + s * 5.2)
}
export interface Punkt { x: number; z: number }
/** Truhen zum Tauchen (flaches Wasser), Riff, Wracks, Rauchquellen, Minenfeld */
export const TRUHEN: ReadonlyArray<Punkt> = [{ x: 884, z: 120 }, { x: 902, z: -160 }, { x: 896, z: 262 }, { x: 914, z: 330 }, { x: 890, z: -262 }, { x: 936, z: 210 }, { x: 922, z: -215 }, { x: 946, z: -96 }]
export const RIFF = { x: 922, z: 250, r: 70 }
export const M_WRACKS: ReadonlyArray<Punkt & { h: number }> = [{ x: 936, z: -190, h: 0.7 }, { x: 1255, z: -640, h: 2.1 }]
export const RAUCHER = { x: 1190, z: -770 }
export const PROBEN: ReadonlyArray<Punkt & { art: 'kristall' | 'krug' | 'muschel' | 'rohrwurm' | 'blackbox'; name: string }> = [
  { x: 1172, z: -752, art: 'kristall', name: 'Schwefelkristall' }, { x: 1206, z: -764, art: 'rohrwurm', name: 'Röhrenwürmer' }, { x: 1186, z: -792, art: 'muschel', name: 'Riesenmuschel' }, { x: 1154, z: -782, art: 'krug', name: 'alter Tonkrug' }, { x: 1216, z: -798, art: 'blackbox', name: 'Flugschreiber' },
]
export const MINEN: ReadonlyArray<Punkt> = Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 24 + 74 * Math.sqrt(wrack0(i, 3)); return { x: 1165 + Math.cos(a) * r, z: -190 + Math.sin(a) * r * 0.8 } })

/* ---------- U-Boot und Tauchroboter ---------- */
export interface Tauch { x: number; y: number; z: number; h: number; /** Neigung (+ = Bug hoch) */ p: number; /** Schräglage */ r: number; v: number; vy: number; w: number }
export interface TauchSpec { max: number; zur: number; acc: number; dreh: number; steig: number; /** Halbe Länge, Höhe über Grund, höchste Lage der Mitte unter der Wasserlinie */ halb: number; unten: number; oben: number }
export const UBOOT_SPEC: TauchSpec = { max: 25, zur: 7, acc: 6, dreh: 0.52, steig: 6, halb: 32, unten: 5.6, oben: 1.2 }
export const ROV_SPEC: TauchSpec = { max: 7.5, zur: 4, acc: 7, dreh: 1.5, steig: 3.2, halb: 1.2, unten: 0.9, oben: 0.5 }
export function tauchSchritt(q: Tauch, i: { gas: number; dreh: number; tief: number }, s: TauchSpec, dt: number, o: { grund: (x: number, z: number) => number; spiegel: number; stoss: (x: number, z: number) => Stoss | null; wasser: (x: number, z: number) => boolean }): { q: Tauch; hit: number } {
  const zv = i.gas >= 0 ? i.gas * s.max : i.gas * s.zur; let v = q.v + klemm(zv - q.v, -s.acc * dt, s.acc * dt); const w = q.w + (i.dreh * s.dreh * (0.35 + 0.65 * Math.min(1, Math.abs(v) / (s.max * 0.5))) - q.w) * Math.min(1, dt * 1.8)
  let vy = q.vy + (i.tief * s.steig - q.vy) * Math.min(1, dt * 1.3); const h = q.h + w * dt
  let x = q.x + Math.sin(h) * v * dt, z = q.z + Math.cos(h) * v * dt, y = q.y + vy * dt, hit = 0
  const b = o.stoss(x, z); if (b) { x += b.nx * b.depth; z += b.nz * b.depth; hit = Math.abs(v); v *= 0.4 }
  if (!o.wasser(x + Math.sin(h) * s.halb * 0.6 * Math.sign(v || 1), z + Math.cos(h) * s.halb * 0.6 * Math.sign(v || 1)) || !o.wasser(x, z)) { hit = Math.max(hit, Math.abs(v)); x = q.x; z = q.z; v *= -0.3 }
  const oben = o.spiegel - s.oben, grund = Math.max(o.grund(x, z), o.grund(x + Math.sin(h) * s.halb * 0.8, z + Math.cos(h) * s.halb * 0.8)) + s.unten; if (y < grund) { if (grund - y > 0.6 && vy < -1) hit = Math.max(hit, -vy); y = Math.min(oben, y + Math.min(grund - y, 6 * dt + Math.max(0, -vy * dt))); vy = Math.max(0, vy) } if (y > oben) { y = oben; vy = Math.min(0, vy) }
  return { q: { x, y, z, h, v, vy, w, p: q.p + (klemm(vy / (Math.abs(v) + 6), -0.32, 0.32) - q.p) * Math.min(1, dt * 1.6), r: q.r + (klemm(-w * v * 0.012, -0.2, 0.2) - q.r) * Math.min(1, dt * 1.5) }, hit }
}
/** Schiff an der Oberfläche: träge, dreht nur in Fahrt */
export function schiffSchritt(q: Lage, i: { gas: number; dreh: number }, max: number, dt: number): Lage { const v = q.v + klemm(i.gas * max - q.v, -1.1 * dt, 1.1 * dt), h = q.h + i.dreh * 0.13 * klemm(v / (max * 0.5), -1, 1) * dt; return { ...q, v, h, x: q.x + Math.sin(h) * v * dt, z: q.z + Math.cos(h) * v * dt } }
/** Kurs der Patrouille: hinaus, am Minenfeld vorbei, Bogen zurück zum Hafen */
export const PATROUILLE: ReadonlyArray<Punkt> = [{ x: 1080, z: -622 }, { x: 1230, z: -560 }, { x: 1330, z: -420 }, { x: 1320, z: -260 }, { x: 1400, z: -120 }, { x: 1520, z: -230 }, { x: 1500, z: -430 }, { x: 1360, z: -590 }, { x: 1190, z: -668 }]
export const freiVomKanal = (x: number, z: number): boolean => !(x < FLUSS.x1 + 40 && z > FLUSS.z0 - 12 && z < FLUSS.z1 + 12)
/** Goldbarren alter Wracks im tieferen Wasser: nur mit Taucherausrüstung zu schaffen */
export const GOLD: ReadonlyArray<Punkt> = Array.from({ length: 12 }, (_, i) => ({ x: 902 + ((i * 53) % 165), z: -525 + ((i * 97) % 235) }))
/** Tauchzentrum in der Bootshalle: hier gibt es die Ausrüstung und Geld für das Gold */
export const TAUCHSHOP = { x: 747.2, z: -620.4 }
