import { inZone, newNeedle, type Needle } from './timing'

/** Fabrik: Am Pult wählt man ein Teil, holt Material und bringt es von Maschine zu Maschine. Jede Maschine ist eine Treffer-Leiste; ohne Fehler kommen zwei Stück heraus. */
export type StationId = 'pult' | 'lager' | 'presse' | 'schweiss' | 'lack' | 'versand'
/** Reihenfolge wie die Bedienstellen im Einrichtungsplan (shopPlan.ts) */
export const STATIONS: StationId[] = ['pult', 'lager', 'presse', 'schweiss', 'lack', 'versand']
export const STATION_NAME: Record<StationId, string> = { pult: 'Auftragspult', lager: 'Materiallager', presse: 'Presse', schweiss: 'Schweißzelle', lack: 'Lackierkabine', versand: 'Versand' }
export type ProductId = 'autoteil' | 'dietrich' | 'reparatur' | 'koffer'
export interface Product { id: ProductId; icon: string; name: string; text: string; steps: StationId[]; /** Farbe des Werkstücks am Ende */ color: number }
export const PRODUCTS: Product[] = [
  { id: 'autoteil', icon: '🚗', name: 'Autoteil', text: 'Für das Autohaus. Dafür gibt es Coins.', steps: ['lager', 'presse', 'schweiss', 'lack', 'versand'], color: 0xc81e1e },
  { id: 'dietrich', icon: '🗝️', name: 'Dietrich', text: 'Damit knackst du das Zellenschloss im Gefängnis viel leichter.', steps: ['lager', 'presse', 'schweiss'], color: 0xb9bec4 },
  { id: 'reparatur', icon: '🧰', name: 'Reparatur-Set', text: 'Repariert dein Auto sofort (R), auch wenn du sonst noch warten müsstest.', steps: ['lager', 'schweiss', 'lack'], color: 0xe0a020 },
  { id: 'koffer', icon: '🩹', name: 'Erste-Hilfe-Koffer', text: 'Füllt jederzeit deine Leben auf (B).', steps: ['lager', 'presse', 'lack', 'versand'], color: 0xf2f2ee },
]
export const productOf = (id: ProductId): Product => PRODUCTS.find((p) => p.id === id)!
/** So viele Stück kann man höchstens bei sich haben */
export const KEEP_MAX = 3
/** Treffer je Maschine, Breite des grünen Felds, Tempo */
export const WORK: Partial<Record<StationId, { hits: number; width: number; spd: number; verb: string }>> = {
  presse: { hits: 3, width: 0.2, spd: 0.75, verb: 'Pressen' }, schweiss: { hits: 4, width: 0.18, spd: 0.9, verb: 'Schweißen' }, lack: { hits: 3, width: 0.24, spd: 0.65, verb: 'Sprühen' },
}
export interface Job { p: ProductId; step: number; hits: number; miss: number; /** läuft gerade eine Maschine? */ needle: Needle | null }
export const newJob = (p: ProductId): Job => ({ p, step: 0, hits: 0, miss: 0, needle: null })
export const stationNow = (j: Job): StationId => productOf(j.p).steps[j.step]
const needleFor = (st: StationId, hits: number, rnd?: number): Needle => { const w = WORK[st]!; return newNeedle(w.width, w.spd + hits * 0.12, rnd) }
export type JobEvent = 'geholt' | 'start' | 'treffer' | 'daneben' | 'weiter' | 'fertig'
/** G an der richtigen Maschine */
export function workJob(j: Job, rnd?: number): { j: Job; ev: JobEvent } {
  const st = stationNow(j), w = WORK[st], last = j.step >= productOf(j.p).steps.length - 1, next = (): { j: Job; ev: JobEvent } => (last ? { j: { ...j, needle: null }, ev: 'fertig' } : { j: { ...j, step: j.step + 1, hits: 0, needle: null }, ev: st === 'lager' ? 'geholt' : 'weiter' })
  if (!w) return next()
  if (!j.needle) return { j: { ...j, hits: 0, needle: needleFor(st, 0, rnd) }, ev: 'start' }
  if (!inZone(j.needle)) return { j: { ...j, miss: j.miss + 1, needle: needleFor(st, j.hits, rnd) }, ev: 'daneben' }
  if (j.hits + 1 >= w.hits) return next()
  return { j: { ...j, hits: j.hits + 1, needle: needleFor(st, j.hits + 1, rnd) }, ev: 'treffer' }
}
export const tickJob = (j: Job, dt: number): Job => (j.needle ? { ...j, needle: { ...j.needle, t: j.needle.t + dt } } : j)
/** Fehlerfrei gearbeitet: zwei Stück */
export const yieldOf = (j: Job): number => (j.miss === 0 ? 2 : 1)
