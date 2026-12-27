/** Dellen im Boden nach Explosionen: wenige auf einmal, sie gehen nach kurzer Zeit wieder zu. Reine Daten. */
export interface Krater { x: number; z: number; r: number; /** Tiefe */ d: number; t: number }
export const KRATER_MAX = 10, KRATER_ZEIT = 95
export const krater: Krater[] = []
/** 0 … 1: am Ende füllt sich die Delle */
export const kraterK = (k: Krater): number => Math.min(1, k.t / 0.25) * Math.max(0, Math.min(1, (KRATER_ZEIT - k.t) / 6))
export function kraterDazu(x: number, z: number, s: number): Krater | null {
  const r = Math.min(6, 1.5 + s * 1.05), o = krater.find((k) => Math.hypot(k.x - x, k.z - z) < Math.max(k.r, r) * 0.6)
  if (o) { const k = { x: o.x, z: o.z, r: Math.min(6.5, Math.max(o.r + 0.35, r)), d: Math.min(1.5, o.d + 0.12), t: 0.25 }; krater.splice(krater.indexOf(o), 1, k); return k }
  if (krater.length >= KRATER_MAX) krater.shift(); const k = { x, z, r, d: 0.35 + r * 0.17, t: 0 }; krater.push(k); return k
}
export function kraterTief(x: number, z: number): number {
  let h = 0; for (const k of krater) { const e = Math.hypot(x - k.x, z - k.z) / k.r; if (e < 1) h = Math.max(h, k.d * (1 - e * e) * kraterK(k)) } return h
}
