import { SEA } from './lake'
import { CT, COLS, ROWS, SHIP, SHIPS, SHIP_X, ORDERS_TO_WIN, codeOf, grab, isTaken, pushPad, setCraneMoving, setHiddenContainers, startQuest, warehouseOf, type Quest, type Ship } from './port'
import { forkliftTick } from './forklift'

/**
 * Kran-Minispiel (reine Logik, ohne three): Die Kamera schaut von oben über das Schiff.
 * W/S fährt die Laufkatze auf dem Ausleger vor/zurück (Welt-x), A/D fährt den ganzen Kran am Kai entlang (Welt-z), die Hebe-Taste senkt den Greifer,
 * nimmt den Container darunter auf bzw. legt ihn über dem Transporter ab. Der Transporter fährt den Container ins Lager und kommt zurück.
 */
export const CRANE = {
  /** Fahrbereich der Katze (x) und des Krans (z, relativ zur Schiffsmitte) */
  x0: SEA.x0 - 2.2, x1: SHIP_X + 14.5, dz: 70,
  /** Geschwindigkeit (m/s) und Beschleunigung (m/s²) */
  vx: 11, vz: 18, acc: 28,
  /** Höhe des Greifers oben, Absenkgeschwindigkeit */
  top: 16, down: 7,
  /** Transporter: Spur (x), Ladefläche (Oberkante), Tempo */
  truckX: SEA.x0 - 2.2, bed: 1.5, truckV: 16, unloadS: 1.6,
  /** Kamerahöhe über dem Boden */
  camY: 60,
}
export const spreaderStop = { pick: SHIP.hull + 0.1 + CT.hei + 0.3, drop: CRANE.bed + CT.hei + 0.3 }

export interface Truck { z: number; state: 'wait' | 'go' | 'unload' | 'back'; t: number; load: string | null; /** Ziel-Stellplatz der geladenen Fracht */ slot: string | null; delivered: number }
export interface CraneSim {
  ship: Ship['id']; quest: Quest
  /** Katze (Welt-x) und Kran (Welt-z) samt Geschwindigkeit */
  x: number; z: number; vx: number; vz: number
  /** Höhe der Greifer-Mitte (Welt) und Aktion */
  sy: number; action: 'idle' | 'down' | 'up'; mode: 'pick' | 'drop' | null
  /** gehaltener Container (Code) */
  carry: string | null
  /** weich folgende Kamera */
  camX: number; camZ: number
  msg: { text: string; ok: boolean } | null
  /** zählt bei jeder sichtbaren Änderung (HUD) */
  rev: number
}
const shipOf = (id: Ship['id']): Ship => SHIPS.find((s) => s.id === id) ?? SHIPS[0]
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))

const trucks = new Map<Ship['id'], Truck>()
export const truckOf = (id: Ship['id']): Truck => {
  let t = trucks.get(id)
  if (!t) { t = { z: shipOf(id).z, state: 'wait', t: 0, load: null, slot: null, delivered: 0 }; trucks.set(id, t) }
  return t
}
export const resetTrucks = (): void => { trucks.clear() }
export const truckHome = (id: Ship['id']): number => shipOf(id).z
/** Ziel des Transporters: vor der Lagerhalle */
export const truckDest = (id: Ship['id']): number => { const w = warehouseOf(shipOf(id)); return (w.z0 + w.z1) / 2 }
/** Wie viele Container im Lager liegen (je Schiff) */
export const stored = (id: Ship['id']): number => truckOf(id).delivered

let active: CraneSim | null = null
export const activeCrane = (): CraneSim | null => active
setCraneMoving((ship) => active !== null && active.ship === ship)
setHiddenContainers((ship, code) => active !== null && active.ship === ship && active.carry === code)

export function startCrane(shipId: Ship['id'], rand: () => number = Math.random, now = Date.now()): CraneSim {
  const s = shipOf(shipId)
  const c: CraneSim = { ship: shipId, quest: startQuest(shipId, rand, now), x: SHIP_X, z: s.z, vx: 0, vz: 0, sy: CRANE.top, action: 'idle', mode: null, carry: null, camX: SHIP_X, camZ: s.z, msg: null, rev: 0 }
  return c
}
export const setActiveCrane = (c: CraneSim | null): void => { active = c }
export const restartCrane = (c: CraneSim): void => { Object.assign(c, startCrane(c.ship), { camX: c.camX, camZ: c.camZ }); c.rev++ }

export interface CraneInput { fwd: boolean; back: boolean; left: boolean; right: boolean }
export const craneInput: CraneInput = { fwd: false, back: false, left: false, right: false }

/** Container unter dem Greifer (Katze x / Kran z) oder null */
export function containerUnder(c: Pick<CraneSim, 'ship' | 'x' | 'z'>, now = Date.now()): string | null {
  const s = shipOf(c.ship), pL = CT.len + CT.gapL, pW = CT.wid + CT.gapW
  const col = Math.round((c.x - SHIP_X) / pW + (COLS.length - 1) / 2), row = Math.round((c.z - s.z) / pL + (ROWS.length - 1) / 2)
  if (row < 0 || row >= ROWS.length || col < 0 || col >= COLS.length) return null
  const cx = SHIP_X + (col - (COLS.length - 1) / 2) * pW, cz = s.z + (row - (ROWS.length - 1) / 2) * pL
  if (Math.abs(c.x - cx) > CT.wid / 2 + 0.2 || Math.abs(c.z - cz) > CT.len / 2 - 1) return null
  const code = codeOf(row, col)
  return isTaken(c.ship, code, now) ? null : code
}
/** Greifer steht über dem wartenden Transporter */
export function overTruck(c: Pick<CraneSim, 'ship' | 'x' | 'z'>): boolean {
  const t = truckOf(c.ship)
  return t.state === 'wait' && Math.abs(c.x - CRANE.truckX) < 1.6 && Math.abs(c.z - t.z) < 3.6
}

const say = (c: CraneSim, text: string, ok = false): void => { c.msg = { text, ok }; c.rev++ }

/** Hebe-Taste: Greifer senken (aufnehmen bzw. ablegen) */
export function liftPress(c: CraneSim, now = Date.now()): void {
  if (c.action !== 'idle' || c.quest.state !== 'run') return
  if (c.carry) {
    const t = truckOf(c.ship)
    if (overTruck(c)) { c.action = 'down'; c.mode = 'drop'; c.rev++ }
    else say(c, t.state === 'wait' ? 'Fahr mit dem Container genau über den Transporter am Kai (W/S, A/D).' : 'Der Transporter ist noch unterwegs – gleich ist er zurück.')
    return
  }
  if (containerUnder(c, now)) { c.action = 'down'; c.mode = 'pick'; c.rev++ } else say(c, 'Hier ist kein Container – fahr genau über einen.')
}

/** Ein Schritt: Katze/Kran beschleunigen, Greifer senken/heben, Kamera folgen, Transporter fahren. */
export function stepCrane(c: CraneSim, inp: CraneInput, dt: number, now = Date.now()): void {
  const s = shipOf(c.ship), locked = c.action !== 'idle' || c.sy < CRANE.top - 0.05 || c.quest.state !== 'run'
  const tx = locked ? 0 : ((inp.fwd ? 1 : 0) - (inp.back ? 1 : 0)) * CRANE.vx, tz = locked ? 0 : ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * CRANE.vz
  const ax = CRANE.acc * dt
  c.vx += clamp(tx - c.vx, -ax, ax); c.vz += clamp(tz - c.vz, -ax * 1.5, ax * 1.5)
  c.x = clamp(c.x + c.vx * dt, CRANE.x0, CRANE.x1); c.z = clamp(c.z + c.vz * dt, s.z - CRANE.dz, s.z + CRANE.dz)
  if ((c.x <= CRANE.x0 && c.vx < 0) || (c.x >= CRANE.x1 && c.vx > 0)) c.vx = 0
  if ((c.z <= s.z - CRANE.dz && c.vz < 0) || (c.z >= s.z + CRANE.dz && c.vz > 0)) c.vz = 0
  if (c.action === 'down') {
    const stop = c.mode === 'drop' ? spreaderStop.drop : spreaderStop.pick
    c.sy = Math.max(stop, c.sy - CRANE.down * dt)
    if (c.sy <= stop) { arrive(c, now); if (c.action === 'down') c.action = 'up' }
  } else if (c.action === 'up') {
    c.sy = Math.min(CRANE.top, c.sy + CRANE.down * dt)
    if (c.sy >= CRANE.top) { c.action = 'idle'; c.mode = null; c.rev++ }
  }
  const k = Math.min(1, dt * 4)
  c.camX += (c.x - c.camX) * k; c.camZ += (c.z - c.camZ) * k
}

/** Greifer ist unten angekommen: Container aufnehmen oder auf den Transporter legen (dort wird der Auftrag geprüft). */
function arrive(c: CraneSim, now: number): void {
  if (c.mode === 'pick') {
    const code = containerUnder(c, now)
    if (!code) { say(c, 'Der Container ist weg.'); return }
    c.carry = code; say(c, `Container ${code} hängt am Kran – jetzt zum Transporter fahren.`, true)
    return
  }
  const code = c.carry
  if (!code) return
  c.carry = null
  const slot = c.quest.order.slot
  const res = grab(c.quest, code, Math.random, now)
  if (res.result === 'wrong') {
    c.quest = res.quest
    say(c, res.quest.state === 'lost' ? `Falscher Container (${code})! Zu viele Fehlgriffe – der Auftrag ist gescheitert.` : `Falscher Container (${code}) – verlangt ist ${c.quest.order.code}. Der Container wird zurückgestellt.`)
    return
  }
  if (res.result !== 'ok') { say(c, 'Der Container ist nicht mehr da.'); return }
  c.quest = res.quest
  const t = truckOf(c.ship); t.load = code; t.slot = slot; t.state = 'go'; t.t = 0
  say(c, c.quest.state === 'won' ? `Quest abgeschlossen! Alle ${ORDERS_TO_WIN} Container sind richtig verladen.` : `Richtig: ${code} verladen (Ziel ${slot})! Noch ${ORDERS_TO_WIN - c.quest.done} Auftrag/Aufträge.`, true)
}

/** Transporter fahren (läuft immer, auch wenn niemand am Kran steht) */
export function stepTrucks(dt: number): void {
  for (const [id, t] of trucks) {
    const home = truckHome(id), dest = truckDest(id)
    if (t.state === 'go') { t.z = Math.min(dest, t.z + CRANE.truckV * dt); if (t.z >= dest) { t.state = 'unload'; t.t = 0 } }
    else if (t.state === 'unload') { t.t += dt; if (t.t >= CRANE.unloadS) { if (t.load && t.slot) pushPad(id, { id: `${Date.now().toString(36)}-${t.load}`, code: t.load, slot: t.slot }); t.load = null; t.slot = null; t.delivered++; t.state = 'back' } }
    else if (t.state === 'back') { t.z = Math.max(home, t.z - CRANE.truckV * dt); if (t.z <= home) { t.state = 'wait'; t.z = home } }
  }
}
/** Pro Bild aus dem Renderer aufgerufen */
export function craneTick(dt: number, now = Date.now()): void {
  const d = Math.min(0.1, Math.max(0, dt))
  if (active) stepCrane(active, craneInput, d, now)
  stepTrucks(d)
  forkliftTick(d)
}
