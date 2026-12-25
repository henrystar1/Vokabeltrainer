/** Casino-Raub für 1 bis 4 Spieler: planen beim Hehler, hinein durch die Lüftung (leise) oder die Personaltür (laut), vorbei an Wachen und Lasern, dem Sicherheitschef die Schlüsselkarte abnehmen, Tresorschloss knacken,
 *  das Zeitschloss abwarten, einpacken, auf dem Hof den Hubschrauber abwarten und zum Hehler fliegen.
 *  Der gemeinsame Stand wächst nur (merge), darum ist die Reihenfolge der Meldungen egal. */
export type PlanId = 'leise' | 'laut'
export const PLANS: Array<{ id: PlanId; icon: string; name: string; text: string }> = [
  { id: 'leise', icon: '🌬️', name: 'Leise durch die Lüftung', text: 'Hinten am Casino ist ein Gitter. Meide die Laser und schalte die Wachen schnell aus, dann bleibt es still.' },
  { id: 'laut', icon: '🧨', name: 'Laut durch die Personaltür', text: 'An den Wachen im Spielsaal vorbei und die Tür sprengen. Dafür ist die Polizei sofort da.' },
]
export interface CasinoJob { id: string; crew: string[]; plan: PlanId; at: number; /** Personaltür gesprengt */ door: boolean; /** geknackte Stifte am Tresor */ hack: number; alarm: boolean; /** eingepackte Stücke (Bits) */ taken: number; /** ausgeschaltete Wachen (Bits) */ guards: number; /** Schlüsselkarte des Sicherheitschefs */ card: boolean; /** Uhrzeit, zu der das Zeitschloss aufgeht (0 = läuft noch nicht) */ open: number; /** Uhrzeit, zu der der Hubschrauber landet (0 = nicht gerufen) */ heli: number; /** wer ihn gerufen hat */ heliBy: string }
export const HACKS = 4
/** So viele Stücke kann einer tragen; ein Raub gilt höchstens so lange (ms) */
export const CARRY = 7
export const JOB_MS = 15 * 60000
/** Zeitschloss nach dem letzten Stift und Anflug des Hubschraubers (ms) */
export const TIMELOCK_MS = 25000
export const HELI_MS = 30000
/** Nach dem Alarm sprengt die Polizei die Personaltür (ms) */
export const COPS_DOOR_MS = 25000
export const newCasino = (me: string, crew: string[], plan: PlanId, now: number): CasinoJob => ({ id: `${me}-${now}`, crew: [me, ...crew.filter((c) => c !== me)].slice(0, 4), plan, at: now, door: false, hack: 0, alarm: false, taken: 0, guards: 0, card: false, open: 0, heli: 0, heliBy: '' })
export function mergeCasino(a: CasinoJob, b: CasinoJob): CasinoJob {
  if (a.id !== b.id) return a
  const first = (x: number, y: number) => (x && y ? Math.min(x, y) : x || y), heli = first(a.heli, b.heli)
  return { ...a, door: a.door || b.door, hack: Math.max(a.hack, b.hack), alarm: a.alarm || b.alarm, taken: a.taken | b.taken, guards: a.guards | b.guards, card: a.card || b.card, open: first(a.open, b.open), heli, heliBy: a.heli === b.heli ? (a.heliBy < b.heliBy ? a.heliBy : b.heliBy) : heli === a.heli ? a.heliBy : b.heliBy }
}
export const vaultOpen = (j: CasinoJob, now = Date.now()): boolean => j.hack >= HACKS && j.open > 0 && now >= j.open
/** Empfangene Meldung prüfen */
export function readCasino(p: Record<string, unknown>, now: number): CasinoJob | null {
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  if (typeof p.id !== 'string' || p.id.length > 80 || !Array.isArray(p.crew) || (p.plan !== 'leise' && p.plan !== 'laut') || !num(p.at) || Math.abs(now - p.at) > JOB_MS + 60000) return null
  const time = (v: unknown): number => (num(v) && v > 0 && Math.abs(v - now) < JOB_MS + 60000 ? v : 0)
  const crew = p.crew.filter((c): c is string => typeof c === 'string' && c.length < 80).slice(0, 4)
  if (!crew.length) return null
  return { id: p.id, crew, plan: p.plan, at: p.at, door: p.door === true, hack: num(p.hack) ? Math.max(0, Math.min(HACKS, Math.floor(p.hack))) : 0, alarm: p.alarm === true, taken: num(p.taken) ? p.taken & 0xffff : 0, guards: num(p.guards) ? p.guards & 0xfff : 0, card: p.card === true, open: time(p.open), heli: time(p.heli), heliBy: typeof p.heliBy === 'string' ? p.heliBy.slice(0, 80) : '' }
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

// ── Räume, Wände und Wachen ──
export type Zone = 'saal' | 'gang' | 'tresor' | 'hof' | ''
/** In welchem Bereich steht jemand (kanonisch u, v)? */
export function zoneOf(u: number, v: number): Zone {
  if (Math.abs(u) > CS.W + 1) return Math.abs(u) < 46 && v > CS.D && v < 62 ? 'hof' : ''
  if (v > CS.D) return v < 62 ? 'hof' : ''
  if (v < -CS.D) return ''
  if (v < CS.v0 + 0.3) return 'saal'
  if (u < CS.vault.u0 - 0.3) return v < CS.hall.v1 + 0.3 ? 'gang' : ''
  return 'tresor'
}
/** Trennt eine Innenwand die beiden Punkte? (Kugeln und Blicke gehen nur durch Personaltür und Tresortür) */
export function innerWall(u0: number, v0: number, u1: number, v1: number): boolean {
  const cross = (a: number, b: number, w: number) => (a - w) * (b - w) < 0, at = (a0: number, a1: number, b0: number, b1: number, w: number) => a0 + ((a1 - a0) * (w - b0)) / (b1 - b0)
  if (cross(v0, v1, CS.v0 + 0.3)) { const u = at(u0, u1, v0, v1, CS.v0 + 0.3); if (u < CS.door[0] || u > CS.door[1]) return true }
  if (cross(u0, u1, CS.hall.u1 + 0.3)) { const v = at(v0, v1, u0, u1, CS.hall.u1 + 0.3); if (v > CS.v0 && (v < CS.gate[0] || v > CS.gate[1])) return true }
  if (cross(v0, v1, CS.hall.v1 + 0.25)) { const u = at(u0, u1, v0, v1, CS.hall.v1 + 0.25); if (u < CS.hall.u1) return true }
  return false
}
export interface GuardSpot { u: number; v: number; /** Blickrichtung (Weltwinkel: 0 = +z) */ h: number; zone: Zone; /** 0 von Anfang an, 1 Verstärkung am Zeitschloss, 2 auf dem Hof */ wave: 0 | 1 | 2; chief?: boolean; hp: number }
/** Sicherheitsleute: zwei im Saal, zwei zwischen den Lasern, der Chef vor dem Tresor; später Verstärkung im Gang und auf dem Hof */
export const GUARDS: readonly GuardSpot[] = [
  { u: -19.4, v: 1.2, h: Math.PI, zone: 'saal', wave: 0, hp: 12 }, { u: -12.4, v: 1.2, h: Math.PI, zone: 'saal', wave: 0, hp: 12 },
  { u: -11.8, v: 8.6, h: -Math.PI / 2, zone: 'gang', wave: 0, hp: 12 }, { u: -2.8, v: 5, h: -Math.PI / 2, zone: 'gang', wave: 0, hp: 12 },
  { u: 5.4, v: 6.6, h: -Math.PI / 2, zone: 'gang', wave: 0, chief: true, hp: 24 },
  { u: -23.4, v: 6.2, h: Math.PI / 2, zone: 'gang', wave: 1, hp: 12 }, { u: -24.6, v: 7.6, h: Math.PI / 2, zone: 'gang', wave: 1, hp: 12 },
  { u: -8, v: 34, h: Math.PI / 2, zone: 'hof', wave: 2, hp: 12 }, { u: 26, v: 25, h: 0, zone: 'hof', wave: 2, hp: 12 }, { u: 30, v: 50, h: Math.PI, zone: 'hof', wave: 2, hp: 12 },
]
export const CHIEF = GUARDS.findIndex((g) => g.chief)
export const guardOut = (j: CasinoJob, i: number): boolean => !!(j.guards & (1 << i))
export const guardOn = (j: CasinoJob, i: number): boolean => { const w = GUARDS[i].wave; return !guardOut(j, i) && (w === 0 || (w === 1 ? j.open > 0 : j.heli > 0)) }
/** Sichtweite der Wachen (m): kürzer als ihr Abstand im Gang, damit man eine nach der anderen von hinten ausschalten kann */
export const SIGHT = 9
/** Wachen im Gang drehen sich alle paar Sekunden um: Wer wartet, bis sie wegschauen, kommt unbemerkt heran */
export const lookOf = (i: number, now: number): number => { const g = GUARDS[i]; return g.zone !== 'gang' ? g.h + Math.sin(now / 2300 + i * 1.7) * 0.5 : Math.floor(now / 5200 + i * 0.42) % 2 ? g.h : -g.h }
/** Bemerkt die Wache jemanden? Vor ihr weit, hinter ihr nur ganz nah */
export function notices(g: { u: number; v: number; h: number }, u: number, v: number): boolean {
  const d = Math.hypot(u - g.u, v - g.v); if (d < 1.6) return true
  let a = Math.atan2(u - g.u, v - g.v) - g.h; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI
  return d < SIGHT && Math.abs(a) < 1.05
}
