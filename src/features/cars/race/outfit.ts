/** Körper und Kleidung der eigenen Figur (Klamottenladen). Gespeichert nur auf dem Gerät, Mitspieler bekommen sie als kurze Zeichenkette. */
export interface Koerper { /** 0 Mann, 1 Frau, 2 Divers */ form: number; gesicht: number; statur: number; kopf: number; haut: string; auge: string; haar: number; haarC: string; bart: number; brille: number }
export interface Fit { top: string; pants: string; shoes: string; cut: number; helmet: number; helmetC: string; mask: number; maskC: string; hose?: number; schuh?: number; k?: Koerper }
export const CUTS = ['Shirt', 'Kapuzenpulli', 'Lederjacke', 'Anzug', 'Trainingsjacke', 'Hemd', 'Pullover', 'Kleid', 'Mantel', 'Weste'], HELMETS = ['Ohne', 'Motorradhelm', 'Fahrradhelm', 'Kappe', 'Strickmütze'], MASKS = ['Ohne', 'Sturmhaube', 'Halstuch', 'Gasmaske', 'Fuchsmaske', 'Totenkopf']
export const HOSEN = ['Jeans', 'Jogginghose', 'Shorts', 'Rock', 'Weite Hose'], SCHUHE = ['Sneaker', 'Stiefel', 'Elegant']
export const FORMEN = ['Mann', 'Frau', 'Divers'], GESICHTER = ['Gesicht 1', 'Gesicht 2', 'Gesicht 3'], STATUREN = ['Schlank', 'Normal', 'Kräftig'], KOEPFE = ['Oval', 'Rund', 'Kantig', 'Schmal', 'Herzförmig', 'Lang']
export const HAARE = ['Glatze', 'Kurz', 'Sehr kurz', 'Tolle', 'Undercut', 'Locken', 'Afro', 'Irokese', 'Bob', 'Lang', 'Lange Wellen', 'Pferdeschwanz', 'Dutt', 'Zwei Zöpfe', 'Rastas', 'Kopftuch']
export const BAERTE = ['Ohne', 'Dreitagebart', 'Schnurrbart', 'Kinnbart', 'Vollbart', 'Langer Bart'], BRILLEN = ['Ohne', 'Rund', 'Eckig', 'Sonnenbrille', 'Pilotenbrille']
export const HAUT = ['#f2cfae', '#e6b793', '#d49d77', '#b9805a', '#8f5a3b', '#6a4129', '#4a2c1c'], HAARF = ['#17110d', '#2d2018', '#4a3020', '#7a5230', '#b58b4a', '#d1b06a', '#7b2f1a', '#b4441c', '#6b6b6b', '#d9d9dc', '#2350b8', '#7a3fc0', '#e0529c', '#2f8f46'], AUGEN = ['#4a6a8a', '#6b86a0', '#3f7a52', '#7a6a2e', '#5a3a22', '#2f2a26']
export const COLORS: ReadonlyArray<readonly [string, string]> = [['Schwarz', '#16181d'], ['Grau', '#6b7280'], ['Weiß', '#eef1f4'], ['Rot', '#c8232c'], ['Orange', '#e8741e'], ['Gelb', '#eebf25'], ['Grün', '#2f8f46'], ['Türkis', '#16a3a3'], ['Hellblau', '#5aa9e6'], ['Blau', '#2350b8'], ['Lila', '#7a3fc0'], ['Pink', '#e0529c'], ['Beige', '#cdb58c'], ['Braun', '#6d4528']]
export const START_K: Koerper = { form: 0, gesicht: 0, statur: 1, kopf: 0, haut: '#e6b793', auge: '#4a6a8a', haar: 1, haarC: '#4a3020', bart: 0, brille: 0 }
export const START_FIT: Fit = { top: '#2350b8', pants: '#2b3442', shoes: '#eef1f4', cut: 0, helmet: 0, helmetC: '#16181d', mask: 0, maskC: '#16181d', hose: 0, schuh: 0, k: START_K }
const hex = (c: string) => c.slice(1).toLowerCase(), H = '([0-9a-f]{6})', RE = new RegExp(`^${H}${H}${H}-([0-9])-([0-4])${H}-([0-5])${H}(?:~([0-4])([0-2])([0-2])([0-2])([0-2])([0-5])${H}${H}([0-9a-f])${H}([0-5])([0-4]))?$`)
export const packFit = (f: Fit | null): string => { if (!f) return ''; const k = f.k; return `${hex(f.top)}${hex(f.pants)}${hex(f.shoes)}-${f.cut}-${f.helmet}${hex(f.helmetC)}-${f.mask}${hex(f.maskC)}${k ? `~${f.hose ?? 0}${f.schuh ?? 0}${k.form}${k.gesicht}${k.statur}${k.kopf}${hex(k.haut)}${hex(k.auge)}${k.haar.toString(16)}${hex(k.haarC)}${k.bart}${k.brille}` : ''}` }
/** Prüft und liest eine Kleidung (auch von anderen Geräten, auch alte ohne Körper); null = keine oder ungültig */
export function readFit(s: unknown): Fit | null {
  const m = typeof s === 'string' ? RE.exec(s) : null; if (!m) return null
  const f: Fit = { top: `#${m[1]}`, pants: `#${m[2]}`, shoes: `#${m[3]}`, cut: +m[4], helmet: +m[5], helmetC: `#${m[6]}`, mask: +m[7], maskC: `#${m[8]}` }
  return m[9] === undefined ? f : { ...f, hose: +m[9], schuh: +m[10], k: { form: +m[11], gesicht: +m[12], statur: +m[13], kopf: +m[14], haut: `#${m[15]}`, auge: `#${m[16]}`, haar: parseInt(m[17], 16), haarC: `#${m[18]}`, bart: +m[19], brille: +m[20] } }
}
/** Zufälliger, aber je Zahl fester Mensch (Passanten, Polizei, Mitspieler ohne eigene Wahl) */
export function mensch(seed: number, kurz = false): Koerper {
  let h = Math.imul(seed + 17, 2654435761) >>> 0; const R = (n: number) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) % n }
  const form = R(2), si = R(6), gesicht = si < 2 ? 0 : si > 3 ? 1 : R(3), dunkel = si > 3 || gesicht === 2, haarC = HAARF[dunkel ? R(2) : R(9)], haar = kurz ? [1, 2][R(2)] : form ? [8, 9, 10, 11, 12, 13, 9, 11][R(8)] : si > 3 ? [2, 5, 6, 14, 1][R(5)] : [1, 2, 3, 4, 1, 5][R(6)]
  return { form, gesicht, statur: [1, 1, 0, 2][R(4)], kopf: R(6), haut: HAUT[si], auge: AUGEN[dunkel ? 4 + R(2) : R(6)], haar, haarC, bart: form ? 0 : [0, 0, 1, 1, 3, 4][R(6)], brille: R(7) === 0 ? 1 + R(2) : 0 }
}
const KEY = 'vt-outfit-'
export const loadFit = (user: string): Fit | null => { try { return readFit(localStorage.getItem(KEY + user)) } catch { return null } }
export const saveFit = (user: string, f: Fit | null): void => { try { if (f) localStorage.setItem(KEY + user, packFit(f)); else localStorage.removeItem(KEY + user) } catch { /* egal */ } }
