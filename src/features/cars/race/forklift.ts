import { SEA } from './lake'
import { PORT, SHIPS, SLOT_CODES, fillSlot, forkliftHome, isSlotBusy, padOf, padQueue, pushPad, slotPos, takePad, warehouseOf, type PadItem, type Ship } from './port'

/**
 * Gabelstapler (Spieler 2, reine Logik ohne three): Die Kamera schaut von oben auf den Hof.
 * W/S fährt vor/zurück, A/D lenkt, Hebe-Taste nimmt den Container vom Übergabeplatz auf bzw. setzt ihn auf den Stellplatz vor der Gabel ab.
 * Der Auftrag nennt den Ziel-Stellplatz (Code am Boden, z. B. H-B3). Falscher Platz → der Container kommt zurück zum Übergabeplatz.
 */
export const FORK = { vMax: 7, vBack: 3, acc: 9, brake: 14, turn: 1.7, reach: 3.2, pick: 3.4, drop: 3.2, camY: 46, radius: 1.5 }

export interface Forklift {
  ship: Ship['id']
  x: number; z: number; h: number; v: number
  carry: PadItem | null
  camX: number; camZ: number
  placed: number; strikes: number
  msg: { text: string; ok: boolean } | null
  rev: number
}
const shipOf = (id: Ship['id']): Ship => SHIPS.find((s) => s.id === id) ?? SHIPS[0]
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))

export function startForklift(shipId: Ship['id']): Forklift {
  const h = forkliftHome(shipOf(shipId))
  return { ship: shipId, x: h.x, z: h.z, h: h.h, v: 0, carry: null, camX: h.x, camZ: h.z, placed: 0, strikes: 0, msg: null, rev: 0 }
}
let active: Forklift | null = null
export const activeForklift = (): Forklift | null => active
export const setActiveForklift = (f: Forklift | null): void => { active = f }

export interface ForkInput { fwd: boolean; back: boolean; left: boolean; right: boolean }
export const forkInput: ForkInput = { fwd: false, back: false, left: false, right: false }

/** Gabelspitze (vorn) */
export const forkTip = (f: Pick<Forklift, 'x' | 'z' | 'h'>, d = 3.2): { x: number; z: number } => ({ x: f.x + Math.sin(f.h) * d, z: f.z + Math.cos(f.h) * d })

const say = (f: Forklift, text: string, ok = false): void => { f.msg = { text, ok }; f.rev++ }

/** Stellplatz vor der Gabel (näher als FORK.drop) oder null */
export function slotAhead(f: Pick<Forklift, 'ship' | 'x' | 'z' | 'h'>): string | null {
  const s = shipOf(f.ship), tip = forkTip(f)
  let best: string | null = null, bd = FORK.drop
  for (const c of SLOT_CODES) { const p = slotPos(s, c)!; const d = Math.hypot(tip.x - p.x, tip.z - p.z); if (d < bd) { bd = d; best = c } }
  return best
}
/** Liegt ein Container auf dem Übergabeplatz in Reichweite der Gabel? */
export function padAhead(f: Pick<Forklift, 'ship' | 'x' | 'z' | 'h'>): PadItem | null {
  const q = padQueue(f.ship); if (!q.length) return null
  const p = padOf(shipOf(f.ship)), tip = forkTip(f)
  return Math.hypot(tip.x - p.x, tip.z - p.z) < FORK.pick ? q[0] : null
}

export function forkPress(f: Forklift, now = Date.now()): void {
  if (!f.carry) {
    const it = padAhead(f)
    if (it) { takePad(f.ship, it.id); f.carry = it; say(f, `Container ${it.code} aufgeladen – bring ihn zum Stellplatz ${it.slot}.`, true) }
    else say(f, padQueue(f.ship).length ? 'Fahr mit der Gabel genau an den Übergabeplatz (gelbe Fläche am Kai).' : 'Auf dem Übergabeplatz liegt noch nichts – der Kranführer muss erst einen Container verladen.')
    return
  }
  const slot = slotAhead(f)
  if (!slot) { say(f, `Fahr mit der Gabel vor einen Stellplatz (Code steht am Boden). Gesucht: ${f.carry.slot}.`); return }
  if (isSlotBusy(f.ship, slot, now)) { say(f, `Platz ${slot} ist noch belegt – der Lkw holt ihn bald ab.`); return }
  const it = f.carry
  if (slot !== it.slot) {
    f.strikes++; f.carry = null; pushPad(f.ship, it)
    say(f, `Falscher Platz (${slot})! Verlangt ist ${it.slot}. Der Container ist zurück am Übergabeplatz.`)
    return
  }
  fillSlot(f.ship, slot, now); f.carry = null; f.placed++
  say(f, `Richtig: ${it.code} steht auf ${slot}! (${f.placed} gebracht)`, true)
}

/** Ein Schritt: Fahren, Lenken, Kollision mit der Lagerhalle, Kamera */
export function stepForklift(f: Forklift, inp: ForkInput, dt: number): void {
  const want = inp.fwd === inp.back ? 0 : inp.fwd ? FORK.vMax : -FORK.vBack
  const a = (want === 0 || Math.sign(want) !== Math.sign(f.v) ? FORK.brake : FORK.acc) * dt
  f.v += clamp(want - f.v, -a, a)
  const steer = ((inp.left ? 1 : 0) - (inp.right ? 1 : 0)) * FORK.turn
  f.h += steer * dt * clamp(f.v / 3, -1, 1)
  let x = f.x + Math.sin(f.h) * f.v * dt, z = f.z + Math.cos(f.h) * f.v * dt
  x = clamp(x, PORT.x0 + 2, SEA.x0 - 2); z = clamp(z, PORT.z0 + 2, PORT.z1 - 2)
  const w = warehouseOf(shipOf(f.ship)), r = FORK.radius
  if (x > w.x0 - r && x < w.x1 + r && z > w.z0 - r && z < w.z1 + r) {
    const d = [x - (w.x0 - r), w.x1 + r - x, z - (w.z0 - r), w.z1 + r - z]; let k = 0
    for (let q = 1; q < 4; q++) if (d[q] < d[k]) k = q
    if (k === 0) x = w.x0 - r; else if (k === 1) x = w.x1 + r; else if (k === 2) z = w.z0 - r; else z = w.z1 + r
    f.v *= 0.3
  }
  f.x = x; f.z = z
  const k = Math.min(1, dt * 4)
  f.camX += (f.x - f.camX) * k; f.camZ += (f.z - f.camZ) * k
}
export function forkliftTick(dt: number): void { if (active) stepForklift(active, forkInput, dt) }
