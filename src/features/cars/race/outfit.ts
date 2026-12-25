/** Kleidung der eigenen Figur (Klamottenladen). Gespeichert nur auf dem Gerät, Mitspieler bekommen sie als kurze Zeichenkette. */
export interface Fit { top: string; pants: string; shoes: string; cut: number; helmet: number; helmetC: string; mask: number; maskC: string }
export const CUTS = ['Shirt', 'Kapuzenpulli', 'Lederjacke', 'Anzug', 'Trainingsjacke'], HELMETS = ['Ohne', 'Motorradhelm', 'Fahrradhelm', 'Kappe', 'Strickmütze'], MASKS = ['Ohne', 'Sturmhaube', 'Halstuch', 'Gasmaske', 'Fuchsmaske', 'Totenkopf']
export const COLORS: ReadonlyArray<readonly [string, string]> = [['Schwarz', '#16181d'], ['Grau', '#6b7280'], ['Weiß', '#eef1f4'], ['Rot', '#c8232c'], ['Orange', '#e8741e'], ['Gelb', '#eebf25'], ['Grün', '#2f8f46'], ['Türkis', '#16a3a3'], ['Hellblau', '#5aa9e6'], ['Blau', '#2350b8'], ['Lila', '#7a3fc0'], ['Pink', '#e0529c'], ['Beige', '#cdb58c'], ['Braun', '#6d4528']]
export const START_FIT: Fit = { top: '#2350b8', pants: '#2b3442', shoes: '#eef1f4', cut: 0, helmet: 0, helmetC: '#16181d', mask: 0, maskC: '#16181d' }
const hex = (c: string) => c.slice(1).toLowerCase(), RE = /^([0-9a-f]{6})([0-9a-f]{6})([0-9a-f]{6})-([0-4])-([0-4])([0-9a-f]{6})-([0-5])([0-9a-f]{6})$/
export const packFit = (f: Fit | null): string => (f ? `${hex(f.top)}${hex(f.pants)}${hex(f.shoes)}-${f.cut}-${f.helmet}${hex(f.helmetC)}-${f.mask}${hex(f.maskC)}` : '')
/** Prüft und liest eine Kleidung (auch von anderen Geräten); null = keine oder ungültig */
export function readFit(s: unknown): Fit | null { const m = typeof s === 'string' ? RE.exec(s) : null; return m ? { top: `#${m[1]}`, pants: `#${m[2]}`, shoes: `#${m[3]}`, cut: +m[4], helmet: +m[5], helmetC: `#${m[6]}`, mask: +m[7], maskC: `#${m[8]}` } : null }
const KEY = 'vt-outfit-'
export const loadFit = (user: string): Fit | null => { try { return readFit(localStorage.getItem(KEY + user)) } catch { return null } }
export const saveFit = (user: string, f: Fit | null): void => { try { if (f) localStorage.setItem(KEY + user, packFit(f)); else localStorage.removeItem(KEY + user) } catch { /* egal */ } }
