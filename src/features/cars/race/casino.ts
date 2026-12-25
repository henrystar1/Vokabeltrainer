/** Casino-Raub für 1 bis 4 Spieler: planen beim Hehler, hinein durch die Lüftung (leise) oder die Personaltür (laut), an den Lasern vorbei, Tresorschloss knacken, einpacken und mit dem Hubschrauber zum Hehler fliegen.
 *  Der gemeinsame Stand wächst nur (merge), darum ist die Reihenfolge der Meldungen egal. */
export type PlanId = 'leise' | 'laut'
export const PLANS: Array<{ id: PlanId; icon: string; name: string; text: string }> = [
  { id: 'leise', icon: '🌬️', name: 'Leise durch die Lüftung', text: 'Hinten am Casino ist ein Gitter. Niemand merkt etwas, solange du keinen Laser berührst.' },
  { id: 'laut', icon: '🧨', name: 'Laut durch die Personaltür', text: 'Schnell durch den Spielsaal und die Tür sprengen. Dafür ist die Polizei sofort unterwegs.' },
]
export interface CasinoJob { id: string; crew: string[]; plan: PlanId; at: number; /** Personaltür gesprengt */ door: boolean; /** geknackte Stifte am Tresor */ hack: number; alarm: boolean; /** eingepackte Stücke (Bits) */ taken: number }
export const HACKS = 4
/** So viele Stücke kann einer tragen; ein Raub gilt höchstens so lange (ms) */
export const CARRY = 7
export const JOB_MS = 15 * 60000
export const newCasino = (me: string, crew: string[], plan: PlanId, now: number): CasinoJob => ({ id: `${me}-${now}`, crew: [me, ...crew.filter((c) => c !== me)].slice(0, 4), plan, at: now, door: false, hack: 0, alarm: false, taken: 0 })
export function mergeCasino(a: CasinoJob, b: CasinoJob): CasinoJob {
  if (a.id !== b.id) return a
  return { ...a, door: a.door || b.door, hack: Math.max(a.hack, b.hack), alarm: a.alarm || b.alarm, taken: a.taken | b.taken }
}
export const vaultOpen = (j: CasinoJob): boolean => j.hack >= HACKS
/** Empfangene Meldung prüfen */
export function readCasino(p: Record<string, unknown>, now: number): CasinoJob | null {
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  if (typeof p.id !== 'string' || p.id.length > 80 || !Array.isArray(p.crew) || (p.plan !== 'leise' && p.plan !== 'laut') || !num(p.at) || Math.abs(now - p.at) > JOB_MS + 60000) return null
  const crew = p.crew.filter((c): c is string => typeof c === 'string' && c.length < 80).slice(0, 4)
  if (!crew.length) return null
  return { id: p.id, crew, plan: p.plan, at: p.at, door: p.door === true, hack: num(p.hack) ? Math.max(0, Math.min(HACKS, Math.floor(p.hack))) : 0, alarm: p.alarm === true, taken: num(p.taken) ? p.taken & 0xffff : 0 }
}

/** Grundriss hinter dem Spielsaal, kanonisch (u quer, v Tiefe; W = 28, D = 20) */
export const CS = {
  W: 28, D: 20, H: 8.5, /** Trennwand zum Spielsaal */ v0: 3, v1: 3.6, /** Personaltür */ door: [-25, -22] as const,
  /** Lasergang bis zur Rückwand */ hall: { u0: -27.4, u1: 8, v0: 3.6, v1: 9.8 }, /** Tresorraum */ vault: { u0: 8.6, u1: 27.4, v0: 3.6, v1: 19.4 }, /** Tresortür in der Wand bei u = 8 */ gate: [4.9, 8.5] as const,
  /** Gitter an der Rückseite, Ausstieg im Gang */ vent: { u: -25, out: 21.4, inn: 7.6 },
  /** Schloss neben der Tresortür */ lock: { u: 6.6, v: 6.7 },
}
/** Lasersperren: `an`/`aus` blinkt, `lauf` wandert als Vorhang hin und her */
export const LASERS: Array<{ u: number; k: 'blink' | 'lauf' }> = [{ u: -18.5, k: 'blink' }, { u: -14, k: 'lauf' }, { u: -9.5, k: 'blink' }, { u: -5, k: 'lauf' }, { u: -0.5, k: 'blink' }, { u: 3.2, k: 'lauf' }]
/** Gesperrter Bereich [v0, v1] der Sperre i zur Uhrzeit t (ms), null = frei; für alle Mitspieler gleich */
export function laserSpan(i: number, t: number): [number, number] | null {
  const q = LASERS[i], { v0, v1 } = CS.hall
  if (q.k === 'blink') return (t / 1000 + i * 0.83) % 2.6 < 1.45 ? [v0, v1] : null
  const L = (v1 - v0) * 0.46, k = (Math.sin(t / 1000 * 1.25 + i * 1.7) + 1) / 2, a = v0 + (v1 - v0 - L) * k
  return [a, a + L]
}
/** Berührt jemand auf dem Weg von (u0, v0) nach (u1, v1) einen Laser? Nummer oder −1 */
export function laserHit(u0: number, u1: number, v: number, t: number, r = 0.22): number {
  const a = Math.min(u0, u1) - r, b = Math.max(u0, u1) + r
  return LASERS.findIndex((q, i) => { if (q.u < a || q.u > b) return false; const s = laserSpan(i, t); return !!s && v > s[0] - r && v < s[1] + r })
}
/** Weg durch die Lüftung (kanonisch u, Höhe, v) */
export const ventWay = (): Array<[number, number, number]> => [[CS.vent.u, 1.1, CS.vent.out], [CS.vent.u, 1.1, 20], [CS.vent.u, 2.9, 19], [CS.vent.u, 2.9, 11], [CS.vent.u, 1.5, 9.6], [CS.vent.u, 0.9, CS.vent.inn]]
export function onWay(p: Array<[number, number, number]>, s: number): [number, number, number] {
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (s <= l) { const k = Math.max(0, s) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] } s -= l }
  return p[p.length - 1]
}
export const wayLen = (p: Array<[number, number, number]>): number => p.slice(1).reduce((l, b, i) => l + Math.hypot(b[0] - p[i][0], b[1] - p[i][1], b[2] - p[i][2]), 0)
