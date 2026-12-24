/** NPC-Verkehr: Autos fahren im Rechtsverkehr auf dem Straßengitter der Stadt (nur Daten und Wegplanung, testbar).
 *  Die Straßen liegen bei x = i·pitch bzw. z = j·pitch; jede Fahrtrichtung hat ihre Spur rechts von der Straßenmitte. */

export type TNode = { i: number; j: number }
/** Fahrtrichtung: 0 = +z, 1 = +x, 2 = −z, 3 = −x */
export type TDir = 0 | 1 | 2 | 3

export const TRAFFIC = {
  /** Abstand der Spur von der Straßenmitte (Straße 24 m breit → 6 m = Mitte der rechten Fahrbahnhälfte) */
  lane: 6,
  /** Abstand vor/hinter der Kreuzungsmitte, ab dem eine Kreuzung beginnt bzw. endet */
  corner: 12,
}

const F: ReadonlyArray<readonly [number, number]> = [[0, 1], [1, 0], [0, -1], [-1, 0]]
/** Vorwärtsvektor (x, z) der Richtung */
export const fwd = (d: TDir): readonly [number, number] => F[d]
/** Rechts-Vektor (x, z): bei Blickrichtung +z liegt rechts −x (wie im Spiel, dort ist +x links) */
export const right = (d: TDir): readonly [number, number] => [0 - F[d][1], F[d][0]] as const

/** Blickwinkel (Spiel-Konvention: Vorwärts = (sin h, cos h)) */
export const headingOf = (d: TDir): number => Math.atan2(F[d][0], F[d][1])

export const nodePos = (n: TNode, pitch: number): { x: number; z: number } => ({ x: n.i * pitch, z: n.j * pitch })
export const step = (n: TNode, d: TDir): TNode => ({ i: n.i + F[d][0], j: n.j + F[d][1] })

/** Spurpunkt kurz vor der Kreuzung `n` (Einfahrt in Richtung d) bzw. kurz hinter ihr (Ausfahrt) */
export function entryPoint(n: TNode, d: TDir, pitch: number, lane: number = TRAFFIC.lane): { x: number; z: number } {
  const p = nodePos(n, pitch), r = right(d)
  return { x: p.x - F[d][0] * TRAFFIC.corner + r[0] * lane, z: p.z - F[d][1] * TRAFFIC.corner + r[1] * lane }
}
export function exitPoint(n: TNode, d: TDir, pitch: number, lane: number = TRAFFIC.lane): { x: number; z: number } {
  const p = nodePos(n, pitch), r = right(d)
  return { x: p.x + F[d][0] * TRAFFIC.corner + r[0] * lane, z: p.z + F[d][1] * TRAFFIC.corner + r[1] * lane }
}

/** Mögliche Richtungen an einer Kreuzung: nicht zurück (außer Sackgasse), nur zu freien Nachbarn. `pick` liefert eine Zufallszahl 0..1. */
export function chooseDir(n: TNode, d: TDir, ok: (from: TNode, to: TNode) => boolean, pick: () => number = Math.random): TDir {
  const opts: TDir[] = []
  // geradeaus zählt doppelt (weniger Zickzack)
  for (const t of [d, ((d + 1) % 4) as TDir, ((d + 3) % 4) as TDir]) if (ok(n, step(n, t))) { opts.push(t); if (t === d) opts.push(t) }
  if (!opts.length) return ((d + 2) % 4) as TDir
  return opts[Math.min(opts.length - 1, Math.floor(pick() * opts.length))]
}

/** Richtung zu einem eigenen Ziel: meistens näher heran, manchmal ein Umweg – so fährt jedes Auto seine eigene Strecke. */
export function chooseToward(n: TNode, d: TDir, goal: TNode, ok: (from: TNode, to: TNode) => boolean, pick: () => number = Math.random): TDir {
  const opts = [d, ((d + 1) % 4) as TDir, ((d + 3) % 4) as TDir].filter((t) => ok(n, step(n, t)))
  if (!opts.length) return ((d + 2) % 4) as TDir
  if (pick() < 0.12) return opts[Math.min(opts.length - 1, Math.floor(pick() * opts.length))]
  const cost = (t: TDir) => { const q = step(n, t); return Math.abs(q.i - goal.i) + Math.abs(q.j - goal.j) + pick() * 0.9 }
  return opts.map((t) => ({ t, c: cost(t) })).sort((a, b) => a.c - b.c)[0].t
}

/** Weiterfahren zur Kreuzung `n` in Richtung d: die Wegpunkte (Ausfahrt aus n, Einfahrt in die nächste Kreuzung) und die neue Richtung. */
export function planNext(n: TNode, d: TDir, ok: (from: TNode, to: TNode) => boolean, pitch: number, pick?: () => number, goal?: TNode, lane: number = TRAFFIC.lane): { dir: TDir; node: TNode; points: Array<{ x: number; z: number }> } {
  const d2 = goal ? chooseToward(n, d, goal, ok, pick) : chooseDir(n, d, ok, pick), n2 = step(n, d2)
  return { dir: d2, node: n2, points: [exitPoint(n, d2, pitch, lane), entryPoint(n2, d2, pitch, lane)] }
}

/** Ein Schritt Richtung Wegpunkt: Position, Blickrichtung (weich gedreht) und ob der Punkt erreicht ist. */
export function driveToward(c: { x: number; z: number; h: number }, tx: number, tz: number, v: number, dt: number): { x: number; z: number; h: number; reached: boolean } {
  const dx = tx - c.x, dz = tz - c.z, dist = Math.hypot(dx, dz)
  const move = v * dt
  if (dist <= Math.max(move, 0.6)) return { x: tx, z: tz, h: c.h, reached: true }
  const want = Math.atan2(dx, dz)
  let dh = want - c.h
  while (dh > Math.PI) dh -= Math.PI * 2
  while (dh < -Math.PI) dh += Math.PI * 2
  const h = c.h + Math.max(-4 * dt, Math.min(4 * dt, dh))
  return { x: c.x + Math.sin(h) * move, z: c.z + Math.cos(h) * move, h, reached: false }
}
