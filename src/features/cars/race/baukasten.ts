/** Baumodus: Platten, Schrägen und Wände auf einem 5-m-Raster. Reine Daten und Formeln (ohne three).
 *  Nichts davon wird gespeichert: Die Teile leben nur in dieser Spielrunde. */
export const BK = { S: 5, H: 3, D: 0.22, T: 0.14, HP: 120 } as const
export type BkForm = 0 | 1 | 2
export const BK_NAME = ['Platte', 'Schräge', 'Wand'] as const
export interface BkTeil {
  id: string; /** Besitzer */ u: string; t: BkForm; i: number; j: number; /** Unterkante */ y: number
  /** Schräge: Richtung bergauf (0 = +z, 1 = +x, 2 = −z, 3 = −x). Wand: 0 = Kante bei +z, 1 = Kante bei +x */ r: number; hp: number; /** steht auf dem Boden oder einem Dach */ g: boolean
  /** Wand: 1 Fenster, 2 Tür, 3 Schießscharte */ o?: number
}
export const BK_LOCH = ['zu', 'Fenster', 'Tür', 'Schießscharte'] as const
/** Öffnung einer Wand: halbe Breite, von, bis (m über der Unterkante) */
export const LOCH: ReadonlyArray<readonly [number, number, number]> = [[0, 0, 0], [0.95, 1.0, 2.2], [0.75, 0, 2.35], [1.1, 1.3, 1.62]]
/** Liegt die Stelle (längs der Wand ab ihrer Mitte, Höhe über der Unterkante) in der Öffnung? */
const offen = (p: BkTeil, l: number, h: number, rand = 0): boolean => { const o = LOCH[p.o ?? 0]; return !!p.o && Math.abs(l) < o[0] - rand && h > o[1] - 0.01 + (o[1] ? rand : -1) && h < o[2] - rand }
/** Wie viele Teile darf man gleichzeitig stehen haben? */
export const bkMax = (o: { admin: boolean; pro: boolean; plus: boolean }): number => (o.admin ? 250 : o.pro ? 100 : o.plus ? 50 : 20)

const teile = new Map<string, BkTeil>(), zellen = new Map<number, BkTeil[]>(), kante = new Map<string, Set<string>>()
let version = 0
export const bkVersion = (): number => version
export const bkAlle = (): IterableIterator<BkTeil> => teile.values()
export const bkTeil = (id: string): BkTeil | undefined => teile.get(id)
export const bkZahl = (u: string): number => { let n = 0; for (const p of teile.values()) if (p.u === u) n++; return n }
const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048, zelle = (v: number) => Math.floor(v / BK.S)
const RX = [0, 1, 0, -1], RZ = [1, 0, -1, 0]

/** Gemeinsame Kanten: Teile mit derselben Kante halten einander */
export function bkKanten(p: Pick<BkTeil, 't' | 'i' | 'j' | 'y' | 'r'>): string[] {
  const Y = Math.round(p.y * 5), O = Math.round((p.y + BK.H) * 5), { i, j } = p
  // q: Kante bei −z / −x der Zelle; +z ist die −z-Kante der Nachbarzelle
  const k = (r: number, y: number) => (r === 0 ? `z${i},${j + 1},${y}` : r === 2 ? `z${i},${j},${y}` : r === 1 ? `x${i + 1},${j},${y}` : `x${i},${j},${y}`)
  if (p.t === 0) return [0, 1, 2, 3].map((r) => k(r, Y))
  if (p.t === 1) return [k(p.r, O), k((p.r + 2) % 4, Y), k((p.r + 1) % 4, Y), k((p.r + 3) % 4, Y)]
  const e = p.r === 0 ? [[i, j + 1], [i + 1, j + 1]] : [[i + 1, j], [i + 1, j + 1]]
  return [k(p.r, Y), k(p.r, O), ...e.map(([a, b]) => `h${a},${b},${Y}`)]
}
export function bkDazu(p: BkTeil): boolean {
  if (teile.has(p.id)) return false
  teile.set(p.id, p); const k = key(p.i, p.j), l = zellen.get(k); if (l) l.push(p); else zellen.set(k, [p])
  for (const e of bkKanten(p)) { const s = kante.get(e); if (s) s.add(p.id); else kante.set(e, new Set([p.id])) }
  version++; return true
}
export function bkWeg(id: string): BkTeil | null {
  const p = teile.get(id); if (!p) return null
  teile.delete(id); const k = key(p.i, p.j), l = (zellen.get(k) ?? []).filter((q) => q !== p); if (l.length) zellen.set(k, l); else zellen.delete(k)
  for (const e of bkKanten(p)) { const s = kante.get(e); s?.delete(id); if (s && !s.size) kante.delete(e) }
  version++; return p
}
export const bkLeer = (): void => { teile.clear(); zellen.clear(); kante.clear(); version++ }
/** Steht dort schon genau so ein Teil? (Platte und Schräge schließen sich in derselben Zelle nicht aus) */
export const bkBelegt = (p: Pick<BkTeil, 't' | 'i' | 'j' | 'y' | 'r'>): boolean => (zellen.get(key(p.i, p.j)) ?? []).some((q) => q.t === p.t && Math.abs(q.y - p.y) < 1.2 && (p.t !== 2 || q.r === p.r))
const nachbarn = (p: BkTeil): BkTeil[] => { const o = new Set<string>(); for (const e of bkKanten(p)) for (const id of kante.get(e) ?? []) if (id !== p.id) o.add(id); return [...o].map((id) => teile.get(id)!) }
export const bkHaelt = (p: BkTeil): boolean => p.g || nachbarn(p).length > 0
/** Was keine Verbindung mehr zum Boden hat (nachdem etwas zerstört wurde) */
export function bkLose(): string[] {
  const ok = new Set<string>(), auf: BkTeil[] = []
  for (const p of teile.values()) if (p.g) { ok.add(p.id); auf.push(p) }
  while (auf.length) for (const q of nachbarn(auf.pop()!)) if (!ok.has(q.id)) { ok.add(q.id); auf.push(q) }
  return [...teile.keys()].filter((id) => !ok.has(id))
}

/** Höhe der Schräge über (x, z); außerhalb der Zelle wird weitergerechnet */
const schraeg = (p: BkTeil, x: number, z: number): number => { const u = x / BK.S - p.i - 0.5, v = z / BK.S - p.j - 0.5; return p.y + BK.D + BK.H * (0.5 + u * RX[p.r] + v * RZ[p.r]) }
const inZelle = (p: BkTeil, x: number, z: number): boolean => zelle(x) === p.i && zelle(z) === p.j
/** Oberkante zum Stehen und Fahren, höchstens `stufe` über den Füßen */
export function bkTop(x: number, z: number, y: number, stufe = 0.6): number {
  if (!teile.size || ohne) return -Infinity
  let g = -Infinity; const i = zelle(x), j = zelle(z)
  for (const p of zellen.get(key(i, j)) ?? []) { if (p.t === 2) continue; const h = p.t ? schraeg(p, x, z) : p.y + BK.D; if (h <= y + stufe && h > g) g = h }
  if (g < y - 1) for (const [a, b] of [[i, j], [i - 1, j], [i, j - 1]]) for (const p of zellen.get(key(a, b)) ?? []) if (p.t === 2 && p.y + BK.H <= y + stufe && wandAb(p, x, z) <= BK.T) g = Math.max(g, p.y + BK.H)
  return g
}
let ohne = false
/** Rechnet ohne die gebauten Teile (nur echter Boden und Dächer) */
export const bkOhne = <R>(f: () => R): R => { ohne = true; try { return f() } finally { ohne = false } }
/** Abstand zur Mittellinie der Wand (oder unendlich, wenn man seitlich daneben steht) */
const wandAb = (p: BkTeil, x: number, z: number, m = 0): number => { const l = p.r ? z - p.j * BK.S : x - p.i * BK.S; return l < -m || l > BK.S + m ? Infinity : Math.abs(p.r ? x - (p.i + 1) * BK.S : z - (p.j + 1) * BK.S) }
type Push = { nx: number; nz: number; depth: number }
const raus = (x: number, z: number, x0: number, x1: number, z0: number, z1: number): Push | null => { const a = x - x0, b = x1 - x, c = z - z0, d = z1 - z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) return null; const m = Math.min(a, b, c, d); return m === a ? { nx: -1, nz: 0, depth: m } : m === b ? { nx: 1, nz: 0, depth: m } : m === c ? { nx: 0, nz: -1, depth: m } : { nx: 0, nz: 1, depth: m } }
/** Rückschub an Wänden und an Unterkanten, unter denen man nicht stehen kann */
export function bkPush(x: number, z: number, y: number, r = 0.35, hoch = 1.75, stufe = 0.6, von?: { x: number; z: number }): Push | null {
  if (!teile.size) return null
  const { S, H, D, T } = BK
  const m = von ? 1 : 0
  for (let i = zelle(x - r) - 1 - m; i <= zelle(x + r) + m; i++) for (let j = zelle(z - r) - 1 - m; j <= zelle(z + r) + m; j++) for (const p of zellen.get(key(i, j)) ?? []) {
    if (p.t === 2) {
      if (y >= p.y + H - 0.35 || y + hoch <= p.y) continue
      // Autos: Ecke und Mitte auf verschiedenen Seiten der Wand heißt durchgefahren, auch bei hohem Tempo
      if (von) {
        const w = p.r ? (i + 1) * S : (j + 1) * S, a = p.r ? von.x - w : von.z - w, b = p.r ? x - w : z - w, l = p.r ? z - j * S : x - i * S, s = Math.sign(a) || 1, tief = T + r - b * s
        if (l < -T || l > S + T || tief <= 0 || Math.abs(a) > 6) continue
        return p.r ? { nx: s, nz: 0, depth: tief } : { nx: 0, nz: s, depth: tief }
      }
      if (p.o === 2 && y < p.y + 0.7 && offen(p, (p.r ? z - j * S : x - i * S) - S / 2, 1, r * 0.55)) continue // durch die Tür
      const q = p.r ? raus(x, z, (i + 1) * S - T - r, (i + 1) * S + T + r, j * S - T, (j + 1) * S + T) : raus(x, z, i * S - T, (i + 1) * S + T, (j + 1) * S - T - r, (j + 1) * S + T + r); if (q) return q
    } else if (p.t === 0) { if (p.y + D > y + stufe && p.y < y + hoch) { const q = raus(x, z, i * S - r * 0.5, (i + 1) * S + r * 0.5, j * S - r * 0.5, (j + 1) * S + r * 0.5); if (q) return q } } else if (inZelle(p, x, z)) {
      const h = schraeg(p, x, z); if (h <= y + stufe || h - 0.3 >= y + hoch) continue
      // unter der Schräge: dorthin, wo sie höher ist, oder zur Seite hinaus
      const q = raus(x, z, i * S, (i + 1) * S, j * S, (j + 1) * S); if (!q) continue // genau auf der Kante
      const auf = (y + hoch + 0.3 - h) / (H / S); return q.depth < auf ? q : { nx: RX[p.r], nz: RZ[p.r], depth: auf + 0.01 }
    }
  }
  return null
}
/** Erstes Teil auf einer Strecke (t = 0–1) */
export function bkStrahl(ax: number, ay: number, az: number, bx: number, by: number, bz: number, /** auch Öffnungen treffen */ voll = false): { t: number; p: BkTeil; n: [number, number, number] } | null {
  if (!teile.size) return null
  const { S, H, D, T } = BK, dx = bx - ax, dy = by - ay, dz = bz - az; let best: { t: number; p: BkTeil; n: [number, number, number] } | null = null
  const x0 = Math.min(ax, bx) - S, x1 = Math.max(ax, bx) + S, z0 = Math.min(az, bz) - S, z1 = Math.max(az, bz) + S
  for (const p of teile.values()) {
    const px = p.i * S, pz = p.j * S; if (px > x1 || px + S < x0 || pz > z1 || pz + S < z0) continue
    if (p.t === 1) {
      const f0 = ay - schraeg(p, ax, az) + D / 2, f1 = by - schraeg(p, bx, bz) + D / 2; if (f0 * f1 > 0 || f0 === f1) continue
      const t = f0 / (f0 - f1); if (t <= 1e-4 || t > 1 || (best && t >= best.t) || !inZelle(p, ax + dx * t, az + dz * t)) continue
      const l = Math.hypot(H, S), s = Math.sign(f0) || 1; best = { t, p, n: [(-RX[p.r] * H * s) / l, (S * s) / l, (-RZ[p.r] * H * s) / l] }; continue
    }
    const q = p.t === 0 ? [px, px + S, p.y, p.y + D, pz, pz + S] : p.r ? [px + S - T, px + S + T, p.y, p.y + H, pz, pz + S] : [px, px + S, p.y, p.y + H, pz + S - T, pz + S + T]
    let a = -Infinity, b = Infinity, n: [number, number, number] = [0, 1, 0], ok = true
    for (const [o, d, lo, hi, e] of [[ax, dx, q[0], q[1], 0], [ay, dy, q[2], q[3], 1], [az, dz, q[4], q[5], 2]] as const) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break } continue }
      const u = (lo - o) / d, v = (hi - o) / d, m = Math.min(u, v); if (m > a) { a = m; n = [0, 0, 0]; n[e] = -Math.sign(d) } b = Math.min(b, Math.max(u, v))
    }
    if (ok && !voll && p.o) { const m = (a + b) / 2; if (offen(p, (p.r ? az + dz * m - pz : ax + dx * m - px) - S / 2, ay + dy * m - p.y)) continue }
    if (ok && a < b && a > 1e-4 && a <= 1 && (!best || a < best.t)) best = { t: a, p, n }
  }
  return best
}
/** Liegt der Punkt in einem Teil? (Kamera) */
export const bkIn = (x: number, y: number, z: number, r = 0.15): boolean => {
  if (!teile.size) return false
  for (let i = zelle(x - r) - 1; i <= zelle(x + r); i++) for (let j = zelle(z - r) - 1; j <= zelle(z + r); j++) for (const p of zellen.get(key(i, j)) ?? []) {
    if (p.t === 2) { if (y > p.y - r && y < p.y + BK.H + r && wandAb(p, x, z, r) < BK.T + r && !offen(p, (p.r ? z - p.j * BK.S : x - p.i * BK.S) - BK.S / 2, y - p.y, r)) return true } else if (inZelle(p, x, z)) { const h = p.t ? schraeg(p, x, z) : p.y + BK.D; if (y < h + r && y > h - BK.D - r) return true }
  }
  return false
}

export interface BkBlick { x: number; y: number; z: number; h: number; /** Blick nach oben (+) oder unten (−), rad */ hoch: number }
export type BkPlan = Pick<BkTeil, 't' | 'i' | 'j' | 'y' | 'r'>
/** Wohin käme das Teil? Es rastet an vorhandenen Teilen ein; ist der Platz belegt, geht es in Blickrichtung weiter (Schräge an Schräge, Wand auf Wand). */
export function bkPlan(w: BkBlick, t: BkForm, dreh = 0): BkPlan {
  const { H, D } = BK, i = zelle(w.x), j = zelle(w.z), r0 = ((Math.round(w.h / (Math.PI / 2)) % 4) + 4) % 4
  // Höhe, auf der ich stehe: der Boden oder ein Teil unter mir
  let y = w.y; const unter = (zellen.get(key(i, j)) ?? []).filter((p) => p.t !== 2).map((p) => ({ p, d: Math.abs((p.t ? schraeg(p, w.x, w.z) : p.y + D) - w.y) })).sort((a, b) => a.d - b.d)[0]
  if (unter && unter.d < 0.4) y = unter.p.t === 1 && unter.p.r === r0 ? unter.p.y + H : unter.p.y
  else { let bd = 1.1; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const p of zellen.get(key(a, b)) ?? []) for (const h of [p.y, p.y + H]) if (Math.abs(h - w.y) < bd) { bd = Math.abs(h - w.y); y = h } }
  if (t === 2) { const r = (r0 + dreh) % 4, q: BkPlan = { t, i: r === 3 ? i - 1 : i, j: r === 2 ? j - 1 : j, y, r: r % 2 }; for (let k = 0; k < 4 && bkBelegt(q); k++) q.y += H; return q }
  if (t === 1) { const q: BkPlan = { t, i: i + RX[r0], j: j + RZ[r0], y, r: (r0 + dreh) % 4 }; for (let k = 0; k < 3 && bkBelegt(q); k++) { q.i += RX[r0]; q.j += RZ[r0]; q.y += H } return q }
  if (w.hoch > 0.42) return { t, i, j, y: y + H, r: 0 }
  const q: BkPlan = { t, i, j, y, r: 0 }; if (w.hoch < -0.75 && !bkBelegt(q)) return q
  for (let k = 0; k < 2; k++) { q.i += RX[r0]; q.j += RZ[r0]; if (!bkBelegt(q)) break } return q
}
/** Mitte eines Teils (für Abstände und Effekte) */
export const bkMitte = (p: BkPlan): { x: number; y: number; z: number } => (p.t === 2 ? { x: (p.i + (p.r ? 1 : 0.5)) * BK.S, y: p.y + BK.H / 2, z: (p.j + (p.r ? 0.5 : 1)) * BK.S } : { x: (p.i + 0.5) * BK.S, y: p.y + (p.t ? BK.H / 2 : 0), z: (p.j + 0.5) * BK.S })
/** Stellen, an denen ein Teil auf dem Boden aufliegen kann */
export function bkFuss(p: BkPlan): Array<[number, number]> { const m = bkMitte(p), k = BK.S / 2 - 0.2; return p.t === 2 ? (p.r ? [[m.x, m.z], [m.x, m.z - k], [m.x, m.z + k]] : [[m.x, m.z], [m.x - k, m.z], [m.x + k, m.z]]) : [[m.x, m.z], [m.x - k, m.z - k], [m.x + k, m.z - k], [m.x - k, m.z + k], [m.x + k, m.z + k]] }
/** Nachricht eines Mitspielers prüfen */
export function bkLies(q: unknown, u: string): BkTeil | null {
  if (!Array.isArray(q) || q.length < 7) return null
  const [id, t, i, j, y, r, g, o] = q as unknown[], n = (v: unknown, m: number): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= m
  if (typeof id !== 'string' || !/^[\w-]{3,30}$/.test(id) || !n(t, 2) || t < 0 || !n(i, 1200) || !n(j, 1200) || !n(r, 3) || r < 0 || typeof y !== 'number' || !Number.isFinite(y) || y < -20 || y > 400) return null
  return { id, u, t: t as BkForm, i, j, y, r, g: g === 1, hp: BK.HP, ...(t === 2 && n(o, 3) && (o as number) > 0 ? { o: o as number } : {}) }
}
export const bkPack = (p: BkTeil): unknown[] => [p.id, p.t, p.i, p.j, Math.round(p.y * 1000) / 1000, p.r, p.g ? 1 : 0, ...(p.o ? [p.o] : [])]
/** Öffnung einer Wand ändern */
export function bkUmbau(id: string, o: number): boolean { const p = teile.get(id); if (!p || p.t !== 2 || !LOCH[o]) return false; if (o) p.o = o; else delete p.o; version++; return true }

// ── Polizei an gebauten Teilen ──
/** Teil, auf dem man steht */
export function bkUnter(x: number, z: number, y: number): BkTeil | null { let b: BkTeil | null = null, bd = 0.7; for (const p of zellen.get(key(zelle(x), zelle(z))) ?? []) if (p.t !== 2) { const d = Math.abs((p.t ? schraeg(p, x, z) : p.y + BK.D) - y); if (d < bd) { bd = d; b = p } } return b }
/** Kante in Richtung r: Mitte und ein Punkt `m` Meter weiter in diese Richtung */
const rand = (p: BkTeil, r: number, m: number): { x: number; z: number } => ({ x: (p.i + 0.5) * BK.S + RX[r] * (BK.S / 2 + m), z: (p.j + 0.5) * BK.S + RZ[r] * (BK.S / 2 + m) })
const hoehe = (p: BkTeil, r: number): number | null => (p.t === 0 ? p.y : r === p.r ? p.y + BK.H : r === (p.r + 2) % 4 ? p.y : null)
/** Weg über Schrägen und Platten zu jemandem, der oben steht: der nächste Punkt, zu dem man laufen soll. null = es führt kein Weg hinauf. */
export function bkPfad(von: { x: number; z: number; y: number }, zu: { x: number; z: number; y: number }, boden: (x: number, z: number, y: number) => number): { x: number; z: number } | null {
  const Z = bkUnter(zu.x, zu.z, zu.y); if (!Z) return null
  const hier = bkUnter(von.x, von.z, von.y), nach = new Map<BkTeil, { q: BkTeil; r: number } | null>([[Z, null]]), auf = [Z]
  const gesperrt = (p: BkTeil, r: number, y: number) => { const i = r === 3 ? p.i - 1 : p.i, j = r === 2 ? p.j - 1 : p.j; return (zellen.get(key(i, j)) ?? []).some((w) => w.t === 2 && w.r === r % 2 && w.o !== 2 && Math.abs(w.y - y) < 1) }
  let ein: { p: BkTeil; r: number; e: number } | null = null
  // vom Ziel rückwärts: Von welchem Teil kommt man auf dieses?
  for (let k = 0; k < auf.length && k < 400; k++) {
    const p = auf[k]; if (p === hier) break
    for (let r = 0; r < 4; r++) {
      const h = hoehe(p, r); if (h === null || gesperrt(p, r, h)) continue
      if (!hier) { const a = rand(p, r, 0.9), b = boden(a.x, a.z, h + 0.5); if (Math.abs(b - h) < 0.5) { const e = Math.hypot(a.x - von.x, a.z - von.z) + k * 2; if (!ein || e < ein.e) ein = { p, r, e } } }
      for (const q of zellen.get(key(p.i + RX[r], p.j + RZ[r])) ?? []) { if (q.t === 2 || nach.has(q)) continue; const g = hoehe(q, (r + 2) % 4); if (g !== null && Math.abs(g - h) < 0.4) { nach.set(q, { q: p, r: (r + 2) % 4 }); auf.push(q) } }
    }
  }
  if (hier) { const n = nach.get(hier); if (n === undefined) return null; if (!n) return { x: zu.x, z: zu.z }; return rand(hier, n.r, 0.7) }
  if (!ein) return null
  const a = rand(ein.p, ein.r, 1.1); return Math.hypot(a.x - von.x, a.z - von.z) > 1.3 && Math.hypot(rand(ein.p, ein.r, 0).x - von.x, rand(ein.p, ein.r, 0).z - von.z) > 1.3 ? a : rand(ein.p, ein.r, -1)
}
/** Worauf schießt man, wenn man nicht hinkommt? Erst, was im Weg ist, sonst der Boden unter den Füßen. */
export function bkHindernis(von: { x: number; z: number; y: number }, zu: { x: number; z: number; y: number }): BkTeil | null { return bkStrahl(von.x, von.y + 1.4, von.z, zu.x, zu.y + 1, zu.z)?.p ?? bkUnter(zu.x, zu.z, zu.y) }
