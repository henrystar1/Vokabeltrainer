import { SEA } from './lake'

/** Containerhafen am Meer östlich der Stadt: Kai (Land) zwischen Stadtrand und Küste, davor drei riesige Containerschiffe. Reine Daten und Regeln (ohne three). */
export const PORT = { x0: 722, x1: SEA.x0, z0: SEA.z0, z1: SEA.z1 }

/** Container-Raster eines Schiffs: Buchstaben A–K laufen längs des Schiffs, Zahlen 1–9 quer. */
export const ROWS = 'ABCDEFGHIJK'.split('')
export const COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9]
/** Maße (Meter): Container 12 × 2,8 × 2,8 */
export const CT = { len: 12, wid: 2.8, hei: 2.8, gapL: 0.5, gapW: 0.5 }
export const SHIP = { len: 190, wid: 36, hull: 9, gap: 6 }

export interface Ship { id: 'nord' | 'mitte' | 'sued'; name: string; z: number; color: number }
export const SHIPS: ReadonlyArray<Ship> = [
  { id: 'nord', name: 'MS Nordwind', z: 440, color: 0x1e3a8a },
  { id: 'mitte', name: 'MS Hansa Express', z: 0, color: 0x991b1b },
  { id: 'sued', name: 'MS Südstern', z: -440, color: 0x166534 },
]
/** Mittelachse der Schiffe (x): Küste + Abstand + halbe Breite */
export const SHIP_X = SEA.x0 + SHIP.gap + SHIP.wid / 2

export const codeOf = (row: number, col: number): string => `${ROWS[row]}${COLS[col]}`
export const ALL_CODES: ReadonlyArray<string> = ROWS.flatMap((_, r) => COLS.map((_c, c) => codeOf(r, c)))
export const parseCode = (code: string): { row: number; col: number } | null => {
  const m = /^([A-K])([1-9])$/i.exec(code.trim())
  return m ? { row: m[1].toUpperCase().charCodeAt(0) - 65, col: Number(m[2]) - 1 } : null
}

/** Mittelpunkt eines Containers in Weltkoordinaten (x, z) und Höhe der Unterkante */
export function containerPos(ship: Ship, row: number, col: number): { x: number; z: number; y: number } {
  const pL = CT.len + CT.gapL, pW = CT.wid + CT.gapW
  return {
    z: ship.z + (row - (ROWS.length - 1) / 2) * pL,
    x: SHIP_X + (col - (COLS.length - 1) / 2) * pW,
    y: SHIP.hull,
  }
}

/** Kranpult je Schiff auf dem Kai */
export const deskOf = (ship: Ship): { x: number; z: number } => ({ x: SEA.x0 - 9, z: ship.z })
export function portSpotNear(x: number, z: number, y = 0): { ship: Ship; label: string } | null {
  if (y > 2) return null
  for (const s of SHIPS) { const d = deskOf(s); if (Math.hypot(x - d.x, z - d.z) < 4) return { ship: s, label: `${s.name}: Kran bedienen (G)` } }
  return null
}

/** Entnommene Container (Schiff:Code → Zeitpunkt). Sie sind nach RESTOCK_MS wieder da, damit die Schiffe nie leer werden. */
export const RESTOCK_MS = 4 * 60 * 1000
const taken = new Map<string, number>()
let version = 0
export const portVersion = (): number => version
export const isTaken = (ship: Ship['id'], code: string, now = Date.now()): boolean => {
  const t = taken.get(`${ship}:${code}`)
  return t !== undefined && now - t < RESTOCK_MS
}
export function takeContainer(ship: Ship['id'], code: string, now = Date.now()): void { taken.set(`${ship}:${code}`, now); version++ }
export function resetPort(): void { taken.clear(); version++ }

/** Auftrag: ein bestimmter Container von einem bestimmten Schiff */
export interface Order { ship: Ship['id']; code: string }
export function newOrder(ship: Ship['id'], rand: () => number = Math.random, now = Date.now()): Order {
  const free = ALL_CODES.filter((c) => !isTaken(ship, c, now))
  const pool = free.length ? free : ALL_CODES
  return { ship, code: pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))] }
}

/** Quest: ORDERS_TO_WIN richtige Container holen, bei MAX_STRIKES Fehlgriffen ist der Auftrag gescheitert. */
export const ORDERS_TO_WIN = 5
export const MAX_STRIKES = 3
export interface Quest { ship: Ship['id']; order: Order; done: number; strikes: number; state: 'run' | 'won' | 'lost' }
export const startQuest = (ship: Ship['id'], rand: () => number = Math.random, now = Date.now()): Quest => ({ ship, order: newOrder(ship, rand, now), done: 0, strikes: 0, state: 'run' })

/** Kran greift den Container `code`: richtig → Auftrag erfüllt, falsch → Fehlgriff (der falsche Container wird trotzdem vom Schiff genommen und zurückgestellt). */
export function grab(q: Quest, code: string, rand: () => number = Math.random, now = Date.now()): { quest: Quest; result: 'ok' | 'wrong' | 'gone' | 'over' } {
  if (q.state !== 'run') return { quest: q, result: 'over' }
  if (isTaken(q.ship, code, now)) return { quest: q, result: 'gone' }
  if (code !== q.order.code) {
    const strikes = q.strikes + 1
    return { quest: { ...q, strikes, state: strikes >= MAX_STRIKES ? 'lost' : 'run' }, result: 'wrong' }
  }
  takeContainer(q.ship, code, now)
  const done = q.done + 1
  return { quest: done >= ORDERS_TO_WIN ? { ...q, done, state: 'won' } : { ...q, done, order: newOrder(q.ship, rand, now) }, result: 'ok' }
}
