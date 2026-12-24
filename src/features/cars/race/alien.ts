/** Aliens: greifen auf den Planeten an und besuchen per UFO zufällig dein Haus (kommen, kämpfen, verschwinden).
 *  Reine Daten und Abfragen (testbar). Das Aussehen steht in alienMesh.ts. */

export const ALIEN = {
  hp: 24, speed: 4.4, reach: 1.7, dmg: 9, cooldown: 1.3,
  /** Planeten: so viele Aliens gleichzeitig, Abstand beim Erscheinen, Wartezeit zwischen Erscheinen (s) */
  planetMax: 3, spawnMin: 22, spawnMax: 34, planetEvery: 14,
  /** UFO-Besuch am eigenen Haus: Wartezeit (s) min/max, Aufenthalt (s), nur wenn man näher als houseR ist */
  visitMin: 150, visitMax: 330, visitStay: 28, houseR: 45, visitCount: 2,
} as const

export interface Alien { x: number; y: number; z: number; hp: number; cd: number; /** Restzeit bei Hausbesuch (s), sonst Infinity */ life: number; /** Blickrichtung, Tempo, Laufphase */ h: number; sp: number; ph: number; /** Seite, über die er im Bogen angreift */ side: number; /** Taumeln und Schlagbewegung (Restzeit in s) */ stun?: number; atk?: number }

export const newAlien = (x: number, y: number, z: number, life = Infinity): Alien => ({ x, y, z, hp: ALIEN.hp, cd: 0.8, life, h: 0, sp: 0, ph: (x * 7 + z * 3) % 6, side: Math.sin(x * 12.9 + z * 78.2) > 0 ? 1 : -1 })

/** Umgebung für die Bewegung: Artgenossen (Abstand halten), Hindernisse und Boden */
export interface AlienWorld { others?: ReadonlyArray<{ x: number; z: number }>; /** Rückschub an Wänden */ push?: (x: number, z: number, y: number) => { nx: number; nz: number; depth: number } | null; ground?: (x: number, z: number, y: number) => number }

/** Ein Schritt: läuft in einem leichten Bogen auf das Ziel zu, weicht Artgenossen und Wänden aus, springt es kurz vor dem Ziel an und schlägt in Reichweite zu. Gibt Schaden zurück (0 = kein Treffer). */
export function alienStep(a: Alien, tx: number, ty: number, tz: number, dt: number, w: AlienWorld = {}): { a: Alien; hit: number } {
  const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), cd = Math.max(0, a.cd - dt), life = a.life - dt, stun = Math.max(0, (a.stun ?? 0) - dt)
  const face = Math.atan2(dx, dz)
  let turn = face - a.h; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2
  const h = a.h + turn * Math.min(1, dt * 7), y = w.ground ? w.ground(a.x, a.z, a.y) : ty
  if (d < ALIEN.reach && Math.abs(ty - a.y) < 2.2) return cd <= 0 && stun <= 0 ? { a: { ...a, h, y, cd: ALIEN.cooldown, life, stun, sp: 0, atk: 0.45 }, hit: ALIEN.dmg } : { a: { ...a, h, y, cd, life, stun, sp: 0, atk: Math.max(0, (a.atk ?? 0) - dt) }, hit: 0 }
  // Wunschrichtung: zum Ziel, mit seitlichem Bogen (jeder in seine Richtung), weg von den anderen
  const curve = Math.min(1, d / 14) * 0.45 * a.side, ux = dx / (d || 1), uz = dz / (d || 1)
  let vx = ux - uz * curve, vz = uz + ux * curve
  for (const o of w.others ?? []) { const ox = a.x - o.x, oz = a.z - o.z, od = Math.hypot(ox, oz); if (od > 0.01 && od < 2.4) { vx += (ox / od) * (2.4 - od) * 0.7; vz += (oz / od) * (2.4 - od) * 0.7 } }
  const l = Math.hypot(vx, vz) || 1, top = ALIEN.speed * (d < 6 ? 1.45 : 1) * (stun > 0 ? 0 : 1), sp = a.sp + (top - a.sp) * Math.min(1, dt * 5)
  let x = a.x + (vx / l) * Math.min(d, sp * dt), z = a.z + (vz / l) * Math.min(d, sp * dt)
  for (let i = 0; i < 2 && w.push; i++) { const p = w.push(x, z, y); if (!p) break; x += p.nx * p.depth; z += p.nz * p.depth }
  return { a: { ...a, x, z, y: w.ground ? w.ground(x, z, y) : ty, h, sp, ph: a.ph + sp * dt * 2.1, cd, life, stun, atk: Math.max(0, (a.atk ?? 0) - dt) }, hit: 0 }
}

/** Treffer: Schaden, Rückstoß in Schussrichtung, kurzes Taumeln */
export const alienHurt = (a: Alien, dmg: number, dx: number, dz: number): Alien => ({ ...a, hp: a.hp - dmg, x: a.x + dx * 0.5, z: a.z + dz * 0.5, stun: Math.max(a.stun ?? 0, 0.28), sp: 0 })

/** Schlag trifft Alien? Vor dem Spieler (Blickwinkel h) innerhalb von 2,6 m */
export function alienHitBy(a: Alien, px: number, py: number, pz: number, h: number): boolean {
  const dx = a.x - px, dz = a.z - pz
  if (Math.hypot(dx, dz) > 2.6 || Math.abs(a.y - py) > 2.2) return false
  let da = Math.atan2(dx, dz) - h
  while (da > Math.PI) da -= Math.PI * 2
  while (da < -Math.PI) da += Math.PI * 2
  return Math.abs(da) <= 1.2
}

/** Erscheinungspunkt auf einem Ring um den Spieler, Winkel aus r01 (0..1) */
export function spawnAround(px: number, pz: number, r01: number, dist: number): { x: number; z: number } {
  const a = r01 * Math.PI * 2
  return { x: px + Math.sin(a) * dist, z: pz + Math.cos(a) * dist }
}

/** Nächster UFO-Besuch in Sekunden (r01 = Zufall 0..1) */
export const nextVisit = (r01: number): number => ALIEN.visitMin + (ALIEN.visitMax - ALIEN.visitMin) * r01

/** Ist man nah genug an einem eigenen Haus (Mitte x,z; Halbmaße w,d), damit das UFO kommt? */
export function nearOwnHouse(px: number, pz: number, b: { x: number; z: number; w: number; d: number }): boolean {
  return Math.abs(px - b.x) < b.w / 2 + ALIEN.houseR && Math.abs(pz - b.z) < b.d / 2 + ALIEN.houseR
}
