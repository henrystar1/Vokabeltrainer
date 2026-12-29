import type * as T from 'three'
import { RING, hillH, outRoads } from '../mountains'

/** Früher gab es Mini-Hügel auf den Stadtstraßen. Seit Update 217 ist die Stadt eben: Diese Bausteine bleiben als einfache Fassung bestehen, damit die vielen Aufrufer gleich bleiben. */
const P = 120, ROAD = 12.4, EDGE = 15.2, T0 = 16.8 / P
export const cityLift = (_x: number, _z: number, _y = 0): number => 0
/** Asphalt vor der Stadt (Rennstrecke und Landstraßen, outlandMesh.ts) liegt 13 cm über dem gerechneten Boden */
const ASPHALT = 0.13, C = 40; let strassen: Map<number, Array<[number, number, number, number, number]>> | null = null
const zelle = (i: number, j: number) => (i + 512) * 1024 + j + 512
function aufAsphalt(x: number, z: number): boolean {
  if (!strassen) { strassen = new Map(); const all = outRoads(); all.forEach((p, n) => { const w = n === all.length - 1 ? RING.w - 7 : 7; for (let k = 0; k < p.length - 1; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1]; for (let i = Math.floor((Math.min(ax, bx) - w) / C); i <= Math.floor((Math.max(ax, bx) + w) / C); i++) for (let j = Math.floor((Math.min(az, bz) - w) / C); j <= Math.floor((Math.max(az, bz) + w) / C); j++) { const q = zelle(i, j), l = strassen!.get(q), s: [number, number, number, number, number] = [ax, az, bx, bz, w]; if (l) l.push(s); else strassen!.set(q, [s]) } } }) }
  return (strassen.get(zelle(Math.floor(x / C), Math.floor(z / C))) ?? []).some(([ax, az, bx, bz, w]) => { const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u) < w })
}
/** Füße auf der gezeichneten Fläche: Gehwege und Hausböden liegen 25 cm über der Fahrbahn, gerechnet wird mit Höhe 0 */
export function feetY(x: number, z: number, y: number): number {
  if (Math.abs(x) > 720 || Math.abs(z) > 720) return Math.abs(y - hillH(x, z)) < 0.05 && aufAsphalt(x, z) ? y + ASPHALT : y
  if (y > 0.05 || y < -0.05) return y
  const dx = Math.abs(x - (Math.floor(x / P) + 0.5) * P), dz = Math.abs(z - (Math.floor(z / P) + 0.5) * P), t = Math.max(0, Math.min(1, (48.25 - Math.max(dx, dz)) / 0.5))
  return Math.hypot(x - 540, z + 540) < 190 ? y : y + 0.26 * t
}
export const liftSlope = (_x: number, _z: number, _h: number): number => 0
/** nichts mehr zu ändern: Shader und Sichtprüfung von three bleiben, wie sie sind */
export const installLift = (_THREE: typeof T): (() => void) => () => undefined
/** Weltmatrix eines einzelnen Teils samt Unterteilen neu rechnen */
export function liftObject(o: T.Object3D, _tilt: boolean): void {
  if (o.matrixAutoUpdate) o.updateMatrix()
  if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix)
  for (const c of o.children) c.updateMatrixWorld(true)
}
export function liftCamera(_THREE: typeof T, cam: T.PerspectiveCamera, _chase: number | null = null): () => void { cam.updateMatrixWorld(); return () => undefined }

/** Querlinien einer Straße; längs reicht ein Stück je Abschnitt, weil alles eben ist */
const ACROSS = [-EDGE, -14.3, -13.35, -ROAD, 0, ROAD, 13.35, 14.3, EDGE], N_ALONG = 1
/** Boden der Stadt: Straßenstücke fein geteilt (Mini-Hügel), Kreuzungen und Blöcke als einfache Flächen; mit rechteckigen Löchern [x0, x1, z0, z1] */
export function groundGrid(THREE: typeof T, half: number, holes: ReadonlyArray<readonly [number, number, number, number]>): T.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const patch = (xs: number[], zs: number[]) => {
    const x0 = xs[0], x1 = xs[xs.length - 1], z0 = zs[0], z1 = zs[zs.length - 1], hs = holes.filter((h) => h[0] < x1 && h[1] > x0 && h[2] < z1 && h[3] > z0)
    const add = (l: number[], a: 0 | 2, lo: number, hi: number) => [...new Set([...l.filter((v) => v >= -half && v <= half), Math.max(-half, lo), Math.min(half, hi), ...hs.flatMap((h) => [h[a], h[a + 1]]).filter((v) => v > lo && v < hi)])].filter((v) => v >= -half && v <= half).sort((p, q) => p - q)
    const X = add(xs, 0, x0, x1), Z = add(zs, 2, z0, z1), b0 = pos.length / 3; if (X.length < 2 || Z.length < 2) return
    for (const z of Z) for (const x of X) { pos.push(x, 0, z); uv.push(x, -z) }
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
      const x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2; if (hs.some((h) => x > h[0] && x < h[1] && z > h[2] && z < h[3])) continue
      const a = b0 + j * X.length + i, c = a + X.length; idx.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  const K = Math.ceil(half / P), along = (k: number) => Array.from({ length: N_ALONG + 1 }, (_, i) => k * P + T0 * P + ((1 - 2 * T0) * P * i) / N_ALONG), TP = T0 * P
  for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
    const x = i * P, z = j * P, ac = ACROSS.map((v) => x + v), ad = ACROSS.map((v) => z + v)
    patch(ac, along(j)); patch(along(i), ad) // Straße nach Norden bzw. Osten
    patch([x - EDGE, x + EDGE], [z - TP, z + TP]); patch([x - TP, x - EDGE], [z - EDGE, z + EDGE]); patch([x + EDGE, x + TP], [z - EDGE, z + EDGE]) // Kreuzung
    patch([x + EDGE, x + P - EDGE], [z + EDGE, z + P - EDGE]) // Block
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g
}
/** Gehweg eines Blocks (96 × 96 m, Mitte im Ursprung, Oberkante `top`): der Rand ist fein geteilt und folgt der Straße, die Mitte bleibt eben. Löcher relativ zur Mitte. */
export function walkSlab(THREE: typeof T, top: number, depth: number, holes: ReadonlyArray<readonly [number, number, number, number]> = []): T.BufferGeometry {
  const S = 48, inner = P / 2 - EDGE, L = [-S, -47.2, -46.2, -inner], rows = Array.from({ length: N_ALONG + 1 }, (_, i) => -P / 2 + TPm + ((P - 2 * TPm) * i) / N_ALONG).filter((v) => Math.abs(v) < inner), all = [...new Set([...L, ...rows, ...L.map((v) => -v), ...holes.flatMap((h) => [...h])])].filter((v) => Math.abs(v) <= S).sort((a, b) => a - b)
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  const quad = (p: number[][], n: number[]) => { const o = pos.length / 3; for (const q of p) { pos.push(...q); nor.push(...n) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const cell = (x0: number, x1: number, z0: number, z1: number) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (!holes.some((h) => cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3])) quad([[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], [0, 1, 0]) }
  // Rand fein, Innenfläche grob (nur an Löchern geteilt)
  const mid = [...new Set([-inner, inner, ...holes.flatMap((h) => [...h])])].filter((v) => Math.abs(v) <= inner).sort((a, b) => a - b)
  for (let i = 0; i < mid.length - 1; i++) for (let j = 0; j < mid.length - 1; j++) cell(mid[i], mid[i + 1], mid[j], mid[j + 1])
  for (let i = 0; i < all.length - 1; i++) for (let j = 0; j < all.length - 1; j++) if (Math.max(Math.abs(all[i] + all[i + 1]), Math.abs(all[j] + all[j + 1])) / 2 > inner) cell(all[i], all[i + 1], all[j], all[j + 1])
  for (let i = 0; i < all.length - 1; i++) { const a = all[i], b = all[i + 1], y = top - depth; quad([[a, y, S], [b, y, S], [b, top, S], [a, top, S]], [0, 0, 1]); quad([[b, y, -S], [a, y, -S], [a, top, -S], [b, top, -S]], [0, 0, -1]); quad([[S, y, b], [S, y, a], [S, top, a], [S, top, b]], [1, 0, 0]); quad([[-S, y, a], [-S, y, b], [-S, top, b], [-S, top, a]], [-1, 0, 0]) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g
}
const TPm = T0 * P
