/** Polizisten zu Fuß: langsamer als der Spieler, halten Abstand zu ihm und zueinander (kein Haufen, freie Schussbahn). */
export const COP_PACE = 0.62
/** Mindestabstand zum Verfolgten und untereinander (m) */
export const COP_GAP = 2.2
/** So viele rücken gleichzeitig zum Festnehmen an, der Rest hält Abstand und gibt Deckung */
export const COP_RUSH = 2
interface P { x: number; z: number }
/** Rang nach Entfernung zum Ziel (0 = am nächsten) */
export const rankOf = (me: P, all: readonly P[], tg: P): number => { const d = Math.hypot(me.x - tg.x, me.z - tg.z); let n = 0; for (const o of all) if (o !== me && Math.hypot(o.x - tg.x, o.z - tg.z) < d) n++; return n }
/** Schiebt eine Figur sanft auseinander: weg vom Ziel (voll) und von den Kollegen (halb), höchstens `max` Meter. `free` prüft Wände. */
export function keepGap<T extends P>(w: T, others: readonly P[], tg: P | null, max: number, free: (x: number, z: number) => boolean): T {
  let dx = 0, dz = 0
  const off = (o: P, k: number, n: number) => { const ax = w.x - o.x, az = w.z - o.z, d = Math.hypot(ax, az); if (d >= COP_GAP) return; const a = d > 0.01 ? Math.atan2(ax, az) : n * 2.4; dx += Math.sin(a) * (COP_GAP - d) * k; dz += Math.cos(a) * (COP_GAP - d) * k }
  others.forEach((o, i) => { if (o !== w) off(o, 0.5, i + 1) }); if (tg) off(tg, 1, 0)
  const l = Math.hypot(dx, dz); if (l < 0.005) return w
  const s = Math.min(1, max / l), x = w.x + dx * s, z = w.z + dz * s
  return free(x, z) ? { ...w, x, z } : free(x, w.z) ? { ...w, x } : free(w.x, z) ? { ...w, z } : w
}

/** So weit vor einem Fußgänger muss ein Streifenwagen bei Tempo v (m/s) bremsen: Bremsweg plus Abstand zum Aussteigen */
export const stopDist = (v: number): number => 11 + v * 0.35 + (v * v) / 22
