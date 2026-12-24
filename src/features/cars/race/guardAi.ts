/** Denken der Wachen: Streife → Verdacht (zur letzten Sichtung) → Gefecht (Abstand halten, seitlich ausweichen, Feuerstöße, Nachladen). Wer etwas sieht, alarmiert die anderen über Funk. */
export type GuardMode = 'streife' | 'verdacht' | 'gefecht'
export interface Guard { mode: GuardMode; /** Restzeit des aktuellen Zustands */ t: number; seen: { x: number; z: number } | null; /** Schüsse bis zum Nachladen, Pause bis zum nächsten Schuss */ mag: number; cd: number; strafe: 1 | -1; strafeT: number; /** Turmwache: bleibt stehen, sieht und schießt weiter */ post?: boolean }
export const newGuard = (post = false): Guard => ({ mode: 'streife', t: 0, seen: null, mag: 12, cd: 0.8, strafe: 1, strafeT: 1, post })
export interface GuardEyes { /** Entfernung und Sicht auf den Eindringling */ d: number; sees: boolean; x: number; z: number; /** Schuss gehört oder von Kameraden gemeldet */ alarm: { x: number; z: number } | null }
export interface GuardMove { /** Laufziel (null = stehen) */ to: { x: number; z: number } | null; run: boolean; face: { x: number; z: number } | null; fire: boolean; /** gerade neu entdeckt → Funkspruch */ call: boolean; reload: boolean }
export const GUARD = { near: 12, far: 26, search: 14, lose: 5 }

export function thinkGuard(g: Guard, me: { x: number; z: number }, e: GuardEyes, dt: number, r: () => number = Math.random): { g: Guard; m: GuardMove } {
  const n: Guard = { ...g, t: g.t - dt, cd: g.cd - dt, strafeT: g.strafeT - dt }
  const m: GuardMove = { to: null, run: false, face: null, fire: false, call: false, reload: false }
  if (e.sees) { m.call = g.mode !== 'gefecht'; n.mode = 'gefecht'; n.t = GUARD.lose; n.seen = { x: e.x, z: e.z } }
  else if (e.alarm && g.mode === 'streife') { n.mode = 'verdacht'; n.t = GUARD.search; n.seen = { ...e.alarm } }
  else if (n.mode === 'gefecht' && n.t <= 0) { n.mode = 'verdacht'; n.t = GUARD.search }
  else if (n.mode === 'verdacht' && n.t <= 0) { n.mode = 'streife'; n.seen = null }
  if (n.mode === 'gefecht' && n.seen) {
    m.face = n.seen
    if (n.mag <= 0) { m.reload = true; if (n.cd <= 0) { n.mag = 12; n.cd = 0.25 } }
    else if (e.sees && n.cd <= 0) { m.fire = true; n.mag--; n.cd = n.mag % 3 === 0 ? 0.75 + r() * 0.6 : 0.13; if (n.mag <= 0) n.cd = 2.1 }
    if (n.strafeT <= 0) { n.strafe = r() < 0.5 ? 1 : -1; n.strafeT = 0.8 + r() * 1.4 }
    if (!n.post) {
      const dx = n.seen.x - me.x, dz = n.seen.z - me.z, d = Math.hypot(dx, dz) || 1, k = d > GUARD.far || !e.sees ? 1 : d < GUARD.near ? -1 : 0
      m.to = { x: me.x + (dx / d) * k * 4 + (dz / d) * n.strafe * 3, z: me.z + (dz / d) * k * 4 - (dx / d) * n.strafe * 3 }; m.run = d > GUARD.far || d < GUARD.near
    }
  } else if (n.mode === 'verdacht' && n.seen) {
    if (n.post) m.face = n.seen
    else if (Math.hypot(n.seen.x - me.x, n.seen.z - me.z) > 3) { m.to = n.seen; m.run = true } else m.face = { x: me.x + Math.sin(n.t * 1.3) * 5, z: me.z + Math.cos(n.t * 1.3) * 5 }
  }
  return { g: n, m }
}
