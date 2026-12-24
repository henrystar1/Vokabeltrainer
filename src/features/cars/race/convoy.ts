/** Geldtransporter mit Begleitschutz. Fährt für alle gleich nach der Uhrzeit eine Runde durch die Stadt (wie die Züge); übertragen wird nur, was Spieler daran ändern:
 *  Schaden, Halt, ausgeschaltete Wachen und mitgenommene Taschen. Alles wächst nur (Vereinigung bzw. Höchstwert), darum ist die Reihenfolge der Meldungen egal. */
import { fwd, nodePos, right, type TDir, type TNode } from './traffic'

export const CONVOY = { /** alle 12 min einer, 8 min unterwegs */ period: 12 * 60000, run: 8 * 60000, /** nach dem Halt bleibt er so lange stehen */ rest: 4 * 60000, v: 11, gap: 14, hp: [260, 130, 130] as const, bags: 4, /** so viele kann einer tragen */ carry: 2, lane: 6, corner: 12 }
/** 0 = Transporter, 1 = Begleitwagen vorn, 2 = hinten */
export type Part = 0 | 1 | 2
export const PART_SIZE = [{ len: 7, wid: 2.7 }, { len: 4.9, wid: 2.1 }, { len: 4.9, wid: 2.1 }] as const
export interface Route { pts: Array<{ x: number; z: number; s: number }>; len: number }

type Ok = (a: TNode, b: TNode) => boolean
/** Alle rechteckigen Runden, deren Straßen frei sind; die langen zuerst */
export function loops(K: number, ok: Ok): Array<[number, number, number, number]> {
  const side = (i: number, j: number, d: TDir, n: number) => { for (let k = 0; k < n; k++) { const a = { i: i + fwd(d)[0] * k, j: j + fwd(d)[1] * k }; if (!ok(a, { i: a.i + fwd(d)[0], j: a.j + fwd(d)[1] })) return false } return true }
  const out: Array<[number, number, number, number]> = []
  for (let i0 = -K; i0 <= K - 2; i0++) for (let i1 = i0 + 2; i1 <= K; i1++) for (let j0 = -K; j0 <= K - 2; j0++) for (let j1 = j0 + 2; j1 <= K; j1++) if (side(i0, j0, 0, j1 - j0) && side(i0, j1, 1, i1 - i0) && side(i1, j1, 2, j1 - j0) && side(i1, j0, 3, i1 - i0)) out.push([i0, j0, i1, j1])
  return out.sort((a, b) => b[2] - b[0] + b[3] - b[1] - (a[2] - a[0] + a[3] - a[1]) || a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
}
/** Runde auf der rechten Spur mit weichen Kurven */
export function routeOf([i0, j0, i1, j1]: [number, number, number, number], pitch: number): Route {
  const nodes: TNode[] = [{ i: i0, j: j0 }, { i: i0, j: j1 }, { i: i1, j: j1 }, { i: i1, j: j0 }], raw: Array<{ x: number; z: number }> = [], L = CONVOY.lane, C = CONVOY.corner
  nodes.forEach((n, k) => {
    const d0 = ((k + 3) % 4) as TDir, d1 = k as TDir, p = nodePos(n, pitch), r0 = right(d0), r1 = right(d1), f0 = fwd(d0), f1 = fwd(d1)
    const a = { x: p.x + r0[0] * L - f0[0] * C, z: p.z + r0[1] * L - f0[1] * C }, m = { x: p.x + (r0[0] + r1[0]) * L, z: p.z + (r0[1] + r1[1]) * L }, b = { x: p.x + r1[0] * L + f1[0] * C, z: p.z + r1[1] * L + f1[1] * C }
    for (let q = 0; q <= 12; q++) { const t = q / 12, u = 1 - t; raw.push({ x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, z: u * u * a.z + 2 * u * t * m.z + t * t * b.z }) }
  })
  let s = 0; const pts = raw.map((p, i) => { if (i) s += Math.hypot(p.x - raw[i - 1].x, p.z - raw[i - 1].z); return { ...p, s } }); s += Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].z - raw[raw.length - 1].z)
  return { pts: [...pts, { ...raw[0], s }], len: s }
}
export function poseOn(r: Route, s: number): { x: number; z: number; h: number } {
  s = ((s % r.len) + r.len) % r.len; let a = 0, b = r.pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (r.pts[m].s <= s) a = m; else b = m }
  const p = r.pts[a], q = r.pts[b], k = (s - p.s) / (q.s - p.s || 1); return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, h: Math.atan2(q.x - p.x, q.z - p.z) }
}

/** Gemeinsamer Stand eines Überfalls; `by`: angerichteter Schaden je Spieler */
export interface Heist { slot: number; by: Record<string, [number, number, number]>; /** Halt: Strecke (m) und Uhrzeit */ stop: { s: number; at: number } | null; /** ausgeschaltete Wachen (Bit 0–3: je zwei vorn, hinten) */ men: number; /** mitgenommene Taschen */ bags: number }
export const newHeist = (slot: number): Heist => ({ slot, by: {}, stop: null, men: 0, bags: 0 })
export const slotOf = (now: number): number => Math.floor(now / CONVOY.period)
export const damageOf = (h: Heist, p: Part): number => Object.values(h.by).reduce((a, d) => a + d[p], 0)
export const downOf = (h: Heist, p: Part): boolean => damageOf(h, p) >= CONVOY.hp[p]
/** Folgen des Schadens eintragen: Wachen eines zerstörten Begleitwagens sind weg, der Transporter bleibt genau hier stehen */
function settle(h: Heist, now: number): Heist {
  const men = h.men | (downOf(h, 1) ? 3 : 0) | (downOf(h, 2) ? 12 : 0)
  return { ...h, men, stop: h.stop ?? (downOf(h, 0) ? { s: distAt(h, now), at: now } : null) }
}
export function merge(a: Heist, b: Heist, now: number): Heist {
  if (b.slot !== a.slot) return a
  const by = { ...a.by }; for (const [u, d] of Object.entries(b.by)) { const o = by[u] ?? [0, 0, 0]; by[u] = [Math.max(o[0], d[0]), Math.max(o[1], d[1]), Math.max(o[2], d[2])] }
  // mehrere Spieler zusammen können ihn stoppen, ohne dass einer allein es gemerkt hat
  return settle({ slot: a.slot, by, stop: !a.stop ? b.stop : !b.stop ? a.stop : b.stop.at < a.stop.at ? b.stop : a.stop, men: a.men | b.men, bags: a.bags | b.bags }, now)
}
/** Schaden eintragen; ist der Transporter hin, bleibt er genau hier stehen */
export function hurt(h: Heist, u: string, p: Part, d: number, now: number): Heist {
  if (downOf(h, p)) return h
  const o = h.by[u] ?? [0, 0, 0], n: [number, number, number] = [...o]; n[p] += d
  return settle({ ...h, by: { ...h.by, [u]: n } }, now)
}
export const distAt = (h: Heist, now: number): number => h.stop?.s ?? (Math.max(0, now - h.slot * CONVOY.period) / 1000) * CONVOY.v
/** Gibt es ihn gerade? */
export const onRoad = (h: Heist, now: number): boolean => { const t = now - h.slot * CONVOY.period; return h.stop ? now < h.stop.at + CONVOY.rest && t < CONVOY.period : t >= 0 && t < CONVOY.run }
export const count = (bits: number): number => { let n = 0; for (; bits; bits >>= 1) n += bits & 1; return n }
/** Nächste freie Tasche, sonst −1 */
export const freeBag = (h: Heist): number => { for (let i = 0; i < CONVOY.bags; i++) if (!(h.bags & (1 << i))) return i; return -1 }

/** Stand als Nachricht und zurück (Empfangenes wird geprüft) */
export const pack = (h: Heist): Record<string, unknown> => ({ s: h.slot, y: Object.entries(h.by).slice(0, 12).map(([u, d]) => [u, ...d.map(Math.round)]), ...(h.stop ? { o: [Math.round(h.stop.s * 10) / 10, h.stop.at] } : {}), m: h.men, b: h.bags })
export function unpack(p: Record<string, unknown>, now: number): Heist | null {
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  if (!num(p.s) || p.s !== slotOf(now)) return null
  const h = newHeist(p.s)
  for (const e of Array.isArray(p.y) ? p.y.slice(0, 12) : []) if (Array.isArray(e) && typeof e[0] === 'string' && [e[1], e[2], e[3]].every((v) => num(v) && v >= 0)) h.by[e[0].slice(0, 60)] = [Math.min(999, e[1]), Math.min(999, e[2]), Math.min(999, e[3])]
  if (Array.isArray(p.o) && num(p.o[0]) && num(p.o[1]) && p.o[0] >= 0 && p.o[1] <= now + 60000 && slotOf(p.o[1]) === h.slot) h.stop = { s: p.o[0], at: p.o[1] }
  if (num(p.m)) h.men = p.m & 15
  if (num(p.b)) h.bags = p.b & ((1 << CONVOY.bags) - 1)
  return h
}
