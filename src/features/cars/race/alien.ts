/** Aliens: greifen auf den Planeten an und besuchen per UFO zufällig dein Haus (kommen, kämpfen, verschwinden).
 *  Reine Daten und Abfragen (testbar). Das Aussehen steht in alienMesh.ts. */

export const ALIEN = {
  hp: 24, speed: 3.6, reach: 1.7, dmg: 9, cooldown: 1.3,
  /** Planeten: so viele Aliens gleichzeitig, Abstand beim Erscheinen, Wartezeit zwischen Erscheinen (s) */
  planetMax: 3, spawnMin: 22, spawnMax: 34, planetEvery: 14,
  /** UFO-Besuch am eigenen Haus: Wartezeit (s) min/max, Aufenthalt (s), nur wenn man näher als houseR ist */
  visitMin: 150, visitMax: 330, visitStay: 28, houseR: 45, visitCount: 2,
} as const

export interface Alien { x: number; y: number; z: number; hp: number; cd: number; /** Restzeit bei Hausbesuch (s), sonst Infinity */ life: number }

export const newAlien = (x: number, y: number, z: number, life = Infinity): Alien => ({ x, y, z, hp: ALIEN.hp, cd: 0.8, life })

/** Ein Schritt: läuft auf das Ziel zu, schlägt in Reichweite zu. Gibt Schaden zurück (0 = kein Treffer). */
export function alienStep(a: Alien, tx: number, ty: number, tz: number, dt: number): { a: Alien; hit: number } {
  const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz)
  const cd = Math.max(0, a.cd - dt), life = a.life - dt
  const near = d < ALIEN.reach && Math.abs(ty - a.y) < 2.2
  if (near) {
    if (cd <= 0) return { a: { ...a, cd: ALIEN.cooldown, life }, hit: ALIEN.dmg }
    return { a: { ...a, cd, life }, hit: 0 }
  }
  const s = Math.min(d, ALIEN.speed * dt) / (d || 1)
  return { a: { ...a, x: a.x + dx * s, z: a.z + dz * s, y: ty, cd, life }, hit: 0 }
}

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
