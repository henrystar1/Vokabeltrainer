import type * as T from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { AnimalKind } from './farm'
type THREE = typeof T
type G = T.Group

/** Tiere mit runden, durchgehenden Körpern und Gelenken (Beine mit Knie, Hals, Kopf, Ohren, Schwanz). Blick +z, Füße bei y = 0. */
export type TierArt = AnimalKind | 'dog'
/** Querschnitt: [z, y, halbe Breite, halbe Höhe, x?] */
type Ring = readonly [number, number, number, number]
type Farbe = (x: number, y: number, z: number) => number
export interface Tier { art: TierArt; rumpf: G; hals: G; kopf: G; ohren: G[]; schwanz: G; beine: Array<{ o: G; u: G | null; vorn: boolean; off: number }>; fluegel: G[]; wolle: T.Object3D | null; hoehe: number; ph: number; graz: number; liegt: number }
const wrapN = (x: number, z: number): number => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s) }
/** weiches Rauschen für Flecken */
const rausch = (x: number, y: number, z: number, n: number): number => { const f = (u: number) => u - Math.floor(u), g = (a: number, b: number, c: number) => wrapN(a + c * 31.7 + n, b + n * 3.1); const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (v: number) => v * v * (3 - 2 * v), fx = s(f(x)), fy = s(f(y)), fz = s(f(z)); let v = 0; for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) v += g(X + i, Y + j, Z + k) * (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * (k ? fz : 1 - fz); return v }

export function tierBau(THREE: THREE) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), auge = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.15 }), wolleM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false })
  /** Schlauch durch die Ringe, vorn und hinten geschlossen, dazwischen geglättet */
  const rohr = (rs: ReadonlyArray<Ring>, farbe: Farbe | number, seg = 16, fein = 3, m: T.Material = mat): T.Mesh => {
    const kr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
    const l: number[][] = []; for (let i = 0; i < rs.length - 1; i++) for (let k = 0; k < fein; k++) { const q = [rs[Math.max(0, i - 1)], rs[i], rs[i + 1], rs[Math.min(rs.length - 1, i + 2)]]; l.push([0, 1, 2, 3].map((n) => { const v = kr(q[0][n], q[1][n], q[2][n], q[3][n], k / fein); return n > 1 ? Math.max(0.004, v) : v })) } l.push([...rs[rs.length - 1]])
    const p: number[] = [], c: number[] = [], ix: number[] = [], col = new THREE.Color()
    const ecke = (x: number, y: number, z: number) => { p.push(x, y, z); col.set(typeof farbe === 'number' ? farbe : farbe(x, y, z)); c.push(col.r, col.g, col.b) }
    l.forEach(([z, y, rx, ry]) => { for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2, cy = Math.cos(a); ecke(Math.sin(a) * rx, y + cy * ry, z) } })
    for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg), d = a + seg, e = b + seg; ix.push(a, d, b, b, d, e) }
    for (const [i, vor] of [[0, false], [l.length - 1, true]] as const) { const n = p.length / 3; ecke(0, l[i][1], l[i][0]); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg); if (vor) ix.push(a, n, b); else ix.push(b, n, a) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals()
    const o = new THREE.Mesh(g, m); o.castShadow = true; return o
  }
  /** Bein nach unten: Ringe als [Tiefe, z-Versatz, Breite, Dicke] */
  const bein = (rs: ReadonlyArray<Ring>, farbe: Farbe | number): T.Mesh => { const o = rohr(rs.map(([t, z, a, b]) => [t, z, a, b] as Ring), typeof farbe === 'number' ? farbe : (x, y, z) => farbe(x, -z, y), 10, 2); o.geometry.rotateX(Math.PI / 2); return o }
  const kugel = (r: number, x: number, y: number, z: number, m: T.Material = auge): T.Mesh => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); o.position.set(x, y, z); return o }
  const ohr = (l: number, b: number, f: number): T.Mesh => { const o = rohr([[0, 0, b * 0.55, b * 0.4], [l * 0.35, 0.004, b, b * 0.42], [l * 0.75, 0, b * 0.7, b * 0.25], [l, 0, 0.012, 0.008]], f, 8, 2); return o }
  const gr = (p: T.Object3D, x: number, y: number, z: number): G => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g }

  interface Plan { rumpf: Ring[]; fell: Farbe; hals: [number, number]; halsR: Ring[]; halsW: number; kopfAn: [number, number]; kopfR: Ring[]; kopfF: Farbe; auge: [number, number, number, number]; ohr: [number, number, number, number, number, number]; bein: { vz: number; hz: number; x: number; y: number; ob: Ring[]; un: Ring[]; f: Farbe }; schwanz: [number, number, Ring[], number]; }
  const baue = (art: TierArt, pl: Plan): { g: G; t: Tier } => {
    const g = new THREE.Group(), rumpf = gr(g, 0, 0, 0); rumpf.add(rohr(pl.rumpf, pl.fell, 20))
    const hals = gr(rumpf, 0, pl.hals[0], pl.hals[1]); hals.rotation.x = pl.halsW; hals.add(rohr(pl.halsR, (x, y, z) => pl.fell(x, y + pl.hals[0], z + pl.hals[1]), 14)); hals.userData.w = pl.halsW
    const kopf = gr(hals, 0, pl.kopfAn[0], pl.kopfAn[1]); kopf.rotation.x = -pl.halsW; kopf.userData.w = -pl.halsW; kopf.add(rohr(pl.kopfR, pl.kopfF, 16))
    const ohren: G[] = [], [ax, ay, az, ar] = pl.auge, [ox, oy, oz, ol, ob, of] = pl.ohr
    for (const s of [-1, 1]) { kopf.add(kugel(ar, s * ax, ay, az)); const o = gr(kopf, s * ox, oy, oz); o.rotation.set(-0.5, s * 1.25, 0); o.userData.s = s; o.add(ohr(ol, ob, of)); ohren.push(o) }
    const beine: Tier['beine'] = []
    for (const [s, vorn, off] of [[-1, true, 0], [1, true, Math.PI], [-1, false, Math.PI * 1.5], [1, false, Math.PI * 0.5]] as const) {
      const o = gr(g, s * pl.bein.x, pl.bein.y, vorn ? pl.bein.vz : pl.bein.hz), L = pl.bein.ob[pl.bein.ob.length - 1][0]; o.add(bein(pl.bein.ob, pl.bein.f)); const u = gr(o, 0, -L, 0); u.add(bein(pl.bein.un, (x, y, z) => pl.bein.f(x, y - L, z))); beine.push({ o, u, vorn, off })
    }
    const schwanz = gr(rumpf, 0, pl.schwanz[0], pl.schwanz[1]); const sw = rohr(pl.schwanz[2], pl.schwanz[3], 8, 2); sw.geometry.rotateX(Math.PI / 2); schwanz.add(sw)
    return { g, t: { art, rumpf, hals, kopf, ohren, schwanz, beine, fluegel: [], wolle: null, hoehe: pl.bein.y, ph: 0, graz: 0, liegt: 0 } }
  }
  const fertig = (g: G, t: Tier, s = 1): G => { g.scale.setScalar(s); g.userData.tier = t; return g }

  const kuh = (n: number): G => {
    const braun = n % 3 === 1, hell = braun ? 0xa5673a : 0xf1ede4, dunkel = braun ? 0xf1ede4 : 0x1b1817
    const fell: Farbe = (x, y, z) => (rausch(x * 1.7 + 5, y * 1.5, z * 1.25 + n * 7, n) > (braun ? 0.68 : 0.52) ? dunkel : hell)
    const { g, t } = baue('cow', {
      rumpf: [[-1.06, 1.32, 0.05, 0.08], [-1.0, 1.3, 0.25, 0.27], [-0.78, 1.2, 0.37, 0.4], [-0.3, 1.1, 0.43, 0.45], [0.2, 1.08, 0.44, 0.46], [0.62, 1.12, 0.38, 0.45], [0.9, 1.2, 0.27, 0.36], [1.05, 1.27, 0.14, 0.2]], fell,
      hals: [1.32, 0.86], halsW: -0.35, halsR: [[-0.1, 0, 0.2, 0.3], [0.2, 0.02, 0.17, 0.25], [0.48, 0.03, 0.14, 0.19], [0.6, 0.02, 0.1, 0.13]], kopfAn: [0.07, 0.52],
      kopfR: [[-0.1, 0.02, 0.1, 0.12], [0.04, 0.03, 0.155, 0.165], [0.2, 0, 0.14, 0.15], [0.4, -0.05, 0.1, 0.11], [0.54, -0.07, 0.115, 0.095], [0.62, -0.075, 0.09, 0.07], [0.645, -0.075, 0.04, 0.03]], kopfF: (x, y, z) => (z > 0.5 ? 0xd9a199 : Math.abs(x) < 0.055 && z > 0.05 ? 0xf4f0e8 : fell(x * 3, y, z + 1)), auge: [0.142, 0.05, 0.16, 0.026], ohr: [0.13, 0.1, 0, 0.24, 0.07, braun ? 0x7d4a26 : 0x2a2523],
      bein: { vz: 0.6, hz: -0.76, x: 0.23, y: 1.02, ob: [[-0.16, 0, 0.12, 0.17], [0.12, 0, 0.11, 0.145], [0.34, 0, 0.075, 0.09], [0.5, 0, 0.068, 0.075]], un: [[-0.03, 0, 0.066, 0.074], [0.15, 0, 0.05, 0.055], [0.4, 0, 0.052, 0.058], [0.45, 0.02, 0.07, 0.085], [0.52, 0.025, 0.075, 0.095]], f: (x, y, z) => (y < -0.93 ? 0x2c2622 : y < -0.45 ? hell : fell(x, y + 1, z)) },
      schwanz: [1.42, -1.03, [[0, 0, 0.035, 0.035], [0.35, 0, 0.022, 0.022], [0.68, 0, 0.018, 0.018], [0.76, 0, 0.05, 0.05], [0.95, 0, 0.012, 0.012]], braun ? 0x8a5530 : 0x3a332f] })
    for (const s of [-1, 1]) { const h = rohr([[0, 0, 0.03, 0.03], [0.09, 0.01, 0.026, 0.026], [0.18, 0.06, 0.016, 0.016], [0.23, 0.12, 0.005, 0.005]], (_x, _y, z) => (z > 0.15 ? 0x3a342c : 0xd8cdb4), 8, 2); h.position.set(s * 0.09, 0.16, 0.0); h.rotation.y = s * 1.2; t.kopf.add(h) }
    const e = rohr([[-0.62, 0.72, 0.06, 0.03], [-0.5, 0.68, 0.17, 0.12], [-0.3, 0.69, 0.15, 0.11], [-0.14, 0.74, 0.05, 0.03]], 0xe3aba3, 12, 2); t.rumpf.add(e); for (const [x, z] of [[-0.08, -0.5], [0.08, -0.5], [-0.08, -0.34], [0.08, -0.34]]) { const k = bein([[0, 0, 0.018, 0.018], [0.07, 0, 0.012, 0.012]], 0xd8938b); k.position.set(x, 0.59, z); t.rumpf.add(k) }
    return fertig(g, t, 1.08)
  }
  const pferd = (n: number): G => {
    const fb = [0x7a4524, 0x4a2c19, 0xb98a5a, 0x9b9a98][n % 4], maehne = [0x1d120b, 0x120c08, 0xe8d8b8, 0x55534f][n % 4], blesse = n % 2 === 0
    const fell: Farbe = (_x, y) => (y < 1.02 && y > 0.6 ? new THREE.Color(fb).multiplyScalar(0.82).getHex() : fb)
    const { g, t } = baue('horse', {
      rumpf: [[-1.02, 1.36, 0.05, 0.1], [-0.96, 1.33, 0.22, 0.25], [-0.74, 1.27, 0.315, 0.34], [-0.35, 1.22, 0.31, 0.33], [0.1, 1.2, 0.325, 0.355], [0.5, 1.23, 0.29, 0.355], [0.78, 1.27, 0.22, 0.3], [0.92, 1.3, 0.12, 0.18]], fell,
      hals: [1.4, 0.66], halsW: -0.95, halsR: [[-0.12, 0, 0.17, 0.27], [0.15, 0.01, 0.13, 0.235], [0.45, 0.03, 0.1, 0.17], [0.72, 0.05, 0.085, 0.13], [0.84, 0.05, 0.06, 0.09]], kopfAn: [0.05, 0.78],
      kopfR: [[-0.12, 0.0, 0.07, 0.1], [0.0, 0.02, 0.105, 0.14], [0.14, -0.0, 0.105, 0.14], [0.32, -0.05, 0.075, 0.1], [0.5, -0.08, 0.062, 0.075], [0.6, -0.09, 0.066, 0.07], [0.67, -0.1, 0.035, 0.035]], kopfF: (x, y, z) => (z > 0.56 ? 0x33251f : blesse && Math.abs(x) < 0.032 && y > -0.05 ? 0xf0ebe0 : fb), auge: [0.099, 0.05, 0.12, 0.02], ohr: [0.055, 0.11, -0.05, 0.16, 0.042, fb],
      bein: { vz: 0.55, hz: -0.72, x: 0.18, y: 1.17, ob: [[-0.18, 0, 0.1, 0.17], [0.1, 0, 0.1, 0.14], [0.36, 0, 0.066, 0.082], [0.58, 0, 0.056, 0.064]], un: [[-0.03, 0, 0.055, 0.064], [0.14, 0, 0.038, 0.044], [0.4, 0, 0.04, 0.046], [0.5, 0.03, 0.045, 0.055], [0.53, 0.04, 0.056, 0.07], [0.59, 0.05, 0.064, 0.085]], f: (x, y) => (y < -1.1 ? 0x241c17 : y < -0.7 ? (blesse && x !== 0 ? 0xece6da : 0x1d1511) : fb) },
      schwanz: [1.5, -0.98, [[0, 0, 0.04, 0.04], [0.15, 0, 0.075, 0.07], [0.5, 0, 0.09, 0.08], [0.85, 0, 0.05, 0.05], [1.0, 0, 0.01, 0.01]], maehne] })
    const m = rohr([[0, 0.2, 0.02, 0.02], [0.1, 0.19, 0.035, 0.12], [0.4, 0.13, 0.035, 0.13], [0.7, 0.11, 0.032, 0.11], [0.84, 0.12, 0.02, 0.05]], maehne, 8); t.hals.add(m); const sch = rohr([[-0.03, 0.14, 0.03, 0.03], [0.08, 0.15, 0.035, 0.03], [0.2, 0.1, 0.02, 0.02]], maehne, 8); t.kopf.add(sch)
    return fertig(g, t, 1.14)
  }
  /** Reitpferd mit Sattel, Zaumzeug und Zügeln */
  const reitpferd = (): G => {
    const g = pferd(0), t = g.userData.tier as Tier, leder = 0x4a2a16
    t.rumpf.add(rohr([[-0.33, 1.25, 0.335, 0.345], [-0.3, 1.25, 0.352, 0.36], [0.28, 1.24, 0.352, 0.375], [0.31, 1.24, 0.335, 0.36]], (_x, y) => (y > 1.02 ? 0x8b1e2d : leder), 20, 1)); t.rumpf.add(rohr([[-0.26, 1.6, 0.1, 0.05], [-0.2, 1.62, 0.17, 0.07], [0.02, 1.59, 0.13, 0.05], [0.18, 1.63, 0.1, 0.07], [0.22, 1.63, 0.03, 0.03]], leder, 14))
    for (const [z, r, h] of [[0.36, 0.088, 0.108], [0.02, 0.112, 0.146]] as const) t.kopf.add(rohr([[z - 0.014, z > 0.2 ? -0.055 : 0.02, r, h], [z + 0.014, z > 0.2 ? -0.06 : 0.02, r, h]], leder, 16, 1))
    for (const s of [-1, 1]) { const st = bein([[0, 0, 0.03, 0.012], [0.42, 0, 0.026, 0.01]], leder); st.position.set(s * 0.36, 1.3, 0.04); t.rumpf.add(st); const b = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 16), new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: 0.9, roughness: 0.3 })); b.position.set(s * 0.36, 0.83, 0.04); b.rotation.y = Math.PI / 2 * 0; t.rumpf.add(b) }
    return g
  }
  const schwein = (n: number): G => {
    const fl = n % 3 === 2, fell: Farbe = (x, y, z) => (fl && rausch(x * 3, y * 3, z * 2.4, 9) > 0.6 ? 0x4b3a36 : y < 0.34 ? 0xd2938d : 0xe9aca4)
    const { g, t } = baue('pig', {
      rumpf: [[-0.66, 0.62, 0.05, 0.08], [-0.6, 0.6, 0.2, 0.22], [-0.4, 0.56, 0.28, 0.3], [0, 0.53, 0.3, 0.31], [0.35, 0.56, 0.27, 0.29], [0.55, 0.6, 0.2, 0.22], [0.64, 0.6, 0.1, 0.12]], fell,
      hals: [0.6, 0.48], halsW: 0.05, halsR: [[-0.1, 0, 0.21, 0.23], [0.1, 0, 0.19, 0.21], [0.22, 0, 0.15, 0.17]], kopfAn: [0, 0.18],
      kopfR: [[-0.04, 0.02, 0.15, 0.16], [0.08, 0.01, 0.155, 0.155], [0.2, -0.03, 0.115, 0.11], [0.31, -0.05, 0.075, 0.075], [0.36, -0.05, 0.08, 0.075], [0.375, -0.05, 0.068, 0.062]], kopfF: (x, y, z) => (z > 0.33 ? 0xd98a86 : fell(x, y + 0.6, z)), auge: [0.125, 0.05, 0.16, 0.017], ohr: [0.09, 0.13, 0.03, 0.2, 0.075, 0xdb9891],
      bein: { vz: 0.38, hz: -0.42, x: 0.17, y: 0.44, ob: [[-0.1, 0, 0.09, 0.12], [0.08, 0, 0.075, 0.09], [0.22, 0, 0.052, 0.058]], un: [[-0.02, 0, 0.05, 0.056], [0.12, 0, 0.042, 0.046], [0.17, 0.01, 0.048, 0.055], [0.22, 0.015, 0.05, 0.058]], f: (_x, y) => (y < -0.38 ? 0x4a3a35 : 0xe0a29a) },
      schwanz: [0.72, -0.62, [[0, 0, 0.018, 0.018], [0.05, -0.05, 0.016, 0.016], [0.09, 0, 0.014, 0.014], [0.12, -0.05, 0.01, 0.01]], 0xdb9891] })
    return fertig(g, t, 1.1)
  }
  const schaf = (n: number): G => {
    const fb = n % 5 === 4 ? 0x3c342f : 0xeee8da, haut = 0x2b2523, geschoren: Farbe = (_x, y) => (y < 0.5 ? 0xd9cfc0 : 0xe6ddcf)
    const { g, t } = baue('sheep', {
      rumpf: [[-0.5, 0.74, 0.04, 0.05], [-0.45, 0.72, 0.15, 0.16], [-0.25, 0.68, 0.19, 0.2], [0.1, 0.67, 0.2, 0.21], [0.36, 0.71, 0.16, 0.18], [0.46, 0.75, 0.08, 0.1]], fell: geschoren,
      hals: [0.8, 0.36], halsW: -0.55, halsR: [[-0.06, 0, 0.12, 0.15], [0.12, 0, 0.1, 0.12], [0.27, 0, 0.075, 0.09]], kopfAn: [0.02, 0.24],
      kopfR: [[-0.06, 0.01, 0.06, 0.07], [0.03, 0.01, 0.085, 0.095], [0.15, -0.02, 0.07, 0.075], [0.25, -0.045, 0.05, 0.05], [0.29, -0.05, 0.03, 0.028]], kopfF: () => haut, auge: [0.077, 0.03, 0.09, 0.014], ohr: [0.07, 0.05, 0.01, 0.15, 0.036, haut],
      bein: { vz: 0.3, hz: -0.34, x: 0.12, y: 0.62, ob: [[-0.08, 0, 0.065, 0.1], [0.1, 0, 0.05, 0.065], [0.3, 0, 0.032, 0.036]], un: [[-0.02, 0, 0.031, 0.036], [0.14, 0, 0.025, 0.028], [0.26, 0, 0.026, 0.03], [0.32, 0.012, 0.034, 0.042]], f: (_x, y) => (y < -0.56 ? 0x14100e : haut) },
      schwanz: [0.8, -0.48, [[0, 0, 0.035, 0.035], [0.12, 0, 0.045, 0.045], [0.2, 0, 0.012, 0.012]], fb] })
    // Wolle: viele kleine Locken auf dem Rumpf, in einem Stück
    const w0 = new THREE.IcosahedronGeometry(1, 9); w0.deleteAttribute('uv'); w0.deleteAttribute('normal'); const w = mergeVertices(w0), pa = w.attributes.position as T.BufferAttribute, c: number[] = [], col = new THREE.Color()
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), k = Math.sin(x * 11 + n) * Math.sin(y * 11) * Math.sin(z * 15 + n) * 0.06 + Math.sin(x * 21 + y * 3) * Math.sin(y * 23 + z * 4) * Math.sin(z * 27) * 0.035, r = 1 + k; pa.setXYZ(i, x * 0.335 * r, 0.76 + y * 0.325 * r, z * 0.6 * r - 0.04); col.set(fb).multiplyScalar(0.8 + k * 2.1 + (y + 1) * 0.1); c.push(col.r, col.g, col.b) }
    w.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); w.computeVertexNormals(); const wm = new THREE.Mesh(w, wolleM); wm.castShadow = true
    const wolle = new THREE.Group(); wolle.add(wm); t.rumpf.add(wolle); t.wolle = wolle
    return fertig(g, t, 1.12)
  }
  const hund = (): G => {
    const fell: Farbe = (x, y, z) => (y < 0.42 || (z > 0.28 && Math.abs(x) < 0.09) ? 0xeee7da : rausch(x * 4, y * 3, z * 3, 4) > 0.72 ? 0x7a4a28 : 0x1e1a18)
    const { g, t } = baue('dog', {
      rumpf: [[-0.4, 0.52, 0.03, 0.04], [-0.36, 0.51, 0.095, 0.11], [-0.2, 0.5, 0.115, 0.125], [0.05, 0.48, 0.13, 0.15], [0.26, 0.49, 0.12, 0.155], [0.37, 0.52, 0.08, 0.11]], fell,
      hals: [0.58, 0.28], halsW: -0.75, halsR: [[-0.05, 0, 0.09, 0.115], [0.1, 0, 0.082, 0.1], [0.22, 0, 0.066, 0.08]], kopfAn: [0.01, 0.2],
      kopfR: [[-0.06, 0.02, 0.06, 0.07], [0.02, 0.03, 0.09, 0.09], [0.1, 0.01, 0.075, 0.075], [0.16, -0.02, 0.045, 0.045], [0.26, -0.03, 0.034, 0.034], [0.285, -0.025, 0.02, 0.02]], kopfF: (x, _y, z) => (z > 0.27 ? 0x0d0b0a : z > 0.13 || Math.abs(x) < 0.02 ? 0xeee7da : 0x1e1a18), auge: [0.058, 0.045, 0.1, 0.013], ohr: [0.055, 0.1, 0, 0.13, 0.042, 0x1a1614],
      bein: { vz: 0.24, hz: -0.3, x: 0.08, y: 0.45, ob: [[-0.06, 0, 0.045, 0.075], [0.08, 0, 0.038, 0.052], [0.22, 0, 0.022, 0.026]], un: [[-0.01, 0, 0.021, 0.025], [0.12, 0, 0.018, 0.02], [0.2, 0.01, 0.024, 0.032], [0.23, 0.02, 0.026, 0.04]], f: (_x, y) => (y < -0.2 ? 0xeee7da : 0x1e1a18) },
      schwanz: [0.56, -0.38, [[0, 0, 0.025, 0.025], [0.15, 0, 0.035, 0.035], [0.3, 0, 0.035, 0.035], [0.4, 0, 0.008, 0.008]], 0x1e1a18] })
    return fertig(g, t, 1.15)
  }
  const huhn = (n: number): G => {
    const fb = [0xf3efe6, 0x9a5528, 0x2b2522][n % 3], hahn = n % 6 === 5, g = new THREE.Group(), rumpf = gr(g, 0, 0, 0), fell: Farbe = (_x, y, z) => (hahn && z < -0.13 ? 0x173a33 : new THREE.Color(fb).multiplyScalar(0.86 + (y - 0.2) * 0.5).getHex())
    rumpf.add(rohr([[-0.2, 0.36, 0.02, 0.02], [-0.15, 0.32, 0.07, 0.08], [-0.02, 0.27, 0.105, 0.115], [0.08, 0.28, 0.09, 0.105], [0.14, 0.32, 0.05, 0.065]], fell, 14)); for (let k = -2; k <= 2; k++) { const f = rohr([[0, 0, 0.012, 0.012], [0.08, 0, 0.03, 0.01], [hahn ? 0.26 : 0.15, hahn ? -0.05 : 0, 0.008, 0.005]], hahn ? 0x0f3d35 : fb, 6, 2); f.position.set(k * 0.018, 0.35, -0.13); f.rotation.set(-(hahn ? 1.0 : 0.75) + Math.PI, k * 0.16, 0); f.rotation.order = 'YXZ'; rumpf.add(f) }
    const hals = gr(rumpf, 0, 0.33, 0.1), kopf = gr(hals, 0, 0.15, 0.05); { const h = rohr([[-0.03, 0, 0.055, 0.06], [0.07, 0, 0.038, 0.04], [0.15, 0, 0.026, 0.028]], fb, 10); h.rotation.x = -1.15; hals.add(h) } hals.userData.w = 0; kopf.userData.w = 0
    kopf.add(rohr([[-0.035, 0, 0.014, 0.014], [0, 0, 0.032, 0.034], [0.03, -0.004, 0.02, 0.02]], fb, 10)); kopf.add(rohr([[0.02, -0.004, 0.012, 0.012], [0.07, -0.012, 0.002, 0.002]], 0xe0a23a, 8, 1)); for (let k = 0; k < 3; k++) kopf.add(kugel(0.013 + (hahn ? 0.007 : 0), 0, 0.034 + (hahn ? 0.012 : 0), -0.02 + k * 0.018, kamm)); kopf.add(kugel(0.013, 0, -0.032, 0.03, kamm)); for (const s of [-1, 1]) kopf.add(kugel(0.006, s * 0.028, 0.008, 0.012))
    const fluegel = [-1, 1].map((s) => { const f = gr(rumpf, s * 0.085, 0.34, 0.05); f.add(rohr([[-0.2, -0.07, 0.006, 0.015], [-0.1, -0.05, 0.014, 0.06], [0.02, -0.03, 0.014, 0.05], [0.05, -0.02, 0.006, 0.015]], fell, 10, 2)); f.userData.s = s; return f })
    const beine = ([[-1, 0], [1, Math.PI]] as const).map(([s, off]) => { const o = gr(g, s * 0.045, 0.2, 0); o.add(bein([[-0.03, 0, 0.028, 0.03], [0.05, 0, 0.012, 0.012], [0.19, 0, 0.009, 0.009]], (_x, y) => (y < -0.03 ? 0xd9a13a : fb))); for (const a of [-0.5, 0, 0.5, Math.PI]) { const z = rohr([[0, 0, 0.007, 0.006], [0.06, 0, 0.003, 0.003]], 0xd9a13a, 6, 1); z.position.y = -0.193; z.rotation.y = a; o.add(z) } return { o, u: null, vorn: true, off } })
    return fertig(g, { art: 'chicken', rumpf, hals, kopf, ohren: [], schwanz: gr(rumpf, 0, 0, 0), beine, fluegel, wolle: null, hoehe: 0.2, ph: 0, graz: 0, liegt: 0 }, 1.25)
  }
  const kamm = new THREE.MeshStandardMaterial({ color: 0xc22a22, roughness: 0.6 })
  const mach = (art: TierArt, n = 0): G => (art === 'cow' ? kuh(n) : art === 'pig' ? schwein(n) : art === 'sheep' ? schaf(n) : art === 'chicken' ? huhn(n) : art === 'dog' ? hund() : pferd(n))
  return { mach, reitpferd }
}

const SCHRITT: Record<TierArt, number> = { cow: 1.5, horse: 1.75, pig: 0.75, sheep: 0.95, dog: 0.75, chicken: 0.26 }
/** Ein Bild Tierbewegung. `s` = gelaufene Strecke, `sp` = Tempo; frisst/liegt 0–1; `wedelt` für den Hund; `luft` = Sprung (0–1) */
export function bewegTier(g: T.Object3D, p: { s: number; sp: number; t: number; frisst?: number; liegt?: number; wedelt?: boolean; sitzt?: number; luft?: number }): void {
  const q = g.userData.tier as Tier | undefined; if (!q) return
  const { art } = q, n = g.id % 17, t = p.t + n * 1.31, L = SCHRITT[art], rennt = Math.max(0, Math.min(1, (p.sp - (art === 'horse' ? 5.5 : 2.6)) / 2)), ph = (p.s / (L * (1 + rennt * 1.1))) * Math.PI * 2, geht = Math.min(1, p.sp / 0.5), fr = p.frisst ?? 0, li = p.liegt ?? 0, si = p.sitzt ?? 0, luft = p.luft ?? 0
  const kau = Math.sin(t * 5.2) * 0.03 * Math.max(fr, li)
  if (art === 'chicken') {
    const nick = geht > 0.1 ? Math.max(-1, Math.min(1, Math.sin(ph * 2) * 1.6)) : 0, pick = fr > 0.05 ? Math.max(0, Math.sin(t * 3.1)) * (Math.sin(t * 0.7) > -0.3 ? 1 : 0) * fr : 0
    q.rumpf.rotation.x = pick * 0.55; q.rumpf.position.y = Math.abs(Math.sin(ph)) * 0.012 * geht; q.hals.rotation.x = pick * 1.5 + Math.sin(t * 0.9) * 0.08; q.kopf.position.z = 0.05 + nick * 0.022; q.kopf.rotation.y = geht < 0.1 && !pick ? Math.round(Math.sin(t * 1.3) * 2) * 0.3 : 0
    for (const b of q.beine) { const w = ph + b.off; b.o.rotation.x = -Math.sin(w) * 0.55 * geht; b.o.position.y = 0.2 + Math.max(0, Math.cos(w)) * 0.03 * geht }
    const fl = p.sp > 2 ? Math.abs(Math.sin(t * 22)) : Math.sin(t * 0.37) > 0.985 ? Math.abs(Math.sin(t * 18)) : 0; for (const f of q.fluegel) f.rotation.z = (f.userData.s as number) * (0.12 + fl * 1.1)
    return
  }
  const pf = art === 'horse', A = (0.42 + rennt * 0.35) * geht
  // Galopp: Vorder- und Hinterbeine fast paarweise; Schritt: vier Takte
  for (const b of q.beine) {
    const off = b.off * (1 - rennt) + (b.vorn ? 0 : Math.PI * 0.95) * rennt + (b.off > 1.6 && b.off < 4 ? 0.5 : 0) * rennt, w = ph + off, sw = Math.sin(w), hebt = Math.max(0, Math.cos(w)), leg = li * (b.vorn ? -1.25 : -1.15), hin = b.vorn ? 0 : si * -1.35
    b.o.rotation.x = (-sw * A) * (1 - luft) + luft * (b.vorn ? -0.95 : 0.85) + leg + hin
    if (b.u) b.u.rotation.x = (hebt * (0.75 + rennt * 0.55) * geht + (b.vorn ? 0 : 0.02)) * (1 - luft) + luft * (b.vorn ? 1.5 : 0.25) + li * 2.35 + (b.vorn ? 0 : si * 1.9)
    b.o.position.y = q.hoehe * (1 - li * 0.62) - (b.vorn ? 0 : si * q.hoehe * 0.5)
  }
  const wipp = Math.abs(Math.sin(ph)) * 0.022 * geht + rennt * (0.5 + 0.5 * Math.sin(ph + 0.6)) * (pf ? 0.09 : 0.05)
  q.rumpf.position.y = wipp * (pf ? 1.3 : 1) - q.hoehe * 0.62 * li + Math.sin(t * 1.7) * 0.003; q.rumpf.rotation.x = rennt * Math.sin(ph + 0.2) * 0.07 * (1 - luft) - si * 0.55 - luft * 0.12; q.rumpf.position.z = -si * 0.02; if (si) q.rumpf.position.y -= si * q.hoehe * 0.2
  q.rumpf.rotation.z = Math.sin(ph) * 0.018 * geht * (1 - rennt); q.rumpf.scale.x = 1 + Math.sin(t * 1.9) * 0.008
  const tief = art === 'cow' ? 1.35 : pf ? 1.75 : art === 'pig' ? 0.62 : art === 'sheep' ? 1.42 : 0.9, um = (1 - fr) * (1 - geht) * Math.sin(t * 0.43) * Math.max(0, Math.sin(t * 0.21)) * 0.5
  q.hals.rotation.x = (q.hals.userData.w as number) + fr * (tief + Math.sin(t * 1.1) * 0.05) + Math.sin(ph * 2) * 0.035 * geht + rennt * (0.28 + Math.sin(ph + 1) * 0.12) + si * 0.45 + (art === 'cow' ? li * 0.1 : 0); q.hals.rotation.y = um + fr * Math.sin(t * 0.6) * 0.22
  q.kopf.rotation.x = (q.kopf.userData.w as number) + (pf ? 0.75 - fr * 0.35 : art === 'cow' ? 0.35 : 0.12) - fr * (tief - (art === 'pig' ? 0.55 : 1.0)) + kau - Math.sin(ph * 2) * 0.03 * geht - rennt * 0.25; q.kopf.rotation.y = um * 0.6
  for (const o of q.ohren) { const s = o.userData.s as number, z = Math.sin(t * 0.9 + s) > 0.93 ? Math.sin(t * 26) * 0.35 : 0; o.rotation.set(pf ? -1.35 - z : art === 'dog' ? -0.9 : art === 'cow' ? 0.05 + z : 0.25 + z, s * (pf ? 0.35 : art === 'dog' ? 0.7 : 1.3), 0) }
  q.schwanz.rotation.set(art === 'dog' ? (p.wedelt ? 2.0 : 0.75 + geht * 0.5) : art === 'pig' ? 0.6 : (pf ? 0.12 + rennt * 0.75 : 0.06), 0, art === 'dog' && p.wedelt ? Math.sin(t * 15) * 0.6 : Math.sin(t * 1.3) * 0.12 + (Math.sin(t * 0.5) > 0.6 ? Math.sin(t * 5) * 0.4 : 0))
}
