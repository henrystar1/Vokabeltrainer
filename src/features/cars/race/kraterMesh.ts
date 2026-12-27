import type * as T from 'three'
import { baseHillH } from './mountains'
import { feetY } from './gfx/lift'
import { krater, kraterDazu, kraterK, type Krater } from './krater'
type THREE = typeof T
/** Krater sichtbar machen: Maske im Stencil, Tiefe dahinter leeren, dann die Mulde zeichnen. So muss kein Boden zerschnitten werden. */
export function makeKrater(THREE: THREE, scene: T.Scene): { dazu: (x: number, z: number, s: number) => void; tick: (dt: number) => void; dispose: () => void } {
  const root = new THREE.Group(); root.name = 'Krater'; scene.add(root)
  const maske = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }); maske.stencilWrite = true; maske.stencilRef = 1; maske.stencilZPass = THREE.ReplaceStencilOp
  const nur = <M extends T.Material>(m: M): M => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; return m }
  const leer = nur(new THREE.ShaderMaterial({ vertexShader: 'void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.06, 0.05, 0.04, 1.0); }', depthFunc: THREE.AlwaysDepth }))
  const erde = nur(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true })), zu = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); zu.stencilWrite = true; zu.stencilRef = 0; zu.stencilZPass = THREE.ReplaceStencilOp
  const rand = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), bilder = new Map<Krater, T.Group>(), R = (a: number, b: number) => { const s = Math.sin(a * 12.99 + b * 78.2) * 43758.5; return s - Math.floor(s) }
  const baue = (k: Krater): T.Group => {
    const g = new THREE.Group(), N = 30, y0 = baseHillH(k.x, k.z), hoch = (x: number, z: number) => baseHillH(k.x + x, k.z + z) - y0 + feetY(k.x + x, k.z + z, 0) + 0.045, rr = (i: number) => k.r * (0.9 + 0.13 * R(i % N, k.x)), geo = (ringe: Array<[number, (e: number, i: number) => number, (i: number) => [number, number, number]]>) => {
      const pos: number[] = [], col: number[] = [], ix: number[] = []; ringe.forEach(([e, y, c]) => { for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, r = rr(i) * e, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, y(e, i) + hoch(x, z), z); col.push(...c(i)) } })
      for (let r = 0; r < ringe.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + ((i + 1) % N); ix.push(a, b, a + N, b, b + N, a + N) } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(ix); o.computeVertexNormals(); return o }
    const d = (h: number) => (i: number): [number, number, number] => { const q = h * 0.42 * (0.75 + 0.5 * R(i, h * 9)); return [q, q * 0.85, q * 0.68] }, S = 0
    const flach = geo([[0.001, () => S, d(1)], [0.5, () => S, d(1)], [1, () => S, d(1)]])
    const mulde = geo([[0.001, () => -k.d + S, d(0.05)], [0.3, (_, i) => -k.d * (0.9 + 0.12 * R(i, 1)) + S, d(0.07)], [0.6, (_, i) => -k.d * (0.62 + 0.14 * R(i, 2)) + S, d(0.13)], [0.85, (_, i) => -k.d * (0.28 + 0.16 * R(i, 3)) + S, d(0.19)], [1.02, () => S + 0.02, d(0.22)]])
    const wall = geo([[0.97, () => S - 0.05, d(0.14)], [1.07, (_, i) => S + 0.1 + k.r * 0.05 * R(i, 4), d(0.2)], [1.2, (_, i) => S + 0.03 + 0.06 * R(i, 5), d(0.24)], [1.34, () => S - 0.35, d(0.26)]])
    const teil = (o: T.BufferGeometry, m: T.Material, n: number) => { const q = new THREE.Mesh(o, m); q.renderOrder = n; q.frustumCulled = false; q.receiveShadow = n === 5 || n === 2; g.add(q); return q }
    teil(flach, maske, 3); teil(flach, leer, 4); const mu = teil(mulde, erde, 5); teil(flach, zu, 6); teil(wall, rand, 2); g.userData.mulde = mu; g.position.set(k.x, y0, k.z); g.userData.fern = [k.x, k.z, 260]; root.add(g); return g
  }
  const weg = (k: Krater) => { const g = bilder.get(k); if (!g) return; root.remove(g); g.traverse((o) => { if ((o as T.Mesh).isMesh) (o as T.Mesh).geometry.dispose() }); bilder.delete(k) }
  return {
    dazu: (x, z, s) => { kraterDazu(x, z, s); for (const k of [...bilder.keys()]) if (!krater.includes(k)) weg(k) },
    tick: (dt) => { for (const k of [...krater]) { k.t += dt; const v = kraterK(k); if (k.t > 1 && v <= 0) { krater.splice(krater.indexOf(k), 1); weg(k); continue } let g = bilder.get(k); if (!g) bilder.set(k, (g = baue(k))); const s = Math.max(0.02, v); g.scale.set(0.3 + 0.7 * s, 1, 0.3 + 0.7 * s) } },
    dispose: () => { krater.length = 0; for (const k of [...bilder.keys()]) weg(k); scene.remove(root) },
  }
}
