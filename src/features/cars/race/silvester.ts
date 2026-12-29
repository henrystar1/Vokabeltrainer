/** Silvester: Waren, Uhrzeiten und die große Stadt-Show. Alles rein gerechnet, damit alle dasselbe sehen. */
export type Art = 'erbse' | 'boeller' | 'kette' | 'kerze' | 'kreisel' | 'vulkan' | 'bat16' | 'bat49' | 'rgold' | 'rbunt' | 'rblink'
export const ARTEN: readonly Art[] = ['erbse', 'kerze', 'boeller', 'kette', 'kreisel', 'vulkan', 'bat16', 'bat49', 'rgold', 'rbunt', 'rblink']
export interface Ware { name: string; /** auf dem Knopf */ kurz: string; /** Stück je Packung */ pack: number; /** passt in die Jackentasche */ klein: boolean; /** Lunte in Sekunden */ lunte: number; /** wird hingestellt statt geworfen */ steht: boolean }
export const WARE: Record<Art, Ware> = {
  erbse: { name: 'Knallerbsen', kurz: 'Erbsen', pack: 20, klein: true, lunte: 0, steht: false },
  kerze: { name: 'Wunderkerzen', kurz: 'Kerzen', pack: 5, klein: true, lunte: 0.3, steht: false },
  boeller: { name: 'Böller „Donnerkeil“', kurz: 'Böller', pack: 10, klein: true, lunte: 4.6, steht: false },
  kette: { name: 'Knallkette', kurz: 'Kette', pack: 4, klein: true, lunte: 3.8, steht: false },
  kreisel: { name: 'Bodenkreisel', kurz: 'Kreisel', pack: 3, klein: false, lunte: 3, steht: true },
  vulkan: { name: 'Vulkan „Goldberg“', kurz: 'Vulkan', pack: 1, klein: false, lunte: 3.2, steht: true },
  bat16: { name: 'Batterie „Nordlicht“, 16 Schuss', kurz: '16 Schuss', pack: 1, klein: false, lunte: 4.5, steht: true },
  bat49: { name: 'Batterie „Finale“, 49 Schuss', kurz: '49 Schuss', pack: 1, klein: false, lunte: 5, steht: true },
  rgold: { name: 'Raketen „Goldweide“', kurz: 'Goldweide', pack: 3, klein: false, lunte: 3.6, steht: true },
  rbunt: { name: 'Raketen „Farbkugel“', kurz: 'Farbkugel', pack: 3, klein: false, lunte: 3.6, steht: true },
  rblink: { name: 'Raketen „Blinkstern“', kurz: 'Blinkstern', pack: 3, klein: false, lunte: 3.6, steht: true },
}
export const istRakete = (a: Art): boolean => a === 'rgold' || a === 'rbunt' || a === 'rblink'
export const mitKappe = (a: Art): boolean => istRakete(a) || a === 'bat16' || a === 'bat49' || a === 'vulkan'
/** Höchstens so viele Packungen je Sorte */
export const PACK_MAX = 6
export type Vorrat = Partial<Record<Art, number>>
export const zahl = (v: Vorrat): number => ARTEN.reduce((s, a) => s + (v[a] ?? 0), 0)
export function dazu(v: Vorrat, a: Art, n: number): Vorrat { const k = Math.max(0, Math.min(WARE[a].pack * PACK_MAX, (v[a] ?? 0) + n)), o = { ...v }; if (k) o[a] = k; else delete o[a]; return o }
export function liesVorrat(x: unknown): Vorrat { const o: Vorrat = {}; if (x && typeof x === 'object') for (const a of ARTEN) { const n = Math.floor(Number((x as Record<string, unknown>)[a])); if (n > 0) o[a] = Math.min(WARE[a].pack * PACK_MAX, n) } return o }

/* ---- Uhrzeit (deutsche Winterzeit, für alle derselbe Moment) ---- */
const MEZ = 3600e3
/** Mitternacht des Jahreswechsels, um den es gerade geht (im Januar der vergangene) */
export function mitternacht(ms: number): number { const d = new Date(ms + MEZ), y = d.getUTCFullYear() + (d.getUTCMonth() === 0 ? 0 : 1); return Date.UTC(y, 0, 1) - MEZ }
/** Sekunden seit Mitternacht, davor negativ */
export const seitNull = (ms: number): number => (ms - mitternacht(ms)) / 1000
export const neuesJahr = (ms: number): number => new Date(mitternacht(ms) + MEZ).getUTCFullYear()
/** Am 31. Dezember und am 1. Januar darf man böllern */
export const erlaubt = (ms: number): boolean => { const s = seitNull(ms); return s >= -86400 && s < 86400 }
/** Zeitraum, in dem der große Auftrag von selbst kommt */
export const saison = (ms: number): boolean => { const s = seitNull(ms); return s > -14 * 86400 && s < 2 * 86400 }
/** 0–1: In der Silvesternacht (18 bis 7 Uhr) bleibt es durchgehend dunkel und trocken */
export function silvesterNacht(ms: number): number { const s = seitNull(ms); return Math.max(0, Math.min(1, (s + 6 * 3600) / 60, (7 * 3600 - s) / 60)) }

/* ---- Die Show ---- */
export type Bild = 'kugel' | 'chrys' | 'weide' | 'palme' | 'ring' | 'herz' | 'blink' | 'knister' | 'doppel' | 'jahr'
export const BILDER: readonly Bild[] = ['kugel', 'chrys', 'weide', 'palme', 'ring', 'herz', 'blink', 'knister', 'doppel']
export interface Schuss { /** Versatz in der Sekunde */ dt: number; x: number; z: number; /** Höhe der Explosion über dem Boden */ y: number; bild: Bild; farbe: number; gross: number; seed: number }
const rnd = (n: number): number => { const s = Math.sin(n * 91.345 + 47.853) * 43758.5453; return s - Math.floor(s) }
export const SHOW_ENDE = 3 * 3600
/** Schüsse pro Sekunde rund um die Stadt */
export function dichte(s: number): number {
  if (s < -6 * 3600 || s > SHOW_ENDE) return 0
  if (s < -600) return 0.02 + 0.1 * Math.max(0, (s + 6 * 3600) / (6 * 3600 - 600))
  if (s < -10) return 0.22
  if (s < 0) return 0
  if (s < 90) return 6
  if (s < 1200) return 3.8
  if (s < 3600) return 3.8 - 2.6 * ((s - 1200) / 2400)
  return 1.2 - 1.05 * ((s - 3600) / (SHOW_ENDE - 3600))
}
/** Abschussplätze: zwei Ringe um die Stadt */
export const PLAETZE: ReadonlyArray<{ x: number; z: number }> = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2 + rnd(i) * 0.12, r = i % 3 ? 560 + rnd(i + 40) * 150 : 270 + rnd(i + 80) * 90; return { x: Math.sin(a) * r, z: Math.cos(a) * r } })
/** Alle Schüsse der Sekunde `s` nach Mitternacht */
export function schuesse(s: number): Schuss[] {
  s = Math.floor(s); const out: Schuss[] = [], d = dichte(s); if (!d) return out
  if (s === 1 || (s > 0 && s < 3600 && s % 300 === 30)) out.push({ dt: 0, x: 0, z: 0, y: 210, bild: 'jahr', farbe: s % 2 ? 3 : 0, gross: 1, seed: s })
  const n = Math.floor(d + rnd(s * 3.7 + 1))
  // jede Minute eine Reihe: fünf gleiche Schüsse nacheinander nebeneinander
  const reihe = s > 0 && s < 5400 && s % 60 === 45
  if (reihe) { const k = Math.floor(rnd(s + 0.5) * PLAETZE.length), P = PLAETZE[k], L = Math.hypot(P.x, P.z), f = Math.floor(rnd(s + 9) * 8); for (let i = -2; i <= 2; i++) out.push({ dt: (i + 2) * 0.22, x: P.x + (P.z / L) * i * 34, z: P.z - (P.x / L) * i * 34, y: 120 + 16 * (2 - Math.abs(i)), bild: 'weide', farbe: f, gross: 1, seed: s * 10 + i }) }
  for (let i = 0; i < n; i++) { const q = s * 17 + i * 5.3, P = PLAETZE[Math.floor(rnd(q) * PLAETZE.length)]; out.push({ dt: rnd(q + 1), x: P.x + (rnd(q + 2) - 0.5) * 80, z: P.z + (rnd(q + 3) - 0.5) * 80, y: 95 + rnd(q + 4) * 95, bild: BILDER[Math.floor(rnd(q + 6) * BILDER.length)], farbe: Math.floor(rnd(q + 7) * 8), gross: 0.75 + rnd(q + 8) * 0.8, seed: Math.floor(q * 10) }) }
  return out
}
/** Festplätze in den Parks: dort stehen Leute und zünden selbst */
export const FESTE: ReadonlyArray<{ x: number; z: number; name: string }> = [{ x: -420, z: -60, name: 'Westpark' }, { x: 180, z: 420, name: 'Südpark' }, { x: -180, z: -540, name: 'Nordpark' }, { x: 420, z: 420, name: 'Hafenpark' }, { x: -540, z: 300, name: 'Wiesenpark' }, { x: 540, z: 660, name: 'Deichpark' }]
/** Ein Durchgang auf dem Festplatz dauert so lange: hinlaufen, anzünden, zurücklaufen, Start, Jubel */
export const RUNDE = 17
export function feierPhase(s: number, platz: number): { runde: number; t: number; wer: number } { const u = s + platz * 5.1, runde = Math.floor(u / RUNDE); return { runde, t: u - runde * RUNDE, wer: ((runde % 5) + 5) % 5 } }
export const feiert = (s: number): boolean => s > -3 * 3600 && s < SHOW_ENDE

/* ---- Anzünden ---- */
/** Flamme bewegen: (ox, oy) = Abstand zur Lunte in Metern auf dem Bildschirm. Brennt sie, zieht die Hand von selbst langsam zur Lunte, damit es nie hakt. */
export function flammeSchritt(o: { ox: number; oy: number; nah: number }, dx: number, dy: number, brennt: boolean, dt: number): { ox: number; oy: number; nah: number } {
  let ox = o.ox + dx, oy = o.oy + dy; const l = Math.hypot(ox, oy); if (l > 0.27) { ox *= 0.27 / l; oy *= 0.27 / l }
  if (brennt) { const k = Math.exp(-dt * (l < 0.07 ? 3.2 : 0.75)); ox *= k; oy *= k }
  const nah = brennt && Math.hypot(ox, oy) < TREFFER ? o.nah + dt : Math.max(0, o.nah - dt * 2)
  return { ox, oy, nah }
}
export const TREFFER = 0.03, ZUENDZEIT = 0.4

/* ---- Alles auf einmal: aufbauen und mit einer Schnur verbinden, oder gleich die ganze Kiste ---- */
/** Ein Stück im Aufbau: u quer, v nach vorn (Meter), i = wievieltes im selben Glas */
export interface Stelle { a: Art; u: number; v: number; i: number }
const BREIT = 6
/** Reihen von vorn nach hinten: Kleines zuerst, die größte Batterie als Abschluss. [Sorten, Abstand quer, Tiefe] */
const REIHEN: ReadonlyArray<readonly [readonly Art[], number, number]> = [[['kerze'], 0.3, 0.5], [['boeller'], 0.25, 0.42], [['kette'], 0.42, 0.55], [['kreisel'], 0.9, 1], [['vulkan'], 0.95, 0.95], [['bat16'], 0.85, 0.95], [['rgold', 'rbunt', 'rblink'], 0.75, 0.85], [['bat49'], 1, 1]]
export const VORLAUF = 1.3
export function aufbau(v: Vorrat): { stellen: Stelle[]; tief: number } {
  const stellen: Stelle[] = []; let tief = VORLAUF, rechts = false
  for (const [arten, dx, dz] of REIHEN) {
    const l = arten.flatMap((a) => Array.from({ length: v[a] ?? 0 }, () => a)), je = arten.length > 1 ? 3 : 1, plaetze = Math.ceil(l.length / je), breit = Math.floor(BREIT / dx) + 1
    for (let p = 0; p < plaetze; p += breit) { const n = Math.min(breit, plaetze - p); for (let k = 0; k < n; k++) for (let i = 0; i < je; i++) { const a = l[(p + k) * je + i]; if (a) stellen.push({ a, u: (k - (n - 1) / 2) * dx * (rechts ? -1 : 1), v: tief, i }) } tief += dz; rechts = !rechts }
  }
  return { stellen, tief }
}
/** So weit vor dem Stück läuft die Schnur vorbei */
const VORBEI = (a: Art): number => (a === 'bat49' ? 0.32 : a === 'bat16' ? 0.24 : 0.1)
/** Weg der Zündschnur: Punkte (u, v), Weg bis zu jedem Stück, Nummer des Punkts davor und ganze Länge */
export function schnur(stellen: readonly Stelle[]): { p: Array<[number, number]>; s: number[]; nr: number[]; lang: number } {
  const p: Array<[number, number]> = [[0, 0]], s: number[] = [], nr: number[] = []; let lang = 0
  for (const q of stellen) { const n: [number, number] = [q.u, q.v - VORBEI(q.a)], a = p[p.length - 1], e = Math.hypot(n[0] - a[0], n[1] - a[1]); if (e > 0.001) { p.push(n); lang += e } s.push(lang); nr.push(p.length - 1) }
  return { p, s, nr, lang }
}
const LANGSAM = 0.42, T0 = VORLAUF / LANGSAM
/** Wie weit die Schnur nach t Sekunden abgebrannt ist: erst langsam (Zeit zum Weglaufen), dann schnell, höchstens 14 s */
export function brennWeg(t: number, lang: number): number { if (t < T0) return Math.min(lang, t * LANGSAM); const T = Math.max(1.5, Math.min(14, (lang - VORLAUF) / 2.4)); return Math.min(lang, VORLAUF + ((t - T0) / T) * Math.max(0, lang - VORLAUF)) }
/** Wann jedes Stück losgeht. Nichts bleibt liegen, aber nicht alles geht im selben Moment los. */
export function aufbauZeiten(stellen: readonly Stelle[], seed: number): number[] {
  const { s, lang } = schnur(stellen), T = Math.max(1.5, Math.min(14, (lang - VORLAUF) / 2.4)), rest = Math.max(0.001, lang - VORLAUF)
  return stellen.map((q, i) => (s[i] < VORLAUF ? s[i] / LANGSAM : T0 + ((s[i] - VORLAUF) / rest) * T) + (q.a === 'kerze' ? 0.05 : istRakete(q.a) ? 0.3 + q.i * 0.45 : 0.15 + rnd(seed + i * 3.1) * 0.6))
}
export interface Funkenflug { t: number; a: Art; /** Richtung */ w: number; /** 0–1: wie wild */ k: number }
export const KISTE_VOR = 3
/** Die ganze Kiste brennt: Alles darin geht durcheinander los, nach spätestens 30 Sekunden ist sie leer */
export function kistenPlan(v: Vorrat, seed: number): Funkenflug[] {
  const l = ARTEN.flatMap((a) => Array.from({ length: Math.min(a === 'erbse' ? 24 : 999, v[a] ?? 0) }, () => a)), D = Math.max(2, Math.min(24, l.length * 0.2))
  return l.map((a, i) => { const r = rnd(seed + i * 1.7); return { t: KISTE_VOR + D * (a === 'bat49' || a === 'bat16' ? r * 0.45 : a === 'boeller' || a === 'erbse' ? r : 0.1 + r * 0.9), a, w: rnd(seed + i * 2.3 + 7) * Math.PI * 2, k: rnd(seed + i * 5.9 + 3) } }).sort((a, b) => a.t - b.t)
}
/** Wurf ins Ziel: Geschwindigkeit, damit es nach `t` Sekunden genau dort ankommt */
export function zielWurf(dx: number, dy: number, dz: number, g: number): { vx: number; vy: number; vz: number } { const t = Math.max(0.45, Math.hypot(dx, dz) / 9); return { vx: dx / t, vy: dy / t + (g * t) / 2, vz: dz / t } }
