/**
 * Offline-Lernen: Lese-Aufrufe (Vokabelpool, Fächer …) werden nach jedem Erfolg zwischengespeichert und bei fehlender Verbindung daraus bedient;
 * Lern-Ergebnisse (`submit_session`) werden ohne Verbindung in eine Warteschlange gelegt und später nachgereicht.
 * Reine Logik mit austauschbarem Speicher, damit sie testbar ist.
 */
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

/** Diese Funktionen dürfen aus dem Zwischenspeicher kommen. */
export const CACHED_READS = new Set(['get_learning_pool', 'get_book_boxes', 'get_card_box', 'get_book_summaries'])
/** Buch-Inhalte: nur für heruntergeladene Bücher (Offline-Buch) zwischengespeichert, Argument `p_book_id`. */
export const BOOK_READS = new Set(['get_book_outline', 'get_book_entries'])
/** Diese Schreib-Aufrufe werden ohne Verbindung vorgemerkt (kein Rückgabewert nötig außer einer Kennung). */
export const QUEUED_WRITES = new Set(['submit_session'])
const MAX_QUEUE = 200

export const isNetworkError = (e: unknown): boolean => {
  const m = String((e as { message?: unknown } | null)?.message ?? e ?? '')
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|offline|timeout/i.test(m)
}

export const cacheKey = (fn: string, args?: Record<string, unknown>): string => `vt-oc:${fn}:${JSON.stringify(args ?? {})}`

export function cachePut(kv: KV, fn: string, args: Record<string, unknown> | undefined, data: unknown): void {
  try { kv.setItem(cacheKey(fn, args), JSON.stringify({ t: Date.now(), d: data })) } catch { /* Speicher voll – ignorieren */ }
}
export function cacheGet<T>(kv: KV, fn: string, args?: Record<string, unknown>): { found: boolean; data?: T } {
  try {
    const raw = kv.getItem(cacheKey(fn, args)); if (!raw) return { found: false }
    return { found: true, data: (JSON.parse(raw) as { d: T }).d }
  } catch { return { found: false } }
}

const QK = 'vt-oc-queue'
export interface Queued { fn: string; args: Record<string, unknown>; t: number }
export function queueList(kv: KV): Queued[] {
  try { const v = JSON.parse(kv.getItem(QK) ?? '[]') as Queued[]; return Array.isArray(v) ? v : [] } catch { return [] }
}
export function queuePush(kv: KV, fn: string, args: Record<string, unknown>): number {
  const q = queueList(kv); q.push({ fn, args, t: Date.now() })
  while (q.length > MAX_QUEUE) q.shift()
  try { kv.setItem(QK, JSON.stringify(q)) } catch { /* ignorieren */ }
  return q.length
}
/** Wartende Einträge der Reihe nach senden; bei einem Netzfehler stoppen (Rest bleibt), bei anderen Fehlern den Eintrag verwerfen. Liefert die Zahl gesendeter Einträge. */
export async function queueFlush(kv: KV, send: (fn: string, args: Record<string, unknown>) => Promise<unknown>): Promise<number> {
  const q = queueList(kv); let sent = 0
  while (q.length) {
    try { await send(q[0].fn, q[0].args); q.shift(); sent++ } catch (e) { if (isNetworkError(e)) break; q.shift() }
  }
  try { if (q.length) kv.setItem(QK, JSON.stringify(q)); else kv.removeItem(QK) } catch { /* ignorieren */ }
  return sent
}

/* ---------- Offline-Bücher: einmal herunterladen, dann ohne Netz nutzen ---------- */
const PK = 'vt-ob-pins'
export function pinnedBooks(kv: KV): string[] {
  try { const v = JSON.parse(kv.getItem(PK) ?? '[]') as string[]; return Array.isArray(v) ? v : [] } catch { return [] }
}
export const isPinned = (kv: KV, id: string): boolean => pinnedBooks(kv).includes(id)
function setPins(kv: KV, ids: string[]): void { try { kv.setItem(PK, JSON.stringify(ids)) } catch { /* ignorieren */ } }
const bookFns = (id: string) => [
  ['get_book_outline', { p_book_id: id }],
  ['get_book_entries', { p_book_id: id }],
  ['book_row', { id }],
] as const
/** Wie cachePut, wirft aber, wenn der Speicher voll ist (sonst wäre das Buch nur halb offline). */
function putStrict(kv: KV, fn: string, args: Record<string, unknown>, data: unknown): void {
  kv.setItem(cacheKey(fn, args), JSON.stringify({ t: Date.now(), d: data }))
}
/** Buch herunterladen. Wirft bei Netz- oder Speicherfehlern; dann bleibt nichts Halbes zurück. */
export async function downloadBook(kv: KV, id: string, get: { row: () => Promise<unknown>; outline: () => Promise<unknown>; entries: () => Promise<unknown> }): Promise<number> {
  const [row, outline, entries] = await Promise.all([get.row(), get.outline(), get.entries()])
  try {
    putStrict(kv, 'book_row', { id }, row)
    putStrict(kv, 'get_book_outline', { p_book_id: id }, outline)
    putStrict(kv, 'get_book_entries', { p_book_id: id }, entries)
  } catch {
    removeBookCache(kv, id)
    throw new Error('Nicht genug Speicherplatz im Browser für dieses Buch.')
  }
  if (!isPinned(kv, id)) setPins(kv, [...pinnedBooks(kv), id])
  return Array.isArray(entries) ? entries.length : 0
}
function removeBookCache(kv: KV, id: string): void {
  for (const [fn, a] of bookFns(id)) { try { kv.removeItem(cacheKey(fn, a as unknown as Record<string, unknown>)) } catch { /* ignorieren */ } }
}
export function removeOfflineBook(kv: KV, id: string): void {
  removeBookCache(kv, id)
  setPins(kv, pinnedBooks(kv).filter((x) => x !== id))
}
