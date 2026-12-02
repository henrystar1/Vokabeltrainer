/** Geometrie von Skipiste, Mountainbike-Trail, Schanzen und Buckeln (rein mathematisch, ohne Abhängigkeiten, damit mountains.ts sie fürs Gelände nutzen kann). */
export type Pt = [number, number]

/** Muster-Layout (Koordinaten relativ zum Berggipfel, Talseite bei −x): Skipiste vom Gipfel ins Tal – lange Serpentine quer zum Hang, ein steiles Stück direkt unterhalb der Bergstation */
const PISTE_LOCAL: Pt[] = [[-50, 0], [-68, -35], [-82, -100], [-120, 102], [-162, -110], [-204, 112], [-242, -100], [-280, 88], [-310, 12], [-326, 2]]
/** Mountainbike-Trail: eigene Strecke auf der Nordseite des Berges, weit weg von der Piste (gut zu erkennen) */
const TRAIL_LOCAL: Pt[] = [[-42, 70], [-34, 118], [-70, 196], [-132, 248], [-200, 236], [-252, 192], [-292, 132], [-314, 68], [-326, 34]]
/** Skigebiete: Gipfelmitte des Berges (muss zu MOUNTAINS passen) und ob das Layout gespiegelt wird (Talseite bei +x) */
export const AREA_CFG: ReadonlyArray<{ cx: number; cz: number; mirror: boolean; spiral?: boolean }> = [
  { cx: -480, cz: 1250, mirror: false },
  { cx: 480, cz: 1250, mirror: true },
  { cx: 0, cz: 1750, mirror: false, spiral: true },
]
/** Spiralpiste um den Gipfel (für den sehr hohen Berg: die Zickzack-Piste wäre dort zu steil). Endet auf der Westseite im Tal. */
function spiralLocal(r0: number, r1: number, turns: number, dir: 1 | -1, step = 22): Pt[] {
  const len = Math.PI * (r0 + r1) * turns, n = Math.ceil(len / step), pts: Pt[] = []
  for (let i = 0; i <= n; i++) { const t = i / n, r = r0 + (r1 - r0) * t, th = -Math.PI / 2 + dir * 2 * Math.PI * turns * (t - 1); pts.push([r * Math.sin(th), r * Math.cos(th)]) }
  return pts
}
const place = (l: Pt[], c: (typeof AREA_CFG)[number]): Pt[] => l.map(([x, z]) => [c.cx + (c.mirror ? -x : x), c.cz + z] as Pt)
/** Pisten und Trails aller Skigebiete */
export const AREA_PISTE: Pt[][] = AREA_CFG.map((c) => place(c.spiral ? spiralLocal(50, 316, 1.0, 1) : PISTE_LOCAL, c))
export const AREA_TRAIL: Pt[][] = AREA_CFG.map((c) => place(TRAIL_LOCAL, c))
export const SKI_PISTE: Pt[] = AREA_PISTE[0]
export const MTB_TRAIL: Pt[] = AREA_TRAIL[0]
export const PISTE_W = 9, TRAIL_W = 4.5

export function distSeg(px: number, pz: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)) : 0
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t))
}
export const distLine = (px: number, pz: number, l: Pt[]): number => { let d = 1e9; for (let i = 0; i < l.length - 1; i++) d = Math.min(d, distSeg(px, pz, l[i], l[i + 1])); return d }
/** Länge einer Linie */
export const lineLen = (l: Pt[]): number => { let s = 0; for (let i = 0; i < l.length - 1; i++) s += Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); return s }
/** Punkt samt Fahrtrichtung bei Bogenlänge s */
export function alongLine(l: Pt[], s: number): { x: number; z: number; dx: number; dz: number } {
  for (let i = 0; i < l.length - 1; i++) {
    const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1])
    if (s <= L || i === l.length - 2) { const t = Math.min(1, s / L), dx = (l[i + 1][0] - l[i][0]) / L, dz = (l[i + 1][1] - l[i][1]) / L; return { x: l[i][0] + dx * L * t, z: l[i][1] + dz * L * t, dx, dz } }
    s -= L
  }
  return { x: l[0][0], z: l[0][1], dx: 1, dz: 0 }
}

export interface Kicker { x: number; z: number; dx: number; dz: number; len: number; w: number; ht: number; kind: 'piste' | 'trail' }
const mk = (line: Pt[], kind: 'piste' | 'trail', fr: number[], len: number, w: number, ht: number, minL = 0): Kicker[] => {
  const L = lineLen(line)
  return fr.map((f) => { const p = alongLine(line, L * f - minL); return { x: p.x, z: p.z, dx: p.dx, dz: p.dz, len, w, ht, kind } })
}
/** Schanzen: Rampe beginnt bei (x, z) und steigt in Fahrtrichtung (dx, dz) auf ht an, danach fällt das Gelände ab. */
export const KICKERS: Kicker[] = AREA_PISTE.flatMap((pi, i) => [
  ...mk(pi, 'piste', [0.16, 0.2, 0.31, 0.37, 0.44, 0.5, 0.56, 0.62, 0.69, 0.76, 0.82, 0.9, 0.95], 11, 8, 2.6),
  ...mk(AREA_TRAIL[i], 'trail', [0.1, 0.16, 0.24, 0.3, 0.37, 0.45, 0.52, 0.6, 0.68, 0.75, 0.82, 0.9], 8, 4.2, 1.5),
])

export interface Mogul { x: number; z: number; r: number; ht: number }
/** Buckelpiste: Hügelchen im Wechsel links und rechts auf geraden Stücken jeder Piste */
export const MOGULS: Mogul[] = (() => {
  const out: Mogul[] = []
  AREA_PISTE.forEach((pi, ai) => {
    // Zickzack-Pisten: gerade Beine; Spiralpiste: drei Abschnitte nach Bogenlänge
    const wins: Array<[number, number]> = []
    if (AREA_CFG[ai].spiral) { const L = lineLen(pi); for (const [f0, f1] of [[0.3, 0.4], [0.52, 0.62], [0.72, 0.82]]) wins.push([L * f0, L * f1]) }
    else for (const [i0, i1] of [[2, 3], [4, 5], [6, 7]]) { let s0 = 0; for (let i = 0; i < i0; i++) s0 += Math.hypot(pi[i + 1][0] - pi[i][0], pi[i + 1][1] - pi[i][1]); wins.push([s0, s0 + Math.hypot(pi[i1][0] - pi[i0][0], pi[i1][1] - pi[i0][1])]) }
    for (const [w0, w1] of wins) for (let s = w0 + 22, i = 0; s < w1 - 22; s += 13, i++) {
      const p = alongLine(pi, s), o = i % 2 ? 2.8 : -2.8
      out.push({ x: p.x - p.dz * o, z: p.z + p.dx * o, r: 3.6, ht: 0.9 })
    }
  })
  return out
})()

/** Gebiet, in dem überhaupt Buckel/Schanzen liegen (schneller Ausschluss) */
const BOXES = AREA_CFG.map((c) => ({ x0: c.cx - 345, x1: c.cx + 345, z0: c.cz - 345, z1: c.cz + 345 }))
const smooth01 = (t: number) => t * t * (3 - 2 * t)
/** Zusatzhöhe durch Schanzen und Buckel an dieser Stelle (0 fast überall) */
export function bumpH(x: number, z: number): number {
  if (!BOXES.some((B) => x >= B.x0 && x <= B.x1 && z >= B.z0 && z <= B.z1)) return 0
  let h = 0
  for (const k of KICKERS) {
    const rx = x - k.x, rz = z - k.z, al = rx * k.dx + rz * k.dz
    if (al < 0 || al > k.len) continue
    const lat = Math.abs(-rx * k.dz + rz * k.dx)
    if (lat > k.w / 2) continue
    h = Math.max(h, k.ht * Math.pow(al / k.len, 1.5) * smooth01(Math.min(1, (k.w / 2 - lat) / 0.8)))
  }
  for (const m of MOGULS) {
    const d = Math.hypot(x - m.x, z - m.z)
    if (d < m.r) h = Math.max(h, m.ht * 0.5 * (1 + Math.cos((Math.PI * d) / m.r)))
  }
  return h
}

/**
 * Entfernt Schanzen und Buckel, die auf einer öffentlichen Straße (z. B. der Bergserpentine) liegen würden:
 * Dort soll niemand ungewollt abheben. Von den Kandidaten bleiben die, die frei liegen, mit Mindestabstand zueinander.
 */
export function pruneBumps(road: Pt[], clear = 16): void {
  const near = (x: number, z: number, m: number) => distLine(x, z, road) < m
  const ok = (k: Kicker) => [0, 0.5, 1].every((a) => [-1, 0, 1].every((l) => !near(k.x + k.dx * k.len * a - k.dz * k.w * 0.5 * l, k.z + k.dz * k.len * a + k.dx * k.w * 0.5 * l, clear)))
  const mg = MOGULS.filter((m) => !near(m.x, m.z, clear + m.r))
  MOGULS.splice(0, MOGULS.length, ...mg)
  const keep: Kicker[] = []
  for (const k of KICKERS) if (ok(k) && mg.every((m) => Math.hypot(m.x - k.x - k.dx * k.len / 2, m.z - k.z - k.dz * k.len / 2) > k.len + m.r + k.w) && keep.every((q) => Math.hypot(q.x - k.x, q.z - k.z) > (q.kind === k.kind ? 60 : 25))) keep.push(k)
  KICKERS.splice(0, KICKERS.length, ...keep)
}
