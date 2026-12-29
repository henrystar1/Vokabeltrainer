/** Werkzeuge und Ausrüstung für Erzgrube und Mine: Man fängt mit Hammer und Meißel an und kauft im Bergladen dazu. Bezahlt wird mit Grubenmarken (1 Marke = 1 Coin Erzwert). Bleibt auf dem Gerät gespeichert, auch wenn Grube oder Stollen zurückgesetzt werden. */
export type ZeugId = 'meissel' | 'hacke' | 'bohrer' | 'pressluft' | 'doppel' | 'diamant' | 'plasma'
export interface Zeug { id: ZeugId; name: string; text: string; preis: number; /** Dauer im Vergleich zum Schlagbohrer */ faktor: number; /** so viele Stücke auf einmal (9 = drei mal drei) */ zellen: 1 | 2 | 3 | 9; maschine: boolean }
export const ZEUG: readonly Zeug[] = [
  { id: 'meissel', name: 'Hammer und Meißel', text: 'Damit fängt jeder an. Langsam, aber es geht durch alles.', preis: 0, faktor: 2.6, zellen: 1, maschine: false },
  { id: 'hacke', name: 'Spitzhacke', text: 'Deutlich schneller, vor allem in Lehm und Schiefer.', preis: 40, faktor: 1.7, zellen: 1, maschine: false },
  { id: 'bohrer', name: 'Schlagbohrer', text: 'Der Klassiker unter Tage.', preis: 150, faktor: 1, zellen: 1, maschine: true },
  { id: 'pressluft', name: 'Presslufthammer', text: 'Fast doppelt so schnell wie der Schlagbohrer.', preis: 450, faktor: 0.55, zellen: 1, maschine: true },
  { id: 'doppel', name: 'Zwillingsbohrer', text: 'Zwei Meißel nebeneinander: baut zwei Stücke auf einmal ab.', preis: 900, faktor: 0.5, zellen: 2, maschine: true },
  { id: 'diamant', name: 'Diamantbohrer', text: 'Geht tief hinein und baut drei Stücke auf einmal ab.', preis: 1800, faktor: 0.38, zellen: 3, maschine: true },
  { id: 'plasma', name: 'Plasmabohrer', text: 'Das Beste, was es gibt: drei mal drei Stücke, sofort.', preis: 4000, faktor: 0, zellen: 9, maschine: true },
]
export type ExtraId = 'rucksack' | 'lampe' | 'spuer' | 'schuhe'
export const EXTRAS: ReadonlyArray<{ id: ExtraId; name: string; stufen: ReadonlyArray<{ wert: number; preis: number; text: string }> }> = [
  { id: 'rucksack', name: 'Rucksack', stufen: [{ wert: 24, preis: 0, text: '24 Stück' }, { wert: 45, preis: 60, text: '45 Stück' }, { wert: 80, preis: 260, text: '80 Stück' }, { wert: 150, preis: 900, text: '150 Stück' }] },
  { id: 'lampe', name: 'Stirnlampe', stufen: [{ wert: 1, preis: 0, text: 'normal' }, { wert: 1.6, preis: 80, text: 'heller' }, { wert: 2.4, preis: 220, text: 'Flutlicht' }] },
  { id: 'spuer', name: 'Spürgerät', stufen: [{ wert: 0, preis: 0, text: 'Pfeil zum nächsten Gold' }, { wert: 1, preis: 200, text: 'Pfeil zu Gold oder Edelsteinen, was näher ist' }, { wert: 2, preis: 700, text: 'drei Pfeile: Gold, Smaragd und Diamant' }] },
  { id: 'schuhe', name: 'Kletterschuhe', stufen: [{ wert: 1, preis: 0, text: 'normales Tempo' }, { wert: 1.6, preis: 70, text: 'schneller klettern' }, { wert: 2.4, preis: 300, text: 'klettern wie eine Spinne' }] },
]
interface Stand { besitz: ZeugId[]; aktiv: ZeugId; marken: number; extra: Record<ExtraId, number> }
const KEY = 'vt-bergzeug', NEU = (): Stand => ({ besitz: ['meissel'], aktiv: 'meissel', marken: 0, extra: { rucksack: 0, lampe: 0, spuer: 0, schuhe: 0 } })
export function liesZeug(x: unknown): Stand {
  const s = NEU(), q = x as Partial<Stand> | null; if (!q || typeof q !== 'object') return s
  if (Array.isArray(q.besitz)) for (const z of ZEUG) if (q.besitz.includes(z.id) && !s.besitz.includes(z.id)) s.besitz.push(z.id)
  if (q.aktiv && s.besitz.includes(q.aktiv)) s.aktiv = q.aktiv; const m = Math.floor(Number(q.marken)); if (m > 0) s.marken = Math.min(99999, m)
  for (const e of EXTRAS) { const n = Math.floor(Number(q.extra?.[e.id])); if (n > 0) s.extra[e.id] = Math.min(e.stufen.length - 1, n) } return s
}
export const zeugStand: { s: Stand } = { s: NEU() }
try { zeugStand.s = liesZeug(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { /* neu */ }
const merke = () => { try { localStorage.setItem(KEY, JSON.stringify(zeugStand.s)) } catch { /* egal */ } }
export const zeug = (): Zeug => ZEUG.find((z) => z.id === zeugStand.s.aktiv) ?? ZEUG[0]
export const extra = (id: ExtraId): number => EXTRAS.find((e) => e.id === id)!.stufen[zeugStand.s.extra[id]].wert
export const nimmZeug = (id: ZeugId): boolean => { if (!zeugStand.s.besitz.includes(id)) return false; zeugStand.s.aktiv = id; merke(); return true }
export const gibMarken = (n: number): void => { zeugStand.s.marken = Math.min(99999, zeugStand.s.marken + Math.max(0, Math.floor(n))); merke() }
/** Kaufen: true, wenn es geklappt hat */
export function kaufe(id: ZeugId | ExtraId): boolean {
  const s = zeugStand.s, z = ZEUG.find((q) => q.id === id)
  if (z) { if (s.besitz.includes(z.id) || s.marken < z.preis) return false; s.marken -= z.preis; s.besitz.push(z.id); s.aktiv = z.id; merke(); return true }
  const e = EXTRAS.find((q) => q.id === id)!, n = s.extra[e.id] + 1; if (n >= e.stufen.length || s.marken < e.stufen[n].preis) return false
  s.marken -= e.stufen[n].preis; s.extra[e.id] = n; merke(); return true
}
/** Bergladen zwischen Mine und Erzgrube: Theke nach Westen */
export const LADEN = { x: 231.8, z: 1417, x0: 229.4, x1: 234.4, z0: 1414.3, z1: 1419.7, /** hier steht man zum Einkaufen */ vx: 228, vz: 1417 }
