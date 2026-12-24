import type { PoiKind } from './poi'

/** Aufträge (wie in Gangster-Spielen): eine Liste von Schritten, die nacheinander erledigt werden. Reine Daten und Ablauf, testbar ohne 3D. */
export type PlaceKey = 'toni' | 'garage' | 'a' | 'b' | 'c' | 'hafen'
export type Step =
  | { t: 'go'; at: PlaceKey; text: string; /** nur in einem geklauten Auto */ car?: boolean }
  | { t: 'jack'; text: string }
  | { t: 'rob'; poi: PoiKind; text: string }
  | { t: 'loot'; shop: 'bank' | 'jewel'; text: string }
  | { t: 'stars'; n: number; text: string }
  | { t: 'escape'; text: string }
  | { t: 'ski'; miss: number; text: string }
export interface Quest { id: string; icon: string; title: string; text: string; steps: Step[]; /** Zeitlimit in Sekunden für den ganzen Auftrag */ secs?: number; level: 1 | 2 | 3; online?: boolean }

export const QUESTS: readonly Quest[] = [
  { id: 'kurier', icon: '📦', level: 1, secs: 210, title: 'Eilige Pakete', text: 'Bring drei Pakete pünktlich zu ihren Adressen.', steps: [{ t: 'go', at: 'a', text: 'Bring das erste Paket zum Ziel' }, { t: 'go', at: 'b', text: 'Bring das zweite Paket zum Ziel' }, { t: 'go', at: 'c', text: 'Bring das letzte Paket zum Ziel' }] },
  { id: 'auto', icon: '🚗', level: 1, title: 'Heiße Ware', text: 'Klau ein fahrendes Auto und bring es in Tonis Werkstatt.', steps: [{ t: 'jack', text: 'Klau ein fahrendes Auto (X neben dem Auto)' }, { t: 'escape', text: 'Häng die Polizei ab' }, { t: 'go', at: 'garage', car: true, text: 'Fahr das geklaute Auto zur Werkstatt' }] },
  { id: 'kiosk', icon: '🛒', level: 1, title: 'Kassensturz', text: 'Raub die Kasse im Supermarkt aus und entkomme.', steps: [{ t: 'rob', poi: 'shop', text: 'Raub die Kasse im Supermarkt aus (G an der Kasse)' }, { t: 'escape', text: 'Entkomme der Polizei' }, { t: 'go', at: 'toni', text: 'Bring Toni seinen Anteil' }] },
  { id: 'tour', icon: '💰', level: 2, title: 'Ladenrunde', text: 'Zwei Läden an einem Tag: Fahrradladen und Fitnessstudio.', steps: [{ t: 'rob', poi: 'bikes', text: 'Raub den Fahrradladen aus (G an der Kasse)' }, { t: 'rob', poi: 'gym', text: 'Raub das Fitnessstudio aus (G am Empfang)' }, { t: 'escape', text: 'Entkomme der Polizei' }] },
  { id: 'flucht', icon: '🚓', level: 2, title: 'Katz und Maus', text: 'Mach die Polizei wütend und häng sie wieder ab.', steps: [{ t: 'stars', n: 3, text: 'Sorge für 3 Fahndungssterne' }, { t: 'escape', text: 'Entkomme der Polizei' }] },
  { id: 'ski', icon: '⛷️', level: 2, title: 'Pistenkurier', text: 'Fahr einen Slalom ins Ziel und verpasse höchstens 4 Tore.', steps: [{ t: 'ski', miss: 4, text: 'Fahr mit Ski einen Slalom vom Gipfel ins Ziel' }] },
  { id: 'juwelen', icon: '💎', level: 3, online: true, title: 'Funkelnde Beute', text: 'Räum den Juwelier aus und verkauf den Schmuck am Hafen.', steps: [{ t: 'loot', shop: 'jewel', text: 'Klau genug Schmuck beim Juwelier' }, { t: 'escape', text: 'Entkomme der Polizei' }, { t: 'go', at: 'hafen', text: 'Übergib den Schmuck an der Straße zum Hafen' }] },
  { id: 'bank', icon: '🏦', level: 3, online: true, title: 'Der große Coup', text: 'Bohr den Tresor der Bank auf, pack die Beute ein und verschwinde.', steps: [{ t: 'loot', shop: 'bank', text: 'Räum den Tresor der Bank aus' }, { t: 'escape', text: 'Entkomme der Polizei' }, { t: 'go', at: 'toni', text: 'Bring die Beute zu Toni' }] },
]
export interface QuestRun { id: string; i: number; /** Restzeit (s) */ left: number | null; /** Fluchtschritt: Wurde man in diesem Schritt überhaupt gesucht? */ calm: number }
export interface QuestCtx {
  x: number; z: number; place: (k: PlaceKey) => { x: number; z: number }
  /** sitzt gerade in einem geklauten Auto */ hot: boolean
  robbed: ReadonlySet<PoiKind>; loot: { bank: number; jewel: number }; need: { bank: number; jewel: number }
  hunted: boolean; stars: number; busted: boolean; ko: boolean
  /** gerade beendeter Skilauf: verpasste Tore */ ski: number | null
}
export type QuestEvent = { ev: 'step' | 'done' | 'fail'; why?: string } | null
export const questOf = (id: string): Quest | undefined => QUESTS.find((q) => q.id === id)
export const stepOf = (r: QuestRun): Step | undefined => questOf(r.id)?.steps[r.i]
export const startQuest = (id: string): QuestRun => ({ id, i: 0, left: questOf(id)?.secs ?? null, calm: 0 })
export const GO_R = 7

export function tickQuest(r: QuestRun, c: QuestCtx, dt: number): { r: QuestRun; ev: QuestEvent } {
  const q = questOf(r.id), s = stepOf(r)
  if (!q || !s) return { r, ev: { ev: 'fail', why: '' } }
  if (c.busted) return { r, ev: { ev: 'fail', why: 'Du wurdest festgenommen.' } }
  if (c.ko) return { r, ev: { ev: 'fail', why: 'Du bist zu Boden gegangen.' } }
  const left = r.left === null ? null : r.left - dt
  if (left !== null && left <= 0) return { r: { ...r, left: 0 }, ev: { ev: 'fail', why: 'Die Zeit ist abgelaufen.' } }
  let ok = false, calm = r.calm
  if (s.t === 'go') { const p = c.place(s.at); ok = Math.hypot(p.x - c.x, p.z - c.z) < GO_R && (!s.car || c.hot) }
  else if (s.t === 'jack') ok = c.hot
  else if (s.t === 'rob') ok = c.robbed.has(s.poi)
  else if (s.t === 'loot') ok = c.loot[s.shop] >= c.need[s.shop]
  else if (s.t === 'stars') ok = c.stars >= s.n
  else if (s.t === 'ski') ok = c.ski !== null && c.ski <= s.miss
  else { calm = c.hunted || c.stars > 0 ? 0 : calm + dt; ok = calm > 1 }
  if (!ok) return { r: { ...r, left, calm }, ev: null }
  const n = { ...r, left, i: r.i + 1, calm: 0 }
  return { r: n, ev: { ev: n.i >= q.steps.length ? 'done' : 'step' } }
}
/** Wohin zeigt die Markierung? Läden und Orte; null = kein fester Ort */
export const targetOf = (s: Step | undefined): { place?: PlaceKey; poi?: PoiKind } | null => (!s ? null : s.t === 'go' ? { place: s.at } : s.t === 'rob' ? { poi: s.poi } : s.t === 'loot' ? { poi: s.shop } : null)
const KEY = 'vt-race-quests'
export const loadDone = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number> } catch { return {} } }
export const addDone = (id: string): Record<string, number> => { const d = loadDone(); d[id] = (d[id] ?? 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* egal */ } return d }
