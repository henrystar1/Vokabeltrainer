/** Sichtfeld einer Streife: nach vorn weit (55 m, je 60° zur Seite), ringsum nur ganz nah */
export const SIGHT = { range: 55, half: Math.PI / 3, near: 13 }
export function inSight(c: { x: number; z: number; h: number }, p: { x: number; z: number }, s = SIGHT): boolean {
  const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz)
  if (d < s.near) return true
  if (d > s.range) return false
  return (dx * Math.sin(c.h) + dz * Math.cos(c.h)) / d > Math.cos(s.half)
}

/** NPC-Fahrzeuge: gemütliche rechts, schnelle und Motorräder auf der inneren Spur */
export type NpcClass = 'norm' | 'fast' | 'bike'
export const NPC_CLASS: Record<NpcClass, { kinds: string[]; lane: number; v: [number, number]; max: number }> = {
  norm: { kinds: ['kleinwagen', 'limousine', 'kombi', 'suv', 'pickup', 'bus', 'oldtimer', 'kleinwagen', 'limousine'], lane: 7.4, v: [7.5, 15], max: 99 },
  fast: { kinds: ['sportwagen', 'gt', 'muscle', 'rallye', 'cabrio', 'hypercar', 'limousine'], lane: 3.4, v: [18, 27], max: 7 },
  bike: { kinds: ['sportbike', 'chopper', 'crossbike', 'hyperbike'], lane: 3.4, v: [15, 26], max: 5 },
}
/** Welche Art als Nächstes auftaucht, damit immer schnelle Autos und Motorräder unterwegs sind */
export function nextClass(have: NpcClass[], pick = Math.random()): NpcClass {
  const n = (c: NpcClass) => have.filter((q) => q === c).length
  if (pick < 0.3 && n('fast') < NPC_CLASS.fast.max) return 'fast'
  if (pick > 0.78 && n('bike') < NPC_CLASS.bike.max) return 'bike'
  return 'norm'
}
/** Tempo, mit dem man eine Kurve in `d` Metern noch schafft */
export const curveV = (d: number, corner = 8, brake = 9) => Math.sqrt(corner * corner + 2 * brake * Math.max(0, d))
