import type * as T from 'three'
import { schneide } from './heckklappe'
import { TEIL, type Schlag, type TeilName, type Zustand } from './zustand'
type THREE = typeof import('three')

/** Weiche Karosserie (Softbody): Um jedes verunfallte Auto liegt ein Gitter aus Knoten und Streben. Ein Hindernis drückt hinein, die Streben geben nach und bleiben verbogen.
 *  Bug und Heck sind Knautschzonen, die Fahrgastzelle ist steif. Die sichtbare Form hängt am Gitter, dazu kommen Falten im Blech. Autos teilen sich ihre Form; erst beim ersten Treffer bekommt ein Auto eigene Kopien. */
const NX = 5, NY = 4, NZ = 11, N = NX * NY * NZ, SCHRITTE = 18, DAUER = 0.16
const id = (i: number, j: number, k: number) => i + NX * (j + NY * k), kl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), rausch = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
interface Gitter { x0: number; y0: number; z0: number; dx: number; dy: number; dz: number; p: Float32Array; r: Float32Array; /** wie stark gestaucht */ st: Float32Array; /** Streben: Knoten a, b */ ab: Uint16Array; /** Länge jetzt und am Anfang */ L: Float32Array; L0: Float32Array; w: Float32Array; weich: Float32Array }
interface Haut { mesh: T.Mesh; /** Form, die das Auto vorher hatte */ echt: T.BufferGeometry; /** unverbogene Form dieses Autos (ohne abgefallene Teile) */ ruhe: T.BufferGeometry; geo: T.BufferGeometry; /** Zelle und Lage je Ecke */ zelle: Uint16Array; lage: Float32Array; /** Ecken an derselben Stelle mit gleicher Richtung teilen sich die Normale */ naht: Uint32Array; gruppen: number; /** liegt auf dem Blech auf (Lampen, Gitter, Fugen) */ drauf: boolean; m: T.Matrix4 | null; mi: T.Matrix4 | null }
interface Auto { g: Gitter; haut: Haut[]; log: Schlag[]; /** Hindernis, das gerade eindringt */ jetzt: { s: Schlag; n: [number, number, number]; c: [number, number, number]; i: number } | null; offen: Schlag[]; teile: number; weg: number; zeit: number; still: boolean; glas: T.Material | null }
const autos = new Map<T.Object3D, Auto>()

function baueGitter(b: T.Box3): Gitter {
  const m = 0.05, x0 = b.min.x - m, y0 = Math.max(0, b.min.y) - 0.02, z0 = b.min.z - m, dx = (b.max.x - b.min.x + 2 * m) / (NX - 1), dy = (Math.min(b.max.y, 2.6) - y0 + 0.05) / (NY - 1), dz = (b.max.z - b.min.z + 2 * m) / (NZ - 1), p = new Float32Array(N * 3), w = new Float32Array(N), weich = new Float32Array(N), l: number[] = [], L: number[] = []
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const n = id(i, j, k), u = Math.abs(k / (NZ - 1) - 0.5) * 2; p[n * 3] = x0 + i * dx; p[n * 3 + 1] = y0 + j * dy; p[n * 3 + 2] = z0 + k * dz; weich[n] = Math.max(kl((u - 0.46) / 0.34, 0, 1), (i === 0 || i === NX - 1) && j < NY - 1 ? 0.5 : 0); w[n] = 0.1 + weich[n] * 0.9 }
  const R: Array<[number, number, number]> = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1], [1, 1, 1], [1, -1, 1], [1, 1, -1], [1, -1, -1]]
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const [a, c, e] of R) { const I = i + a, J = j + c, K = k + e; if (I < 0 || J < 0 || K < 0 || I >= NX || J >= NY || K >= NZ) continue; const q = id(i, j, k), r = id(I, J, K); l.push(q, r); L.push(Math.hypot(p[q * 3] - p[r * 3], p[q * 3 + 1] - p[r * 3 + 1], p[q * 3 + 2] - p[r * 3 + 2])) }
  return { x0, y0, z0, dx, dy, dz, p, r: p.slice(), st: new Float32Array(N), ab: Uint16Array.from(l), L: Float32Array.from(L), L0: Float32Array.from(L), w, weich }
}
/** Ein Teilschritt: Das Hindernis ist bis `tief` eingedrungen */
function druecke(g: Gitter, c: readonly number[], n: readonly number[], s: Schlag, tief: number, dt: number): void {
  const { p, ab, L, L0, w, weich, st } = g, r2 = s.r * s.r
  for (let i = 0; i < N; i++) {
    const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2], e = x * n[0] + y * n[1] + z * n[2], ax = x - e * n[0], ay = (y - e * n[1]) * 0.55, az = z - e * n[2], u2 = ax * ax + ay * ay + az * az
    if (u2 >= r2) continue; const min = tief * (1 - (u2 / r2) ** 1.5) * (0.9 + rausch(i) * 0.2); if (e < min) { const d = (min - e) * (0.25 + 0.75 * weich[i] + (weich[i] < 0.2 ? 0.25 : 0)); p[i * 3] += n[0] * d; p[i * 3 + 1] += n[1] * d; p[i * 3 + 2] += n[2] * d; /* Blech weicht nach oben und zur Seite aus */ const k = dt * d * weich[i]; p[i * 3 + 1] += (i % (NX * NY) >= NX * 2 ? 1.5 : -0.25) * k * (0.5 + rausch(i + 7)); p[i * 3] += Math.sign(g.r[i * 3]) * k * 0.9 }
  }
  for (let it = 0; it < 3; it++) for (let q = 0; q < L.length; q++) {
    const a = ab[q * 2], b = ab[q * 2 + 1], x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-4, f = (weich[a] + weich[b]) / 2, d = l - L[q]
    if (Math.abs(d) > L[q] * 0.025) L[q] = kl(L[q] + d * (0.12 + 0.34 * f), L0[q] * (0.82 - 0.57 * f), L0[q] * 1.22)
    const k = ((l - L[q]) / l) * (0.85 - 0.3 * f) / (w[a] + w[b]), ka = k * w[a], kb = k * w[b]; p[a * 3] += x * ka; p[a * 3 + 1] += y * ka; p[a * 3 + 2] += z * ka; p[b * 3] -= x * kb; p[b * 3 + 1] -= y * kb; p[b * 3 + 2] -= z * kb
  }
  // Boden: nichts hängt unter die Straße
  for (let i = 0; i < N; i++) if (p[i * 3 + 1] < g.r[i * 3 + 1] - 0.1) p[i * 3 + 1] = g.r[i * 3 + 1] - 0.1
  st.fill(0); for (let q = 0; q < L.length; q++) { const k = 1 - L[q] / L0[q]; if (k > 0) { const a = ab[q * 2], b = ab[q * 2 + 1]; if (k > st[a]) st[a] = k; if (k > st[b]) st[b] = k } }
}
const taugt = (o: T.Object3D, raeder: ReadonlySet<T.Object3D>): boolean => { const q = o as T.Mesh; return q.isMesh && !(q as unknown as T.InstancedMesh).isInstancedMesh && !raeder.has(o) && !o.userData.noCast && !o.userData.buendel && !!q.geometry?.attributes.position && !(q.material as T.MeshBasicMaterial).isMeshBasicMaterial }
const geh = (g: T.Object3D, f: (o: T.Mesh) => void) => { const ud = g.userData, raeder = new Set((ud.wheels ?? []) as T.Object3D[]), rider = ud.rider as T.Object3D | undefined, w = (o: T.Object3D) => { if (raeder.has(o) || o === rider || (o as T.Sprite).isSprite || o.userData.noDent || o.userData.buendel || o.userData.noCast) return; if (taugt(o, raeder)) f(o as T.Mesh); for (const c of o.children) w(c) }; for (const c of g.children) w(c) }

function haute(THREE: THREE, a: Auto, mesh: T.Mesh, inv: T.Matrix4, g0: T.Object3D): Haut {
  const da = a.haut.find((h) => h.mesh === mesh && (h.geo === mesh.geometry || h.echt === mesh.geometry)); if (da) { mesh.geometry = da.geo; return da }
  const m0 = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld), e = m0.elements, eins = Math.abs(e[0] - 1) + Math.abs(e[5] - 1) + Math.abs(e[10] - 1) + Math.abs(e[12]) + Math.abs(e[13]) + Math.abs(e[14]) < 1e-5, h: Haut = { mesh, echt: mesh.geometry, ruhe: mesh.geometry, geo: mesh.geometry, zelle: new Uint16Array(0), lage: new Float32Array(0), naht: new Uint32Array(0), gruppen: 0, drauf: mesh !== (g0.userData.body as T.Mesh | undefined), m: eins ? null : m0, mi: eins ? null : m0.clone().invert() }
  if (!h.drauf) h.ruhe = fein(THREE, h.ruhe, 0.15)
  binde(THREE, a.g, h); a.haut.push(h); return h
}
/** Große Dreiecke teilen, damit sich das Blech fein verbiegen kann */
function fein(THREE: THREE, g: T.BufferGeometry, max: number): T.BufferGeometry {
  const namen = Object.keys(g.attributes), at = namen.map((n) => g.attributes[n] as T.BufferAttribute), w: number[][] = at.map((a) => { const o: number[] = []; for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) o.push(a.getComponent(i, c)); return o }), pi = namen.indexOf('position'), P = w[pi]; let ix: number[] = g.index ? Array.from(g.index.array) : Array.from({ length: at[pi].count }, (_, i) => i)
  for (let runde = 0; runde < 2; runde++) {
    const mitte = new Map<number, number>(), m = (a: number, b: number): number => { if (Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) <= max) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; let n = mitte.get(k); if (n === undefined) { n = P.length / 3; w.forEach((l, q) => { const c = at[q].itemSize; for (let e = 0; e < c; e++) l.push((l[a * c + e] + l[b * c + e]) / 2) }); mitte.set(k, n) } return n }, neu: number[] = []
    for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], p = m(a, b), q = m(b, c), r = m(c, a), ring = [a, p, b, q, c, r].filter((n) => n >= 0); if (ring.length === 6) neu.push(a, p, r, p, b, q, r, q, c, p, q, r); else if (ring.length === 3) neu.push(a, b, c); else { const k = p >= 0 ? p : q >= 0 ? q : r, s = ring.indexOf(k); for (let e = 1; e < ring.length - 1; e++) neu.push(k, ring[(s + e) % ring.length], ring[(s + e + 1) % ring.length]) } }
    if (neu.length === ix.length) break; ix = neu
  }
  const o = new THREE.BufferGeometry(); namen.forEach((n, q) => o.setAttribute(n, new THREE.Float32BufferAttribute(w[q], at[q].itemSize))); o.setIndex(ix); return o
}
/** Ecken im Gitter verorten */
function binde(THREE: THREE, g: Gitter, h: Haut): void {
  if (h.geo !== h.echt) h.geo.dispose(); h.geo = h.ruhe.clone(); h.mesh.geometry = h.geo; const P = h.ruhe.attributes.position as T.BufferAttribute, v = new THREE.Vector3(); h.zelle = new Uint16Array(P.count); h.lage = new Float32Array(P.count * 3)
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (h.m) v.applyMatrix4(h.m); const a = (v.x - g.x0) / g.dx, b = (v.y - g.y0) / g.dy, c = (v.z - g.z0) / g.dz, I = kl(Math.floor(a), 0, NX - 2), J = kl(Math.floor(b), 0, NY - 2), K = kl(Math.floor(c), 0, NZ - 2); h.zelle[i] = id(I, J, K); h.lage[i * 3] = kl(a - I, -0.5, 1.5); h.lage[i * 3 + 1] = kl(b - J, -0.5, 1.5); h.lage[i * 3 + 2] = kl(c - K, -0.5, 1.5) }
  // (Lage auf 0,7 mm und grobe Richtung in einer Zahl)
  const Q = h.ruhe.attributes.normal as T.BufferAttribute | undefined, gr = new Map<number, number>(); h.naht = new Uint32Array(P.count); for (let i = 0; i < P.count; i++) { const k = (((Math.round(P.getX(i) * 1500) + 16384) * 32768 + Math.round(P.getY(i) * 1500) + 16384) * 32768 + Math.round(P.getZ(i) * 1500) + 16384) * 125 + (Q ? (Math.round(Q.getX(i) * 1.6) + 2) * 25 + (Math.round(Q.getY(i) * 1.6) + 2) * 5 + Math.round(Q.getZ(i) * 1.6) + 2 : 0); let n = gr.get(k); if (n === undefined) gr.set(k, (n = gr.size)); h.naht[i] = n } h.gruppen = gr.size
}
const O = [0, 1, NX, NX + 1, NX * NY, NX * NY + 1, NX * NY + NX, NX * NY + NX + 1]
/** Form nachziehen: Ecken folgen dem Gitter, gestauchtes Blech wirft Falten */
function forme(v: T.Vector3, g: Gitter, h: Haut, normalen: boolean): void {
  const R = h.ruhe.attributes.position as T.BufferAttribute, RN = h.ruhe.attributes.normal as T.BufferAttribute | undefined, P = h.geo.attributes.position as T.BufferAttribute, { p, r, st } = g, W = new Float64Array(8), be = new Uint8Array(P.count); let irgend = false
  for (let i = 0; i < P.count; i++) {
    const c = h.zelle[i], a = h.lage[i * 3], b = h.lage[i * 3 + 1], d = h.lage[i * 3 + 2]; W[0] = (1 - a) * (1 - b) * (1 - d); W[1] = a * (1 - b) * (1 - d); W[2] = (1 - a) * b * (1 - d); W[3] = a * b * (1 - d); W[4] = (1 - a) * (1 - b) * d; W[5] = a * (1 - b) * d; W[6] = (1 - a) * b * d; W[7] = a * b * d
    let x = 0, y = 0, z = 0, s = 0; for (let q = 0; q < 8; q++) { const n = c + O[q], w = W[q]; x += (p[n * 3] - r[n * 3]) * w; y += (p[n * 3 + 1] - r[n * 3 + 1]) * w; z += (p[n * 3 + 2] - r[n * 3 + 2]) * w; s += st[n] * w } s = Math.max(0, s - 0.045)
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 4e-4 && s < 0.03) { P.setXYZ(i, R.getX(i), R.getY(i), R.getZ(i)); continue }
    be[i] = 1; irgend = true; v.fromBufferAttribute(R, i); if (h.m) v.applyMatrix4(h.m); const vx = v.x, vy = v.y, vz = v.z; v.x += x; v.y += y; v.z += z
    if (s > 0.03 && RN) { const k = Math.min(0.075, s * 0.11), f = (Math.sin(vz * 17 + vx * 4 + Math.sin(vy * 7 + vx * 9) * 1.5) + 0.7 * Math.sin(vx * 23 - vy * 19 + vz * 11) + 0.5 * Math.sin(vy * 31 + vz * 29)) * 0.5 * k; v.x += RN.getX(i) * f; v.y += RN.getY(i) * f; v.z += RN.getZ(i) * f }
    if (h.drauf && RN) { const k = Math.min(0.014, (Math.abs(x) + Math.abs(y) + Math.abs(z)) * 0.3); v.x += RN.getX(i) * k; v.y += RN.getY(i) * k; v.z += RN.getZ(i) * k }
    if (h.mi) v.applyMatrix4(h.mi); P.setXYZ(i, v.x, v.y, v.z)
  }
  P.needsUpdate = true
  if (normalen && RN && irgend) {
    const S = new Float32Array(h.gruppen * 3), ix = h.geo.index, n = ix ? ix.count : P.count, nn = h.geo.attributes.normal as T.BufferAttribute
    for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; if (!be[a] && !be[b] && !be[c]) continue; const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), ux = P.getX(b) - ax, uy = P.getY(b) - ay, uz = P.getZ(b) - az, wx = P.getX(c) - ax, wy = P.getY(c) - ay, wz = P.getZ(c) - az, x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const e of [a, b, c]) { const q = h.naht[e] * 3; S[q] += x; S[q + 1] += y; S[q + 2] += z } }
    for (let i = 0; i < P.count; i++) { const q = h.naht[i] * 3, l = Math.hypot(S[q], S[q + 1], S[q + 2]); if (be[i] && l > 1e-9) nn.setXYZ(i, S[q] / l, S[q + 1] / l, S[q + 2] / l); else nn.setXYZ(i, RN.getX(i), RN.getY(i), RN.getZ(i)) } nn.needsUpdate = true
  }
  h.geo.boundingSphere = null; h.geo.boundingBox = null
}
/** Räder sitzen an der Achse: Sie wandern mit dem Gitter */
function raeder(g: T.Object3D, G: Gitter): void {
  for (const w of (g.userData.wheels ?? []) as T.Object3D[]) { const u = w.userData as { p0?: [number, number, number]; dz?: number }, q = (u.p0 ??= [w.position.x, w.position.y, w.position.z]), d = ortVon(G, q[0] * 0.8, q[1], q[2]); w.position.set(q[0] + kl(d[0] * 0.7, -0.22, 0.22), q[1], q[2] + kl(d[2] * 0.75, -0.45, 0.45)) }
}
/** Verschiebung an einer Stelle */
function ortVon(g: Gitter, x: number, y: number, z: number): [number, number, number] {
  const a = kl((x - g.x0) / g.dx, 0, NX - 1.001), b = kl((y - g.y0) / g.dy, 0, NY - 1.001), c = kl((z - g.z0) / g.dz, 0, NZ - 1.001), I = Math.floor(a), J = Math.floor(b), K = Math.floor(c), o: [number, number, number] = [0, 0, 0]
  for (let q = 0; q < 8; q++) { const i = q & 1, j = (q >> 1) & 1, k = q >> 2, w = (i ? a - I : 1 - a + I) * (j ? b - J : 1 - b + J) * (k ? c - K : 1 - c + K), n = id(I + i, J + j, K + k); for (let e = 0; e < 3; e++) o[e] += (g.p[n * 3 + e] - g.r[n * 3 + e]) * w } return o
}
function autoVon(THREE: THREE, g: T.Object3D): Auto {
  let a = autos.get(g); if (a) return a; g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert(), b = new THREE.Box3(), q = new THREE.Box3(), m = new THREE.Matrix4()
  geh(g, (o) => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(q.copy(o.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))) }); const L = ((g.userData.len as number | undefined) ?? 4.6) / 2 + 0.25, W = ((g.userData.wid as number | undefined) ?? 1.9) / 2 + 0.12
  if (b.isEmpty()) b.set(new THREE.Vector3(-W, 0, -L), new THREE.Vector3(W, 1.5, L)); b.min.x = Math.max(b.min.x, -W); b.max.x = Math.min(b.max.x, W); b.min.z = Math.max(b.min.z, -L); b.max.z = Math.min(b.max.z, L)
  a = { g: baueGitter(b), haut: [], log: [], jetzt: null, offen: [], teile: 0, weg: 0, zeit: 0, still: false, glas: null }; autos.set(g, a); return a
}
function beginne(a: Auto, s: Schlag): void {
  // Richtung nach innen: bei Bug und Heck längs, an den Seiten quer, an den Ecken schräg
  const g = a.g, hx = -(g.x0 + 0.05), hz = (g.dz * (NZ - 1)) / 2, qx = s.x / hx, qz = (s.z - g.z0 - hz) / hz, vorn = Math.abs(qz) > 0.62, x = vorn ? -qx * 0.28 : -Math.sign(qx || 1), z = vorn ? -Math.sign(qz) : -qz * 0.25, l = Math.hypot(x, z) || 1
  a.jetzt = { s, n: [x / l, 0, z / l], c: [vorn ? s.x : Math.sign(qx || 1) * hx, s.y, vorn ? g.z0 + hz + Math.sign(qz) * hz : s.z], i: 0 }
}
const haeute = (THREE: THREE, g: T.Object3D, a: Auto): void => { g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert(); geh(g, (o) => { haute(THREE, a, o, inv, g) }) }
const zeichne = (THREE: THREE, g: T.Object3D, a: Auto, normalen: boolean): void => { if (a.still) return; for (const h of a.haut) if (h.mesh.geometry === h.geo) forme(new THREE.Vector3(), a.g, h, normalen); raeder(g, a.g) }
const einen = (a: Auto): void => { const j = a.jetzt!; j.i++; druecke(a.g, j.c, j.n, j.s, j.s.t * Math.sin(((j.i / SCHRITTE) * Math.PI) / 2), j.s.t ? 1 : 0); if (j.i >= SCHRITTE) { a.jetzt = null; const n = a.offen.shift(); if (n) beginne(a, n) } }

/** Aufprall. `sofort` rechnet ihn fertig, sonst läuft er in den nächsten Bildern ab (`weichTick`). */
export function stauche(THREE: THREE, g: T.Object3D, s: Schlag, sofort = false): boolean {
  const a = autoVon(THREE, g); if (a.log.length >= 14 || s.t < 0.02) return false; a.log.push(s); g.userData.dents = a.log.length; haeute(THREE, g, a)
  if (a.jetzt) a.offen.push(s); else beginne(a, s); if (sofort) { while (a.jetzt) einen(a); zeichne(THREE, g, a, true) } return true
}
/** Zerbrochene Scheibe: helles Netz aus Rissen, das von zwei Stellen ausgeht */
function risse(alt: T.Material, vorn: boolean, hint: boolean): T.Material {
  const m = (alt as T.MeshStandardMaterial).clone(); const h = `float vt_h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vt_r(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));float d=length(o+vec2(vt_h(i+o),vt_h(i+o+7.3))-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}\nvarying vec3 vt_p; varying vec3 vt_n;`
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vt_p; varying vec3 vt_n;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvt_p = position; vt_n = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${h}`).replace('#include <color_fragment>', `#include <color_fragment>\n{ float k = vt_n.z > 0.3 ? ${vorn ? '1.0' : '0.0'} : vt_n.z < -0.3 ? ${hint ? '1.0' : '0.0'} : 0.0; vec2 q = vec2(vt_p.x, vt_p.y * 1.5); float d = min(length(q - vec2(0.32, 1.72)), length(q - vec2(-0.38, 1.66))); float e = vt_r(q * mix(16.0, 5.0, smoothstep(0.0, 0.7, d))); float l = (1.0 - smoothstep(0.02, 0.09, e)) * k * (1.0 - 0.55 * smoothstep(0.2, 1.0, d)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.87, 0.9), clamp(l + k * 0.22 * (1.0 - smoothstep(0.0, 0.35, d)), 0.0, 1.0)); }`) }
  m.customProgramCacheKey = () => `risse${vorn ? 1 : 0}${hint ? 1 : 0}`; return m
}
export interface Trumm { m: T.Mesh; /** Mitte im Auto */ x: number; y: number; z: number }
/** Teil vom Auto lösen: schneidet es aus der Form und gibt es als eigenes Stück zurück (null = nichts zu sehen) */
export function loese(THREE: THREE, g: T.Object3D, teil: TeilName): Trumm | null {
  const a = autoVon(THREE, g); if (a.teile & TEIL[teil]) return null; a.teile |= TEIL[teil]; haeute(THREE, g, a); const G = a.g, form0 = g.userData.door as { shape?: { floor: number; belt: number; wid: number; len: number } } | undefined, L = form0?.shape ? form0.shape.len / 2 : G.z0 + G.dz * (NZ - 1) - 0.05, H = form0?.shape ? -L : G.z0 + 0.05, W = -G.x0 - 0.05, form = form0?.shape, u = form?.floor ?? 0.2, o = u + ((form?.belt ?? 0.9) - u) * 0.42
  if (teil === 'scheibeV' || teil === 'scheibeH') { const s = (g.userData.door as { glass?: T.Mesh | null } | undefined)?.glass; if (s) { a.glas ??= s.material as T.Material; s.material = risse(a.glas, !!(a.teile & TEIL.scheibeV), !!(a.teile & TEIL.scheibeH)) } return null }
  const kiste: [number, number, number, number, number, number] = teil === 'stossV' ? [-3, 3, -1, o, L - 0.26, 9] : teil === 'stossH' ? [-3, 3, -1, o, -9, H + 0.24] : teil === 'spiegelL' ? [W - 0.16, 4, (form?.belt ?? 0.9) - 0.06, 1.6, 0, L] : teil === 'spiegelR' ? [-4, -W + 0.16, (form?.belt ?? 0.9) - 0.06, 1.6, 0, L] : teil === 'lichtVL' ? [0.1, 3, 0.3, 1.5, L * 0.55, 9] : teil === 'lichtVR' ? [-3, -0.1, 0.3, 1.5, L * 0.55, 9] : teil === 'lichtHL' ? [0.1, 3, 0.3, 1.7, -9, H * 0.55] : [-3, -0.1, 0.3, 1.7, -9, H * 0.55]
  const licht = teil.startsWith('licht'), stueck = new THREE.Box3(), teile: Array<{ g: T.BufferGeometry; m: T.Material }> = []
  for (const h of a.haut) {
    if (h.mesh.geometry !== h.geo) continue; const mt = h.mesh.material as T.MeshStandardMaterial; if (licht && (h.mesh.material === g.userData.paint || !(mt.emissive && mt.emissive.getHex() && mt.emissiveIntensity > 0.2))) continue; if (teil.startsWith('spiegel') && h.mesh === (g.userData.body as T.Mesh | undefined)) continue
    const q = schneide(THREE, h.ruhe, h.m, kiste); if (!q.drin) { q.rest?.dispose(); continue } if (h.ruhe !== h.echt) h.ruhe.dispose(); h.ruhe = q.rest ?? new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); binde(THREE, G, h); q.drin.computeBoundingBox(); stueck.union(q.drin.boundingBox!); teile.push({ g: q.drin, m: mt })
  }
  if (!a.jetzt) zeichne(THREE, g, a, true); if (licht || !teile.length) { for (const t of teile) t.g.dispose(); return null }
  if (teil === 'stossV') g.children.find((o) => o.name === 'Gold-Show')?.children.slice(0, 3).forEach((o) => { o.visible = false }) // Leuchtband am Bug ist mit weg
  // Hinter der Stoßstange: Querträger und Pralldämpfer
  if (teil === 'stossV' || teil === 'stossH') {
    const s = teil === 'stossV' ? 1 : -1, z = s > 0 ? L - 0.24 : H + 0.24, alu = new THREE.MeshStandardMaterial({ color: 0x8d9399, roughness: 0.45, metalness: 0.7 }), stahl = new THREE.MeshStandardMaterial({ color: 0x33363b, roughness: 0.7, metalness: 0.4 }), dk = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.95, side: THREE.DoubleSide }), k = new THREE.Group(), mitte = u + (o - u) * 0.66; k.userData.traeger = true
    const teil2 = (w: number, hh: number, t: number, x: number, y: number, zz: number, m2: T.Material) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, t, Math.max(1, Math.round(w / 0.15)), 1, 1), m2); q.position.set(x, y, zz); k.add(q) }
    teil2(W * 1.5, 0.075, 0.045, 0, mitte, z + s * 0.05, alu); for (const e of [-1, 1]) teil2(0.09, 0.09, 0.16, e * W * 0.52, mitte, z - s * 0.04, alu); teil2(W * 1.66, o - u - 0.03, 0.015, 0, (o + u) / 2, z - s * 0.14, dk); if (s > 0) for (let i = 0; i < 7; i++) teil2(W * 1.1, 0.012, 0.02, 0, u + 0.05 + (i * (o - u - 0.08)) / 7, z - 0.11, stahl) // Kühlerlamellen
    g.add(k); haeute(THREE, g, a); if (!a.jetzt) zeichne(THREE, g, a, true)
  }
  const c = stueck.getCenter(new THREE.Vector3()), q = teile.reduce((b, t) => (t.g.attributes.position.count > b.g.attributes.position.count ? t : b)), m = new THREE.Mesh(q.g, q.m); for (const t of teile) { t.g.translate(-c.x, -c.y, -c.z); if (t !== q) m.add(new THREE.Mesh(t.g, t.m)) } m.castShadow = true; return { m, x: c.x, y: c.y, z: c.z }
}
/** Auto in einen bestimmten Zustand bringen (Ein- und Aussteigen, Mitspieler) */
export function stelle(THREE: THREE, g: T.Object3D, z: Zustand): void {
  if (!z.l.length && !z.teile) { ganz(g); return } let n = autos.get(g)?.log.length ?? 0; if (n > z.l.length) { ganz(g); n = 0 } const a = autoVon(THREE, g); if (n === z.l.length && a.teile === z.teile) return; a.still = true; for (const s of z.l.slice(n)) stauche(THREE, g, s, true); for (const t of Object.keys(TEIL) as TeilName[]) if (z.teile & TEIL[t] && !((autos.get(g)?.teile ?? 0) & TEIL[t])) { const q = loese(THREE, g, t); q?.m.traverse((o) => (o as T.Mesh).geometry?.dispose()) }
  a.still = false; zeichne(THREE, g, a, true)
}
/** Neue Formen am Auto (offene Tür, Haube) ebenfalls verbiegen */
export function nachformen(THREE: THREE, g: T.Object3D): void { const a = autos.get(g); if (!a) return; haeute(THREE, g, a); zeichne(THREE, g, a, true) }
/** Wie neu */
export function ganz(g: T.Object3D): void {
  const a = autos.get(g); if (!a) return; autos.delete(g); g.userData.dents = 0
  for (const h of a.haut) { if (h.mesh.geometry === h.geo) h.mesh.geometry = h.echt; if (h.geo !== h.echt) h.geo.dispose(); if (h.ruhe !== h.echt) h.ruhe.dispose() }
  g.children.find((o) => o.name === 'Gold-Show')?.children.slice(0, 3).forEach((o) => { o.visible = true })
  for (const k of [...g.children]) if (k.userData.traeger) g.remove(k); const s = (g.userData.door as { glass?: T.Mesh | null } | undefined)?.glass; if (s && a.glas) { (s.material as T.Material).dispose(); s.material = a.glas }
  for (const w of (g.userData.wheels ?? []) as T.Object3D[]) { const q = (w.userData as { p0?: [number, number, number] }).p0; if (q) w.position.set(...q) }
}
export const schlaege = (g: T.Object3D): readonly Schlag[] => autos.get(g)?.log ?? []
/** Jedes Bild: laufende Zusammenstöße weiterrechnen */
export function weichTick(THREE: THREE, dt: number): void { for (const [g, a] of autos) { if (!a.jetzt) continue; a.zeit += dt; let n = Math.floor((a.zeit / DAUER) * SCHRITTE); a.zeit -= (n * DAUER) / SCHRITTE; n = Math.min(n, SCHRITTE); while (n-- > 0 && a.jetzt) einen(a); zeichne(THREE, g, a, true) } }
/** Alle paar Sekunden: Autos vergessen, die seit zwei Durchgängen nirgends mehr hängen */
export function aufraeumen(): void { for (const [g, a] of [...autos]) { if (g.parent) a.weg = 0; else if (++a.weg >= 2) ganz(g) } }

interface Flug { m: T.Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; b: number; t: number; g: number; hoch: number }
/** Abgefallene Teile: fliegen, prallen auf, rutschen aus und bleiben eine Weile liegen */
export function makeTrumm(THREE: THREE, scene: T.Scene) {
  const l: Flug[] = [], weg = (f: Flug) => { scene.remove(f.m); f.m.traverse((o) => (o as T.Mesh).geometry?.dispose()) }
  return {
    wirf: (q: Trumm, c: { x: number; y: number; z: number; h: number; v: number }) => { const s = Math.sin(c.h), k = Math.cos(c.h), m = q.m, b = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); m.rotation.y = c.h; m.userData.neu = true; scene.add(m); l.push({ m, x: c.x + q.x * k + q.z * s, y: c.y + q.y, z: c.z - q.x * s + q.z * k, vx: s * c.v * 0.6 + q.x * k * 1.6 + (Math.random() - 0.5) * 3, vy: 2.5 + Math.random() * 2.5, vz: k * c.v * 0.6 - q.x * s * 1.6 + (Math.random() - 0.5) * 3, a: (Math.random() - 0.5) * 9, b: (Math.random() - 0.5) * 7, t: 0, g: c.y, hoch: Math.min(b.x, b.y, b.z) / 2 + 0.02 }); if (l.length > 12) weg(l.shift()!) },
    tick: (dt: number, boden: (x: number, z: number, y: number) => number) => { for (let i = l.length - 1; i >= 0; i--) { const f = l[i]; f.t += dt; if (f.t > 28) { weg(f); l.splice(i, 1); continue } if (f.t > 6) continue; f.vy -= 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const g = boden(f.x, f.z, f.y) + f.hoch; if (f.y < g) { f.y = g; if (f.vy < -2) { f.vy *= -0.32; f.a *= 0.5; f.b *= 0.5 } else { f.vy = 0; f.a *= Math.exp(-dt * 12); f.b *= Math.exp(-dt * 10); f.m.rotation.x *= Math.exp(-dt * 8); f.m.rotation.z *= Math.exp(-dt * 8) } const r = Math.exp(-dt * 3.2); f.vx *= r; f.vz *= r } f.m.position.set(f.x, f.y, f.z); f.m.rotation.x += f.a * dt; f.m.rotation.y += f.b * dt } },
    dispose: () => { for (const f of l) weg(f); l.length = 0 }, n: () => l.length,
  }
}
/** Benzinspur auf der Straße: kleine Pfützen, die langsam verdunsten. Brennt das Auto, läuft das Feuer die Spur entlang. */
export function makeSpur(THREE: THREE, scene: T.Scene) {
  const M = 90, im = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), M), l: Array<{ x: number; y: number; z: number; r: number; t: number; f: number }> = [], o = new THREE.Object3D()
  im.count = 0; im.frustumCulled = false; im.userData.neu = true; scene.add(im)
  return {
    tropf: (x: number, y: number, z: number, r: number) => { const a = l[l.length - 1]; if (a && Math.hypot(a.x - x, a.z - z) < 0.55) { a.r = Math.min(1.3, a.r + r * 0.12); a.t = 0; return } l.push({ x, y: y + 0.035, z, r, t: 0, f: 0 }); if (l.length > M) l.shift() },
    /** Feuer an dieser Stelle: nahe Pfützen gehen an */ zuende: (x: number, z: number) => { for (const q of l) if (!q.f && Math.hypot(q.x - x, q.z - z) < 1.8) q.f = 0.01 },
    tick: (dt: number, brenn: (x: number, y: number, z: number, s: number) => void): boolean => { let an = false; for (let i = l.length - 1; i >= 0; i--) { const q = l[i]; q.t += dt; if (q.f) { q.f += dt; an = true; if (q.f < 5) brenn(q.x, q.y, q.z, q.r * (1 - q.f / 6)); if (q.f > 0.16 && q.f - dt <= 0.16) for (const p of l) if (!p.f && Math.hypot(p.x - q.x, p.z - q.z) < 2.3) p.f = 0.01 } if (q.t > 55 || q.f > 5) l.splice(i, 1) } im.count = l.length; l.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.r * Math.min(1, (55 - q.t) / 15)); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.instanceMatrix.needsUpdate = true; im.visible = l.length > 0; return an },
    dispose: () => { scene.remove(im); im.geometry.dispose(); im.dispose() },
  }
}
/** Form eines Autos auf ein neues Modell desselben Autos übertragen */
export function uebertrage(THREE: THREE, von: T.Object3D, zu: T.Object3D): void {
  const a = autos.get(von); if (!a || von === zu) return; while (a.jetzt) einen(a); ganz(zu); const b = autoVon(THREE, zu), k = (q: Float32Array) => q.slice(); b.g = { ...a.g, p: k(a.g.p), r: k(a.g.r), st: k(a.g.st), L: k(a.g.L), L0: a.g.L0 }; b.log = [...a.log]; zu.userData.dents = b.log.length; b.still = true; haeute(THREE, zu, b)
  for (const t of Object.keys(TEIL) as TeilName[]) if (a.teile & TEIL[t]) loese(THREE, zu, t)?.m.traverse((o) => (o as T.Mesh).geometry?.dispose()); b.still = false; zeichne(THREE, zu, b, true)
}
