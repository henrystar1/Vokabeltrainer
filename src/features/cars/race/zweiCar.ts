/** Extras der Jubiläums-Autos „Zweihundert“: Münz-Kompass, Gold-Turbo, Sprung und Münz-Magnet. Reine Logik. */
export const isZwei = (kind: string): boolean => kind === 'zweihundert' || kind === 'zweigold' || kind === 'kristall'
/** Turbo: so lange reicht die volle Ladung (s), so lange lädt sie (s) */
export const TURBO_S = 3.5
export const TURBO_LOAD = 11
export const JUMP_CD = 3
export const JUMP_V = 11
/** Reichweite des Münz-Magneten (m) */
export const MAGNET = 9
export interface Zwei { charge: number; on: boolean; jump: number }
export const newZwei = (): Zwei => ({ charge: 1, on: false, jump: 0 })
/** Ladung: leert sich beim Halten, lädt sonst; nach dem Leerlaufen erst wieder ab einem Viertel */
export function stepZwei(z: Zwei, want: boolean, dt: number): Zwei {
  const on = want && (z.on ? z.charge > 0 : z.charge > 0.25)
  return { charge: Math.max(0, Math.min(1, z.charge + (on ? -dt / TURBO_S : dt / TURBO_LOAD))), on, jump: Math.max(0, z.jump - dt) }
}
export interface CoinSpot { x: number; z: number; on: string }
/** Nächste fehlende Münze: erst die auf der Straße, dann die auf Dächern. Das alte Ziel bleibt, bis ein anderes deutlich näher ist (kein Hin und Her). */
export function nextCoin(l: readonly CoinSpot[], got: ReadonlySet<number>, x: number, z: number, old: number): number {
  let best = -1, bd = 1e9
  const cost = (i: number) => Math.hypot(l[i].x - x, l[i].z - z) + (l[i].on === 'dach' ? 1e5 : 0)
  for (let i = 0; i < l.length; i++) if (!got.has(i)) { const d = cost(i); if (d < bd) { bd = d; best = i } }
  if (old >= 0 && old < l.length && !got.has(old) && best >= 0 && cost(old) < bd * 1.6 + 25) return old
  return best
}
