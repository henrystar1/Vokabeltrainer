import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'
import { rpc } from '../services/rpc'

/**
 * Spiel-Datenbanken für die Parkour-Echtzeit (Positionen, Bots, Zuschauer): fremde Supabase-Projekte, die nur Realtime
 * (Broadcast) brauchen. Dadurch zählen diese Nachrichten nicht auf das Kontingent der Haupt-Datenbank.
 * Die Liste pflegt der Admin in Verwaltung → Spiel-Datenbanken (Tabelle game_dbs, nur öffentliche Publishable Keys).
 * Der Server sagt über `slot` (parkour_usage_add), welche Datenbank gerade gilt: erst die erste, ist deren Monatsbudget
 * voll, die zweite usw. Fehlt die Liste (Migration noch nicht gelaufen), gelten die eingebauten Werte unten.
 */
export interface GameDb { url: string; key: string }

const FALLBACK: GameDb[] = [
  { url: 'https://xuqwinmiborgjvgsxscv.supabase.co', key: 'sb_publishable_G6CP3tpWXtrN0tsZN9V7KA_RkOnrtYB' },
  { url: 'https://kvkpjbdkezquvfdrdkjo.supabase.co', key: 'sb_publishable_RFKGqSIUdOHXX68MGN0H3A_fH5V8YT4' },
]

function envList(): GameDb[] | null {
  const u1 = (import.meta.env.VITE_GAME_SUPABASE_URL as string | undefined)?.trim()
  const k1 = (import.meta.env.VITE_GAME_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()
  const u2 = (import.meta.env.VITE_GAME2_SUPABASE_URL as string | undefined)?.trim()
  const k2 = (import.meta.env.VITE_GAME2_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()
  const out: GameDb[] = []
  if (u1 && k1) out.push({ url: u1, key: k1 })
  if (u2 && k2) out.push({ url: u2, key: k2 })
  return out.length ? out : null
}

const made = new Map<string, SupabaseClient>()
function clientFor(d: GameDb): SupabaseClient {
  const id = `${d.url}|${d.key}`
  let c = made.get(id)
  if (!c) {
    c = createClient(d.url, d.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, /* Lebenszeichen im Worker: läuft weiter, wenn der Browser den Tab im Hintergrund bremst – sonst trennt der Server */ realtime: { params: { eventsPerSecond: 40 }, worker: typeof Worker !== 'undefined' && typeof URL.createObjectURL === 'function' } })
    made.set(id, c)
  }
  return c
}

const STORE = 'gamedbs-v1'
function storedList(): GameDb[] | null {
  try { const r = JSON.parse(localStorage.getItem(STORE) ?? 'null') as GameDb[] | null; return Array.isArray(r) && r.length && r.every((x) => x?.url && x?.key) ? r : null } catch { return null }
}
/** Zuletzt vom Server gelieferte Liste hat Vorrang vor den eingebauten Werten: so haben alle Geräte dieselbe Reihenfolge, auch wenn der Abruf mal scheitert. */
let list: GameDb[] = storedList() ?? envList() ?? FALLBACK
let serverLoaded = storedList() !== null
const listeners = new Set<() => void>()
/** Kam die Liste schon einmal vom Server (jetzt oder früher)? */
export const gameDbsLoaded = (): boolean => serverLoaded
/** Meldet, wenn sich die Liste der Spiel-Datenbanken ändert (dann müssen offene Kanäle neu verbinden). */
export const onGameDbsChange = (cb: () => void): (() => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

/** Gesperrte Projekte (Supabase antwortet mit 402 = Kontingent voll oder 540 = pausiert). Das sehen alle Geräte gleich, darum weichen auch alle auf dieselbe nächste Datenbank aus. */
const locked = new Map<string, number>()
/** so oft hintereinander wieder erreichbar: erst nach dreimal gilt eine Sperre als aufgehoben, sonst springen alle hin und her */
const wiederDa = new Map<string, number>()
const keyOf = (d: GameDb) => `${d.url}|${d.key}`
/** diese Datenbank oder, falls gesperrt, die nächste freie; sind alle gesperrt, bleibt es bei dieser */
function free(slot: number): number { for (let i = 0; i < list.length; i++) { const k = (slot + i) % list.length; if (!locked.has(keyOf(list[k]))) return k } return slot }
/** HTTP-Status eines Spiel-Servers (0 = keine Antwort) */
export async function gameDbStatus(d: GameDb, ms = 4000): Promise<number> {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms)
  try { return (await fetch(`${d.url}/auth/v1/health`, { headers: { apikey: d.key }, signal: a.signal, cache: 'no-store' })).status } catch { return 0 } finally { clearTimeout(t) }
}
let checkedAt = 0, checking: Promise<void> | null = null
/** Nachsehen, welche Spiel-Datenbanken gesperrt sind (höchstens einmal je Minute). Keine Antwort ändert nichts: Das kann am eigenen Netz liegen. */
export function checkGameDbs(now = false): Promise<void> {
  if (checking) return checking
  if (Date.now() - checkedAt < (now ? 5000 : 60000)) return Promise.resolve()
  checkedAt = Date.now(); const was = JSON.stringify([...locked.keys()].sort()), l = list
  return (checking = Promise.all(l.map((d) => gameDbStatus(d))).then((r) => {
    r.forEach((s, i) => { const k = keyOf(l[i]); if (s === 402 || s === 540) { locked.set(k, s); wiederDa.delete(k) } else if (s >= 200 && s < 400 && locked.has(k)) { const n = (wiederDa.get(k) ?? 0) + 1; wiederDa.set(k, n); if (n >= 3) { locked.delete(k); wiederDa.delete(k) } } })
    if (JSON.stringify([...locked.keys()].sort()) !== was) for (const cb of [...listeners]) cb()
  }).catch(() => undefined).finally(() => { checking = null }))
}
/** Ist auch die Ausweich-Datenbank für dieses Spiel gesperrt? */
export const gameDbBlocked = (key: string): boolean => { const d = list[slotForKey(key)]; return !!d && locked.has(keyOf(d)) }

let current = 0
/** Welche Datenbank gerade gilt (0, 1, …). Wird bei jeder Meldung vom Server gesetzt. */
export function setGameSlot(slot: number): boolean {
  const s = Math.max(0, Math.min(Math.floor(slot) || 0, list.length - 1))
  const changed = s !== current
  current = s
  return changed
}
export const getGameSlot = () => free(current)
/**
 * Feste Datenbank für ein Spiel (aus der Spiel-ID): alle Mitspielenden landen sicher auf demselben Projekt, auch wenn ihre
 * „aktuelle“ Datenbank (Monatsbudget) gerade verschieden ist. Sonst sehen sie sich gegenseitig nicht.
 */
export function slotForKey(key: string): number {
  // Offene Lobbys (z. B. 'open-city') immer auf Datenbank 0: die Zahl der Datenbanken kann je Gerät verschieden sein (Cache, eingebaute Liste), dann würde der Hash auseinanderlaufen
  if (list.length <= 1 || key.startsWith('open-')) return free(0)
  let h = 2166136261
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) }
  return free((h >>> 0) % list.length)
}
/** Der Client der gerade geltenden Spiel-Datenbank. */
export const gameRealtime = (): SupabaseClient => (list.length ? clientFor(list[getGameSlot()]) : supabase)
/** Client einer bestimmten Datenbank (zum sauberen Abbauen eines Kanals). */
export const gameClientFor = (slot: number): SupabaseClient => (list.length ? clientFor(list[Math.max(0, Math.min(slot, list.length - 1))]) : supabase)

let loadedAt = 0
let loading: Promise<void> | null = null
/** Liste vom Server holen (höchstens alle 5 Minuten neu). Bei Fehlern bleibt die bisherige Liste. */
export function whenGameDbsReady(): Promise<void> {
  if (Date.now() - loadedAt < 300_000) return Promise.resolve()
  if (!loading) {
    loading = rpc<GameDb[]>('parkour_game_dbs')
      .then((r) => {
        if (Array.isArray(r) && r.length > 0) {
          const next = r.filter((x) => x?.url && x?.key)
          const changed = JSON.stringify(next) !== JSON.stringify(list)
          list = next; current = Math.min(current, list.length - 1); serverLoaded = true
          try { localStorage.setItem(STORE, JSON.stringify(next)) } catch { /* ignorieren */ }
          if (changed) for (const cb of [...listeners]) cb()
        }
        loadedAt = Date.now()
      })
      .then(() => Promise.race([checkGameDbs(), new Promise<void>((ok) => { setTimeout(ok, 2500) })]))
      .catch(() => { loadedAt = Date.now() - 240_000 /* in einer Minute nochmal versuchen */ })
      .finally(() => { loading = null })
  }
  return loading
}
