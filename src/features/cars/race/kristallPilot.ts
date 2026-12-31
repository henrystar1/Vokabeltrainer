import { ANSCHLUSS, ANZ, BAHN, LANG, RECHTS, SPUREN, ausS, einS, lage, mod, rechts, torOrt, voraus } from './autobahn'
import type { Car, Input } from './physics'
import { streetRoute, type Pt } from './route'
import { rund } from './winkel'
/** Autopilot des Kristall 300: sucht die schnellste Strecke (Straße, Autobahn-Ring, Luft) und fährt sie. Reine Logik. */
export const TEMPO = { stadt: 26, bahn: 112, luft: 70 } as const
/** Schneller fährt der Autopilot auf der Bahn nicht (m/s) */
export const BAHN_MAX = 128
export type Etappe = { art: 'stadt'; pts: Pt[] } | { art: 'luft'; x: number; z: number } | { art: 'bahn'; ein: number; aus: number }
const RAND = 734, inStadt = (x: number, z: number) => Math.abs(x) <= RAND && Math.abs(z) <= RAND
const laenge = (p: readonly Pt[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l }
/** Vor dem Tor: gerade davor, damit man mittig hineinfährt */
const vorTor = (i: number, v: number): Pt => { const p = torOrt(ANSCHLUSS[i], 3.4, v); return [p.x, p.z] }
const ausTor = (i: number, v: number): Pt => { const p = torOrt(ANSCHLUSS[i], -3.5, v); return [p.x, p.z] }
interface Weg { t: number; e: Etappe[] }
/** Oben von a nach b: in der Stadt auf Straßen, im Gelände durch die Luft */
function oben(ax: number, az: number, bx: number, bz: number): Weg {
  const d = Math.hypot(bx - ax, bz - az), A = inStadt(ax, az), B = inStadt(bx, bz)
  if (A && B) { let p = streetRoute(ax, az, bx, bz); const ab = (v: number) => Math.abs(v - Math.round(v / 120) * 120); if (p.length > 3 && Math.min(ab(bx), ab(bz)) > 12) p = p.slice(0, -1); // Ziel im Haus: auf der Straße davor halten
    return { t: laenge(p) / TEMPO.stadt + p.length * 1.5, e: [{ art: 'stadt', pts: p }] } }
  return d < 45 ? { t: d / 12, e: [{ art: 'stadt', pts: [[ax, az], [bx, bz]] }] } : { t: d / TEMPO.luft + 9, e: [{ art: 'luft', x: bx, z: bz }] }
}
/** Schnellster Weg. `von.lvl` −6 heißt: Ich bin schon auf der Bahn. */
export function plane(von: { x: number; z: number; lvl: number }, nach: { x: number; z: number }): Weg {
  const zumTor = (i: number): Weg => { const v = ANSCHLUSS[i].weg + 24, p = vorTor(i, v), w = oben(von.x, von.z, p[0], p[1]), rein: Pt[] = [p, vorTor(i, 8), vorTor(i, -9)], l = w.e[w.e.length - 1]; return l.art === 'stadt' ? { t: w.t + v / 14, e: [...w.e.slice(0, -1), { art: 'stadt', pts: [...l.pts, ...rein] }] } : { t: w.t + v / 14, e: [...w.e, { art: 'stadt', pts: rein }] } }
  const vomTor = (j: number): Weg => { const v = ANSCHLUSS[j].weg + 16, p = ausTor(j, v), w = oben(p[0], p[1], nach.x, nach.z), raus: Pt[] = [ausTor(j, 2), p], l = w.e[0]; return l.art === 'stadt' ? { t: w.t + v / 16, e: [{ art: 'stadt', pts: [...raus, ...l.pts.slice(1)] }, ...w.e.slice(1)] } : { t: w.t + v / 16, e: [{ art: 'stadt', pts: raus }, ...w.e] } }
  const raus = Array.from({ length: ANZ }, (_, j) => vomTor(j))
  if (von.lvl === BAHN) { const s = lage(von.x, von.z).s; let b: Weg | null = null; raus.forEach((r, j) => { let d = mod(ausS(j) - s); if (d < 180) d += LANG; const t = d / TEMPO.bahn + 5 + r.t; if (!b || t < b.t) b = { t, e: [{ art: 'bahn', ein: -1, aus: j }, ...r.e] } }); return b! }
  let b = oben(von.x, von.z, nach.x, nach.z); const rein = Array.from({ length: ANZ }, (_, i) => zumTor(i))
  for (let i = 0; i < ANZ; i++) for (let j = 0; j < ANZ; j++) { if (i === j) continue; const t = rein[i].t + mod(ausS(j) - einS(i)) / TEMPO.bahn + 8 + raus[j].t; if (t < b.t) b = { t, e: [...rein[i].e, { art: 'bahn', ein: i, aus: j }, ...raus[j].e] } }
  return b
}
/** Was als Nächstes kommt, für die Anzeige */
export const etappenText = (e: Etappe | undefined): string => (!e ? '' : e.art === 'luft' ? 'fliegt' : e.art === 'stadt' ? 'fährt auf der Straße' : `Autobahn bis ${ANSCHLUSS[e.aus].name}`)

export interface Pilot { e: Etappe[]; i: number; /** nächster Punkt */ k: number; /** steht seit (s) */ steht: number; /** überfliegt ein Hindernis noch so lange (s) */ hops: number; rueck: number }
export const neuerPilot = (w: Weg): Pilot => ({ e: w.e, i: 0, k: 1, steht: 0, hops: 0, rueck: 0 })
export interface Umwelt { /** Boden oder Dach unter dem Auto und voraus: höchster Punkt */ hoch: (x: number, z: number) => number; boden: (x: number, z: number) => number; /** freie Strecke nach vorn (m) */ frei: (weit: number) => number; /** andere auf der Bahn */ verkehr: () => ReadonlyArray<{ s: number; q: number; v: number }> }
export interface Befehl { inp: Input; flug: boolean; fertig: boolean }
const LEER: Input = { gas: false, brake: false, left: false, right: false }
const lenk = (c: Car, ziel: number, k = 2.6) => Math.max(-1, Math.min(1, rund(ziel - c.h) * k))
/** Ein Schritt: welche Tasten würde der Autopilot drücken? */
export function steuere(p: Pilot, c: Car, u: Umwelt, dt: number): Befehl {
  let e = p.e[p.i]; const y = c.y ?? 0
  // Auf der Bahn angekommen oder wieder oben: Etappe wechseln
  if (e?.art === 'stadt' && c.lvl === BAHN) { while (p.e[p.i] && p.e[p.i].art !== 'bahn') p.i++; p.k = 1; e = p.e[p.i] }
  if (e?.art === 'bahn' && c.lvl !== BAHN && p.steht < 0) { p.i++; p.k = 1; p.steht = 0; e = p.e[p.i] }
  if (!e) return { inp: { ...LEER, brake: c.v > 1, sink: y > u.boden(c.x, c.z) + 0.3 }, flug: y > u.boden(c.x, c.z) + 1, fertig: true }
  if (e.art === 'bahn') { p.steht = -1; return { inp: bahnPilot(c, e.aus, u.verkehr()), flug: false, fertig: false } }
  if (e.art === 'luft') {
    const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz), H = u.boden(c.x, c.z); let hoch = u.hoch(c.x, c.z); for (const w of [25, 55, 95, 140]) if (w < d + 10) hoch = Math.max(hoch, u.hoch(c.x + (dx / d) * w, c.z + (dz / d) * w))
    if (d < 9) { if (y < u.boden(c.x, c.z) + 1) { p.i++; p.k = 1; return { inp: { ...LEER, brake: c.v > 1 }, flug: false, fertig: p.i >= p.e.length } } return { inp: { ...LEER, brake: c.v > 1.5, sink: c.v < 6 }, flug: true, fertig: false } }
    const nah = d < 90, soll = nah ? Math.max(H + 9, u.hoch(c.x + (dx / d) * 12, c.z + (dz / d) * 12) + 7) : hoch + 24, vz = nah ? Math.max(5, d * 0.45) : 85, quer = Math.abs(rund(Math.atan2(dx, dz) - c.h)), steigt = y < soll - 14
    return { inp: { gas: c.v < (quer > 0.6 ? 14 : steigt ? 18 : vz), brake: c.v > (quer > 0.6 ? 18 : steigt ? 26 : vz + 4), left: false, right: false, lenk: lenk(c, Math.atan2(dx, dz)), fly: y < soll - 2, sink: y > soll + 6 }, flug: true, fertig: false }
  }
  // Straße: dem Weg folgen, rechts fahren, vor Ecken und Hindernissen bremsen
  const P = e.pts; while (p.k < P.length - 1) { const a = P[p.k - 1], b = P[p.k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = ((c.x - a[0]) * (b[0] - a[0]) + (c.z - a[1]) * (b[1] - a[1])) / L; const q = P[p.k + 1], eck = Math.abs(rund(Math.atan2(q[0] - b[0], q[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))); if (t > L - (eck > 0.5 ? 7 : 3)) p.k++; else break }
  const a = P[p.k - 1], b = P[p.k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, t = Math.max(0, (c.x - a[0]) * ux + (c.z - a[1]) * uz), rest = L - t, letzter = p.k >= P.length - 1, imTor = p.e[p.i + 1]?.art === 'bahn' && p.k >= P.length - 2
  if (letzter && rest < 5) { p.i++; p.k = 1; p.steht = 0; return { inp: { ...LEER, brake: !p.e[p.i] }, flug: false, fertig: p.i >= p.e.length } }
  const rand = L > 45 && !imTor && inStadt(c.x, c.z) ? 4.6 * Math.min(1, t / 14, rest / 14) : 0, vor = Math.min(rest, 7 + Math.max(0, c.v) * 0.55), zx = a[0] + ux * (t + vor) - uz * rand, zz = a[1] + uz * (t + vor) + ux * rand, ziel = Math.atan2(zx - c.x, zz - c.z), quer = Math.abs(rund(ziel - c.h))
  let vz = imTor ? 13 : 30; { let d = rest; for (let k = p.k; k < P.length - 1 && d < 90; k++) { const m = P[k], n = P[k + 1], v = P[k - 1], w = Math.abs(rund(Math.atan2(n[0] - m[0], n[1] - m[1]) - Math.atan2(m[0] - v[0], m[1] - v[1]))), ve = Math.max(6.5, 30 - w * 16); vz = Math.min(vz, Math.sqrt(ve * ve + 2 * 13 * Math.max(0, d - 6))); d += Math.hypot(n[0] - m[0], n[1] - m[1]) } if (!p.e[p.i + 1] && d < 90) vz = Math.min(vz, Math.sqrt(9 + 2 * 11 * Math.max(0, d - 4))) } if (quer > 0.5) vz = Math.min(vz, 8)
  const fr = p.hops > 0 ? 99 : u.frei(8 + c.v * 1.5); if (fr < 90) vz = Math.min(vz, Math.max(0, (fr - 5) * 1.1))
  // Steckt fest: kurz zurück, dann einfach darüber hinweg
  p.steht = Math.abs(c.v) < 1.2 ? p.steht + dt : Math.max(0, p.steht - dt * 2); if (p.steht > 2.6 && p.hops <= 0) { p.hops = 4.5; p.steht = 0 }
  if (p.hops > 0) { p.hops -= dt; const H = u.hoch(c.x, c.z), ok = y > H + 7; return { inp: { gas: ok && c.v < 14, brake: c.v > 18, left: false, right: false, lenk: lenk(c, ziel), fly: !ok }, flug: p.hops > 0 || y > H + 1.5, fertig: false } }
  const luft = y > u.boden(c.x, c.z) + 1.5; return { inp: { gas: c.v < vz, brake: c.v > vz + 2.5, left: false, right: false, lenk: lenk(c, ziel), sink: luft }, flug: luft, fertig: false }
}
/** Auf der Bahn: schnell auf der freien Spur, rechtzeitig nach rechts, in die Ausfahrt. Fährt nur so schnell, dass es hinter jedem Vordermann noch zum Bremsen reicht. */
export function bahnPilot(c: Car, aus: number, weg: ReadonlyArray<{ s: number; q: number; v: number }>): Input {
  const l = lage(c.x, c.z), d = mod(ausS(aus) - l.s), nah = weg.map((w) => ({ e: voraus(l.s, w.s), q: w.q, v: w.v })).filter((w) => w.e > -9 && w.e < 420)
  // Höchsttempo auf dem Streifen um x
  const darf = (x: number) => { let m = BAHN_MAX; for (const w of nah) if (Math.abs(w.q - x) < 2.9 && w.e > 0) m = Math.min(m, Math.max(0, w.v) * 0.95 + Math.sqrt(2 * 15 * Math.max(0, w.e - 11))); return m }
  // Steht auf dem Weg zur Spur x jemand neben oder dicht vor mir?
  const zu = (x: number) => nah.some((w) => w.e < 9 + Math.max(0, c.v - w.v) * 1.5 && w.e > -9 - Math.max(0, w.v - c.v) * 1.5 && w.q > Math.min(x, l.q) - 2.8 && w.q < Math.max(x, l.q) + 2.8 && Math.abs(w.q - l.q) > 2.2)
  let v = BAHN_MAX, q = l.q
  if (d < 200 && l.q < -7) { q = d < 170 || l.q < -RECHTS ? Math.max(-14.7, -rechts(l.s) + 1.9) : -10; v = Math.max(26, Math.min(70, 24 + d * 0.3)) }
  else if (d < 1350) { q = d < 235 ? -13.4 : -9.8; v = Math.max(40, Math.min(150, 40 + (d - 230) * 0.16)); if (zu(q)) q = SPUREN.reduce((a, x) => (Math.abs(x - l.q) < Math.abs(a - l.q) ? x : a)) }
  else { let bw = -1e9; for (const x of SPUREN) { const e = darf(x) - Math.abs(x - l.q) * 1.6 + (x === 2 ? 2 : 0) - (Math.abs(x - l.q) > 1.5 && zu(x) ? 500 : 0); if (e > bw) { bw = e; q = x } } }
  v = Math.min(v, darf(l.q), Math.abs(q - l.q) < 4.5 ? darf(q) : BAHN_MAX)
  const soll = Math.max(-0.12, Math.min(0.12, ((q - l.q) * 1.3) / Math.max(14, c.v))), dh = rund(l.h + soll - c.h), br = c.v > v + 3 && Math.abs(dh) < 0.03; return { gas: c.v < v, brake: br, left: false, right: false, lenk: Math.max(-1, Math.min(1, dh * 4)) * (br ? 0 : 1) }
}
