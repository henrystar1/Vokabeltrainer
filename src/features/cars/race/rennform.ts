import type * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch } from './gfx/meshKit'
type THREE = typeof import('three')
type P3 = [number, number, number]

/** Glatter Körper aus Querschnitten [z, halbe Breite, Unterkante, Oberkante]; `e` = wie eckig der Querschnitt ist (2 = Ellipse) */
export function koerper(THREE: THREE, q: ReadonlyArray<readonly [number, number, number, number]>, e = 3, x = 0, n = 24): T.BufferGeometry {
  const kurve = new THREE.CatmullRomCurve3(q.map(([z, w]) => new THREE.Vector3(z, w, 0)), false, 'centripetal'), hoch = new THREE.CatmullRomCurve3(q.map(([z, , a, b]) => new THREE.Vector3(z, a, b)), false, 'centripetal')
  const m = (q.length - 1) * 4, pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= m; i++) { const a = kurve.getPoint(i / m), b = hoch.getPoint(i / m), cy = (b.y + b.z) / 2, hy = (b.z - b.y) / 2; for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); pos.push(x + a.y * Math.sign(c) * Math.abs(c) ** (2 / e), cy + hy * Math.sign(s) * Math.abs(s) ** (2 / e), a.x) } }
  const vor = q[0][0] > q[q.length - 1][0]
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = a + n, d = b + n; if (vor) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c) }
  for (const [i, um] of [[0, vor], [m, !vor]] as const) { const o = pos.length / 3; let sx = 0, sy = 0; for (let k = 0; k < n; k++) { sx += pos[(i * n + k) * 3]; sy += pos[(i * n + k) * 3 + 1] } pos.push(sx / n, sy / n, pos[i * n * 3 + 2]); for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n); if (um) idx.push(o, a, b); else idx.push(o, b, a) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
const rohr = (THREE: THREE, l: P3[], r: number, rund = 0.25) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', rund), l.length > 2 ? l.length * 6 : 1, r, 8)
/** Flügelprofil quer zum Auto, Vorderkante vorn */
const fluegel = (THREE: THREE, w: number, t: number, steil: number) => { const s = new THREE.Shape(); s.moveTo(-t / 2, 0); s.quadraticCurveTo(-t * 0.45, t * 0.09, -t * 0.1, t * 0.08); s.quadraticCurveTo(t * 0.25, t * 0.06, t / 2, steil); s.quadraticCurveTo(t * 0.25, 0, -t / 2, 0); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2) }
interface Stoffe { paint: T.Material; dark: T.Material; light: T.Material; tail: T.Material; chrome: T.Material }

/** Formelwagen: schlanke Nase, Seitenkästen, Airbox, Halo, mehrteilige Flügel und Radaufhängung. Gibt die lackierte Haut zurück. */
export function baueFormel(THREE: THREE, g: T.Group, m: Stoffe, raeder: T.Group[], r: number): T.Mesh {
  const b = new Batch(THREE), K = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide }), weiss = new THREE.MeshStandardMaterial({ color: 0xf2f4f5, roughness: 0.3, metalness: 0.1 })
  b.geo(koerper(THREE, [[2.5, 0.07, 0.24, 0.33], [2.1, 0.12, 0.23, 0.42], [1.4, 0.19, 0.2, 0.57], [0.7, 0.29, 0.15, 0.68], [0.2, 0.37, 0.12, 0.7], [-0.5, 0.38, 0.12, 0.72], [-1.2, 0.27, 0.13, 0.66], [-1.9, 0.15, 0.18, 0.5], [-2.35, 0.09, 0.24, 0.4]], 3), m.paint)
  b.geo(koerper(THREE, [[-0.36, 0.13, 0.66, 1.06], [-0.7, 0.16, 0.6, 1.08], [-1.3, 0.09, 0.55, 0.94], [-2.1, 0.03, 0.44, 0.58]], 2.5, 0, 18), m.paint) // Airbox und Motorhaube
  b.geo(new THREE.CircleGeometry(0.1, 20), K, 0, 0.94, -0.35)
  for (const s of [-1, 1]) {
    b.geo(koerper(THREE, [[0.42, 0.22, 0.17, 0.58], [0.0, 0.27, 0.13, 0.6], [-0.7, 0.24, 0.13, 0.52], [-1.3, 0.14, 0.13, 0.36], [-1.75, 0.05, 0.14, 0.24]], 4, s * 0.53, 18), m.paint); b.geo(new RoundedBoxGeometry(0.34, 0.28, 0.02, 3, 0.01), K, s * 0.54, 0.4, 0.425)
    for (let i = 0; i < 5; i++) b.box(K, 0.2, 0.012, 0.035, s * 0.55, 0.606 - i * 0.012, -0.12 - i * 0.1, 0, 0.5) // Kiemen
    b.box(weiss, 0.008, 0.1, 0.8, s * 0.803, 0.38, -0.1)
    b.geo(new RoundedBoxGeometry(0.17, 0.075, 0.07, 2, 0.02), K, s * 0.58, 0.8, 0.5); b.box(m.chrome, 0.14, 0.05, 0.006, s * 0.58, 0.8, 0.462); b.geo(rohr(THREE, [[s * 0.3, 0.68, 0.45], [s * 0.54, 0.77, 0.5]], 0.01), K)
  }
  b.geo(new RoundedBoxGeometry(1.56, 0.03, 2.5, 1, 0.012), K, 0, 0.1, -0.55); for (let i = -3; i <= 3; i++) b.box(K, 0.015, 0.16, 0.5, i * 0.16, 0.18, -2.05, 0, 0.3)
  // Cockpit mit Kopfschutz, Helm und Halo
  b.geo(new THREE.SphereGeometry(1, 24, 12).scale(0.25, 0.03, 0.44), K, 0, 0.705, 0.1); b.geo(new THREE.TorusGeometry(0.28, 0.045, 10, 24, Math.PI).rotateX(-Math.PI / 2), K, 0, 0.73, -0.12)
  b.geo(new THREE.SphereGeometry(0.15, 22, 16).scale(0.94, 1, 1.12), weiss, 0, 0.84, -0.05); b.geo(new THREE.SphereGeometry(0.153, 20, 8, Math.PI * 0.18, Math.PI * 0.64, 1.25, 0.5).scale(0.95, 1, 1.13), m.dark, 0, 0.84, -0.05)
  b.geo(rohr(THREE, [[-0.3, 0.74, -0.38], [-0.3, 0.98, -0.16], [-0.24, 1.03, 0.22], [0, 1.03, 0.46], [0.24, 1.03, 0.22], [0.3, 0.98, -0.16], [0.3, 0.74, -0.38]], 0.026, 0.5), K); b.geo(rohr(THREE, [[0, 1.03, 0.46], [0, 0.66, 0.68]], 0.022), K)
  // Frontflügel aus drei Blättern, Heckflügel mit Klappe, Endplatten
  for (const [y, z, t, h] of [[0.13, 2.42, 0.3, 0.05], [0.19, 2.24, 0.2, 0.07], [0.26, 2.12, 0.16, 0.08]] as const) { if (y < 0.15) b.geo(fluegel(THREE, 1.9, t, h), m.paint, 0, y, z); else for (const s of [-1, 1]) b.geo(fluegel(THREE, 0.68, t, h), K, s * 0.6, y, z) }
  for (const s of [-1, 1]) { b.geo(new RoundedBoxGeometry(0.02, 0.24, 0.5, 2, 0.009), m.paint, s * 0.95, 0.22, 2.28); b.box(K, 0.02, 0.14, 0.12, s * 0.07, 0.22, 2.38) }
  b.geo(fluegel(THREE, 1.06, 0.34, 0.05), K, 0, 0.86, -2.3); b.geo(fluegel(THREE, 1.06, 0.2, 0.09), m.paint, 0, 0.97, -2.44); b.geo(fluegel(THREE, 0.9, 0.2, 0.05), K, 0, 0.42, -2.35)
  for (const s of [-1, 1]) { b.geo(new RoundedBoxGeometry(0.022, 0.62, 0.52, 2, 0.01), m.paint, s * 0.54, 0.76, -2.34); b.box(K, 0.02, 0.5, 0.1, s * 0.07, 0.64, -2.28, 0, -0.1) }
  b.geo(new RoundedBoxGeometry(0.09, 0.16, 0.04, 2, 0.015), m.tail, 0, 0.34, -2.42); b.cyl(m.chrome, 0.06, 0.06, 0.3, 0, 0.56, -2.15, 16, Math.PI / 2)
  // Querlenker und Zugstreben
  for (const w of raeder) { const s = Math.sign(w.position.x), z = w.position.z, v = z > 0, xi = v ? 0.17 : 0.18, xa = Math.abs(w.position.x) - 0.1; for (const [y, d] of [[r + 0.1, 0.3], [r - 0.14, 0.34]] as const) for (const e of [-1, 1]) b.geo(rohr(THREE, [[s * xi, y + (v ? 0 : -0.04), z + e * d], [s * xa, y, z + e * 0.05]], 0.016), K); b.geo(rohr(THREE, [[s * xi, v ? 0.5 : 0.28, z], [s * xa, r + (v ? -0.12 : 0.1), z]], 0.014), K) }
  return b.build(g).find((o) => o.material === m.paint)!
}

/** Strandbuggy: Wanne, kurze Haube, gebogener Rohrrahmen, Schalensitze, freiliegender Motor und Federbeine */
export function baueBuggy(THREE: THREE, g: T.Group, m: Stoffe, raeder: T.Group[], r: number): T.Mesh {
  const b = new Batch(THREE), K = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide }), R = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.35, metalness: 0.6 }), alu = new THREE.MeshStandardMaterial({ color: 0xa3aab0, roughness: 0.35, metalness: 0.8 }), feder = new THREE.MeshStandardMaterial({ color: 0xe0262b, roughness: 0.4, metalness: 0.3 })
  b.geo(koerper(THREE, [[1.62, 0.2, 0.5, 0.68], [1.4, 0.34, 0.45, 0.78], [0.9, 0.46, 0.42, 0.9], [0.5, 0.56, 0.4, 0.97]], 3.4), m.paint)
  for (const s of [-1, 1]) {
    b.geo(koerper(THREE, [[0.62, 0.05, 0.42, 0.95], [0.1, 0.06, 0.4, 0.78], [-0.5, 0.06, 0.4, 0.8], [-0.95, 0.05, 0.46, 0.98]], 5, s * 0.58, 16), m.paint)
    b.geo(rohr(THREE, [[s * 0.3, 0.66, 1.55], [s * 0.56, 1.0, 0.62], [s * 0.53, 1.62, 0.12], [s * 0.53, 1.68, -0.5], [s * 0.5, 1.2, -1.15], [s * 0.34, 0.72, -1.55]], 0.032, 0.35), R); b.geo(rohr(THREE, [[s * 0.53, 1.66, -0.42], [s * 0.6, 0.6, -0.62]], 0.03), R); b.geo(rohr(THREE, [[s * 0.6, 0.45, 0.65], [s * 0.66, 0.5, 0.1], [s * 0.6, 0.45, -0.95]], 0.034, 0.4), R)
    // Sitz mit Gurten
    const x = s * 0.28; b.geo(new RoundedBoxGeometry(0.44, 0.15, 0.5, 3, 0.06), K, x, 0.58, -0.22); b.geo(new RoundedBoxGeometry(0.44, 0.74, 0.14, 3, 0.06), K, x, 0.94, -0.52, 0, -0.18); for (const e of [-1, 1]) { b.geo(new RoundedBoxGeometry(0.08, 0.34, 0.16, 2, 0.035), K, x + e * 0.2, 0.86, -0.44, 0, -0.18); b.box(feder, 0.045, 0.52, 0.012, x + e * 0.1, 0.94, -0.44, 0, -0.18) }
    // runde Scheinwerfer, Rücklichter, Kotflügel
    b.cyl(K, 0.12, 0.1, 0.12, s * 0.33, 0.84, 1.36, 20, Math.PI / 2); b.cyl(m.light, 0.095, 0.095, 0.02, s * 0.33, 0.84, 1.425, 20, Math.PI / 2); b.cyl(m.tail, 0.05, 0.05, 0.03, s * 0.36, 0.78, -1.58, 14, Math.PI / 2)
  }
  b.geo(new RoundedBoxGeometry(1.16, 0.06, 1.7, 2, 0.025), K, 0, 0.42, -0.18); b.geo(new RoundedBoxGeometry(1.06, 0.16, 0.14, 3, 0.05), K, 0, 0.93, 0.46)
  b.geo(new THREE.TorusGeometry(0.16, 0.018, 10, 26), K, 0.28, 1.0, 0.24, 0, -0.5); b.cyl(K, 0.018, 0.018, 0.24, 0.28, 0.95, 0.35, 8, Math.PI / 2 - 0.5)
  for (const [y, z, w] of [[1.64, 0.1, 0.53], [1.69, -0.46, 0.53], [1.2, -1.15, 0.5], [0.74, -1.54, 0.35], [1.02, 0.6, 0.55]] as const) b.geo(rohr(THREE, [[-w, y, z], [w, y, z]], 0.028), R)
  b.geo(new RoundedBoxGeometry(0.92, 0.1, 0.07, 2, 0.02), K, 0, 1.74, 0.12); for (let i = 0; i < 4; i++) b.cyl(m.light, 0.04, 0.04, 0.012, -0.33 + i * 0.22, 1.74, 0.16, 14, Math.PI / 2)
  b.geo(rohr(THREE, [[-0.4, 0.5, 1.5], [-0.3, 0.62, 1.74], [0.3, 0.62, 1.74], [0.4, 0.5, 1.5]], 0.03, 0.4), R)
  // Motor mit Zylindern, Luftfilter und zwei Auspuffrohren
  b.geo(new RoundedBoxGeometry(0.46, 0.36, 0.5, 3, 0.05), alu, 0, 0.7, -1.18); b.cyl(K, 0.13, 0.13, 0.14, 0, 1.0, -1.18, 20); b.cyl(m.chrome, 0.135, 0.135, 0.03, 0, 1.08, -1.18, 20)
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) b.box(alu, 0.018, 0.24, 0.42, s * (0.25 + i * 0.03), 0.7, -1.18); b.geo(rohr(THREE, [[s * 0.3, 0.6, -1.25], [s * 0.3, 0.56, -1.5], [s * 0.24, 0.74, -1.72], [s * 0.24, 0.96, -1.84]], 0.038, 0.5), m.chrome) }
  for (const w of raeder) {
    const s = Math.sign(w.position.x), z = w.position.z, xa = Math.abs(w.position.x) - 0.08, v = z > 0; for (const e of [-1, 1]) b.geo(rohr(THREE, [[s * 0.38, 0.5, z + e * 0.2], [s * xa, r - 0.03, z + e * 0.04]], 0.024), R)
    const o: P3 = [s * 0.44, v ? 0.92 : 1.05, z + (v ? -0.1 : 0.12)], u: P3 = [s * (xa - 0.16), r + 0.02, z]; b.geo(rohr(THREE, [o, u], 0.022), m.chrome); const l: P3[] = []; for (let i = 0; i <= 48; i++) { const t = 0.15 + (i / 48) * 0.6, a = (i / 48) * Math.PI * 12; l.push([o[0] + (u[0] - o[0]) * t + Math.cos(a) * 0.045 * 0.8, o[1] + (u[1] - o[1]) * t + Math.cos(a) * 0.02, o[2] + (u[2] - o[2]) * t + Math.sin(a) * 0.05]) } b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(...p))), 72, 0.011, 5), feder)
  }
  return b.build(g).find((o) => o.material === m.paint)!
}
