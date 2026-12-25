import { GUN_ORDER, type GunKind } from './guns'

/** Wie viele Schusswaffen man gleichzeitig tragen kann. Der Rest liegt unter dem eigenen Bett (oder im Schließfach beim Waffenladen). */
export const MAX_GUNS = 3
export interface Carry { /** am Körper */ on: GunKind[]; /** schon einmal einsortiert */ known: GunKind[] }
const KEY = 'vt-carry-'
const list = (x: unknown): GunKind[] => (Array.isArray(x) ? GUN_ORDER.filter((k) => x.includes(k)) : [])
export const loadCarry = (user: string): Carry => { try { const j = JSON.parse(localStorage.getItem(KEY + user) ?? '{}') as Record<string, unknown>, known = list(j.known); return { on: list(j.on).filter((k) => known.includes(k)).slice(0, MAX_GUNS), known } } catch { return { on: [], known: [] } } }
export const saveCarry = (user: string, c: Carry): void => { try { localStorage.setItem(KEY + user, JSON.stringify(c)) } catch { /* egal */ } }
/** Neue Waffen einsortieren: tragen, solange Platz ist (stärkste zuerst), sonst unters Bett. Nicht mehr Vorhandenes fällt weg. */
export function syncCarry(c: Carry, owned: (k: GunKind) => boolean): Carry {
  const have = GUN_ORDER.filter(owned), on = c.on.filter((k) => have.includes(k))
  for (const k of [...have].reverse()) if (!c.known.includes(k) && on.length < MAX_GUNS) on.push(k)
  return { on: GUN_ORDER.filter((k) => on.includes(k)), known: have }
}
/** Verstecken oder nehmen; null, wenn man schon genug trägt */
export function toggleCarry(c: Carry, k: GunKind): Carry | null {
  if (c.on.includes(k)) return { ...c, on: c.on.filter((q) => q !== k) }
  return c.on.length >= MAX_GUNS || !c.known.includes(k) ? null : { ...c, on: GUN_ORDER.filter((q) => q === k || c.on.includes(q)) }
}
