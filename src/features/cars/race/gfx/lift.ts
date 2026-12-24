import type * as T from 'three'

/** Höhenlinien der Stadt: Straßen steigen und fallen sanft, jeder Häuserblock steht waagerecht auf seiner eigenen Höhe.
 *  Gerechnet wird im Spiel weiter mit einer ebenen Stadt; erst beim Zeichnen wird alles (Häuser, Autos, Figuren, Schatten, Kamera) um `cityLift` angehoben.
 *  Dieselbe Formel steht als GLSL im Vertex-Shader. See, Hafen und Umland bleiben auf Höhe 0. */
const P = 120, PAD0 = 45.2, PAD1 = 51.5
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const field = (x: number, z: number): number => {
  const h = 5.6 * Math.sin(x * 0.0068 + 0.9) * Math.cos(z * 0.0061 + 0.5) + 3.6 * Math.sin(x * 0.0041 - z * 0.0079 + 2.1)
  return h * (1 - sm(540, 690, Math.max(Math.abs(x), Math.abs(z)))) * sm(185, 330, Math.hypot(x - 540, z + 540))
}
export function cityLift(x: number, z: number, y = 0): number {
  if (Math.abs(x) > 700 || Math.abs(z) > 700 || y > 420) return 0
  const cx = (Math.floor(x / P) + 0.5) * P, cz = (Math.floor(z / P) + 0.5) * P, t = sm(PAD0, PAD1, Math.max(Math.abs(x - cx), Math.abs(z - cz)))
  return (field(cx, cz) * (1 - t) + field(x, z) * t) * (1 - sm(260, 420, y))
}
/** Füße auf der gezeichneten Fläche: Gehwege und Hausböden liegen 25 cm über der Fahrbahn, gerechnet wird mit Höhe 0 */
export function feetY(x: number, z: number, y: number): number {
  if (y > 0.05 || y < -0.05 || Math.abs(x) > 720 || Math.abs(z) > 720) return y
  const dx = Math.abs(x - (Math.floor(x / P) + 0.5) * P), dz = Math.abs(z - (Math.floor(z / P) + 0.5) * P), t = Math.max(0, Math.min(1, (48.25 - Math.max(dx, dz)) / 0.5))
  return Math.hypot(x - 540, z + 540) < 190 ? y : y + 0.26 * t
}
/** Steigung der Straße in Richtung h */
export const liftSlope = (x: number, z: number, h: number): number => (cityLift(x + Math.sin(h) * 3, z + Math.cos(h) * 3) - cityLift(x - Math.sin(h) * 3, z - Math.cos(h) * 3)) / 6

const GLSL = `
#ifndef CITY_LIFT_FN
#define CITY_LIFT_FN
float clField(vec2 p){
  float h = 5.6*sin(p.x*0.0068+0.9)*cos(p.y*0.0061+0.5) + 3.6*sin(p.x*0.0041-p.y*0.0079+2.1);
  return h*(1.0-smoothstep(540.0,690.0,max(abs(p.x),abs(p.y))))*smoothstep(185.0,330.0,distance(p,vec2(540.0,-540.0)));
}
float cityLift(vec3 w){
  if (abs(w.x)>700.0 || abs(w.z)>700.0 || w.y>420.0) return 0.0;
  vec2 c = (floor(w.xz/120.0)+0.5)*120.0, d = abs(w.xz-c);
  return mix(clField(c), clField(w.xz), smoothstep(${PAD0.toFixed(1)},${PAD1.toFixed(1)},max(d.x,d.y)))*(1.0-smoothstep(260.0,420.0,w.y));
}
#endif
`
/** Wird gerade die Stadt gezeichnet? (Spiegelungen und Vorschauen laufen ohne Höhenlinien) */
let lifted = false
/** Shader-Bausteine von three für die Dauer des Spiels erweitern; Rückgabe stellt sie wieder her. */
export function installLift(THREE: typeof T): () => void {
  const C = THREE.ShaderChunk as unknown as Record<string, string>, S = THREE.ShaderLib.sprite, old = { common: C.common, pv: C.project_vertex, wp: C.worldpos_vertex, sp: S.vertexShader }
  C.common = old.common + GLSL
  C.project_vertex = old.pv.replace('mvPosition = modelViewMatrix * mvPosition;', 'float clL = cityLift((modelMatrix * mvPosition).xyz);\nmvPosition = modelViewMatrix * mvPosition;\nmvPosition.xyz += mat3(viewMatrix) * vec3(0.0, clL, 0.0);')
  C.worldpos_vertex = old.wp.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;\n\tworldPosition.y += cityLift(worldPosition.xyz);')
  S.vertexShader = old.sp.replace('vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = modelViewMatrix[ 3 ];\n\tmvPosition.xyz += mat3(viewMatrix) * vec3(0.0, cityLift(modelMatrix[3].xyz), 0.0);')
  // Sichtprüfung der Teile ebenfalls auf der angehobenen Höhe (große Teile mit etwas Luft, weil sie über mehrere Höhen reichen)
  const F = THREE.Frustum.prototype, io = F.intersectsObject, is = F.intersectsSprite, sp = new THREE.Sphere(), c = new THREE.Vector3()
  F.intersectsObject = function (o: T.Object3D) {
    if (!lifted) return io.call(this, o)
    const m = o as T.Mesh & { boundingSphere?: T.Sphere | null; computeBoundingSphere?: () => void }
    if (m.boundingSphere !== undefined) { if (m.boundingSphere === null) m.computeBoundingSphere?.(); sp.copy(m.boundingSphere!) } else { if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere(); sp.copy(m.geometry.boundingSphere!) }
    sp.applyMatrix4(m.matrixWorld); if (sp.radius > 12) sp.radius += 9; else sp.center.y += cityLift(sp.center.x, sp.center.z, sp.center.y)
    return this.intersectsSphere(sp)
  }
  F.intersectsSprite = function (o: T.Sprite) { if (!lifted) return is.call(this, o); c.setFromMatrixPosition(o.matrixWorld); sp.center.set(c.x, c.y + cityLift(c.x, c.z, c.y), c.z); sp.radius = 0.7071067811865476 * o.matrixWorld.getMaxScaleOnAxis(); return this.intersectsSphere(sp) }
  return () => { F.intersectsObject = io; F.intersectsSprite = is; C.common = old.common; C.project_vertex = old.pv; C.worldpos_vertex = old.wp; S.vertexShader = old.sp }
}

/** Kamera fürs Zeichnen auf die Höhenlinien setzen (Blickrichtung folgt dem Gefälle); Rückgabe stellt die Kamera wieder her. */
export function liftCamera(THREE: typeof T, cam: T.PerspectiveCamera): () => void {
  const p = cam.position, l = cityLift(p.x, p.z, p.y), y0 = p.y, q0 = cam.quaternion.clone()
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), D = 11, l2 = cityLift(p.x + f.x * D, p.z + f.z * D, p.y + f.y * D)
  if (Math.abs(l2 - l) > 1e-4 && Math.hypot(f.x, f.z) > 0.2) { const g = f.clone(); g.y += (l2 - l) / D; cam.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(f, g.normalize())) }
  p.y += l; cam.updateMatrixWorld(); lifted = true
  return () => { lifted = false; p.y = y0; cam.quaternion.copy(q0); cam.updateMatrixWorld() }
}

/** Schnittlinien, an denen große Flächen geteilt werden, damit sie den Höhenlinien folgen */
const CUTS: number[] = (() => { const o: number[] = []; for (let k = -6; k <= 6; k++) for (const d of [-54, -40, -30, -20, -14.8, -12, -10, -8.5, -4, 0, 4, 8.5, 10, 12, 14.8, 20, 30, 40]) { const v = k * P + d; if (Math.abs(v) < 700) o.push(v) } return o.sort((a, b) => a - b) })()
/** Boden der Stadt als Raster entlang der Straßenkanten, mit rechteckigen Löchern [x0, x1, z0, z1] */
export function groundGrid(THREE: typeof T, half: number, holes: ReadonlyArray<readonly [number, number, number, number]>): T.BufferGeometry {
  const lines = (a: 0 | 2) => [...new Set([-half, half, ...CUTS, ...holes.flatMap((h) => [h[a], h[a + 1]])])].filter((v) => Math.abs(v) <= half).sort((p, q) => p - q).filter((v, i, o) => !i || v - o[i - 1] > 1e-4)
  const xs = lines(0), zs = lines(2), pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (const z of zs) for (const x of xs) { pos.push(x, 0, z); uv.push(x, -z) }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; if (holes.some((h) => x > h[0] && x < h[1] && z > h[2] && z < h[3])) continue
    const a = j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1; idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
const inPad = (x0: number, x1: number, z0: number, z1: number): boolean => { const cx = (Math.floor((x0 + x1) / 2 / P) + 0.5) * P, cz = (Math.floor((z0 + z1) / 2 / P) + 0.5) * P; return Math.max(cx - x0, x1 - cx, cz - z0, z1 - cz) <= PAD0 }
/** Teilt lange Dreiecke eines Meshes an den Schnittlinien (Weltkoordinaten). Kleine Teile und Teile innerhalb eines Blocks bleiben unverändert. */
export function cutForLift(THREE: typeof T, m: T.Mesh): void {
  if (Array.isArray(m.material) || (m as unknown as T.InstancedMesh).isInstancedMesh || m.geometry.morphAttributes.position) return
  m.updateWorldMatrix(true, false)
  const g0 = m.geometry; if (!g0.boundingBox) g0.computeBoundingBox()
  const bb = g0.boundingBox!.clone().applyMatrix4(m.matrixWorld)
  if (bb.max.x - bb.min.x < 9 && bb.max.z - bb.min.z < 9) return
  if (bb.min.x > 700 || bb.max.x < -700 || bb.min.z > 700 || bb.max.z < -700 || bb.min.y > 100 || inPad(bb.min.x, bb.max.x, bb.min.z, bb.max.z)) return
  const names = Object.keys(g0.attributes), src = names.map((n) => g0.attributes[n]), size = src.map((a) => a.itemSize), stride = size.reduce((a, b) => a + b, 0), pi = names.indexOf('position'), po = size.slice(0, pi).reduce((a, b) => a + b, 0)
  const cnt = g0.index ? g0.index.count : g0.attributes.position.count, e = m.matrixWorld.elements
  type V = Float64Array // [wx, wz, …Attribute]
  const vert = (i: number): V => { const v = new Float64Array(stride + 2); let o = 2; src.forEach((a, k) => { for (let c = 0; c < size[k]; c++) v[o++] = a.getComponent(i, c) }); const x = v[2 + po], y = v[3 + po], z = v[4 + po]; v[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[1] = e[2] * x + e[6] * y + e[10] * z + e[14]; return v }
  const mid = (a: V, b: V, t: number): V => { const v = new Float64Array(a.length); for (let i = 0; i < v.length; i++) v[i] = a[i] + (b[i] - a[i]) * t; return v }
  const out: number[] = []; let changed = false
  const split = (poly: V[][], ax: 0 | 1): V[][] => poly.flatMap((tri) => {
    let work = [tri]; const lo = Math.min(tri[0][ax], tri[1][ax], tri[2][ax]), hi = Math.max(tri[0][ax], tri[1][ax], tri[2][ax])
    for (const c of CUTS) { if (c <= lo + 0.02) continue; if (c >= hi - 0.02) break
      work = work.flatMap((t) => {
        const s = t.map((v) => v[ax] - c); if (s.every((q) => q >= -1e-6) || s.every((q) => q <= 1e-6)) return [t]
        changed = true
        const A: V[] = [], B: V[] = []
        for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], sa = s[i], sb = s[(i + 1) % 3]; if (sa >= 0) A.push(a); if (sa <= 0) B.push(a); if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) { const q = mid(a, b, sa / (sa - sb)); A.push(q); B.push(q) } }
        const fan = (p: V[]) => { const r: V[][] = []; for (let i = 1; i + 1 < p.length; i++) r.push([p[0], p[i], p[i + 1]]); return r }
        return [...fan(A), ...fan(B)]
      }) }
    return work
  })
  for (let i = 0; i < cnt; i += 3) {
    const t = [0, 1, 2].map((k) => vert(g0.index ? g0.index.getX(i + k) : i + k)), x0 = Math.min(t[0][0], t[1][0], t[2][0]), x1 = Math.max(t[0][0], t[1][0], t[2][0]), z0 = Math.min(t[0][1], t[1][1], t[2][1]), z1 = Math.max(t[0][1], t[1][1], t[2][1])
    const tris = inPad(x0, x1, z0, z1) || (x1 - x0 < 6 && z1 - z0 < 6) ? [t] : split(split([t], 0), 1)
    for (const tr of tris) for (const v of tr) for (let c = 2; c < v.length; c++) out.push(v[c])
  }
  if (!changed) return
  const g = new THREE.BufferGeometry(), n = out.length / stride; let o = 0
  names.forEach((nm, k) => { const a = new Float32Array(n * size[k]); for (let i = 0; i < n; i++) for (let c = 0; c < size[k]; c++) a[i * size[k] + c] = out[i * stride + o + c]; o += size[k]; g.setAttribute(nm, new THREE.BufferAttribute(a, size[k])) })
  m.geometry = g
}
