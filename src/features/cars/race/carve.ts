import type * as T from 'three'

/** Schneidet Quader aus einer Form heraus (Türöffnungen): Dreiecke werden an den Kanten geteilt, was im Quader liegt, fällt weg. */
export interface Hole { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
type V = number[]
export function carve(THREE: typeof T, geo: T.BufferGeometry, holes: ReadonlyArray<Hole>): T.BufferGeometry {
  const src = geo.index ? geo.toNonIndexed() : geo, names = ['position', 'normal', 'uv'].filter((n) => src.attributes[n]), at = names.map((n) => src.attributes[n] as T.BufferAttribute), out: number[][] = names.map(() => []), N = src.attributes.position.count
  const vert = (i: number): V => at.flatMap((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)))
  const emit = (p: V[]) => { for (let i = 1; i < p.length - 1; i++) for (const v of [p[0], p[i], p[i + 1]]) { let o = 0; at.forEach((a, k) => { for (let j = 0; j < a.itemSize; j++) out[k].push(v[o++]) }) } }
  const split = (p: V[], ax: number, c: number, sg: number): [V[], V[]] => {
    // innen: sg·(v − c) ≤ 0
    const inn: V[] = [], ou: V[] = []
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = sg * (a[ax] - c), db = sg * (b[ax] - c); (da <= 0 ? inn : ou).push(a); if (da * db < 0) { const t = da / (da - db), m = a.map((v, k) => v + (b[k] - v) * t); inn.push(m); ou.push(m) } }
    return [inn, ou]
  }
  for (let i = 0; i < N; i += 3) {
    let rest: V[][] = [[vert(i), vert(i + 1), vert(i + 2)]]
    for (const h of holes) {
      const next: V[][] = []
      for (const p of rest) {
        const lim: Array<[number, number, number]> = [[0, h.x0, -1], [0, h.x1, 1], [1, h.y0, -1], [1, h.y1, 1], [2, h.z0, -1], [2, h.z1, 1]]
        if (lim.some(([a, c, s]) => p.every((v) => s * (v[a] - c) >= 0))) { next.push(p); continue }
        let q = p; for (const [a, c, s] of lim) { const [inn, ou] = split(q, a, c, s); if (ou.length > 2) next.push(ou); q = inn; if (q.length < 3) break }
      }
      rest = next
    }
    for (const p of rest) emit(p)
  }
  const g = new THREE.BufferGeometry(); names.forEach((n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[k], at[k].itemSize))); return g
}
