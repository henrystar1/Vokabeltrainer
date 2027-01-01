import { rund } from './winkel'
import type { Car, CarStats, Input } from './physics'
import type { HitBox } from './customData'
/** Der Autobahn-Ring unter der Stadt: eine eigene Welt weit draußen (Ebene −6), immer im Kreis, linksherum.
 *  Reine Daten und Rechnungen ohne three. Mesh: autobahnMesh.ts, Ablauf: autobahnSys.ts.
 *  Orte auf der Bahn: s = Strecke (m), q = seitlicher Versatz (+ = links, zur Innenseite). */
export const BAHN = -6
export const aufBahn = (lvl: number | undefined): boolean => lvl === BAHN
const CX = -7000, CZ = -7000, YB = -320, N = 1440, PI2 = Math.PI * 2
const radius = (a: number) => 1010 + 70 * Math.sin(2 * a + 0.6) + 34 * Math.sin(3 * a + 2)
/** halbe Fahrbahn: Spuren bei q = −6, −2, 2, 6, rechts Standstreifen, links die Wand */
export const SPUREN = [-6, -2, 2, 6] as const, LINKS = 10, RECHTS = 12, RAMPE = 17.4, DECKE = 8.6
interface Punkt { x: number; z: number; h: number; s: number; k: number }
const P: Punkt[] = []
{
  let s = 0
  for (let i = 0; i <= N; i++) { const a = (i / N) * PI2, r = radius(a), x = Math.sin(a) * r, z = Math.cos(a) * r; if (i) s += Math.hypot(x - P[i - 1].x, z - P[i - 1].z); P.push({ x, z, h: 0, s, k: 0 }) }
  for (let i = 0; i < N; i++) { const p = P[(i + N - 1) % N], n = P[i + 1]; P[i].h = Math.atan2(n.x - p.x, n.z - p.z) }
  P[N].h = P[0].h; for (let i = 0; i < N; i++) { const a = P[(i + N - 1) % N], b = P[i + 1]; P[i].k = rund(b.h - a.h) / (P[i + 1].s - P[i].s) / 2 } P[N].k = P[0].k
}
/** Länge einer Runde (m) */
export const LANG = P[N].s
export const mod = (s: number): number => ((s % LANG) + LANG) % LANG
/** kürzester Abstand entlang der Bahn von a nach b (−L/2 … L/2, + = b liegt voraus) */
export const voraus = (a: number, b: number): number => { const d = mod(b - a); return d > LANG / 2 ? d - LANG : d }

/* ---- Anschlüsse: Tor in der Stadt ↔ Ausfahrt und Auffahrt auf der Bahn ---- */
/** Mündung (x, z), h = Blick aus dem Tor hinaus */
export interface Anschluss { name: string; x: number; z: number; h: number; farbe: string; /** eigene Zufahrt vom Tor bis zur Straße (m), 0 = Tor steht direkt am Straßenende */ weg: number; bild: string }
/** Jedes Tor liegt in der Verlängerung einer Straße: Wer herauskommt, fährt einfach geradeaus weiter. */
export const ANSCHLUSS: readonly Anschluss[] = [
  { name: 'Autohaus und Villa', x: -888, z: 103, h: 0, farbe: '#ff4fa3', weg: 14, bild: 'auto' },
  { name: 'Schloss Falkenstein', x: -950, z: -462, h: 0, farbe: '#38bdf8', weg: 18, bild: 'schloss' },
  { name: 'Schule', x: -120, z: -734, h: 0, farbe: '#a78bfa', weg: 16, bild: 'schule' },
  { name: 'Innenstadt und Bank', x: 120, z: -734, h: 0, farbe: '#ffc83d', weg: 16, bild: 'bank' },
  { name: 'Hafen und Hafenstadt', x: 734, z: 720, h: -Math.PI / 2, farbe: '#ff7a3d', weg: 16, bild: 'schiff' },
  { name: 'Flughafen', x: 905, z: 2056, h: -Math.PI / 2, farbe: '#9fb4ff', weg: 62, bild: 'flug' },
  { name: 'Polizei und Krankenhaus', x: -734, z: 360, h: Math.PI / 2, farbe: '#ff5a5a', weg: 16, bild: 'kreuz' },
  { name: 'Raketenrampe', x: -720, z: 734, h: Math.PI, farbe: '#5eead4', weg: 16, bild: 'rakete' },
]
export const ANZ = ANSCHLUSS.length
/** Hier endet die Ausfahrspur im Tor */
export const ausS = (i: number): number => mod((LANG * i) / ANZ + 330)
/** Hier kommt man aus dem Tor auf die Bahn */
export const einS = (i: number): number => mod(ausS(i) + 80)
const VOR = 290, NACH = 300, weich = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) }
/** Wo ist rechts die Wand? Neben Aus- und Auffahrten wird die Bahn breiter. */
export function rechts(s: number): number {
  for (let i = 0; i < ANZ; i++) { const a = voraus(ausS(i), s); if (a <= 0 && a > -VOR) return RECHTS + (RAMPE - RECHTS) * weich((a + VOR) / 70); const e = voraus(einS(i), s); if (e >= 0 && e < NACH) return RECHTS + (RAMPE - RECHTS) * weich((NACH - e) / 110) }
  return RECHTS
}
/** Fährt das Auto gerade ins Ausfahrt-Tor? */
export function ausfahrt(s: number, q: number): number { if (q > -RECHTS - 0.4) return -1; for (let i = 0; i < ANZ; i++) { const a = voraus(ausS(i), s); if (a <= 0 && a > -12) return i } return -1 }
/** Die nächste Ausfahrt voraus */
export function naechste(s: number): { i: number; d: number } { let b = { i: 0, d: Infinity }; for (let i = 0; i < ANZ; i++) { const d = mod(ausS(i) - s); if (d < b.d) b = { i, d } } return b }

/* ---- Geheimes Versteck hinter der rechten Wand: jeder findet darin nur seine eigenen Sachen ---- */
export const VERSTECK = { s: mod(ausS(0) + 445), /** halbe Länge entlang der Bahn */ a: 15, /** Tiefe */ t: 20, /** halbe Torbreite */ tor: 4.2, h: 5.6 } as const
/** Zweites Versteck: der Tresorkeller unter dem Autohaus. Er hat kein Tor zur Bahn, nur der Besitzer kommt über die Treppe hinein. */
export const KELLER = { ...VERSTECK, s: mod(ausS(6) + 445) } as const
const HALLEN = [VERSTECK, KELLER] as const
const HQ = RECHTS + 0.7
/** Regal mit den versteckten Sachen und die Treppe hinauf ins Autohaus (s-Abstand zur Mitte, q) */
export const REGAL = { u: 11.2, q: -HQ - 17.6 }, TREPPE = { u: -13, q: -HQ - 17 }
export const STELLPLATZ: ReadonlyArray<{ u: number; q: number }> = [{ u: -9.5, q: -HQ - 9 }, { u: -5.2, q: -HQ - 15 }, { u: 0.4, q: -HQ - 15 }, { u: 5.8, q: -HQ - 15 }]
/** Fünf Podeste für die Kristalle, an der Stirnwand neben dem Regal */
export const PODEST: ReadonlyArray<{ u: number; q: number }> = [0, 1, 2, 3, 4].map((i) => ({ u: 13.4, q: -HQ - 3 - i * 2.5 }))
/** Im Keller: Gang hinüber zum Versteck an der Autobahn */
export const GANG = { u: 0, q: -HQ - 1.6 }
/** Oben im Autohaus: hier geht es zu Fuß hinunter */
export const LUKE_A = { x: -909.6, z: 135.4 }
/** ist das Geheimtor bei mir gerade offen? (nur Besitzer und Admins, wird von autobahnSys gesetzt) */
export const torStand = { auf: false }
/** In welcher Halle liegt der Ort? */
export const halleBei = (s: number, q: number): (typeof HALLEN)[number] | null => (q > -HQ + 0.2 ? null : HALLEN.find((H) => Math.abs(voraus(H.s, s)) < H.a + 0.6) ?? null)
export const imVersteck = (s: number, q: number): boolean => !!halleBei(s, q)
export const imKeller = (s: number, q: number): boolean => halleBei(s, q) === KELLER

/* ---- Lage ---- */
export const hoehe = (s: number): number => { const t = ((s - VERSTECK.s) / LANG) * PI2; return YB + 9 * Math.cos(4 * t) + 5 * Math.cos(7 * t) }
const steig = (s: number): number => { const f = PI2 / LANG, t = (s - VERSTECK.s) * f; return -f * (36 * Math.sin(4 * t) + 35 * Math.sin(7 * t)) }
/** Punkt der Mittellinie bei s, um q nach links versetzt */
export function ort(s: number, q = 0): { x: number; z: number; h: number; y: number } {
  s = mod(s); let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s <= s) a = m; else b = m }
  const p = P[a], n = P[a + 1], t = (s - p.s) / (n.s - p.s), h = p.h + rund(n.h - p.h) * t
  return { x: CX + p.x + (n.x - p.x) * t + Math.cos(h) * q, z: CZ + p.z + (n.z - p.z) * t - Math.sin(h) * q, h, y: hoehe(s) }
}
export interface Lage { s: number; q: number; h: number; k: number }
export function lage(x: number, z: number): Lage {
  x -= CX; z -= CZ; const w = Math.atan2(x, z), i0 = Math.floor(((w < 0 ? w + PI2 : w) / PI2) * N); let b: Lage = { s: 0, q: 0, h: 0, k: 0 }, bd = Infinity
  for (let j = -3; j <= 3; j++) {
    const i = (i0 + j + N) % N, p = P[i], n = P[i + 1], ex = n.x - p.x, ez = n.z - p.z, L = ex * ex + ez * ez, t = Math.max(0, Math.min(1, ((x - p.x) * ex + (z - p.z) * ez) / L)), dx = x - p.x - ex * t, dz = z - p.z - ez * t, d = Math.hypot(dx, dz)
    if (d < bd) { bd = d; const h = p.h + rund(n.h - p.h) * t; b = { s: mod(p.s + (n.s - p.s) * t), q: dx * Math.cos(h) - dz * Math.sin(h), h, k: p.k } }
  }
  return b
}
export const nahBahn = (x: number, z: number): boolean => Math.hypot(x - CX, z - CZ) < 1300
export const bahnY = (x: number, z: number): number => { const l = lage(x, z), H = halleBei(l.s, l.q); return hoehe(H ? H.s : l.s) }
/** Neigung der Fahrbahn in Blickrichtung h (rad, + = bergauf) */
export const bahnNick = (x: number, z: number, h: number): number => { const l = lage(x, z); return imVersteck(l.s, l.q) ? 0 : Math.atan(steig(l.s) * Math.cos(h - l.h)) }

/** Grenzen für etwas, das `e` Platz zur Seite und `f` nach vorn braucht. Liefert den erlaubten Ort und ob es an eine Wand stieß. */
export function halte(s: number, q: number, war: { s: number; q: number }, e: number, f = e): { s: number; q: number; wand: number } {
  const H = HALLEN.find((o) => war.q < -HQ + 0.3 && Math.abs(voraus(o.s, war.s)) < o.a + 1) ?? VERSTECK; let u = voraus(H.s, s), wand = 0; const tief = -HQ - H.t, warDrin = war.q < -HQ + 0.3 && Math.abs(voraus(H.s, war.s)) < H.a + 1, durch = H === VERSTECK && torStand.auf && Math.abs(u) < VERSTECK.tor - Math.min(e, 1.1)
  if (warDrin && !(durch && q > -HQ - 1)) {
    if (Math.abs(u) > H.a - f) { const n = Math.sign(u) * (H.a - f); wand = Math.abs(u - n); u = n }
    const hi = -HQ - e, lo = tief + e; if (q > hi && !durch) { wand = Math.max(wand, q - hi); q = hi } if (q < lo) { wand = Math.max(wand, lo - q); q = lo }
    return { s: mod(H.s + u), q, wand }
  }
  if (durch && q < -RECHTS + e) return { s, q: Math.max(q, tief + e), wand: 0 }
  const lo = -rechts(s) + e, hi = LINKS - e; if (q < lo) { wand = lo - q; q = lo } else if (q > hi) { wand = q - hi; q = hi }
  return { s, q, wand }
}
/** Figur zu Fuß: bleibt zwischen den Wänden */
export function bahnClamp(x: number, z: number, wx: number, wz: number): { x: number; z: number } {
  const l = lage(x, z), w = lage(wx, wz); let { s, q } = l
  { const u = voraus((halleBei(s, q) ?? VERSTECK).s, s), dq = q - REGAL.q, du = u - REGAL.u; if (Math.abs(du) < 2.5 && dq < 0.75 && q < -HQ) q = REGAL.q + 0.75 } // Regal
  const c = halte(s, q, w, 0.45); s = c.s; q = c.q; if (Math.abs(q - l.q) < 1e-6 && Math.abs(voraus(l.s, s)) < 1e-6) return { x, z }
  const o = ort(s, q); return { x: o.x, z: o.z }
}

/** Auf der Bahn läuft jedes Auto schneller */
export const bahnStats = (st: CarStats): CarStats => { const top = Math.max(st.top, Math.min(150, st.top * 1.45)); return { ...st, top, acc: Math.max(st.acc, Math.min(46, st.acc * 1.5)), turn: st.turn * 0.9 } }
/** Nach dem normalen Fahrschritt: der Kurve folgen, Spur halten, an den Wänden entlang rutschen */
export function bahnFolge(c: Car, r: Car, inp: Input, st: CarStats, dt: number, schaden: (v: number) => number): Car {
  const l0 = lage(c.x, c.z), l = lage(r.x, r.z); let { h, v, dmg, bump, hit } = r
  const drin = imVersteck(l0.s, l0.q), frei = !inp.left && !inp.right && !(inp.lenk && Math.abs(inp.lenk) > 0.05)
  if (!drin) {
    h += voraus(l0.s, l.s) * l.k // die Straße dreht sich unter dem Auto mit: geradeaus heißt der Kurve folgen
    const d = rund(l.h - h); if (frei && Math.abs(d) < 0.3 && v > 12) h += d * Math.min(1, dt * 1.6 * Math.min(1, v / 40))
  }
  const d = rund(h - l.h), a = Math.abs(Math.sin(d)), b = Math.abs(Math.cos(d)), g = halte(l.s, l.q, l0, a * st.len / 2 + b * st.wid / 2, b * st.len / 2 + a * st.wid / 2); let x = r.x, z = r.z
  if (g.wand > 0) {
    const o = ort(g.s, g.q), vn = Math.abs(v) * (drin ? 0.5 : a); x = o.x; z = o.z; dmg = Math.min(100, dmg + schaden(vn + Math.min(4, g.wand * 3)) * (drin ? 0.3 : 0.7))
    if (!drin && Math.abs(v) > 3) { const zur = rund((b > 0 && Math.cos(d) >= 0 ? l.h : l.h + Math.PI) - h); h += zur * Math.min(1, 7 * dt) }
    v *= 1 - Math.min(0.9, (drin ? 6 : 0.5 + vn * 0.06) * dt); bump = Math.max(bump, Math.min(1, Math.abs(v) / 60)); hit = Math.max(hit, Math.min(1, vn / 25))
  }
  return { ...r, x, z, h, v, dmg, bump, hit, lvl: BAHN, y: bahnY(x, z), vy: 0, fly: 0, offroad: false }
}

/* ---- Verkehr: jedes Auto fährt nach der Uhr. So sehen alle Spieler dieselben Autos, ganz ohne Netz. ---- */
export interface BahnAuto { n: number; spur: number; v: number; s0: number; kind: string; color: string }
const ZF = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const ARTEN: ReadonlyArray<{ n: number; v: number; k: readonly string[] }> = [
  { n: 20, v: 27, k: ['bus', 'pickup', 'suv', 'bus', 'oldtimer'] }, { n: 18, v: 42, k: ['kleinwagen', 'limousine', 'suv', 'kombi', 'muscle'] },
  { n: 15, v: 61, k: ['sportwagen', 'limousine', 'gt', 'rallye', 'cabrio'] }, { n: 12, v: 86, k: ['hypercar', 'supercar', 'sportwagen', 'gt', 'hypercar', 'rennwagen'] }]
const LACK = ['#e2e8f0', '#1e293b', '#b91c1c', '#1d4ed8', '#15803d', '#ca8a04', '#64748b', '#f97316', '#0e7490', '#f8fafc']
export const VERKEHR: readonly BahnAuto[] = ARTEN.flatMap((a, spur) => Array.from({ length: a.n }, (_, i): BahnAuto => { const n = spur * 100 + i; return { n, spur, v: a.v, s0: (LANG * (i + ZF(n) * 0.55)) / a.n, kind: a.k[Math.floor(ZF(n + 7) * a.k.length)], color: LACK[Math.floor(ZF(n + 13) * LACK.length)] } }))
/** Bohrfix-Kombis: schneller als alle anderen, immer links, mit Lichthupe (bohrfix.ts) */
export const DRAENGLER: readonly BahnAuto[] = [0, 1].map((i): BahnAuto => ({ n: 900 + i, spur: 3, v: 99, s0: (LANG * (i + 0.3)) / 2, kind: 'bohrfix', color: '#cf1019' }))
/** So weit voraus machen die anderen Platz (`dv` = wie viel schneller er ist) */
export const platzWeg = (dv: number): number => 45 + Math.max(0, dv) * 2.7
/** Ab diesem Abstand bremst ein Auto für ein langsameres vor ihm (`dv` = Unterschied in m/s); reicht bei 14 m/s² immer */
export const bremsWeg = (dv: number): number => 8 + Math.max(0, dv) * 0.8 + (Math.max(0, dv) ** 2) / 25
/** Fahrplan: Ort des Autos zur Uhrzeit t (s) */
export const planS = (a: BahnAuto, t: number): number => mod(a.s0 + a.v * t)

/* ---- Polizei auf der Bahn ---- */
/** Lenkt ein Polizeiauto über die Bahn zum Ziel und um den Verkehr herum. `zv` = Tempo des Ziels, `weg` = andere Autos */
export function bahnJagd(c: Car, ziel: { s: number; q: number; v: number }, weg: ReadonlyArray<{ s: number; q: number; v: number }>, seite = 0): Input {
  const l = lage(c.x, c.z), ds = voraus(l.s, ziel.s); let q = Math.abs(ds) < 45 ? ziel.q : 2 + seite * 4, v = Math.max(14, ziel.v + Math.max(-14, Math.min(30, (ds - 3) * 0.45))); if (ds < -40) v = Math.max(12, ziel.v - 18)
  const eng = (x: number) => { let m = 1e9; for (const w of weg) { const d = voraus(l.s, w.s); if (d > -5 && d < 12 + Math.max(0, c.v - w.v) * 2.2 && Math.abs(w.q - x) < 2.5) m = Math.min(m, d) } return m }
  if (eng(q) < 1e9 && !(Math.abs(ds) < 20)) { let b = q, bw = -1; for (const x of [...SPUREN, -9.6]) { const e = Math.min(300, eng(x)) - Math.abs(x - l.q) * 6; if (e > bw || bw < 0 && b === q) { bw = e; b = x } } q = b; const e = eng(q); if (e < 9) v = Math.min(v, 22) }
  q = Math.max(-10.6, Math.min(8.6, q)); const soll = Math.max(-0.24, Math.min(0.24, ((q - l.q) * 1.3) / Math.max(12, c.v))), d = rund(l.h + soll - c.h)
  return { gas: c.v < v, brake: c.v > v + 5, left: false, right: false, lenk: Math.max(-1, Math.min(1, d * 4)) }
}

/* ---- Tore in der Stadt ---- */
/** Ort im Tor: v = nach draußen, u = links davon */
export const imTor = (a: Anschluss, x: number, z: number): { u: number; v: number } => { const s = Math.sin(a.h), c = Math.cos(a.h), dx = x - a.x, dz = z - a.z; return { u: dx * c - dz * s, v: dx * s + dz * c } }
export const torOrt = (a: Anschluss, u: number, v: number): { x: number; z: number } => ({ x: a.x + Math.cos(a.h) * u + Math.sin(a.h) * v, z: a.z - Math.sin(a.h) * u + Math.cos(a.h) * v })
export const TORB = { b: 6.7, t: 14, h: 5.4 }
/** Wer mit dem Auto tief genug im Tor steht, kommt auf die Autobahn */
export function einfahrt(x: number, z: number): number { for (let i = 0; i < ANZ; i++) { const a = ANSCHLUSS[i]; if (Math.abs(a.x - x) > 20 || Math.abs(a.z - z) > 20) continue; const { u, v } = imTor(a, x, z); if (v < -3 && v > -TORB.t && Math.abs(u) < TORB.b) return i } return -1 }
/** Seitenwände, Trennwand und Rückwand als feste Kästen */
export const torKaesten = (boden: (x: number, z: number) => number): HitBox[] => ANSCHLUSS.flatMap((a) => ([[-TORB.b - 0.3, -TORB.b + 0.2, -TORB.t, 0], [TORB.b - 0.2, TORB.b + 0.3, -TORB.t, 0], [-0.3, 0.3, -TORB.t, -9.5], [-TORB.b, TORB.b, -TORB.t - 0.4, -TORB.t]] as const).map(([u0, u1, v0, v1]) => { const p = torOrt(a, u0, v0), q = torOrt(a, u1, v1), y = boden(a.x, a.z); return { x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), y0: y - 0.5, y1: y + TORB.h } }))
/** Für Karten: Wer auf der Bahn ist, steht bei der nächsten Ausfahrt */
export const kartenOrt = <T extends { x: number; z: number }>(p: T, lvl: number | undefined): T => { if (lvl !== BAHN) return p; const a = ANSCHLUSS[naechste(lage(p.x, p.z).s).i]; return { ...p, x: a.x, z: a.z } }
