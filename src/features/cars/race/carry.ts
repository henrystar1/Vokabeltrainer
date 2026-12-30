import { GUN_ORDER, type GunKind } from './guns'

/** Wie viele Schusswaffen man gleichzeitig tragen kann. Der Rest liegt unter dem eigenen Bett (oder im Schließfach beim Waffenladen). */
export const MAX_GUNS = 3
/** Ohne Schlagstock am Gürtel ist Platz für eine Waffe mehr */
export const gunRoom = (c: Pick<Carry, 'home'>): number => MAX_GUNS + (c.home ? 1 : 0)
export interface Carry { /** am Körper */ on: GunKind[]; /** schon einmal einsortiert */ known: GunKind[]; /** Schlagstock liegt unter dem Bett */ home?: boolean; /** bei der Festnahme abgenommen: Waffen in der Asservatenkammer */ held?: Held; /** nicht zu Hause: 0 = im eigenen Kofferraum, sonst bis wann es woanders liegt (danach wieder im Versteck) */ weg?: Partial<Record<GunKind | 'baton', number>> }
/** `until`: danach gibt die Polizei die Waffen von selbst zurück */
export interface Held { guns: GunKind[]; baton: boolean; until: number }
export const HOLD_MS = 10 * 60000
const KEY = 'vt-carry-'
const list = (x: unknown): GunKind[] => (Array.isArray(x) ? GUN_ORDER.filter((k) => x.includes(k)) : [])
const liesWeg = (x: unknown): Pick<Carry, 'weg'> => { const o: NonNullable<Carry['weg']> = {}; if (x && typeof x === 'object') for (const k of [...GUN_ORDER, 'baton'] as const) { const v = (x as Record<string, unknown>)[k]; if (typeof v === 'number') o[k] = Math.min(v, Date.now() + HOLD_MS) } return Object.keys(o).length ? { weg: o } : {} }
/** Waffe ist unterwegs (Kofferraum, Tasche am Boden); `bis` null = wieder da */
export function setzWeg(c: Carry, k: GunKind | 'baton', bis: number | null): Carry { const { weg, ...o } = c, w = { ...weg }; if (bis === null) delete w[k]; else w[k] = bis; return { ...o, on: bis === null ? c.on : c.on.filter((q) => q !== k), ...(Object.keys(w).length ? { weg: w } : {}) } }
export const istWeg = (c: Carry, k: GunKind | 'baton'): boolean => c.weg?.[k] !== undefined
export const loadCarry = (user: string): Carry => { try { const j = JSON.parse(localStorage.getItem(KEY + user) ?? '{}') as Record<string, unknown>, known = list(j.known); const q = j.held as Record<string, unknown> | undefined, guns = list(q?.guns).filter((k) => known.includes(k)), held: Held | undefined = q && (guns.length || q.baton === true) ? { guns, baton: q.baton === true, until: Math.min(Number(q.until) || 0, Date.now() + HOLD_MS) } : undefined; return { on: list(j.on).filter((k) => known.includes(k) && !guns.includes(k) && !istWeg(liesWeg(j.weg) as Carry, k)).slice(0, gunRoom({ home: j.home === true })), known, home: j.home === true, ...(held ? { held } : {}), ...liesWeg(j.weg) } } catch { return { on: [], known: [] } } }
export const saveCarry = (user: string, c: Carry): void => { try { localStorage.setItem(KEY + user, JSON.stringify(c)) } catch { /* egal */ } }
/** Neue Waffen einsortieren: tragen, solange Platz ist (stärkste zuerst), sonst unters Bett. Nicht mehr Vorhandenes fällt weg. */
export function syncCarry(c: Carry, owned: (k: GunKind) => boolean): Carry {
  const have = GUN_ORDER.filter(owned), on = c.on.filter((k) => have.includes(k))
  for (const k of [...have].reverse()) if (!c.known.includes(k) && on.length < gunRoom(c)) on.push(k)
  return { ...c, on: GUN_ORDER.filter((k) => on.includes(k)), known: have }
}
/** Verstecken oder nehmen; null, wenn man schon genug trägt */
export function toggleCarry(c: Carry, k: GunKind): Carry | null {
  if (c.held?.guns.includes(k) || istWeg(c, k)) return null
  if (c.on.includes(k)) return { ...c, on: c.on.filter((q) => q !== k) }
  return c.on.length >= gunRoom(c) || !c.known.includes(k) ? null : { ...c, on: GUN_ORDER.filter((q) => q === k || c.on.includes(q)) }
}
/** Schlagstock weglegen oder mitnehmen; null, wenn dafür erst eine Waffe weg muss */
export function toggleBaton(c: Carry): Carry | null { return c.home ? (c.on.length > MAX_GUNS ? null : { ...c, home: false }) : { ...c, home: true } }
/** Festnahme: alles am Körper kommt in die Asservatenkammer (schon Abgenommenes bleibt dort) */
export function seizeGuns(c: Carry, baton: boolean, now: number): Carry {
  const guns = GUN_ORDER.filter((k) => c.on.includes(k) || c.held?.guns.includes(k)), stick = c.held?.baton || (baton && !c.home && !istWeg(c, 'baton'))
  return guns.length || stick ? { ...c, on: [], held: { guns, baton: !!stick, until: now + HOLD_MS } } : c
}
/** Tasche geholt: wieder am Körper, soweit Platz ist */
export function regainGuns(c: Carry): Carry { if (!c.held) return c; const { held, ...o } = c, l = [...held.guns, ...c.on].slice(0, gunRoom(c)); return { ...o, on: GUN_ORDER.filter((k) => l.includes(k)) } }
/** Frist vorbei: die Waffen liegen wieder im Versteck */
export function releaseGuns(c: Carry): Carry { const { held: _held, ...o } = c; return o }
