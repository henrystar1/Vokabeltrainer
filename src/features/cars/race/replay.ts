/** Aufzeichnung der letzten Sekunden und Ablauf der Wiederholung nach einer Festnahme (rein rechnerisch, gezeichnet in replayMesh.ts). */
export interface Actor { id: string; k: 'cop' | 'swat' | 'auto' | 'heli'; kind: string; color: string; x: number; y: number; z: number; h: number; v: number }
export interface Shot { /** wer schoss */ by: string; sniper: boolean; x: number; y: number; z: number; tx: number; ty: number; tz: number; t: number; /** getroffen, also Kamera folgen */ hit: boolean }
export interface Snap { t: number; me: { x: number; y: number; z: number; h: number; v: number; foot: boolean; ph: number; gun: string }; acts: Actor[] }
export const REC_S = 7, REC_STEP = 0.05
const lerpA = (a: number, b: number, k: number): number => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k }
const mix = (a: number, b: number, k: number): number => a + (b - a) * k
export class Recorder {
  private buf: Snap[] = []; private last = -1e9; shots: Shot[] = []
  /** Alle 50 ms ein Bild; `make` wird nur dann gebaut */
  tick(t: number, make: () => Omit<Snap, 't'>): void { if (t - this.last < REC_STEP) return; this.last = t; this.buf.push({ t, ...make() }); while (this.buf.length && t - this.buf[0].t > REC_S) this.buf.shift(); this.shots = this.shots.filter((s) => t - s.t < REC_S) }
  shot(s: Shot): void { this.shots.push(s); if (this.shots.length > 60) this.shots.shift() }
  clear(): void { this.buf = []; this.shots = []; this.last = -1e9 }
  tape(): Tape | null { return this.buf.length < 6 ? null : new Tape([...this.buf], [...this.shots]) }
}
export class Tape {
  constructor(readonly snaps: Snap[], readonly shots: Shot[]) {}
  get t0(): number { return this.snaps[0].t }
  get t1(): number { return this.snaps[this.snaps.length - 1].t }
  /** Zustand zur Zeit t, zwischen zwei Bildern gemischt. Sprünge (Versetzen) werden nicht gemischt. */
  at(t: number): Snap {
    const s = this.snaps; if (t <= s[0].t) return s[0]; if (t >= this.t1) return s[s.length - 1]
    let i = s.length - 1; while (i > 0 && s[i].t > t) i--
    const a = s[i], b = s[i + 1], k = (t - a.t) / Math.max(1e-4, b.t - a.t)
    const go = <P extends { x: number; y: number; z: number; h: number; v: number }>(p: P, q: P | undefined): P => (!q || Math.hypot(q.x - p.x, q.z - p.z) > 8 ? p : { ...p, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k), h: lerpA(p.h, q.h, k), v: mix(p.v, q.v, k) })
    return { t, me: a.me.foot === b.me.foot ? { ...go(a.me, b.me), ph: mix(a.me.ph, b.me.ph, k) } : a.me, acts: a.acts.map((p) => go(p, b.acts.find((q) => q.id === p.id))) }
  }
  /** Der Scharfschützen-Treffer, der es beendet hat (höchstens 5 s vor Schluss: im Auto kommt erst noch die Explosion) */
  sniper(): Shot | null { return [...this.shots].reverse().find((s) => s.sniper && s.hit && this.t1 - s.t < 5) ?? null }
}
/** Wer spielt in der Wiederholung mit? Der Schütze immer, dazu die nächsten: höchstens 3 zu Fuß und 2 Fahrzeuge */
export function pickCast(acts: Actor[], at: { x: number; z: number }, by?: string): Actor[] {
  const d = (a: Actor) => Math.hypot(a.x - at.x, a.z - at.z), l = acts.filter((a) => a.id !== by && d(a) < 70).sort((a, b) => d(a) - d(b)), foot = (a: Actor) => a.k === 'cop' || a.k === 'swat'
  return [...acts.filter((a) => a.id === by), ...l.filter(foot).slice(0, 3), ...l.filter((a) => a.k === 'auto').slice(0, 2)]
}
export type Part = 'schuetze' | 'kugel' | 'treffer' | 'lauf' | 'fest'
export interface Step { part: Part; /** Dauer (s) */ d: number; title: string }
/** Drehbuch: mit Scharfschütze erst er, dann die Kugel in Zeitlupe, der Einschlag und die Festnahme; sonst die letzten Sekunden und die Festnahme */
export const script = (sniper: boolean): Step[] => (sniper ? [{ part: 'schuetze', d: 1.7, title: 'Scharfschütze' }, { part: 'kugel', d: 2.5, title: 'Die Kugel' }, { part: 'treffer', d: 1.4, title: 'Treffer' }, { part: 'fest', d: 2.8, title: 'Festgenommen' }] : [{ part: 'lauf', d: 3.6, title: 'Wiederholung' }, { part: 'fest', d: 2.8, title: 'Festgenommen' }])
/** Bandzeit im Abschnitt „lauf“: normal schnell, die letzte halbe Sekunde in Zeitlupe */
export const runTime = (u: number, d: number, t1: number): number => { const slow = 1.5, fast = d - slow, before = 0.5; return u < fast ? t1 - before - (fast - u) : t1 - before + ((u - fast) / slow) * before }
