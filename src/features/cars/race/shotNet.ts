/** Schüsse an Mitspieler übertragen. Der Schütze meldet Leuchtspuren, Granaten/Raketen und Explosionen; fliegende Geschosse rechnet jedes Gerät selbst weiter.
 *  Ob eine Granate trifft, entscheidet das Gerät des Beschossenen an seinem eigenen Ort – darum kann man ihr ausweichen. */
export interface Launch { /** Nummer beim Schützen */ n: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; sp: number; /** schwere Rakete */ mega: boolean; /** Panzergranate */ shell: boolean; /** Lenkrakete: Kurvenkraft, Ziel (Mitspieler oder Ort) */ turn: number; to: string; at: [number, number, number] | null }
export interface Burst { /** Geschoss, das hier explodiert (0 = Bombe) */ n: number; x: number; y: number; z: number; rad: number; mega: boolean }
export type Trace = [number, number, number, number, number, number, /** 1 = groß */ number]
export interface Shots { l: Launch[]; b: Burst[]; t: Trace[] }

export const SHOT = { /** nur senden, wenn jemand so nah ist (m) */ near: 480, traces: 12, heavy: 14, /** Abstand zwischen Meldungen (ms): direkt, über Supabase, eilige */ gapPeer: 90, gapSb: 420, gapHeavy: 130 }
const r1 = (v: number) => Math.round(v * 10) / 10, r3 = (v: number) => Math.round(v * 1000) / 1000

/** Sammelt Schüsse und gibt sie gebündelt heraus: Granaten sofort, Leuchtspuren im Takt */
export class ShotBox {
  private l: unknown[][] = []
  private b: unknown[][] = []
  private t: number[][] = []
  private last = -1e9
  launch(q: Launch): void { if (this.l.length < SHOT.heavy) this.l.push([q.n, r1(q.x), r1(q.y), r1(q.z), r3(q.dx), r3(q.dy), r3(q.dz), Math.round(q.sp), (q.mega ? 1 : 0) + (q.shell ? 2 : 0), ...(q.turn > 0 ? [r1(q.turn), q.to, ...(q.at ? q.at.map(r1) : [])] : [])]) }
  burst(q: Burst): void { if (this.b.length < SHOT.heavy) this.b.push([q.n, r1(q.x), r1(q.y), r1(q.z), r1(q.rad), q.mega ? 1 : 0]) }
  trace(...q: Trace): void { if (this.t.length >= SHOT.traces) this.t.shift(); this.t.push(q.map(r1)) }
  /** Was jetzt gesendet werden soll, sonst null */
  flush(now: number, peer: boolean, someone: boolean): Record<string, unknown> | null {
    const heavy = this.l.length + this.b.length > 0
    if (!heavy && !this.t.length) return null
    if (someone && now - this.last < (heavy ? Math.min(SHOT.gapHeavy, peer ? SHOT.gapPeer : SHOT.gapHeavy) : peer ? SHOT.gapPeer : SHOT.gapSb)) return null
    const out = { ...(this.l.length ? { l: this.l } : {}), ...(this.b.length ? { b: this.b } : {}), ...(this.t.length ? { t: this.t } : {}) }
    this.l = []; this.b = []; this.t = []
    if (!someone) return null
    this.last = now; return out
  }
}

const nums = (a: unknown, n: number): a is number[] => Array.isArray(a) && a.length >= n && a.slice(0, n).every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5)
/** Empfangenes prüfen: Unsinn und zu viel davon fällt weg */
export function readShots(p: Record<string, unknown>): Shots {
  const list = (v: unknown, k: number) => (Array.isArray(v) ? v.slice(0, k) : []), out: Shots = { l: [], b: [], t: [] }
  for (const a of list(p.l, SHOT.heavy)) if (nums(a, 9)) {
    const q = a as unknown[], d = Math.hypot(a[4], a[5], a[6]); if (d < 0.5 || a[7] < 10 || a[7] > 220) continue
    const turn = typeof q[9] === 'number' && Number.isFinite(q[9]) ? Math.max(0, Math.min(6, q[9])) : 0, at = q.slice(11, 14)
    out.l.push({ n: a[0], x: a[1], y: a[2], z: a[3], dx: a[4] / d, dy: a[5] / d, dz: a[6] / d, sp: a[7], mega: !!(a[8] & 1), shell: !!(a[8] & 2), turn, to: typeof q[10] === 'string' ? q[10].slice(0, 60) : '', at: nums(at, 3) ? [at[0], at[1], at[2]] : null })
  }
  for (const a of list(p.b, SHOT.heavy)) if (nums(a, 6)) out.b.push({ n: a[0], x: a[1], y: a[2], z: a[3], rad: Math.max(0.5, Math.min(4, a[4])), mega: !!a[5] })
  for (const a of list(p.t, SHOT.traces)) if (nums(a, 7)) out.t.push(a.slice(0, 7) as Trace)
  return out
}

/** Wirkung einer Explosion im Abstand d: 1 = Volltreffer, dann abnehmend bis 0 */
export function splash(d: number, foot: boolean, rad = 1): number {
  const full = (foot ? 2.2 : 3.2) * rad, end = (foot ? 7 : 6.5) * rad
  return d <= full ? 1 : d >= end ? 0 : 0.75 * (1 - (d - full) / (end - full))
}
/** Kommt das Geschoss mir gefährlich nahe? Zeit bis zur engsten Stelle (s), sonst null */
export function incoming(r: { x: number; y: number; z: number; dx: number; dy: number; dz: number; sp: number }, me: { x: number; y: number; z: number; vx?: number; vz?: number }, near = 8): number | null {
  const x = me.x - r.x, y = me.y - r.y, z = me.z - r.z, vx = r.dx * r.sp - (me.vx ?? 0), vy = r.dy * r.sp, vz = r.dz * r.sp - (me.vz ?? 0), t = (x * vx + y * vy + z * vz) / (vx * vx + vy * vy + vz * vz || 1)
  return t < 0 || t > 3 ? null : Math.hypot(x - vx * t, y - vy * t, z - vz * t) < near ? t : null
}
