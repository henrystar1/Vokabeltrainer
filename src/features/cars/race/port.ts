import { SEA } from './lake'
import { HAFEN_FEST } from './hafen'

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
/** Wo die vier Frachter gerade sind (frachter.ts bewegt sie nach Fahrplan, ein Spieler am Ruder überschreibt das). `fest` = vertäut, Gangway liegt an; `da` = überhaupt in der Gegend */
export type FrachterId = Ship['id'] | 'fern'
export interface FLage { id: FrachterId; name: string; x: number; z: number; h: number; v: number; da: boolean; fest: boolean }
export const FRACHTER: FLage[] = [...SHIPS.map((s) => ({ id: s.id as FrachterId, name: s.name, x: SHIP_X, z: s.z, h: 0, v: 0, da: true, fest: true })), { id: 'fern', name: 'MS Fernweh', x: 2600, z: 220, h: 0, v: 0, da: false, fest: false }]
export const lageVon = (id: FrachterId): FLage => FRACHTER.find((f) => f.id === id)!
const anBordVon = (q: FLage, x: number, z: number): { lx: number; lz: number } => { const dx = x - q.x, dz = z - q.z; if (!q.h) return { lx: dx, lz: dz }; const s = Math.sin(q.h), c = Math.cos(q.h); return { lx: dx * c - dz * s, lz: dx * s + dz * c } }
const nachWelt = (q: FLage, p: Push): Push => (q.h ? { nx: p.nx * Math.cos(q.h) + p.nz * Math.sin(q.h), nz: -p.nx * Math.sin(q.h) + p.nz * Math.cos(q.h), depth: p.depth } : p)
/** Container, die der Hafenkran am Liegeplatz 2 oder 4 abgestellt hat (frachter.ts) */
let kaiStapel: () => ReadonlyArray<{ x: number; z: number; h: number }> = () => []
export const setKaiStapel = (f: typeof kaiStapel): void => { kaiStapel = f }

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
export function portSpotNear(x: number, z: number, y = 0): { ship: Ship; label: string; kind: 'crane' | 'forklift' } | null {
  if (y > 2) return null
  for (const s of SHIPS) {
    const d = deskOf(s); if (Math.hypot(x - d.x, z - d.z) < 4) return { ship: s, label: `${s.name}: Kran bedienen (G)`, kind: 'crane' }
    const f = forkliftHome(s); if (Math.hypot(x - f.x, z - f.z) < 5) return { ship: s, label: `${s.name}: Gabelstapler fahren (G)`, kind: 'forklift' }
  }
  return null
}

/* ---------- Hof mit Codierung (Zone A–C, Platz 1–4 → „H-B3“) ---------- */
export const SLOT_ROWS = ['A', 'B', 'C'], SLOT_NUMS = [1, 2, 3, 4]
export const SLOT_CODES: ReadonlyArray<string> = SLOT_ROWS.flatMap((r) => SLOT_NUMS.map((n) => `H-${r}${n}`))
export const parseSlot = (code: string): { row: number; col: number } | null => {
  const m = /^H-([A-C])([1-4])$/i.exec(code.trim())
  return m ? { row: m[1].toUpperCase().charCodeAt(0) - 65, col: Number(m[2]) - 1 } : null
}
/** Mitte der Lagerhalle (z) – um sie herum liegt der Hof */
const yardMidZ = (ship: Ship): number => { const w = warehouseOf(ship); return (w.z0 + w.z1) / 2 }
/** Mittelpunkt eines Stellplatzes (Container liegt längs in z) */
export function slotPos(ship: Ship, code: string): { x: number; z: number } | null {
  const p = parseSlot(code); if (!p) return null
  return { x: warehouseOf(ship).x1 + 5 + p.col * 3.6, z: yardMidZ(ship) + (p.row - 1) * 14 }
}
/** Übergabeplatz an der Kaiseite der Lagerhalle: Der Transporter legt den Container hier ab, der Gabelstapler holt ihn. */
export const padOf = (ship: Ship): { x: number; z: number } => ({ x: SEA.x0 - 6, z: yardMidZ(ship) - 14 })
/** Der Gabelstapler (Spieler 2) steht in der Nähe des Übergabeplatzes */
export const forkliftHome = (ship: Ship): { x: number; z: number; h: number } => ({ x: SEA.x0 - 8, z: yardMidZ(ship) - 30, h: Math.PI })

/** Belegte Stellplätze (Schiff:Platz → Zeitpunkt). Lkws holen die Container nach PICKUP_MS ab. */
export const PICKUP_MS = 90 * 1000
const slotTaken = new Map<string, number>()
export const isSlotBusy = (ship: Ship['id'], slot: string, now = Date.now()): boolean => { const t = slotTaken.get(`${ship}:${slot}`); return t !== undefined && now - t < PICKUP_MS }

/** Container auf dem Übergabeplatz (Warteschlange je Schiff): Container-Code, Ziel-Stellplatz, eindeutige ID */
export interface PadItem { id: string; code: string; slot: string }
const pads = new Map<Ship['id'], PadItem[]>()
export const padQueue = (ship: Ship['id']): ReadonlyArray<PadItem> => pads.get(ship) ?? []

/** Nachricht an die Mitspieler (RaceView sendet sie über den Realtime-Kanal), damit Kran- und Gabelstapler-Fahrer denselben Hof sehen. */
export type YardMsg = { op: 'pad'; ship: Ship['id']; id: string; code: string; slot: string } | { op: 'take'; ship: Ship['id']; id: string } | { op: 'put'; ship: Ship['id']; slot: string }
let yardSync: ((m: YardMsg) => void) | null = null
export const setYardSync = (f: ((m: YardMsg) => void) | null): void => { yardSync = f }

export function pushPad(ship: Ship['id'], item: PadItem, sync = true): void {
  const q = pads.get(ship) ?? []
  if (q.some((p) => p.id === item.id)) return
  pads.set(ship, [...q, item]); version++
  if (sync) yardSync?.({ op: 'pad', ship, ...item })
}
export function takePad(ship: Ship['id'], id: string, sync = true): PadItem | null {
  const q = pads.get(ship) ?? [], it = q.find((p) => p.id === id)
  if (!it) return null
  pads.set(ship, q.filter((p) => p.id !== id)); version++
  if (sync) yardSync?.({ op: 'take', ship, id })
  return it
}
export function fillSlot(ship: Ship['id'], slot: string, now = Date.now(), sync = true): void {
  slotTaken.set(`${ship}:${slot}`, now); version++
  if (sync) yardSync?.({ op: 'put', ship, slot })
}
/** Nachricht eines Mitspielers übernehmen (prüft die Form, ignoriert Unbekanntes) */
export function applyYard(raw: unknown, now = Date.now()): void {
  if (!raw || typeof raw !== 'object') return
  const m = raw as Record<string, unknown>
  const ship = SHIPS.find((s) => s.id === m.ship)?.id
  if (!ship) return
  if (m.op === 'pad' && typeof m.id === 'string' && typeof m.code === 'string' && typeof m.slot === 'string' && parseCode(m.code) && parseSlot(m.slot)) pushPad(ship, { id: m.id.slice(0, 40), code: m.code, slot: m.slot }, false)
  else if (m.op === 'take' && typeof m.id === 'string') takePad(ship, m.id, false)
  else if (m.op === 'put' && typeof m.slot === 'string' && parseSlot(m.slot)) fillSlot(ship, m.slot.toUpperCase(), now, false)
}

/** Entnommene Container (Schiff:Code → Zeitpunkt). Sie sind nach RESTOCK_MS wieder da, damit die Schiffe nie leer werden. */
export const RESTOCK_MS = 4 * 60 * 1000
const taken = new Map<string, number>()
let version = 0
export const portVersion = (): number => version
export const isTaken = (ship: FrachterId, code: string, now = Date.now()): boolean => {
  const t = taken.get(`${ship}:${code}`)
  return t !== undefined && now - t < RESTOCK_MS
}
export function takeContainer(ship: Ship['id'], code: string, now = Date.now()): void { taken.set(`${ship}:${code}`, now); version++ }
export function resetPort(): void { taken.clear(); slotTaken.clear(); pads.clear(); version++ }

/** Auftrag: ein bestimmter Container von einem bestimmten Schiff */
export interface Order { ship: Ship['id']; code: string; /** Ziel-Stellplatz im Hof, z. B. H-B3 */ slot: string }
export function newOrder(ship: Ship['id'], rand: () => number = Math.random, now = Date.now()): Order {
  const free = ALL_CODES.filter((c) => !isTaken(ship, c, now))
  const pool = free.length ? free : ALL_CODES
  const slots = SLOT_CODES.filter((c) => !isSlotBusy(ship, c, now)), sp = slots.length ? slots : SLOT_CODES
  const code = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]
  return { ship, code, slot: sp[Math.min(sp.length - 1, Math.floor(rand() * sp.length))] }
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

/* ---------- Begehbare Schiffe ---------- */
/** Begehbares Deck (Schiffskoordinaten: lx quer, lz längs, +lz = Bug); am Bug (ab lz 54) wird das Schiff spitz und ist gesperrt. */
export const DECK = { hx: 17.4, z0: -SHIP.len / 2 + 0.6, z1: 54, top: SHIP.hull + 0.05 }
/** Gangway: Rampe vom Kai (Höhe 0) zum Deck, je Schiff bei lz = GANGWAY.lz */
export const GANGWAY = { lz: -40, hw: 1.6, x0: SEA.x0 - 15, x1: SHIP_X - DECK.hx + 0.6 }
export const gangwayY = (x: number): number => 0.05 + Math.max(0, Math.min(1, (x - GANGWAY.x0) / (GANGWAY.x1 - GANGWAY.x0))) * (DECK.top - 0.05)
/** Brücke (Aufbau am Heck, Schiffskoordinaten) */
export const BRIDGE = { hx: 14, z0: -SHIP.len / 2 + 5, z1: -SHIP.len / 2 + 23 }
/** Lagerhalle je Schiff (Weltrechteck): zwischen Stadtrand und Rennstrecke (x = 785…815), damit die Strecke frei bleibt */
export const warehouseOf = (ship: Ship): { x0: number; x1: number; z0: number; z1: number } => ({ x0: 738, x1: 766, z0: ship.z + 90, z1: ship.z + 124 })

/** Containerstapel im Terminal: Mitte, Stapelhöhe (1–4), Farbzahl; `rand` = man kommt zu Fuß heran */
export interface YardStack { x: number; z: number; n: number; seed: number; rand: boolean }
let stackCache: YardStack[] | null = null
/** Containerblöcke: Mitte, Reihen längs (r) und quer (q); je Schiff zwei Paare beiderseits des Kranplatzes */
export const BLOECKE: ReadonlyArray<{ x: number; z: number; r: number; q: number }> = SHIPS.flatMap((s) => [-43, 43].flatMap((dz) => [{ x: 748, z: s.z + dz, r: 5, q: 6 }, { x: 771.5, z: s.z + dz, r: 5, q: 6 }]))
export function yardStacks(): YardStack[] {
  if (stackCache) return stackCache
  const out: YardStack[] = []
  // Blöcke wie im echten Terminal: dicht an dicht unter den gelben Portalkränen, dazwischen Fahrgassen
  for (const b of BLOECKE) for (let r = 0; r < b.r; r++) for (let q = 0; q < b.q; q++) {
    const s = Math.abs(Math.sin((r + 1) * 12.9 + (q + 1) * 78.2 + b.z) * 43758.5) % 1; if (s < 0.06) continue
    out.push({ x: b.x + (q - (b.q - 1) / 2) * 3.05, z: b.z + (r - (b.r - 1) / 2) * 12.6, n: 1 + Math.floor(s * 3.99), seed: Math.floor(s * 997), rand: q === 0 || q === b.q - 1 })
  }
  return (stackCache = out)
}
/** Feste Teile auf dem Kai: Containerstapel, Kranbeine, Kranpulte (Weltrechtecke mit Höhe) */
interface QuaySolid { x0: number; x1: number; z0: number; z1: number; h: number; crane?: Ship['id'] }
let solidCache: Map<number, QuaySolid[]> | null = null
const LEER: QuaySolid[] = []
/** feste Teile in der Nähe von z (in Streifen von 24 m sortiert) */
function quaySolids(z: number): QuaySolid[] {
  if (solidCache) return solidCache.get(Math.floor(z / 24)) ?? LEER
  const l: QuaySolid[] = yardStacks().map((q) => ({ x0: q.x - CT.wid / 2, x1: q.x + CT.wid / 2, z0: q.z - CT.len / 2, z1: q.z + CT.len / 2, h: q.n * CT.hei }))
  const bx = SEA.x0 - 7
  for (const s of SHIPS) {
    for (const dz of [-13, 13]) for (const dx of [-3, 3]) l.push({ x0: bx + dx - 0.7, x1: bx + dx + 0.7, z0: s.z + dz - 0.7, z1: s.z + dz + 0.7, h: 36, crane: s.id })
    const d = deskOf(s); l.push({ x0: d.x - 2.1, x1: d.x + 2.1, z0: d.z - 0.9, z1: d.z + 0.6, h: 2 })
  }
  l.push(...HAFEN_FEST); solidCache = new Map(); for (const q of l) for (let k = Math.floor((q.z0 - 4) / 24); k <= Math.floor((q.z1 + 4) / 24); k++) { const a = solidCache.get(k); if (a) a.push(q); else solidCache.set(k, [q]) }
  return quaySolids(z)
}
/** Fährt ein Kran gerade (Minispiel), stehen seine Beine woanders und zählen nicht als Hindernis */
/** fahrende Lkw und Stapler (portBots.ts trägt sich hier ein) */
let botPush: (x: number, z: number, r: number) => Push | null = () => null
export const setBotPush = (f: typeof botPush): void => { botPush = f }
let craneMoving: (ship: Ship['id']) => boolean = () => false
export const setCraneMoving = (f: (ship: Ship['id']) => boolean): void => { craneMoving = f }

/** Oberkante des Schiffs-Decks bzw. der Gangway, auf der man steht (Füße höchstens ~1,2 m darunter); sonst −Infinity. */
export function portTop(x: number, z: number, y: number): number {
  if (x < GANGWAY.x0 - 1) return -Infinity
  for (const s of FRACHTER) {
    if (!s.da || Math.abs(x - s.x) > 100 || Math.abs(z - s.z) > 100) continue
    const { lx, lz } = anBordVon(s, x, z)
    if (Math.abs(lz) > SHIP.len / 2) continue
    if (Math.abs(lx) <= DECK.hx && lz >= DECK.z0 && lz <= DECK.z1 && y >= DECK.top - 1.2) return DECK.top
    if (s.fest && x >= GANGWAY.x0 && x <= GANGWAY.x1 + 0.5 && Math.abs(lz - GANGWAY.lz) <= GANGWAY.hw) { const h = gangwayY(x); if (y >= h - 1.2) return h }
  }
  return -Infinity
}

type Push = { nx: number; nz: number; depth: number }
function boxPush(x: number, z: number, x0: number, x1: number, z0: number, z1: number, r: number): Push | null {
  const d = [x - (x0 - r), x1 + r - x, z - (z0 - r), z1 + r - z]
  if (d.some((v) => v <= 0)) return null
  let k = 0; for (let q = 1; q < 4; q++) if (d[q] < d[k]) k = q
  return k === 0 ? { nx: -1, nz: 0, depth: d[0] } : k === 1 ? { nx: 1, nz: 0, depth: d[1] } : k === 2 ? { nx: 0, nz: -1, depth: d[2] } : { nx: 0, nz: 1, depth: d[3] }
}
/** Boote auf dem Meer: der Schiffsrumpf ist fest */
export function hullPush(x: number, z: number, r = 2.4): Push | null {
  for (const s of FRACHTER) { if (!s.da || Math.abs(x - s.x) > 110 || Math.abs(z - s.z) > 110) continue; const { lx, lz } = anBordVon(s, x, z), p = boxPush(lx, lz, -SHIP.wid / 2, SHIP.wid / 2, -SHIP.len / 2 - 4, SHIP.len / 2, r); if (p) return nachWelt(s, p) }
  return null
}
/** Container, die der Spieler gerade nicht sieht (vom Kran gehalten), sind nicht fest – Funktion wird von crane.ts gesetzt. */
let hiddenCt: (ship: FrachterId, code: string) => boolean = () => false
export const setHiddenContainers = (f: (ship: FrachterId, code: string) => boolean): void => { hiddenCt = f }

/** Rückschub: Schiffsrumpf (von unten/aus dem Wasser), Reling, Brücke, Container, Lagerhallen. y ≤ −90: Auto (nur die Lagerhalle). */
export function portPush(x: number, z: number, y: number, r = 0.6): Push | null {
  const car = y <= -90
  if ((car || y < 2.5) && x > PORT.x0 && x < SEA.x0) { const p = botPush(x, z, r); if (p) return p }
  for (const s of SHIPS) {
    const w = warehouseOf(s)
    if (x > w.x0 - 3 && x < w.x1 + 3 && z > w.z0 - 3 && z < w.z1 + 3 && (car || y < 9)) { const p = boxPush(x, z, w.x0, w.x1, w.z0, w.z1, r); if (p) return p }
  }
  if (x > PORT.x0 && x < PORT.x1 + 1 && Math.abs(z) < SEA.z1) for (const q of quaySolids(z)) {
    if (x < q.x0 - 3 || x > q.x1 + 3 || z < q.z0 - 3 || z > q.z1 + 3 || (!car && y > q.h - 0.4) || (q.crane && craneMoving(q.crane))) continue
    const p = boxPush(x, z, q.x0, q.x1, q.z0, q.z1, Math.min(r, 0.3)); if (p) return p
  }
  if (x > PORT.x1 - 14 && x < PORT.x1 + 1) for (const q of kaiStapel()) if (car || y < q.h - 0.4) { const p = boxPush(x, z, q.x - CT.wid / 2, q.x + CT.wid / 2, q.z - CT.len / 2, q.z + CT.len / 2, Math.min(r, 0.3)); if (p) return p }
  if (car || x < SHIP_X - 25) return null
  for (const s of FRACHTER) {
    if (!s.da || Math.abs(x - s.x) > 110 || Math.abs(z - s.z) > 110) continue
    const { lx, lz } = anBordVon(s, x, z)
    if (Math.abs(lz) > SHIP.len / 2 + 8) continue
    if (y < SHIP.hull - 1.2) {
      // Rumpf: von außen nicht hindurchschwimmen
      const p = boxPush(lx, lz, -SHIP.wid / 2, SHIP.wid / 2, -SHIP.len / 2, SHIP.len / 2, r)
      if (p) return nachWelt(s, p)
      continue
    }
    if (y > SHIP.hull + 8) continue
    // Brücke
    const b = boxPush(lx, lz, -BRIDGE.hx, BRIDGE.hx, BRIDGE.z0, BRIDGE.z1, r)
    if (b) return nachWelt(s, b)
    // Container (nur die noch vorhandenen)
    const pL = CT.len + CT.gapL, pW = CT.wid + CT.gapW
    if (y < SHIP.hull + CT.hei - 0.4) {
      const row = Math.round(lz / pL + (ROWS.length - 1) / 2), col = Math.round(lx / pW + (COLS.length - 1) / 2)
      for (let rr = row - 1; rr <= row + 1; rr++) for (let cc = col - 1; cc <= col + 1; cc++) {
        if (rr < 0 || rr >= ROWS.length || cc < 0 || cc >= COLS.length) continue
        const code = codeOf(rr, cc)
        if (isTaken(s.id, code) || hiddenCt(s.id, code)) continue
        const cx = (cc - (COLS.length - 1) / 2) * pW, cz = (rr - (ROWS.length - 1) / 2) * pL
        const p = boxPush(lx, lz, cx - CT.wid / 2, cx + CT.wid / 2, cz - CT.len / 2, cz + CT.len / 2, r)
        if (p) return nachWelt(s, p)
      }
    }
    // Reling: nicht vom Deck fallen (an der Gangway offen)
    const inLane = s.fest && Math.abs(lz - GANGWAY.lz) < GANGWAY.hw + 0.6
    if (Math.abs(lz) <= SHIP.len / 2 && Math.abs(lx) < SHIP.wid / 2 + 3) {
      const cx = Math.max(-DECK.hx + 0.2, Math.min(DECK.hx - 0.2, lx)), cz = Math.max(DECK.z0 + 0.2, Math.min(DECK.z1 - 0.2, lz))
      const dx = cx - lx, dz = cz - lz, d = Math.hypot(dx, dz)
      if (d > 0.0001 && !(inLane && lx < 0 && dz === 0)) return nachWelt(s, { nx: dx / d, nz: dz / d, depth: d + 0.2 })
    }
  }
  return null
}
