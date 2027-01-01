import type { PresenceRow } from '../../types'
import type { Person } from '../gamechat/store'

/** Kontakte: alle Leute der Website, dazu wer gerade da ist. Favoriten und Anrufliste bleiben auf diesem Gerät. */
export interface Kontakt { id: string; name: string; da: boolean; stadt: boolean; aus?: boolean; zuletzt?: string }
export function mischen(da: readonly Person[], alle: ReadonlyArray<Pick<PresenceRow, 'user_id' | 'display_name' | 'last_seen_at'>>, stadt: readonly string[], ich: string): Kontakt[] {
  const m = new Map<string, Kontakt>()
  for (const q of alle) if (q.user_id !== ich) m.set(q.user_id, { id: q.user_id, name: q.display_name, da: false, stadt: false, zuletzt: q.last_seen_at })
  for (const p of da) if (p.id !== ich) m.set(p.id, { ...(m.get(p.id) ?? { id: p.id, name: p.name }), da: true, stadt: stadt.includes(p.id), ...(p.aus ? { aus: true } : {}) })
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }))
}
export function buchstabe(name: string): string { const b = name.trim().normalize('NFD').charAt(0).toUpperCase(); return /[A-Z]/.test(b) ? b : '#' }
/** A bis Z, Zahlen und Zeichen zum Schluss unter # */
export function gruppen(l: readonly Kontakt[]): Array<[string, Kontakt[]]> {
  const m = new Map<string, Kontakt[]>(); for (const k of l) { const b = buchstabe(k.name); m.set(b, [...(m.get(b) ?? []), k]) }
  return [...m].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
}
const lies = <T>(k: string): T[] => { try { const l: unknown = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(l) ? (l as T[]) : [] } catch { return [] } }, schreib = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* voll */ } }
const FAV = 'vt-kontakte-fav', VERL = 'vt-kontakte-verlauf'
export const favLesen = (): string[] => lies<unknown>(FAV).filter((x): x is string => typeof x === 'string')
/** an oder aus; gibt die neue Liste zurück */
export function favSetzen(id: string): string[] { const l = favLesen(), n = l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-40); schreib(FAV, n); return n }
export interface Verlauf { id: string; name: string; at: number; art: 'raus' | 'rein' | 'verpasst' }
export const verlaufLesen = (): Verlauf[] => lies<Verlauf>(VERL).filter((v) => v && typeof v.id === 'string' && typeof v.name === 'string' && Number.isFinite(v.at))
export function verlaufDazu(v: Verlauf): void { schreib(VERL, [v, ...verlaufLesen()].slice(0, 40)) }
