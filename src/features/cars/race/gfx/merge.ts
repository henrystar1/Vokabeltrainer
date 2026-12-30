import type * as T from 'three'
type THREE = typeof T

/** Formen verschmelzen, ohne Speicher zu verschwenden (iPad: ab etwa 1 GB lädt der Browser Teile einfach nicht mehr oder wirft das Spiel ab):
 *  gemeinsame Ecken liegen nur einmal im Speicher (mit Index), Texturkoordinaten nur, wenn das Material sie braucht. */
const TEX = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'lightMap', 'displacementMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'specularMap', 'transmissionMap', 'sheenColorMap', 'iridescenceMap', 'anisotropyMap'] as const
export const needsUv = (m: T.Material): boolean => { const q = m as unknown as Record<string, unknown>; return TEX.some((k) => !!q[k]) || !!m.userData.uv || !!(m as T.ShaderMaterial).isShaderMaterial }

/** gleiche Ecken einer Form ohne Index finden: liefert je Ecke die Nummer der ersten gleichen */
function weld(p: ArrayLike<number>, n: ArrayLike<number>, uv: ArrayLike<number> | null, count: number): { idx: Uint32Array; keep: Uint32Array } {
  let size = 16; while (size < count * 2) size *= 2
  const table = new Int32Array(size).fill(-1), idx = new Uint32Array(count), keep = new Uint32Array(count), f = new Float32Array(1), u = new Int32Array(f.buffer); let made = 0
  const same = (a: number, b: number) => { for (let k = 0; k < 3; k++) if (p[a * 3 + k] !== p[b * 3 + k] || n[a * 3 + k] !== n[b * 3 + k]) return false; return !uv || (uv[a * 2] === uv[b * 2] && uv[a * 2 + 1] === uv[b * 2 + 1]) }
  for (let i = 0; i < count; i++) {
    let h = 17; for (let k = 0; k < 3; k++) { f[0] = p[i * 3 + k] + 0; h = Math.imul(h ^ u[0], 0x5bd1e995); h ^= h >>> 15; f[0] = n[i * 3 + k] + 0; h = Math.imul(h ^ u[0], 0x5bd1e995); h ^= h >>> 13 }
    let s = h & (size - 1); while (table[s] >= 0 && !same(keep[table[s]], i)) s = (s + 1) & (size - 1)
    if (table[s] < 0) { table[s] = made; keep[made++] = i }
    idx[i] = table[s]
  }
  return { idx, keep: keep.subarray(0, made) }
}

/** Senkrechte als drei Kommazahlen je Ecke (schlanke Formen speichern sie als Bytes, siehe speicher.ts) */
export const dreier = (a: T.BufferAttribute): ArrayLike<number> => { if (a.itemSize === 3 && !a.normalized) return a.array; const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i) } return o }

export function mergeLean(THREE: THREE, list: ReadonlyArray<T.BufferGeometry>, uv = true, /** Anzahl Ecken je Form im Ergebnis */ teile?: number[]): T.BufferGeometry | null {
  const parts: Array<{ p: ArrayLike<number>; n: ArrayLike<number>; t: ArrayLike<number> | null; idx: ArrayLike<number>; keep: Uint32Array | null; count: number }> = []; let V = 0, I = 0
  for (const g of list) {
    const pa = g.attributes.position as T.BufferAttribute | undefined; if (!pa || !pa.count) continue
    if (!g.attributes.normal) g.computeVertexNormals()
    const p = pa.array, n = dreier(g.attributes.normal as T.BufferAttribute), t = uv ? (g.attributes.uv as T.BufferAttribute | undefined)?.array ?? null : null
    if (g.index) { parts.push({ p, n, t, idx: g.index.array, keep: null, count: pa.count }); V += pa.count; I += g.index.count } else { const w = weld(p, n, t, pa.count); parts.push({ p, n, t, idx: w.idx, keep: w.keep, count: w.keep.length }); V += w.keep.length; I += pa.count }
  }
  if (!V) return null
  const P = new Float32Array(V * 3), N = new Float32Array(V * 3), U = uv ? new Float32Array(V * 2) : null, X = V > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v = 0, i = 0
  for (const { p, n, t, idx, keep, count } of parts) {
    teile?.push(count)
    if (keep) for (let k = 0; k < count; k++) { const a = keep[k] * 3, b = (v + k) * 3; P[b] = p[a]; P[b + 1] = p[a + 1]; P[b + 2] = p[a + 2]; N[b] = n[a]; N[b + 1] = n[a + 1]; N[b + 2] = n[a + 2]; if (U && t) { U[(v + k) * 2] = t[keep[k] * 2]; U[(v + k) * 2 + 1] = t[keep[k] * 2 + 1] } }
    else { P.set(p, v * 3); N.set(n, v * 3); if (U && t) U.set(t, v * 2) }
    for (let k = 0; k < idx.length; k++) X[i++] = idx[k] + v
    v += count
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(X, 1))
  return g
}
