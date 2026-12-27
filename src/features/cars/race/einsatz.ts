import { CITY, city, type Bld } from './city'
import { burnable } from './fire'
import { doorSide, layoutOf } from './interior'
import { panesOf } from './panes'
import { streetRoute, type Pt } from './route'

/** Einsätze für Feuerwehr, Sanitäter und Polizei. Was wann wo passiert und wo die Bot-Fahrzeuge gerade sind, folgt nur aus der Uhrzeit:
 *  Alle Geräte rechnen dasselbe aus, ohne Nachrichten. Gesendet wird nur, was Menschen dazu beitragen. */
export const SLOT = 300_000, DAUER = 235_000, SPEED = 19, BOT_AUS = 1.25
export type Art = 'kueche' | 'unfall' | 'notfall'
export type Dienst = 'f' | 'm' | 'p'
/** Brandherd: Fenster (außen) und Stelle im Zimmer dahinter; `ab` = Sekunden bis er auf dieses Zimmer übergreift */
export interface Herd { x: number; y: number; z: number; nx: number; nz: number; ix: number; iy: number; iz: number; stock: number; ab: number }
export interface Einsatz { slot: number; art: Art; startMs: number; endMs: number; x: number; z: number; /** Richtung der Straße, in der alle parken */ h: number; b?: Bld; tuer?: { x: number; z: number; nx: number; nz: number }; herde: Herd[]; opfer: { x: number; z: number; h: number } | null; wracks: Array<{ x: number; z: number; h: number; kind: string; color: string }>; /** gesperrte Straße zwischen zwei Kreuzungen */ zu: [number, number, number, number] | null }

const rnd = (n: number, k: number) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
export interface Kante { i: number; j: number; ns: boolean }
/** Straßenstücke der Stadt, auf denen ein Unfall liegen kann */
export function kanten(ok: (a: { i: number; j: number }, b: { i: number; j: number }) => boolean): Kante[] { const K = CITY.K - 1, l: Kante[] = []; for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) { if (j < K && ok({ i, j }, { i, j: j + 1 })) l.push({ i, j, ns: true }); if (i < K && ok({ i, j }, { i: i + 1, j })) l.push({ i, j, ns: false }) } return l }

export function herdeVon(b: Bld, slot: number): Herd[] {
  const L = layoutOf(b), s = Math.min(3, L.floors), T = tuerVon(b), f0 = Math.floor(rnd(slot, 5) * s), l = panesOf(b).filter((p) => p.nx === T.nx && p.nz === T.nz).map((p) => ({ p, f: Math.floor(p.y / L.fh) })).filter((q) => q.f < s && q.f >= 0); if (!l.length) return []
  const own = l.filter((q) => q.f === f0), a = (own.length ? own : l)[Math.floor(rnd(slot, 6) * (own.length ? own : l).length)], out = [a]
  // greift auf die Nachbarzimmer über: gleiche Seite, nah dran, gern ein Stockwerk höher
  for (let n = 1; n < 4; n++) { const c = l.filter((q) => q.p.nx === a.p.nx && q.p.nz === a.p.nz && !out.some((o) => Math.hypot(o.p.x - q.p.x, o.p.z - q.p.z, o.p.y - q.p.y) < 2.6)).sort((u, v) => dist(u, a) - dist(v, a)); if (!c[0]) break; out.push(c[0]) }
  return out.map((q, i) => ({ x: q.p.x + q.p.nx * 0.3, y: q.p.y, z: q.p.z + q.p.nz * 0.3, nx: q.p.nx, nz: q.p.nz, ix: q.p.x - q.p.nx * 1.5, iy: q.f * L.fh + (q.f ? 0.06 : 0.3), iz: q.p.z - q.p.nz * 1.5, stock: q.f, ab: [0, 45, 80, 115][i] }))
}
const dist = (u: { p: { x: number; y: number; z: number } }, v: { p: { x: number; y: number; z: number } }) => Math.hypot(u.p.x - v.p.x, u.p.z - v.p.z) + Math.abs(u.p.y - v.p.y) * 0.7

export function tuerVon(b: Bld): { x: number; z: number; nx: number; nz: number } { const s = doorSide(b), nx = [0, -1, 0, 1][s], nz = [-1, 0, 1, 0][s]; return { x: b.x + (nx * b.w) / 2, z: b.z + (nz * b.d) / 2, nx, nz } }

let haeuser: Bld[] | null = null
const lager = new Map<string, Einsatz | null>()
export function einsatzVon(slot: number, edges: readonly Kante[]): Einsatz | null {
  const key = `${slot}|${edges.length}`, hit = lager.get(key); if (hit !== undefined) return hit
  const r = rnd(slot, 1), art: Art = r < 0.45 || !edges.length ? 'kueche' : r < 0.75 ? 'unfall' : 'notfall', startMs = slot * SLOT + 15_000 + Math.floor(rnd(slot, 2) * 30_000), P = CITY.pitch
  let e: Einsatz | null = null; const base = { slot, startMs, endMs: startMs + DAUER, wracks: [] as Einsatz['wracks'], herde: [] as Herd[], zu: null as Einsatz['zu'], opfer: null as Einsatz['opfer'] }
  if (art === 'kueche') {
    haeuser ??= burnable().filter((b) => { const t = tuerVon(b), rx = Math.round((t.x + t.nx * 20) / P) * P, rz = Math.round((t.z + t.nz * 20) / P) * P; return (t.nx ? Math.abs(rx - t.x) : Math.abs(rz - t.z)) < 34 && Math.max(Math.abs(t.x), Math.abs(t.z)) < CITY.half - 30 })
    const b = haeuser[Math.floor(rnd(slot, 3) * haeuser.length)]
    if (b) { const t = tuerVon(b), x = t.nx ? Math.round((t.x + t.nx * 20) / P) * P - t.nx * 4 : t.x, z = t.nz ? Math.round((t.z + t.nz * 20) / P) * P - t.nz * 4 : t.z, herde = herdeVon(b, slot); if (herde.length) e = { ...base, art, x, z, h: t.nx ? 0 : Math.PI / 2, b, tuer: t, herde, opfer: rnd(slot, 7) < 0.6 ? { x: t.x + t.nx * 4.5 + t.nz * 3, z: t.z + t.nz * 4.5 + t.nx * 3, h: rnd(slot, 8) * 6 } : null } }
  } else {
    const k = edges[Math.floor(rnd(slot, 3) * edges.length)], mx = k.i * P + (k.ns ? 0 : P / 2), mz = k.j * P + (k.ns ? P / 2 : 0), h = k.ns ? 0 : Math.PI / 2, at = (u: number, v: number) => ({ x: mx + Math.sin(h) * u + Math.cos(h) * v, z: mz + Math.cos(h) * u - Math.sin(h) * v })
    if (art === 'unfall') {
      const a = at(-2.2, 1.4), c = at(2.6, -1.2), kinds = ['limousine', 'kombi', 'suv', 'kleinwagen', 'pickup'], cols = ['#b91c1c', '#1d4ed8', '#e5e7eb', '#334155', '#ca8a04'], pick = (n: number) => ({ kind: kinds[Math.floor(rnd(slot, n) * 5)], color: cols[Math.floor(rnd(slot, n + 1) * 5)] })
      const o = at(0.5, 5.4), f = at(-0.4, 1.2); e = { ...base, art, x: mx, z: mz, h, wracks: [{ ...a, h: h + 0.5, ...pick(10) }, { ...c, h: h + 2.4, ...pick(12) }], opfer: { ...o, h: h + 1.2 }, zu: [k.i, k.j, k.i + (k.ns ? 0 : 1), k.j + (k.ns ? 1 : 0)], herde: rnd(slot, 9) < 0.6 ? [{ x: f.x, y: 1, z: f.z, nx: 0, nz: 0, ix: f.x, iy: 0, iz: f.z, stock: 0, ab: 12 }] : [] }
    } else { const o = at(rnd(slot, 9) * 40 - 20, 9.4), p = at(0, 0); e = { ...base, art, x: p.x + (o.x - p.x) * 0.45, z: p.z + (o.z - p.z) * 0.45, h, opfer: { ...o, h: rnd(slot, 8) * 6 } } }
  }
  if (lager.size > 12) lager.clear(); lager.set(key, e); return e
}
export const einsatzJetzt = (ms: number, edges: readonly Kante[]): Einsatz | null => { const e = einsatzVon(Math.floor(ms / SLOT), edges); return e && ms >= e.startMs && ms < e.endMs ? e : null }

/** Wie stark der Herd ohne Löschen brennt (0–1): er wächst und kommt erst nach `ab` Sekunden dazu */
export const wachs = (h: Herd, t: number): number => (t < h.ab ? 0 : Math.min(1, 0.25 + (t - h.ab) / 45))

// ── Fahrzeuge der Bots: eine Fahrt ist eine Linie, die Stelle folgt aus der Zeit ──
export interface Fahrt { pts: Pt[]; len: number }
/** rechte Fahrspur: Linie um `s` m nach rechts versetzt, Ecken sauber geschnitten */
export function fahrt(from: { x: number; z: number }, to: { x: number; z: number }, s = 3): Fahrt {
  const r0 = streetRoute(from.x, from.z, to.x, to.z), r = r0.filter((p, i) => !i || Math.hypot(p[0] - r0[i - 1][0], p[1] - r0[i - 1][1]) > 0.6), pts: Pt[] = r.map((p, i) => {
    if (i === 0 || i === r.length - 1) return p
    const a = r[i - 1], b = r[i + 1], u = norm(p[0] - a[0], p[1] - a[1]), v = norm(b[0] - p[0], b[1] - p[1]), dot = u[0] * v[0] + u[1] * v[1]; if (dot < -0.6) return p
    // rechts von (dx, dz) ist (−dz, dx) gespiegelt: Fahrtrichtung +z hat rechts bei −x
    const n1 = [-u[1], u[0]], n2 = [-v[1], v[0]], k = s / Math.max(0.35, 1 + dot); return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k]
  })
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { pts, len }
}
const norm = (x: number, z: number): Pt => { const l = Math.hypot(x, z) || 1; return [x / l, z / l] }
export const fahrzeit = (f: Fahrt, v = SPEED): number => f.len / v + 3
/** Weg nach `t` Sekunden: 2 s anfahren, am Ende weich bremsen */
export function weg(f: Fahrt, t: number, v = SPEED): number { const T = fahrzeit(f, v), a = 2, b = 4; if (t <= 0) return 0; if (t >= T) return f.len; const u = t < a ? (t * t) / (2 * a) : t > T - b ? T - a / 2 - b / 2 - ((T - t) ** 2) / (2 * b) : t - a / 2; return (f.len * u) / (T - a / 2 - b / 2) }
export function stelle(f: Fahrt, d: number): { x: number; z: number; h: number } {
  const at = (q: number): Pt => { let r = Math.max(0, Math.min(f.len, q)); for (let i = 1; i < f.pts.length; i++) { const a = f.pts[i - 1], b = f.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (r <= l || i === f.pts.length - 1) { const k = l ? Math.min(1, r / l) : 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] } r -= l } return f.pts[0] }
  // vorn und hinten je 3,5 m: so schwenkt das Auto weich um die Ecke
  const p = at(d - 3.5), q = at(d + 3.5), dx = q[0] - p[0], dz = q[1] - p[1]; return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, h: Math.atan2(dx, dz) }
}
/** Position auf einem Fußweg aus Punkten nach `t` Sekunden */
export function lauf(p: ReadonlyArray<readonly [number, number]>, t: number, v = 3.2): { x: number; z: number; h: number; da: boolean } {
  let r = Math.max(0, t * v), h = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); h = Math.atan2(b[0] - a[0], b[1] - a[1]); if (r < l) return { x: a[0] + ((b[0] - a[0]) * r) / l, z: a[1] + ((b[1] - a[1]) * r) / l, h, da: false }; r -= l } const e = p[p.length - 1]; return { x: e[0], z: e[1], h, da: true }
}
export const lauflang = (p: ReadonlyArray<readonly [number, number]>): number => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l }

export const TITEL: Record<Art, string> = { kueche: 'Küchenbrand', unfall: 'Verkehrsunfall', notfall: 'Person bewusstlos' }
export const wasTun = (a: Art, d: Dienst): boolean => (a === 'kueche' ? d !== 'p' : a === 'unfall' ? true : d === 'm')
/** Übersicht aller Häuser nur für Tests */
export const brandHaeuser = (): number => city().buildings.length && burnable().length
