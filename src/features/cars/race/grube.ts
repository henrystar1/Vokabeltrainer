import { hillH } from './mountains'
/** Erzgrube „Goldader“: ein Fels aus Würfeln im Ostberg, südlich vom Stollen Maulwurf. Man gräbt frei nach vorn, links, rechts, oben und unten; in Adern stecken Kohle, Eisen, Kupfer, Silber, Gold und Edelsteine.
 *  Reine Daten und Rechnungen (Ebene −4 der Figur). Mesh: grubeMesh.ts, Ablauf: grubeSys.ts. */
export const GR = { /** Zellengröße */ c: 2.4, x0: 266, /** Beginn des Einschnitts */ e0: 243, z: 1432, nx: 34, ny: 18, nz: 21, /** Zellenreihe, deren Boden auf y = 0 liegt */ b0: 8, /** halbe Breite des Einschnitts */ hw: 3.3 }
const Z0 = GR.z - (GR.nz * GR.c) / 2, Y0 = -GR.b0 * GR.c
export const AIR = 0, LEHM = 1, SCHIEFER = 2, GRANIT = 3, FEST = 9
export const ERZE: ReadonlyArray<{ t: number; name: string; wert: number; farbe: number; adern: number; lang: number; tief: number }> = [
  { t: 10, name: 'Kohle', wert: 3, farbe: 0x17181c, adern: 26, lang: 8, tief: 0 }, { t: 11, name: 'Eisen', wert: 5, farbe: 0xa8542c, adern: 22, lang: 7, tief: 0 }, { t: 12, name: 'Kupfer', wert: 8, farbe: 0x2fa58c, adern: 16, lang: 6, tief: 0.2 }, { t: 13, name: 'Silber', wert: 16, farbe: 0xdfe6ee, adern: 14, lang: 5, tief: 0.4 },
  { t: 14, name: 'Gold', wert: 28, farbe: 0xffc02e, adern: 26, lang: 6, tief: 0.3 }, { t: 15, name: 'Smaragd', wert: 50, farbe: 0x28e07a, adern: 8, lang: 3, tief: 0.6 }, { t: 16, name: 'Diamant', wert: 90, farbe: 0x9fe8ff, adern: 5, lang: 2, tief: 0.85 },
]
export const erzVon = (t: number) => (t >= 10 ? ERZE[t - 10] : undefined)
/** Dauer zum Herausbohren (s) */
export const dauer = (t: number): number => (t === LEHM ? 0.55 : t === SCHIEFER ? 1 : t === GRANIT ? 2.1 : t >= 10 ? 1.4 : Infinity)
export const GESTEIN: Record<number, string> = { [LEHM]: 'Lehm', [SCHIEFER]: 'Schiefer', [GRANIT]: 'Granit', [FEST]: 'Urgestein' }
export const N = GR.nx * GR.ny * GR.nz
export const zi = (i: number, j: number, k: number): number => i + GR.nx * (j + GR.ny * k)
const drin = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < GR.nx && j < GR.ny && k < GR.nz
export const zelle = (x: number, y: number, z: number): [number, number, number] => [Math.floor((x - GR.x0) / GR.c), Math.floor((y - Y0) / GR.c), Math.floor((z - Z0) / GR.c)]
export const ecke = (i: number, j: number, k: number): { x: number; y: number; z: number } => ({ x: GR.x0 + i * GR.c, y: Y0 + j * GR.c, z: Z0 + k * GR.c })
const R3 = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s) }
/** weiches Rauschen im Raum, 0–1 */
export function rausch(x: number, y: number, z: number): number { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a: number, b: number, t: number) => a + (b - a) * t; return m(m(m(R3(i, j, k), R3(i + 1, j, k), u), m(R3(i, j + 1, k), R3(i + 1, j + 1, k), u), v), m(m(R3(i, j, k + 1), R3(i + 1, j, k + 1), u), m(R3(i, j + 1, k + 1), R3(i + 1, j + 1, k + 1), u), v), w) }
/** Vorraum hinter dem Mundloch: 3 breit, 2 hoch, 4 tief */
export const imVorraum = (i: number, j: number, k: number): boolean => i < 4 && (j === GR.b0 || j === GR.b0 + 1) && Math.abs(k - (GR.nz - 1) / 2) <= 1
/** Gestein eines Grubenfelds; `feld` = Nummer (jedes sieht anders aus) */
export function erzeuge(feld: number): Uint8Array {
  const g = new Uint8Array(N); let s = feld * 7919 + 13; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }; for (let i = 0; i < 5; i++) rnd()
  for (let k = 0; k < GR.nz; k++) for (let j = 0; j < GR.ny; j++) for (let i = 0; i < GR.nx; i++) {
    const e = ecke(i, j, k), top = e.y + GR.c + 2.2; let t = 0
    if (imVorraum(i, j, k)) t = AIR
    else if (i === GR.nx - 1 || j === 0 || k === 0 || k === GR.nz - 1 || Math.min(hillH(e.x, e.z), hillH(e.x + GR.c, e.z), hillH(e.x, e.z + GR.c), hillH(e.x + GR.c, e.z + GR.c)) < top) t = FEST
    else { const q = rausch(i * 0.33 + feld * 3, j * 0.4, k * 0.33) + (GR.b0 - j) * 0.012 + i * 0.002; t = q < 0.4 ? LEHM : q > 0.68 ? GRANIT : SCHIEFER }
    g[zi(i, j, k)] = t
  }
  const frei = (i: number, j: number, k: number) => drin(i, j, k) && g[zi(i, j, k)] >= LEHM && g[zi(i, j, k)] <= GRANIT
  const gang = (t: number, lang: number, tief: number) => {
    let i = 0, j = 0, k = 0; for (let v = 0; v < 40; v++) { i = 2 + Math.floor((rnd() * 0.75 + 0.25 * tief) * (GR.nx - 4)); j = 1 + Math.floor(rnd() ** (1 + tief) * (GR.ny - 3)); k = 1 + Math.floor(rnd() * (GR.nz - 2)); if (frei(i, j, k)) break }
    let r = Math.floor(rnd() * 6); for (let n = 0; n < lang; n++) { if (frei(i, j, k)) g[zi(i, j, k)] = t; if (rnd() < 0.45) r = Math.floor(rnd() * 6); i += r === 0 ? 1 : r === 1 ? -1 : 0; j += r === 2 ? 1 : r === 3 ? -1 : 0; k += r === 4 ? 1 : r === 5 ? -1 : 0 }
  }
  for (const e of ERZE) for (let n = 0; n < e.adern; n++) gang(e.t, e.lang + Math.floor(rnd() * 3) - 1, e.tief)
  for (let n = 0; n < 7; n++) gang(AIR, 11, 0.4) // Hohlräume
  // die erste Goldader ist leicht zu finden: gleich hinter dem Vorraum
  for (const [i, j, k] of [[6, GR.b0, 11], [7, GR.b0, 12], [7, GR.b0 + 1, 12]] as const) if (frei(i, j, k)) g[zi(i, j, k)] = 14
  // die oberste Schicht bleibt fest: Darüber gibt es keine Zellen mehr, man sähe sonst nach draußen
  for (let k = 0; k < GR.nz; k++) for (let i = 0; i < GR.nx; i++) g[zi(i, GR.ny - 1, k)] = FEST
  return g
}
/** Zustand des Grubenfelds (für Bild, Bewegung und Ablauf) */
export const gStand: { feld: number; g: Uint8Array | null; /** herausgebrochene Zellen */ weg: Set<number>; offen: boolean; bild: Uint8Array | null; /** Tempo beim Klettern (Schuhe aus dem Bergladen) */ tempo: number } = { feld: 1, g: null, weg: new Set(), offen: false, bild: null, tempo: 1 }
const holen = (): Uint8Array => { if (!gStand.g) { gStand.g = erzeuge(gStand.feld); for (const n of gStand.weg) if (Math.floor(n / GR.nx) % GR.ny < GR.ny - 1) gStand.g[n] = AIR } return gStand.g }
export const art = (i: number, j: number, k: number): number => (drin(i, j, k) ? holen()[zi(i, j, k)] : i < 0 ? -1 : FEST)
/** Höhe des Mundlochs */
export const MUND = 4.8
/** Zelle im festgehaltenen Zustand, aus dem gerade gezeichnet wird: So passen alle Stücke zusammen, auch wenn nebenbei weitergegraben wird */
export const artBild = (i: number, j: number, k: number): number => (drin(i, j, k) ? (gStand.bild ?? holen())[zi(i, j, k)] : i < 0 ? -1 : FEST)
export const halteFest = (): void => { gStand.bild = holen().slice() }
/** ist der Punkt Fels? Vor dem Mundloch: Boden und Stützmauern des Einschnitts */
export function fels(x: number, y: number, z: number): boolean {
  if (x < GR.x0) return y < 0 || Math.abs(z - GR.z) > GR.hw || (x > GR.x0 - 1.2 && y > MUND) // über dem Mundloch ist Mauer
  const [i, j, k] = zelle(x, y, z); return art(i, j, k) !== AIR
}
export const imEinschnitt = (x: number, z: number): boolean => x > GR.e0 && x < GR.x0 + 0.5 && Math.abs(z - GR.z) < GR.hw + 0.4
const RAD = 0.42, HOCH = 1.72
export const passt = (x: number, y: number, z: number): boolean => { for (const dx of [-RAD, RAD]) for (const dz of [-RAD, RAD]) for (const dy of [0.25, 1, HOCH]) if (fels(x + dx, y + dy, z + dz)) return false; return true }
/** Schritt von (ax, az) nach (x, z) in Höhe y: an Wänden entlanggleiten. `wand` = angestoßen */
export function grubeSchritt(ax: number, az: number, x: number, z: number, y: number): { x: number; z: number; raus: boolean; wand: boolean } {
  if (x < GR.e0) return { x, z, raus: true, wand: false }
  let wand = false; if (!passt(ax, y, az)) { // steckt fest (z. B. nach dem Laden): zur Zellmitte schieben
    const c = GR.c, mx = ax >= GR.x0 ? GR.x0 + (Math.floor((ax - GR.x0) / c) + 0.5) * c : ax, mz = ax >= GR.x0 ? Z0 + (Math.floor((az - Z0) / c) + 0.5) * c : Math.max(GR.z - GR.hw + 0.6, Math.min(GR.z + GR.hw - 0.6, az)); return { x: ax + Math.max(-0.12, Math.min(0.12, mx - ax)), z: az + Math.max(-0.12, Math.min(0.12, mz - az)), raus: false, wand: false } }
  if (!passt(x, y, az)) { x = ax; wand = true } if (!passt(x, y, z)) { z = az; wand = true }
  return { x, z, raus: false, wand }
}
/** Boden unter der Figur (höchstens 0,6 m über den Füßen) */
export function grubeBoden(x: number, z: number, y: number): number {
  if (x < GR.x0 - RAD) return 0; let b = -1e9
  for (const dx of [-RAD * 0.8, RAD * 0.8]) for (const dz of [-RAD * 0.8, RAD * 0.8]) { if (x + dx < GR.x0) { b = Math.max(b, 0); continue } let j = Math.floor((y + 0.6 - Y0) / GR.c); const [i, , k] = zelle(x + dx, y, z + dz); while (j >= 0 && art(i, j, k) === AIR) j--; b = Math.max(b, Y0 + (j + 1) * GR.c) }
  // Steckt man im Fels, ist dessen Oberkante kein Boden: sonst schießt man nach oben aus dem Berg
  return b > y + 0.62 ? y : b
}
/** Unterkante der Decke über dem Kopf */
export function grubeDecke(x: number, z: number, y: number): number { if (x < GR.x0) return 1e9; const [i, j0, k] = zelle(x, y + 1, z); let j = j0; while (j < GR.ny && art(i, j, k) === AIR) j++; return Y0 + j * GR.c }
/** Klettern: Ist Fels in Griffweite? `oben` = die Kante ist erreicht, [dx, dz] zeigt darauf. `h` = Blickrichtung (die Kante davor zählt zuerst). */
export function amFels(x: number, z: number, y: number, h: number): { oben: boolean; dx: number; dz: number } | null {
  if (x < GR.x0) return null; const W = 1.25, R = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([a, b]) => ({ a, b, v: a * Math.sin(h) + b * Math.cos(h) })).sort((p, q) => q.v - p.v), zu = grubeDecke(x, z, y) - y < 1.95; let wand = false, kante: { a: number; b: number } | null = null
  for (const q of R) { const X = x + q.a * W, Z = z + q.b * W; if (fels(X, y + 0.3, Z) || fels(X, y + 1, Z)) wand = true; else if (!kante && !fels(X, y + 1.75, Z) && (fels(X, y - 0.3, Z) || fels(X, y - 0.8, Z))) kante = q }
  return kante && (zu || !wand) ? { oben: true, dx: kante.a, dz: kante.b } : wand ? { oben: false, dx: 0, dz: 0 } : null
}
/** Stoßen zwei Hohlräume nur an einer Kante oder Ecke aneinander, bleibt dort ein Pfeiler stehen (sonst könnte man durch die Wand sehen). Abstand dazu in Metern, höchstens 9. */
export function pfeiler(x: number, y: number, z: number, wie: (i: number, j: number, k: number) => number = art): number {
  const c = GR.c, X = (x - GR.x0) / c, Y = (y - Y0) / c, Z = (z - Z0) / c, a = Math.round(X), b = Math.round(Y), d = Math.round(Z), L = (i: number, j: number, k: number) => wie(i, j, k) === AIR, quer = (p: boolean, q: boolean, r: boolean, s: boolean) => (p && s && !q && !r) || (q && r && !p && !s); let e = 9
  const ex = Math.hypot(Y - b, Z - d) * c, ey = Math.hypot(X - a, Z - d) * c, ez = Math.hypot(X - a, Y - b) * c
  if (ex < 2) for (const i of new Set([Math.floor(X - 0.02), Math.floor(X + 0.02)])) if (quer(L(i, b - 1, d - 1), L(i, b, d - 1), L(i, b - 1, d), L(i, b, d))) e = Math.min(e, ex)
  if (ey < 2) for (const j of new Set([Math.floor(Y - 0.02), Math.floor(Y + 0.02)])) if (quer(L(a - 1, j, d - 1), L(a, j, d - 1), L(a - 1, j, d), L(a, j, d))) e = Math.min(e, ey)
  if (ez < 2) for (const k of new Set([Math.floor(Z - 0.02), Math.floor(Z + 0.02)])) if (quer(L(a - 1, b - 1, k), L(a, b - 1, k), L(a - 1, b, k), L(a, b, k))) e = Math.min(e, ez)
  const er = Math.hypot(X - a, Y - b, Z - d) * c; if (er < e && er < 2) { let m = 0; for (let q = 0; q < 8; q++) if (L(a - 1 + (q & 1), b - 1 + ((q >> 1) & 1), d - 1 + (q >> 2))) m |= 1 << q; if (m) { let t = m & -m, v = 0; while (t !== v) { v = t; for (let q = 0; q < 8; q++) if (t & (1 << q)) for (const w of [1, 2, 4]) if (m & (1 << (q ^ w))) t |= 1 << (q ^ w) } if (t !== m) e = er } }
  return e
}
export const PFEILER = 0.7
/** Steht man in einem engen Schacht (drei Wände, mindestens drei Zellen hoch)? Dort klettert man mit Springen und rutscht sonst langsam ab */
export function imSchacht(x: number, z: number, y: number): boolean { if (x < GR.x0) return false; const [i, j, k] = zelle(x, y + 1, z); let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (art(i + a, j, k + b) !== AIR) n++; return n >= 3 && grubeDecke(x, z, y) - grubeBoden(x, z, y) > 2.6 * GR.c }
/** Erste Felszelle in Blickrichtung */
export function zielZelle(x: number, y: number, z: number, yaw: number, pitch: number, weit = 3.7): { i: number; j: number; k: number; t: number; x: number; y: number; z: number; d: number } | null {
  const c = Math.cos(pitch), dx = Math.sin(yaw) * c, dy = Math.sin(pitch), dz = Math.cos(yaw) * c
  for (let d = 0.2; d < weit; d += 0.06) { const X = x + dx * d, Y = y + dy * d, Z = z + dz * d; if (X < GR.x0) continue; const [i, j, k] = zelle(X, Y, Z), t = art(i, j, k); if (t !== AIR) return { i, j, k, t, x: X, y: Y, z: Z, d } }
  return null
}
/** Darf die Zelle weg? (Urgestein und die Decke zum Himmel bleiben) */
export const grabbar = (t: number): boolean => t > 0 && t !== FEST
/** nächstes Vorkommen einer Art: Abstand und Richtung */
export function naechstes(x: number, y: number, z: number, t: number): { x: number; y: number; z: number; d: number } | null {
  const g = holen(); let b: { x: number; y: number; z: number; d: number } | null = null
  for (let n = 0; n < N; n++) if (g[n] === t) { const i = n % GR.nx, r = Math.floor(n / GR.nx), e = ecke(i, r % GR.ny, Math.floor(r / GR.ny)), X = e.x + 1.2, Y = e.y + 1.2, Z = e.z + 1.2, d = Math.hypot(X - x, Y - y - 1, Z - z); if (!b || d < b.d) b = { x: X, y: Y, z: Z, d } }
  return b
}
/** Speichern: gegrabene Zellen als kurze Zeichenkette */
export const packe = (weg: ReadonlySet<number>): string => { const a = new Uint8Array(Math.ceil(N / 8)); for (const n of weg) a[n >> 3] |= 1 << (n & 7); let s = ''; for (const b of a) s += String.fromCharCode(b); return btoa(s) }
export const entpacke = (t: string): Set<number> => { const o = new Set<number>(); try { const s = atob(t); for (let i = 0; i < s.length; i++) { const b = s.charCodeAt(i); if (b) for (let q = 0; q < 8; q++) if (b & (1 << q) && i * 8 + q < N) o.add(i * 8 + q) } } catch { /* kaputt: neu anfangen */ } return o }
export interface Flugstand { vx: number; vy: number; vz: number }
/** Fliegen im Fluganzug zwischen den Felsen: an Wänden entlang, an Decke und Boden Schluss */
export function grubeFlug(w: { x: number; y: number; z: number; h: number }, v: Flugstand, i: { fwd: number; turn: number; lift: number; fast: boolean; /** Oberkante von Gebautem */ top?: (x: number, z: number, y: number) => number; /** Rückschub an gebauten Wänden */ push?: (x: number, z: number, y: number) => { nx: number; nz: number; depth: number } | null }, dt: number): { p: { x: number; y: number; z: number; h: number }; v: Flugstand; raus: boolean } {
  const h = w.h + i.turn * 2.1 * dt, sp = i.fwd * (i.fast ? 19 : 9), k = Math.min(1, dt * 4.5); let { x, y, z } = w; let vx = v.vx + (Math.sin(h) * sp - v.vx) * k, vy = v.vy + (i.lift * (i.fast ? 11 : 6.5) - v.vy) * Math.min(1, dt * 6), vz = v.vz + (Math.cos(h) * sp - v.vz) * k
  const n = Math.max(1, Math.min(24, Math.ceil((Math.hypot(vx, vy, vz) * dt) / 0.2))), t = dt / n
  for (let s = 0; s < n; s++) {
    const q = grubeSchritt(x, z, x + vx * t, z + vz * t, y); if (q.wand) { if (Math.abs(q.x - x) < Math.abs(vx * t) * 0.5) vx *= 0.3; if (Math.abs(q.z - z) < Math.abs(vz * t) * 0.5) vz *= 0.3 } const x1 = x, z1 = z; x = q.x; z = q.z; const b = i.push?.(x, z, y); if (b) { const X = x + b.nx * b.depth, Z = z + b.nz * b.depth; if (passt(X, y, Z)) { x = X; z = Z } else { x = x1; z = z1 } }
    const g = Math.max(grubeBoden(x, z, y), i.top?.(x, z, y) ?? -Infinity), ny = Math.max(g, y + vy * t); if (ny === g) vy = Math.max(0, vy); if (ny <= y || passt(x, ny, z)) y = ny; else vy = Math.min(0, vy)
    if (x < GR.x0 - 4) return { p: { x, y, z, h }, v: { vx, vy, vz }, raus: true }
  }
  return { p: { x, y, z, h }, v: { vx, vy, vz }, raus: false }
}
/** Fliegt man gerade durch das Mundloch hinein? */
export const imMund = (x: number, y: number, z: number): boolean => x > GR.x0 - 3 && x < GR.x0 + 3 && y > -0.5 && y < MUND + 1.2 && Math.abs(z - GR.z) < GR.hw
/** Autos bleiben draußen, keine Bäume im Einschnitt */
export const grubeFrei = (x: number, z: number): boolean => x > 228 && x < 272 && Math.abs(z - GR.z) < 11
export function grubePush(x: number, z: number, y: number, r = 0.35): { nx: number; nz: number; depth: number } | null {
  if (x < 236 || x > 270 || Math.abs(z - GR.z) > 9) return null
  if (y > -90) return null
  const q = { x0: GR.e0 + 0.5, x1: GR.x0 + 1, z0: GR.z - GR.hw - 0.5, z1: GR.z + GR.hw + 0.5 }, a = x - q.x0 + r, b = q.x1 + r - x, c = z - q.z0 + r, d = q.z1 + r - z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) return null
  const m = Math.min(a, b, c, d); return m === a ? { nx: -1, nz: 0, depth: a } : m === b ? { nx: 1, nz: 0, depth: b } : m === c ? { nx: 0, nz: -1, depth: c } : { nx: 0, nz: 1, depth: d }
}
