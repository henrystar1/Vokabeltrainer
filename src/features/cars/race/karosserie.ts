import type * as T from 'three'
type THREE = typeof import('three')

/** Maße und Form einer Karosserie. Längen in Metern, Blickrichtung +z. */
export interface CarShape {
  len: number; wid: number
  /** Bodenfreiheit und Höhe der Gürtellinie über dem Boden */
  floor: number; belt: number
  /** Fahrgastzelle: Länge an der Gürtellinie, Höhe, Mitte */
  cabLen: number; cabH: number; cabZ: number
  /** Neigung von Front- und Heckscheibe (Meter, die das Dach vorn/hinten kürzer ist) */
  rakeF: number; rakeR: number
  /** Höhe von Bug und Heck als Anteil der Gürtellinie */
  nose: number; tail: number
  wheelR: number; wheelW: number
  /** Achsen (z) */
  axF: number; axR: number
  /** Cabrio/Buggy: keine geschlossene Zelle */
  open?: boolean
  /** Kastenwagen: senkrechte Front, kaum Rundung */
  box?: boolean
  rim?: 'sport' | 'classic' | 'truck'
  /** Rundung von Bug und Heck von oben gesehen (m) */ bowF?: number; bowR?: number
  /** Kotflügel wölben sich über die Räder (m) */ kotF?: number; kotR?: number
  /** wie weit die Front nach hinten geneigt ist */ neig?: number
  /** offene Ladefläche [hinten, vorn] */ bett?: [number, number]
  /** Gesicht und Rücklichter */ front?: 'limo' | 'sport' | 'suv' | 'retro' | 'klein' | 'muscle' | 'hyper'; heck?: 'band' | 'block' | 'rund' | 'hoch'
  /** Radmitte nach außen verlegt (Monstertruck) */ spur?: number
}
/** grob = vereinfachte Form für Autos in der Ferne (ein Bruchteil der Dreiecke) */
export const stufe = { grob: false }
const sm = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }
const KAPPE = { f: 0.15, r: 0.11 }
/** Radkasten: etwas größer als das Rad */
export const kasten = (s: CarShape): number => s.wheelR * (s.wheelR > 0.8 ? 1.06 : s.front === 'sport' || s.front === 'hyper' ? 1.07 : 1.12) + 0.012

/** Halbe Breite, Oberkante und Unterkante der Karosserie an der Stelle z */
export function section(s: CarShape, z: number): { w: number; top: number; bot: number } {
  const h = s.len / 2, u = Math.max(-1, Math.min(1, z / h))
  if (s.box) { const tip = Math.max(0, (Math.abs(u) - 0.955) / 0.045); return { w: (s.wid / 2) * (1 - 0.05 * tip * tip), top: s.floor + (s.belt - s.floor) * (1 - sm((u - 0.18) / 0.82) * (u > 0 ? 1 - s.nose : 0)) - 0.05 * tip ** 3, bot: s.floor + 0.02 * tip * tip } }
  const w = (s.wid / 2) * (1 - 0.07 * sm((u - 0.5) / 0.5) - 0.06 * sm((-u - 0.55) / 0.45) - 0.012 * (1 - sm(Math.abs(u) / 0.5)))
  const zf = s.cabZ + s.cabLen / 2 - 0.16, zr = s.cabZ - s.cabLen / 2 + 0.3, H = s.belt - s.floor
  const k = z > zf ? ((z - zf) / (h - zf)) ** 1.55 * (1 - s.nose) : z < zr ? (Math.min(1, (zr - z) / (zr + h))) ** 1.3 * (1 - s.tail) : 0
  return { w, top: s.floor + H * (1 - k), bot: s.floor + 0.04 * sm((u - 0.7) / 0.3) + 0.1 * sm((-u - 0.68) / 0.32) }
}
/** Seitenlinie: Höhenanteil → Breitenanteil. Schweller eingezogen, Tür leicht hohl, Kante auf Griffhöhe, Schulter rund */
const SEITE: ReadonlyArray<readonly [number, number]> = [[0, 0.925], [0.06, 0.962], [0.16, 0.98], [0.3, 0.982], [0.44, 0.983], [0.56, 0.99], [0.645, 1], [0.7, 0.993], [0.8, 0.98], [0.9, 0.953], [0.965, 0.912]]
const KASTEN: ReadonlyArray<readonly [number, number]> = SEITE.map(([t]) => [t, t < 0.05 ? 0.96 : t > 0.95 ? 0.965 : t > 0.88 ? 0.99 : 1] as const)
const OBEN: ReadonlyArray<readonly [number, number]> = [[0.84, 0.1], [0.7, 0.55], [0.45, 0.72], [0.22, 0.94], [0, 1]]
/** so viele Punkte gehören zur Seite (Rest ist Haube/Deckel) */
export const SEITEN = SEITE.length
const anteil = (l: ReadonlyArray<readonly [number, number]>, t: number) => { for (let i = 1; i < l.length; i++) if (t <= l[i][0]) { const [a, b] = l[i - 1], [c, d] = l[i]; return b + ((d - b) * (t - a)) / (c - a) } return l[l.length - 1][1] }
/** Querschnitt links von unten nach oben zur Mitte; Radkästen sind ausgeschnitten */
export function querschnitt(s: CarShape, z: number): Array<[number, number]> {
  const { w, top, bot } = section(s, z), H = top - bot, L = s.box ? KASTEN : SEITE, R = kasten(s), df = z - s.axF, dr = z - s.axR, d = Math.abs(df) < Math.abs(dr) ? df : dr
  const gw = (a: number, b: number) => Math.exp(-(((z - a) / b) ** 2)), kot = s.box ? 0 : (s.kotF ?? 0.012) * gw(s.axF, 0.42) + (s.kotR ?? 0.016) * gw(s.axR, 0.48), yb = Math.abs(d) < R ? Math.max(bot, Math.min(top + kot - 0.05, s.wheelR + Math.sqrt(R * R - d * d))) : bot
  const seite = L.map(([t]): [number, number] => { const y = Math.max(yb, bot + H * t + kot * sm((t - 0.55) / 0.4)), q = Math.min(1, (y - bot) / (H + kot * sm((t - 0.55) / 0.4))), r = Math.hypot(d, y - s.wheelR), lippe = s.box ? 0.006 : 0.016 * Math.exp(-(((r - R) / 0.06) ** 2)); return [w * anteil(L, q) + lippe + kot * 0.35 * q, y] })
  const krone = s.box ? 0.02 : 0.035; return [...seite, ...OBEN.map(([x, k]): [number, number] => [w * x, top + krone * k + kot * (x > 0.6 ? (x - 0.45) * 1.9 : 0)])]
}
/** Bug und Heck von oben gesehen runden und neigen (erst hinter den Radkästen, sonst verziehen sich diese) */
function biege(s: CarShape): (x: number, y: number, z: number) => number {
  const h = s.len / 2, R = kasten(s) + 0.03, W = s.wid / 2, zf = s.axF + R, zr = s.axR - R, bf = Math.min(s.box ? 0.04 : s.bowF ?? 0.22, (h - zf) * 0.58), br = Math.min(s.box ? 0.02 : s.bowR ?? 0.13, (zr + h) * 0.58), ng = s.box ? 0 : s.neig ?? 0.16
  return (x, y, z) => { const e = Math.min(1, Math.abs(x) / W) ** 2.5; if (z > zf) { const t = sm((z - zf) / (h - KAPPE.f - zf)); return z - bf * t * e - ng * t * Math.max(0, y - (s.floor + (s.belt - s.floor) * 0.36)) } if (z < zr) { const t = sm((zr - z) / (zr + h - KAPPE.r)); return z + br * t * e + ng * 0.4 * t * Math.max(0, (s.floor + (s.belt - s.floor) * 0.7) - y) } return z }
}
export interface Schnitt { /** Tür links */ zf: number; zb: number; /** Deckfläche weg, damit man hineinsieht */ z0: number; z1: number }
/** Rumpf: Querschnitte entlang der Länge, ausgeschnittene Radkästen, gewölbte Front und Heck */
export function hull(THREE: THREE, s: CarShape, cut?: Schnitt): T.BufferGeometry {
  const h = s.len / 2, R = kasten(s), pos: number[] = [], idx: number[] = [], bg = biege(s), a = -h + (s.box ? 0.03 : KAPPE.r), b = h - (s.box ? 0.03 : KAPPE.f), zs: number[] = [], offen: Array<[number, number]> = [], spitze: Array<[number, number]> = []
  const nz = stufe.grob ? 8 : 20; for (let i = 0; i <= nz; i++) { const z = a + ((b - a) * i) / nz; if (![s.axF, s.axR].some((ax) => Math.abs(z - ax) < R * 1.1 && Math.abs(z - ax) > R * 0.8)) zs.push(z) }
  for (const ax of [s.axF, s.axR]) for (const k of stufe.grob ? [-1.0008, -0.9995, -0.9, -0.6, 0, 0.6, 0.9, 0.9995, 1.0008] : [-1.14, -1.0008, -0.9995, -0.97, -0.88, -0.72, -0.5, -0.25, 0, 0.25, 0.5, 0.72, 0.88, 0.97, 0.9995, 1.0008, 1.14]) zs.push(ax + k * R)
  const extra = (q: number) => zs.push(q - 0.0005, q + 0.0005)
  if (cut) { extra(cut.zf); extra(cut.zb); if (cut.z1 > cut.z0) { offen.push([cut.z0, cut.z1]); extra(cut.z0); extra(cut.z1) } }
  if (s.bett) { offen.push(s.bett); extra(s.bett[0]); extra(s.bett[1]) } else if (s.open) { const q = cockpit(s); offen.push(q); extra(q[0]); extra(q[1]) }
  const rows = [...new Set(zs)].filter((z) => z >= a - 1e-6 && z <= b + 1e-6).sort((x, y) => x - y).filter((z, i, l) => !i || z - l[i - 1] > 2e-4)
  const ringe = stufe.grob ? [0.12, 0.45, 1] : [0.05, 0.14, 0.32, 0.65, 1], P = s.box ? 7 : 2.5, D = (f: number) => (s.box ? 0.03 : f > 0 ? KAPPE.f : KAPPE.r)
  for (const sg of [1, -1]) {
    // Boden getrennt von der Seite: So bleibt die Kante am Radlauf scharf
    for (const teil of [0, 1]) {
      const base = pos.length / 3, Z: Array<Array<[number, number, number]>> = []
      const linie = (z: number): Array<[number, number]> => { const q = querschnitt(s, z); return teil ? q : [[0, q[0][1]], [q[0][0] * 0.5, q[0][1]], q[0]] }
      const kappe = (z: number, f: number) => ringe.map((r) => { const { top, bot } = section(s, z), m = bot + (top - bot) * 0.5, q = 1 - r, dz = f * D(f) * (1 - q ** P) ** (1 / P); return linie(z).map(([x, y]): [number, number, number] => { const X = x * q, Y = m + (y - m) * (y < m ? q ** 0.22 : q); return [X, Y, bg(x, y, z) * q + bg(0, m, z) * r + dz] }) })
      Z.push(...kappe(rows[0], -1).reverse(), ...rows.map((z) => linie(z).map(([x, y]): [number, number, number] => [x, y, bg(x, y, z)])), ...kappe(rows[rows.length - 1], 1))
      const n = Z[0].length, k0 = ringe.length; Z.forEach((r, i) => { const e = Math.min(i, Z.length - 1 - i); for (const p of r) { if (!teil && e < (stufe.grob ? 2 : 3)) spitze.push([pos.length / 3, i < k0 ? -1 : 1]); pos.push(p[0] * sg, p[1], p[2]) } })
      for (let i = 0; i < Z.length - 1; i++) for (let k = 0; k < n - 1; k++) {
        if (teil && i >= k0 && i < k0 + rows.length - 1) { const m = (rows[i - k0] + rows[i - k0 + 1]) / 2; if (cut && sg > 0 && k >= 1 && k < SEITEN - 1 && m > cut.zb && m < cut.zf) continue; if (k >= SEITEN - 1 && (k >= SEITEN || !s.bett) && offen.some(([u, v]) => m > u && m < v)) continue }
        if (!teil && i >= k0 && i < k0 + rows.length - 1 && !s.spur && [s.axF, s.axR].some((ax) => Math.abs((rows[i - k0] + rows[i - k0 + 1]) / 2 - ax) < R * 1.0005)) continue // im Radkasten sitzt das dunkle Radhaus (carMesh.ts)
        const q = base + i * n + k, r = q + n, um = (sg > 0) === !!teil; if (um) idx.push(q, q + 1, r, q + 1, r + 1, r); else idx.push(q, r, q + 1, q + 1, r, r + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  // Unterseite von Bug und Heck: läuft in die senkrechte Fläche aus, sonst spiegelt dort ein heller Fleck
  for (const [i, f] of spitze) g.attributes.normal.setXYZ(i, 0, 0, f)
  // An der Mittellinie treffen sich beide Hälften: gleiche Normalen, sonst sieht man eine Naht
  const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) if (Math.abs(pos[i * 3]) < 1e-6) { const y = nr.getY(i), z = nr.getZ(i), l = Math.hypot(y, z) || 1; nr.setXYZ(i, 0, y / l, z / l) }
  return g
}
/** Öffnung im Rumpf offener Autos */
export const cockpit = (s: CarShape): [number, number] => [s.cabZ - s.cabLen / 2, s.cabZ + s.cabLen / 2]

/** Ring der Fahrgastzelle auf Höhe t (0 Gürtellinie … 1 Dach) */
export function cabRing(s: CarShape, t: number, grow = 0): Array<[number, number, number]> {
  const n = 40, e = s.box ? 9 : 5, hw = s.wid * 0.5 * (0.9 - (s.box ? 0.03 : 0.17) * t) + grow, zf = s.cabZ + s.cabLen / 2 - s.rakeF * Math.pow(t, 0.92) + grow, zr = s.cabZ - s.cabLen / 2 + s.rakeR * Math.pow(t, 1.15) - grow, y = s.belt - 0.03 + (s.cabH + 0.03) * t
  const zm = (zf + zr) / 2, hz = (zf - zr) / 2
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * hw, y, zm + Math.sign(q) * Math.pow(Math.abs(q), 2 / e) * hz] as [number, number, number] })
}

/** Blick auf eine Form entlang einer Achse: Wo liegt die Oberfläche hinter dem Punkt (a, b)? So folgen Scheinwerfer, Gitter und Fugen genau der Karosserie. */
export type Seite = 'vorn' | 'hinten' | 'links' | 'oben'
export interface Taster { (a: number, b: number): number | null; seite: Seite }
export function taster(geo: T.BufferGeometry, seite: Seite): Taster {
  const p = geo.attributes.position, ix = geo.index!, [A, B, C, V] = ({ vorn: [0, 1, 2, 1], hinten: [0, 1, 2, -1], links: [2, 1, 0, 1], oben: [0, 2, 1, 1] } as const)[seite], g = (i: number, k: number) => p.getComponent(i, k), Q = 0.12, feld = new Map<number, number[]>(), key = (i: number, j: number) => (i + 200) * 1000 + j + 200
  for (let t = 0; t < ix.count; t += 3) { const q = [0, 1, 2].map((k) => ix.getX(t + k)), a = q.map((i) => g(i, A)), b = q.map((i) => g(i, B)); if (Math.abs((a[1] - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (b[1] - b[0])) < 1e-9) continue; for (let i = Math.floor(Math.min(...a) / Q); i <= Math.floor(Math.max(...a) / Q); i++) for (let j = Math.floor(Math.min(...b) / Q); j <= Math.floor(Math.max(...b) / Q); j++) { const k = key(i, j), l = feld.get(k); if (l) l.push(t); else feld.set(k, [t]) } }
  const f = (a: number, b: number): number | null => {
    let best: number | null = null; for (const t of feld.get(key(Math.floor(a / Q), Math.floor(b / Q))) ?? []) {
      const i = ix.getX(t), j = ix.getX(t + 1), k = ix.getX(t + 2), x0 = g(i, A), y0 = g(i, B), x1 = g(j, A) - x0, y1 = g(j, B) - y0, x2 = g(k, A) - x0, y2 = g(k, B) - y0, D = x1 * y2 - x2 * y1, u = ((a - x0) * y2 - x2 * (b - y0)) / D, v = (x1 * (b - y0) - (a - x0) * y1) / D
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue; const c = g(i, C) + u * (g(j, C) - g(i, C)) + v * (g(k, C) - g(i, C)); if (best === null || c * V > best * V) best = c
    } return best
  }
  return Object.assign(f, { seite })
}
/** Fläche, die auf der Karosserie aufliegt: (u, v) in 0 … 1 → Punkt in der Ansicht des Tasters */
export function auflage(THREE: THREE, t: Taster, n: number, m: number, f: (u: number, v: number) => [number, number], ab = 0.006): T.BufferGeometry {
  if (stufe.grob) { n = Math.max(2, Math.round(n / 5)); m = 1 }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], V = t.seite === 'hinten' ? -1 : 1, P = Array.from({ length: (n + 1) * (m + 1) }, (_, i) => f((i % (n + 1)) / n, Math.floor(i / (n + 1)) / m)), ca = P.reduce((a, p) => a + p[0], 0) / P.length, cb = P.reduce((a, p) => a + p[1], 0) / P.length
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) uv.push(i / n, j / m)
  for (const [a0, b0] of P) { let a = a0, b = b0, c = t(a, b); for (let k = 0; k < 14 && c === null; k++) { a += (ca - a) * 0.07; b += (cb - b) * 0.07; c = t(a, b) } const d = (c ?? 0) + ab * V; if (t.seite === 'links') pos.push(d, b, a); else if (t.seite === 'oben') pos.push(a, d, b); else pos.push(a, b, d) }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  // zeigt die Fläche nach innen, umdrehen
  const nr = g.attributes.normal, k = { vorn: 2, hinten: 2, links: 0, oben: 1 }[t.seite]; let q = 0; for (let i = 0; i < nr.count; i++) q += nr.getComponent(i, k) * V
  if (q < 0) { for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = x } g.setIndex(idx); g.computeVertexNormals() } return g
}
/** Scheibe auf der Karosserie (runde Leuchten, Tankdeckel) */
export const scheibe = (THREE: THREE, t: Taster, a: number, b: number, r: number, ab = 0.008, ri = 0, e = 1): T.BufferGeometry => auflage(THREE, t, stufe.grob ? 35 : 20, ri ? 1 : 2, (u, v) => { const w = u * Math.PI * 2, q = ri + (r - ri) * v; return [a + Math.cos(w) * q * e, b + Math.sin(w) * q] }, ab)
/** schmale Linie entlang von Punkten (Fugen, Zierleisten) */
export function linie(THREE: THREE, t: Taster, pts: ReadonlyArray<readonly [number, number]>, br: number, ab = 0.004): T.BufferGeometry {
  if (stufe.grob) pts = pts.slice(0, 2)
  const L = pts.map((p, i) => (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0)), S = L.reduce<number[]>((a, q) => [...a, (a[a.length - 1] ?? 0) + q], []), ges = S[S.length - 1]
  const an = (u: number): [number, number, number, number] => { const q = u * ges; let i = 1; while (i < pts.length - 1 && S[i] < q) i++; const k = Math.max(0, Math.min(1, (q - S[i - 1]) / (L[i] || 1))), [a, b] = pts[i - 1], [c, d] = pts[i], l = L[i] || 1; return [a + (c - a) * k, b + (d - b) * k, -(d - b) / l, (c - a) / l] }
  return auflage(THREE, t, Math.max(3, Math.ceil(ges / 0.07)), 1, (u, v) => { const [a, b, nx, ny] = an(u); return [a + nx * (v - 0.5) * br, b + ny * (v - 0.5) * br] }, ab)
}
