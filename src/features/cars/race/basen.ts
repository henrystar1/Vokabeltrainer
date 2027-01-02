/** Stationen auf Mars, Mond, Venus und dem Jupitermond Europa (Update 270): Räume, Aufgaben, Gefahren und Hindernisse draußen.
 *  Reine Daten und Rechnungen, ohne three. Innen: u/v wie in weltraum.ts; draußen: Abstand zur Landeplatz-Mitte in Metern. */
import type { Block, Teil } from './weltraum'
export type BasisId = 'mars1' | 'mond1' | 'venus1' | 'jupiter1'
export const BASEN: readonly BasisId[] = ['mars1', 'mond1', 'venus1', 'jupiter1']
export const istBasis = (s: string): s is BasisId => (BASEN as readonly string[]).includes(s)
/** Lage der Innenräume auf der Weltall-Ebene */
export const BASIS_ORT: Record<BasisId, { x: number; y: number; z: number }> = { mars1: { x: -15000, y: -400, z: 0 }, mond1: { x: -21000, y: -400, z: 0 }, venus1: { x: 15000, y: -400, z: 0 }, jupiter1: { x: 21000, y: -400, z: 0 } }
/** Mitte der Station draußen und ihre Tür (zum Landeplatz hin) */
export const BASIS_DA = { dx: 35, dz: -95 }
export const BASIS_TUER = { dx: 35, dz: -78 }

/* ---------- Räume ---------- */
const TB = 0.72, IN = 0.75, TH = 2.2
const raum = (id: string, name: string, u0: number, u1: number, v0: number, v1: number, h: number): Teil => ({ id, name, u0, u1, v0, v1, y0: 0, h })
const torV = (a: number, b: number): Teil => ({ id: `tv${a}`, name: '', u0: -TB, u1: TB, v0: a - IN, v1: b + IN, y0: 0, h: TH, tor: true })
const torU = (a: number, b: number, v: number): Teil => ({ id: `tu${a}`, name: '', u0: a - IN, u1: b + IN, v0: v - TB, v1: v + TB, y0: 0, h: TH, tor: true })
const SPEZIAL: Record<BasisId, string> = { mars1: 'Eisbohrung', mond1: 'Sternwarte', venus1: 'Aussichtsdeck', jupiter1: 'Tauchbecken' }
export const QV = -3.8
export const BASIS_TEILE: Record<BasisId, readonly Teil[]> = Object.fromEntries(BASEN.map((id) => [id, [
  raum('schleuse', 'Schleuse', -2, 2, -12, -8.1, 2.6), torV(-8.1, -7.6), raum('zentrale', 'Zentrale', -4, 4, -7.6, 0.4, 3), torU(4, 4.5, QV), raum('labor', 'Labor', 4.5, 11, -7.2, -0.4, 2.7), torU(-4.5, -4, QV), raum('garten', 'Gewächshaus', -12, -4.5, -7.2, -0.4, 2.9),
  torV(0.4, 0.9), raum('wohnen', 'Wohnbereich', -4, 4, 0.9, 7.4, 2.7), torV(7.4, 7.9), raum('spezial', SPEZIAL[id], -6, 6, 7.9, 18.5, id === 'mars1' ? 5.4 : 4.6),
]])) as unknown as Record<BasisId, readonly Teil[]>
const bl = (u: number, v: number, w: number, d: number, h: number): Block => ({ u0: u - w / 2, u1: u + w / 2, v0: v - d / 2, v1: v + d / 2, h })
const MOEBEL: readonly Block[] = [bl(0, -3.6, 1.5, 1.5, 1), bl(2.7, -7.1, 2, 0.8, 1.1), bl(-2.7, -7.1, 2, 0.8, 1.1), bl(10.45, -3.8, 0.9, 5.6, 1), bl(-8.3, -6.6, 6.4, 0.9, 1), bl(-8.3, -1, 6.4, 0.9, 1), bl(-2.5, 4, 1.2, 2, 0.8), bl(3.45, 4.1, 0.95, 4.4, 2.2), bl(-3.6, 6.7, 0.7, 1, 2)]
export const BASIS_BLOECKE: Record<BasisId, readonly Block[]> = { mars1: [...MOEBEL, bl(0, 13.4, 3, 3, 4)], mond1: [...MOEBEL, bl(0, 13.4, 2.6, 2.6, 3)], venus1: [...MOEBEL, bl(0, 17.6, 4, 0.9, 1.1)], jupiter1: [...MOEBEL, bl(0, 13.4, 5, 5, 1.2)] }
/** Fenster: Raum, Wand, Mitte entlang der Wand, Breite, Höhe von/bis */
export interface Fenster { t: string; s: 'u0' | 'u1' | 'v0' | 'v1'; m: number; w: number; a: number; b: number }
const vorn: Fenster[] = [{ t: 'zentrale', s: 'v0', m: -2.6, w: 2.2, a: 1.1, b: 2.4 }, { t: 'zentrale', s: 'v0', m: 2.6, w: 2.2, a: 1.1, b: 2.4 }, { t: 'labor', s: 'v0', m: 7.7, w: 4, a: 1, b: 2.2 }, { t: 'garten', s: 'v0', m: -8.3, w: 6, a: 1.15, b: 2.5 }]
export const BASIS_FENSTER: Record<BasisId, readonly Fenster[]> = {
  mars1: vorn, // hinten steckt die Station im Fels
  mond1: [...vorn, { t: 'wohnen', s: 'u0', m: 3.2, w: 2.6, a: 1, b: 2.1 }, { t: 'spezial', s: 'u1', m: 13.2, w: 6, a: 1, b: 3 }, { t: 'spezial', s: 'u0', m: 13.2, w: 6, a: 1, b: 3 }],
  venus1: [...vorn, { t: 'wohnen', s: 'u0', m: 3.2, w: 3.4, a: 0.7, b: 2.3 }, { t: 'spezial', s: 'v1', m: 0, w: 11, a: 0.5, b: 3.9 }, { t: 'spezial', s: 'u1', m: 13.2, w: 9, a: 0.5, b: 3.9 }, { t: 'spezial', s: 'u0', m: 13.2, w: 9, a: 0.5, b: 3.9 }],
  jupiter1: [...vorn, { t: 'wohnen', s: 'u0', m: 3.2, w: 2.6, a: 1, b: 2.1 }, { t: 'spezial', s: 'u1', m: 13.2, w: 7, a: 0.9, b: 3 }, { t: 'spezial', s: 'u0', m: 13.2, w: 7, a: 0.9, b: 3 }],
}

/* ---------- Aufgaben ---------- */
/** `wo`: Raum-Koordinaten innen (u, v) oder draußen (dx, dz). `s` = Sekunden Arbeit, 0 = Rechenaufgabe */
export interface Schritt { t: string; tun: string; innen: boolean; a: number; b: number; s: number; fertig: string }
const innen = (t: string, tun: string, a: number, b: number, s: number, fertig: string): Schritt => ({ t, tun, innen: true, a, b, s, fertig }), aussen = (t: string, tun: string, a: number, b: number, s: number, fertig: string): Schritt => ({ t, tun, innen: false, a, b, s, fertig })
export const AUFTRAG: Record<BasisId, { name: string; lohn: number; schritte: readonly Schritt[] }> = {
  mars1: { name: 'Leben auf dem Mars', lohn: 350, schritte: [
    innen('In der Zentrale die Basis hochfahren', 'Basis hochfahren', 2.7, -6.1, 3, 'Strom, Luft und Heizung laufen. Aber die Solarmodule liefern kaum etwas: Da liegt Staub drauf!'), aussen('Draußen die Solarmodule vom Staub befreien', 'Staub abkehren', -6, -66, 4, 'Blitzblank! Die Batterien laden wieder.'),
    innen('Im Gewächshaus Kartoffeln ernten', 'Kartoffeln ernten', -8.3, -5.6, 3.5, 'Marskartoffeln! In echtem Marsboden wären sie giftig, hier wachsen sie in Nährlösung.'), innen('Im Fels den Eisbohrer starten', 'Eisbohrer starten', 0, 11.2, 5, 'Der Bohrkern ist oben: Eis aus 40 Metern Tiefe!'), innen('Den Eiskern im Labor untersuchen', 'Eiskern untersuchen', 9.4, -3.8, 0, 'Im Eis stecken Salze und organische Stoffe. Hier könnte es einmal Leben gegeben haben!') ] },
  mond1: { name: 'Dorf am Südpol', lohn: 300, schritte: [
    innen('In der Zentrale den Druckroboter einschalten', 'Druckroboter einschalten', 2.7, -6.1, 3, 'Der Roboter druckt die nächste Kuppel aus Mondstaub. Ihm fehlt nur noch Nachschub.'), aussen('Draußen dem Roboter Mondstaub nachfüllen', 'Mondstaub nachfüllen', 74, -72, 4, 'Der Trichter ist voll. Schicht für Schicht wächst die Wand.'),
    innen('Im Labor aus Mondeis Sauerstoff machen', 'Mischung berechnen', 9.4, -3.8, 0, 'Aus Wasser werden Sauerstoff zum Atmen und Wasserstoff als Treibstoff.'), innen('In der Sternwarte das Teleskop ausrichten', 'Teleskop ausrichten', 0, 11.5, 5, 'Scharf! Ohne Luft davor sieht man Galaxien, die 13 Milliarden Jahre alt sind.') ] },
  venus1: { name: 'Stadt über den Wolken', lohn: 400, schritte: [
    innen('In der Zentrale die Höhe prüfen', 'Flughöhe ausrechnen', 2.7, -6.1, 0, '55 km über dem Boden: 27 Grad und Druck wie auf der Erde. Aber ein Ballon verliert Gas!'), aussen('Draußen das Ballonventil abdichten', 'Ventil abdichten', -4, -72, 4.5, 'Dicht! Die Stadt steigt wieder auf Sollhöhe.'),
    innen('Im Gewächshaus die Luftalgen ernten', 'Algen ernten', -8.3, -5.6, 3.5, 'Die Algen machen aus dem CO₂ der Venus frischen Sauerstoff.'), innen('Vom Aussichtsdeck die Tiefensonde abwerfen', 'Tiefensonde abwerfen', 0, 16.4, 4, 'Die Sonde taucht in die Wolken. Unten sind es 460 Grad, sie hält nur zwei Stunden durch.'), innen('Die Messwerte im Labor auswerten', 'Messwerte auswerten', 9.4, -3.8, 0, 'Spuren von Phosphin in den Wolken? Forscher streiten bis heute darüber.') ] },
  jupiter1: { name: 'Das Meer unter dem Eis', lohn: 450, schritte: [
    innen('In der Zentrale den Strahlenschutz hochfahren', 'Strahlenschutz hochfahren', 2.7, -6.1, 3, 'Jupiters Strahlung wäre ohne Schutz nach einem Tag tödlich. Jetzt hält der Eisschild sie ab.'), aussen('Draußen den Schmelzbohrer warten', 'Schmelzbohrer enteisen', 76, -70, 4.5, 'Der Bohrer läuft wieder und hält das Loch im Eis offen.'),
    innen('Am Tauchbecken das U-Boot hinablassen', 'U-Boot hinablassen', 0, 10.1, 5.5, 'Das U-Boot taucht 15 Kilometer tief in den dunklen Ozean. Da leuchtet etwas!'), innen('Die Aufnahmen im Labor auswerten', 'Aufnahmen auswerten', 9.4, -3.8, 0, 'Leuchtende Winzlinge an einer heißen Quelle! Das wäre das erste Leben außerhalb der Erde.') ] },
}
/* ---------- Gefahren draußen ---------- */
export const GEFAHR: Record<BasisId, { name: string; warn: string; da: string; weg: string }> = {
  mars1: { name: 'Staubsturm', warn: 'Staubsturm im Anmarsch! Ab in die Station oder in den Rover.', da: 'Der Staubsturm ist da! Man sieht die Hand vor Augen nicht.', weg: 'Der Staubsturm ist vorbeigezogen.' },
  mond1: { name: 'Meteoritenschauer', warn: 'Radar meldet kleine Meteoriten! Such Schutz in der Station oder im Rover.', da: 'Meteoriten schlagen ein!', weg: 'Der Himmel ist wieder ruhig.' },
  venus1: { name: 'Säuregewitter', warn: 'Ein Säuregewitter zieht auf! Ab in die Station oder in den Rover.', da: 'Blitze und Schwefelsäure! Der Anzug hält das nicht lange aus.', weg: 'Das Gewitter ist durch.' },
  jupiter1: { name: 'Eisbeben', warn: 'Jupiters Schwerkraft knetet das Eis, gleich bebt es! Ab in die Station oder in den Rover.', da: 'Eisbeben! Überall schießen Geysire hoch.', weg: 'Das Eis hat sich beruhigt.' },
}
export const TAKT = 150
/** Für alle Spieler gleich: Ruhe, Warnung oder Gefahr zur Uhrzeit `sek` */
export function gefahrJetzt(id: BasisId, sek: number): { phase: 'ruhe' | 'warnung' | 'da'; /** Stärke 0–1 */ k: number } {
  const t = (((sek + BASEN.indexOf(id) * 37) % TAKT) + TAKT) % TAKT; if (t < 104) return { phase: 'ruhe', k: 0 }; if (t < 114) return { phase: 'warnung', k: ((t - 104) / 10) * 0.25 }
  if (t < 138) return { phase: 'da', k: Math.min(1, 0.25 + (t - 114) / 3, (138 - t) / 4) }; return { phase: 'ruhe', k: 0 }
}
/** Schutz draußen: direkt vor der Tür der Station */
export const geschuetzt = (dx: number, dz: number): boolean => Math.hypot(dx - BASIS_TUER.dx, dz - BASIS_TUER.dz) < 7

/* ---------- Hindernisse draußen ---------- */
interface Kreis { x: number; z: number; r: number }
interface Kasten { x0: number; x1: number; z0: number; z1: number }
const K = (x: number, z: number, r: number): Kreis => ({ x: BASIS_DA.dx + x, z: BASIS_DA.dz + z, r }), Q = (x: number, z: number, w: number, d: number): Kasten => ({ x0: BASIS_DA.dx + x - w / 2, x1: BASIS_DA.dx + x + w / 2, z0: BASIS_DA.dz + z - d / 2, z1: BASIS_DA.dz + z + d / 2 })
export const HINDERNIS: Record<BasisId, { kreise: readonly Kreis[]; kaesten: readonly Kasten[] }> = {
  mars1: { kreise: [K(40, 24, 3.4), K(-30, 2, 2.4), K(-36, 2, 2.4)], kaesten: [Q(0, -34, 124, 62), Q(-15, 3, 7.4, 16), Q(0, 4, 7.4, 20), Q(15, 3, 7.4, 16), Q(28, 6, 7, 20)] },
  mond1: { kreise: [K(0, 0, 13), K(-22, -5, 9.4), K(21, -6, 9.4), K(2, -24, 11), K(39, 14, 5.5), K(-38, 22, 4.4)], kaesten: [Q(0, 13, 5, 6)] },
  venus1: { kreise: [K(0, -4, 12.4), K(-39, 23, 2)], kaesten: [Q(-20, -4, 18, 7.4), Q(20, -4, 18, 7.4), Q(0, -24, 7.4, 18), Q(0, 10, 5, 7)] },
  jupiter1: { kreise: [K(0, -3, 9.4), K(-19, -3, 7.4), K(19, -3, 7.4), K(0, -22, 9.4), K(41, 25, 3.6)], kaesten: [Q(0, 9, 5, 9), Q(0, -3, 30, 4)] },
}
/** Schiebt Leute und Rover aus den Bauten (Abstände zur Landeplatz-Mitte) */
export function basisPush(id: string, dx: number, dz: number, r = 0.6): { nx: number; nz: number; depth: number } | null {
  if (!istBasis(id)) return null; const H = HINDERNIS[id]
  for (const q of H.kaesten) { const d = [dx - q.x0 + r, q.x1 + r - dx, dz - q.z0 + r, q.z1 + r - dz]; if (d.some((w) => w <= 0)) continue; const k = d.indexOf(Math.min(...d)); return { nx: k === 0 ? -1 : k === 1 ? 1 : 0, nz: k === 2 ? -1 : k === 3 ? 1 : 0, depth: d[k] } }
  for (const q of H.kreise) { const a = dx - q.x, b = dz - q.z, d = Math.hypot(a, b); if (d < q.r + r) return { nx: d ? a / d : 1, nz: d ? b / d : 0, depth: q.r + r - d } }
  return null
}
export const CREW: Record<BasisId, ReadonlyArray<{ n: number; name: string; u: number; v: number; h: number; t: readonly string[] }>> = {
  mars1: [{ n: 31, name: 'Okoro, Leitung', u: -1.9, v: -2.3, h: 2.2, t: ['Ein Funkspruch zur Erde braucht bis zu 24 Minuten. Plaudern geht hier nicht.', 'Im Fels sind wir vor der Strahlung geschützt. Deshalb ist die Station halb eingegraben.'] }, { n: 12, name: 'Kim, Gewächshaus', u: -6, v: -3.2, h: -2, t: ['Ohne Gewächshaus müsste jede Mahlzeit sieben Monate anreisen.', 'Rosa Licht mögen die Pflanzen am liebsten: viel Rot, etwas Blau.'] }],
  mond1: [{ n: 8, name: 'Sato, Leitung', u: -1.9, v: -2.3, h: 2.2, t: ['Am Südpol scheint fast immer die Sonne. Darum stehen die Solarflächen senkrecht.', 'Unsere Kuppeln sind aus Mondstaub gedruckt, zwei Meter dick.'] }, { n: 27, name: 'Pawlak, Sternwarte', u: 3.6, v: 10.4, h: -2.4, t: ['Auf der Rückseite des Mondes stört kein Funk von der Erde. Der beste Platz zum Lauschen!'] }],
  venus1: [{ n: 19, name: 'Rossi, Brücke', u: -1.9, v: -2.3, h: 2.2, t: ['Atemluft ist auf der Venus leichter als die Umgebung. Unsere Ballons sind mit normaler Luft gefüllt!', 'Der Wind trägt uns in vier Tagen einmal um die Venus.'] }, { n: 5, name: 'Becker, Labor', u: 7, v: -5.4, h: 0.6, t: ['Draußen regnet es Schwefelsäure. Die verdampft, bevor sie den Boden erreicht.'] }],
  jupiter1: [{ n: 14, name: 'Lund, Leitung', u: -1.9, v: -2.3, h: 2.2, t: ['Unter uns liegt doppelt so viel Wasser wie in allen Meeren der Erde.', 'Jupiter knetet den Mond durch. Die Reibung hält das Meer flüssig.'] }, { n: 22, name: 'Noor, Tauchteam', u: 4, v: 10.6, h: -2.2, t: ['Da unten ist es stockdunkel. Was dort lebt, macht sich sein Licht selbst.'] }],
}
