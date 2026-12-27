/** Stadtmuseum (Update 218): Grundriss, Ausstellung, Beute, Laser und Wachen als reine Daten (kanonisch: u quer −32…32, v Tiefe −22…22, Tür bei u = −22). Modell in museumMesh.ts, Ablauf in museumSys.ts. */
export const MU = {
  W: 32, D: 22, H: 11, /** Trennwand zu den hinteren Räumen */ wand: 6,
  /** Durchgänge in der Trennwand: Gemäldegalerie, Technikraum, Schatzkammer (Gitter) */ galerie: [-21, -17] as const, technik: [0, 2.6] as const, gitter: [16.6, 20.4] as const,
  /** Zwischenwände */ w1: -4, w2: 6.4,
  /** Schaltkasten im Technikraum */ kasten: { u: 1.2, v: 20.6 },
}
export type Rechteck = readonly [number, number, number, number]
const T = 0.4, E = 0.5
export const MU_WALLS: readonly Rechteck[] = [
  [-MU.W + E, MU.galerie[0], MU.wand, MU.wand + T], [MU.galerie[1], MU.technik[0], MU.wand, MU.wand + T], [MU.technik[1], MU.gitter[0], MU.wand, MU.wand + T], [MU.gitter[1], MU.W - E, MU.wand, MU.wand + T],
  [MU.w1 - T, MU.w1, MU.wand + T, MU.D - E], [MU.w2, MU.w2 + T, MU.wand + T, MU.D - E],
]
export type StueckArt = 'schwert' | 'muenzen' | 'helm' | 'bild1' | 'bild2' | 'bild3' | 'diamant' | 'krone' | 'maske' | 'ei' | 'vase'
export interface Stueck { art: StueckArt; name: string; wert: number; u: number; v: number; /** Höhe, in der es liegt */ y: number; /** unter Glas */ glas: boolean; /** Raum */ raum: 'halle' | 'galerie' | 'kammer' }
export const STUECKE: readonly Stueck[] = [
  { art: 'schwert', name: 'Ritterschwert', wert: 150, u: 20, v: -14, y: 1.2, glas: true, raum: 'halle' }, { art: 'muenzen', name: 'Römische Münzen', wert: 150, u: 24.5, v: -14, y: 1.2, glas: true, raum: 'halle' }, { art: 'helm', name: 'Wikingerhelm', wert: 150, u: 15.5, v: -14, y: 1.2, glas: true, raum: 'halle' },
  { art: 'bild1', name: 'Gemälde „Mond über dem Hafen“', wert: 250, u: -26, v: 21, y: 2.4, glas: false, raum: 'galerie' }, { art: 'bild2', name: 'Gemälde „Rote Berge“', wert: 200, u: -18, v: 21, y: 2.4, glas: false, raum: 'galerie' }, { art: 'bild3', name: 'Gemälde „Das goldene Feld“', wert: 200, u: -10, v: 21, y: 2.4, glas: false, raum: 'galerie' },
  { art: 'diamant', name: 'Blauer Diamant', wert: 500, u: 18.5, v: 17, y: 1.25, glas: true, raum: 'kammer' }, { art: 'krone', name: 'Königskrone', wert: 400, u: 11.5, v: 14, y: 1.2, glas: true, raum: 'kammer' }, { art: 'maske', name: 'Goldene Maske', wert: 400, u: 25.5, v: 14, y: 1.2, glas: true, raum: 'kammer' },
  { art: 'ei', name: 'Drachenei aus Jade', wert: 300, u: 11.5, v: 19.2, y: 1.2, glas: true, raum: 'kammer' }, { art: 'vase', name: 'Kaiservase', wert: 250, u: 25.5, v: 19.2, y: 1.2, glas: true, raum: 'kammer' },
]
/** So viele Stücke kann einer tragen; mehr als 2000 Coins gibt es nie */
export const MU_TRAGEN = 5, MU_MAX = 2000
/** Hindernisse der Ausstellung [u, v, Breite, Tiefe, Höhe] */
export const MU_MOEBEL: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [2, -7, 19, 5, 0.9], /* Dinosaurier */ [-12.6, -13.4, 6, 1.2, 1.1], /* Kasse */ [28.6, -4, 1.4, 1.4, 2.2], [28.6, 0.4, 1.4, 1.4, 2.2], [28.6, -8.4, 1.4, 1.4, 2.2], /* Rüstungen */ [20, 1.2, 2.6, 1.4, 1.2], /* Sarkophag */ [-28, -4, 3, 3, 1.5], /* Globus */ [-28.4, 3.2, 2.6, 2.6, 1.6], /* Mondkapsel */
  [-22, 13.4, 3.6, 0.9, 0.5], [-13, 13.4, 3.6, 0.9, 0.5], /* Bänke */ [-29.6, 11, 1.2, 1.2, 2.3], /* Statue */ [-3, 18.5, 1, 4, 2.1], [5.6, 12, 0.9, 5, 2.1], [1.2, 21.1, 2.4, 0.7, 2.2], /* Technik */ [8, -14.6, 3.6, 0.9, 0.5],
]
/** Stücke, die man sich nur anschaut */
export const INFOS: ReadonlyArray<{ u: number; v: number; r: number; name: string; text: string }> = [
  { u: 2, v: -11.2, r: 5, name: 'Tyrannosaurus', text: 'Tyrannosaurus rex: bis 12 Meter lang, lebte vor etwa 66 Millionen Jahren.' }, { u: -25.4, v: -4, r: 2.4, name: 'Alter Globus', text: 'Globus: Die ältesten erhaltenen Globen sind über 500 Jahre alt. Amerika fehlt darauf noch.' },
  { u: -26, v: 2.6, r: 2.2, name: 'Raumkapsel', text: 'Raumkapsel: Beim Eintritt in die Luft wird der Hitzeschild weit über 1000 Grad heiß.' }, { u: 20, v: -0.6, r: 2.2, name: 'Sarkophag', text: 'Sarkophag: So wurden im alten Ägypten wichtige Leute begraben.' }, { u: 26.4, v: -4, r: 3.4, name: 'Ritterrüstungen', text: 'Eine Ritterrüstung wog etwa 25 Kilo, verteilt über den ganzen Körper.' }, { u: -27.4, v: 11, r: 2, name: 'Marmorstatue', text: 'Viele antike Statuen waren früher bunt bemalt.' },
]
export const raumVon = (u: number, v: number): 'halle' | 'galerie' | 'technik' | 'kammer' | '' => (Math.abs(u) > MU.W || Math.abs(v) > MU.D ? '' : v < MU.wand + 0.2 ? 'halle' : u < MU.w1 ? 'galerie' : u < MU.w2 + 0.2 ? 'technik' : 'kammer')
/** Laser in der Schatzkammer: drei Strahlen quer durch den Raum, die langsam vor und zurück wandern */
export const MU_LASER = [{ v: 9.6, a: 1.5, w: 0.9 }, { v: 12.6, a: 1.4, w: -1.15 }, { v: 16, a: 1.7, w: 0.75 }] as const
export const laserV = (i: number, t: number): number => { const q = MU_LASER[i]; return q.v + Math.sin((t / 1000) * q.w + i * 1.9) * q.a }
/** Hat man auf dem Weg von v0 (vorher) nach v1 einen Strahl berührt? */
export const laserTreffer = (v0: number, v1: number, t0: number, t1: number, r = 0.24): number => MU_LASER.findIndex((_, i) => { const a = v0 - laserV(i, t0), b = v1 - laserV(i, t1); return Math.abs(b) < r || a * b < 0 })
/** So lange sind Laser und Alarm nach dem Schalter aus (ms) */
export const STROM_AUS = 60000
export const STIFTE = 3
/** Gemeinsamer Stand für alle in der Stadt: wächst nur, darum ist die Reihenfolge der Meldungen egal */
export interface MuStand { at: number; weg: number; /** Strom aus bis (Uhrzeit) */ aus: number; auf: boolean; alarm: number }
export const RUNDE = 12 * 60000
export const neuStand = (now: number): MuStand => ({ at: now, weg: 0, aus: 0, auf: false, alarm: 0 })
export const muMerge = (a: MuStand | null, b: MuStand): MuStand => (!a ? b : { at: Math.min(a.at, b.at), weg: a.weg | b.weg, aus: Math.max(a.aus, b.aus), auf: a.auf || b.auf, alarm: a.alarm && b.alarm ? Math.min(a.alarm, b.alarm) : a.alarm || b.alarm })
export function leseStand(p: Record<string, unknown>, now: number): MuStand | null {
  const z = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b ? v : 0), at = z(p.at, now - RUNDE, now + 60000)
  return at ? { at, weg: z(p.weg, 0, (1 << STUECKE.length) - 1) | 0, aus: z(p.aus, now - RUNDE, now + STROM_AUS + 60000), auf: p.auf === true, alarm: z(p.alarm, now - RUNDE, now + 60000) } : null
}
/** Rundgänge der drei Wachen */
export const RUNDEN: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-19, -9], [-9, -2.4], [-9, 3.4], [-24, 3.8], [-23.6, -9]],
  [[14, 3.8], [25, 3.8], [25.4, -9.6], [14, -11.6], [13.6, -3]],
  [[-25, 10], [-25, 17.6], [-7, 17.6], [-7, 10]],
]
export const SICHT = 9, WINKEL = 0.52
/** Sieht eine Wache bei (u, v) mit Blick h die Stelle (x, z)? Wände prüft der Aufrufer */
export function sieht(q: { u: number; v: number; h: number }, u: number, v: number): boolean {
  const du = u - q.u, dv = v - q.v, d = Math.hypot(du, dv); if (d < 1.3) return true; if (d > SICHT) return false
  let a = Math.atan2(du, dv) - q.h; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return Math.abs(a) < WINKEL
}
export const wertVon = (l: readonly number[]): number => Math.min(MU_MAX, l.reduce((s, i) => s + STUECKE[i].wert, 0))
