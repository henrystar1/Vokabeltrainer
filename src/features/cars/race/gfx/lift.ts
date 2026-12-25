import type * as T from 'three'

/** Mini-Hügel der Stadtstraßen: Häuserblöcke und Kreuzungen sind eben, dazwischen geht die Fahrbahn sanft ein Stück hoch oder runter (quer immer waagerecht).
 *  Gerechnet wird im Spiel weiter mit einer ebenen Stadt; erst beim Zeichnen wird angehoben. Feste, große Flächen (Boden, Gehweg, Markierung) hebt der Vertex-Shader mit derselben
 *  Formel an; Autos, Figuren und andere einzelne Teile werden als Ganzes versetzt und geneigt (`liftObject`) – so verzieht sich nichts. Ab 5 m Höhe wirkt nichts mehr. */
const P = 120, ROAD = 12.4, EDGE = 15.2, T0 = 16.8 / P
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Höhe eines Straßenstücks (Straße Nr. i, Abschnitt j, Lage t = 0–1): meist ein Hügel oder eine Senke, manchmal zwei Wellen, manchmal eben */
const bump = (i: number, j: number, t: number, s: number): number => {
  const a = Math.sin(i * 2.7 + j * 4.1 + s * 1.9), n = Math.sin(i * 1.3 - j * 2.2 + s) > 0.35 ? 2 : 1, u = Math.max(0, Math.min(1, (t - T0) / (1 - 2 * T0)))
  return (0.5 - 0.5 * Math.cos(6.2831853 * n * u)) * (a > 0 ? 1.35 : 0.8) * a * (n > 1.5 ? 0.6 : 1)
}
export function cityLift(x: number, z: number, y = 0): number {
  if (Math.abs(x) > 705 || Math.abs(z) > 705 || y > 5) return 0
  const i = Math.floor(x / P + 0.5), k = Math.floor(z / P + 0.5), dx = Math.abs(x - i * P), dz = Math.abs(z - k * P)
  let h = 0
  if (dx < EDGE) h += bump(i, Math.floor(z / P), z / P - Math.floor(z / P), 0) * (1 - sm(ROAD, EDGE, dx))
  if (dz < EDGE) h += bump(k, Math.floor(x / P), x / P - Math.floor(x / P), 1) * (1 - sm(ROAD, EDGE, dz))
  return h === 0 ? 0 : h * (1 - sm(2.5, 5, y)) * sm(200, 260, Math.hypot(x - 540, z + 540)) * (1 - sm(640, 700, Math.max(Math.abs(x), Math.abs(z))))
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
float clBump(float i, float j, float t, float s){
  float a = sin(i*2.7+j*4.1+s*1.9), n = sin(i*1.3-j*2.2+s) > 0.35 ? 2.0 : 1.0, u = clamp((t-${T0.toFixed(6)})/(1.0-2.0*${T0.toFixed(6)}),0.0,1.0);
  return (0.5-0.5*cos(6.2831853*n*u))*(a > 0.0 ? 1.35 : 0.8)*a*(n > 1.5 ? 0.6 : 1.0);
}
float cityLift(vec3 w){
  if (abs(w.x)>705.0 || abs(w.z)>705.0 || w.y>5.0) return 0.0;
  vec2 q = w.xz/120.0, i = floor(q+0.5), d = abs(w.xz-i*120.0); float h = 0.0;
  if (d.x < ${EDGE}) h += clBump(i.x, floor(q.y), fract(q.y), 0.0)*(1.0-smoothstep(${ROAD},${EDGE},d.x));
  if (d.y < ${EDGE}) h += clBump(i.y, floor(q.x), fract(q.x), 1.0)*(1.0-smoothstep(${ROAD},${EDGE},d.y));
  return h*(1.0-smoothstep(2.5,5.0,w.y))*smoothstep(200.0,260.0,distance(w.xz,vec2(540.0,-540.0)))*(1.0-smoothstep(640.0,700.0,max(abs(w.x),abs(w.z))));
}
#endif
`
/** Wird gerade die Stadt gezeichnet? (Spiegelungen und Vorschauen laufen ohne Höhenlinien) */
let lifted = false
/** Shader-Bausteine von three für die Dauer des Spiels erweitern; Rückgabe stellt sie wieder her. */
export function installLift(THREE: typeof T): () => void {
  const C = THREE.ShaderChunk as unknown as Record<string, string>, S = THREE.ShaderLib.sprite, old = { common: C.common, pv: C.project_vertex, wp: C.worldpos_vertex, sp: S.vertexShader }
  C.common = old.common + GLSL
  C.project_vertex = old.pv.replace('mvPosition = modelViewMatrix * mvPosition;', 'float clL = modelMatrix[3][3] != 1.0 ? 0.0 : cityLift((modelMatrix * mvPosition).xyz);\nmvPosition = modelViewMatrix * mvPosition;\nmvPosition.xyz += mat3(viewMatrix) * vec3(0.0, clL, 0.0);')
  C.worldpos_vertex = old.wp.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;\n\tif (modelMatrix[3][3] == 1.0) worldPosition.y += cityLift(worldPosition.xyz);')
  S.vertexShader = old.sp.replace('vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = modelViewMatrix[ 3 ];\n\tmvPosition.xyz += mat3(viewMatrix) * vec3(0.0, modelMatrix[3][3] != 1.0 ? 0.0 : cityLift(modelMatrix[3].xyz), 0.0);')
  // Sichtprüfung der Teile ebenfalls auf der angehobenen Höhe (große Teile mit etwas Luft, weil sie über mehrere Höhen reichen)
  const F = THREE.Frustum.prototype, io = F.intersectsObject, is = F.intersectsSprite, sp = new THREE.Sphere(), c = new THREE.Vector3()
  F.intersectsObject = function (o: T.Object3D) {
    if (!lifted) return io.call(this, o)
    const m = o as T.Mesh & { boundingSphere?: T.Sphere | null; computeBoundingSphere?: () => void }
    if (m.boundingSphere !== undefined) { if (m.boundingSphere === null) m.computeBoundingSphere?.(); sp.copy(m.boundingSphere!) } else { if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere(); sp.copy(m.geometry.boundingSphere!) }
    sp.applyMatrix4(m.matrixWorld); if (m.matrixWorld.elements[15] !== 1) return this.intersectsSphere(sp); if (sp.radius > 12) sp.radius += 1.5; else sp.center.y += cityLift(sp.center.x, sp.center.z, sp.center.y)
    return this.intersectsSphere(sp)
  }
  F.intersectsSprite = function (o: T.Sprite) { if (!lifted) return is.call(this, o); c.setFromMatrixPosition(o.matrixWorld); sp.center.set(c.x, c.y + (o.matrixWorld.elements[15] !== 1 ? 0 : cityLift(c.x, c.z, c.y)), c.z); sp.radius = 0.7071067811865476 * o.matrixWorld.getMaxScaleOnAxis(); return this.intersectsSphere(sp) }
  return () => { F.intersectsObject = io; F.intersectsSprite = is; C.common = old.common; C.project_vertex = old.pv; C.worldpos_vertex = old.wp; S.vertexShader = old.sp }
}

/** Kennzeichen „schon als Ganzes angehoben“: steht in der letzten Zahl der Weltmatrix und gilt damit auch für alle Unterteile (Abweichung unter 1 mm) */
const DONE = 1 + 2 ** -20
/** Einzelnes Teil (Auto, Figur, Laterne …) starr auf die Straße setzen: Weltmatrix von Wurzel und Unterteilen neu rechnen. `tilt`: folgt dem Gefälle (Fahrzeuge) */
export function liftObject(o: T.Object3D, tilt: boolean): void {
  if (o.matrixAutoUpdate) o.updateMatrix()
  const w = o.matrixWorld; if (o.parent) w.multiplyMatrices(o.parent.matrixWorld, o.matrix); else w.copy(o.matrix)
  const e = w.elements, x = e[12], y = e[13], z = e[14], l = cityLift(x, z, y)
  if (l !== 0 || (Math.abs(x) < 705 && Math.abs(z) < 705 && y < 5)) {
    if (tilt && y < 2.5) {
      // Gefälle über den Radstand; die Achsen des Fahrzeugs werden mitgedreht (kleine Winkel)
      const gx = (cityLift(x + 1.4, z, y) - cityLift(x - 1.4, z, y)) / 2.8, gz = (cityLift(x, z + 1.4, y) - cityLift(x, z - 1.4, y)) / 2.8
      if (gx !== 0 || gz !== 0) for (let k = 0; k < 12; k += 4) { const vx = e[k], vy = e[k + 1], vz = e[k + 2]; e[k] = vx - gx * vy; e[k + 1] = vy + gx * vx + gz * vz; e[k + 2] = vz - gz * vy }
    }
    e[13] += l; e[15] = DONE
  }
  for (const c of o.children) c.updateMatrixWorld(true)
}

/** Kamera fürs Zeichnen auf die Höhenlinien setzen (Blickrichtung folgt dem Gefälle); Rückgabe stellt die Kamera wieder her.
 *  `chase`: feste Anhebung der Verfolgerkamera (die des Autos). Ohne sie höbe sich die Kamera je nach eigener Höhe nur teilweise, und das Auto hüpfte im Bild. */
export function liftCamera(THREE: typeof T, cam: T.PerspectiveCamera, chase: number | null = null): () => void {
  const p = cam.position, l = chase ?? cityLift(p.x, p.z, p.y), y0 = p.y, q0 = cam.quaternion.clone()
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), D = 11, l2 = cityLift(p.x + f.x * D, p.z + f.z * D, p.y + f.y * D)
  if (chase === null && p.y < 4 && Math.abs(l2 - l) > 1e-4 && Math.hypot(f.x, f.z) > 0.2) { const g = f.clone(); g.y += (l2 - l) / D; cam.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(f, g.normalize())) }
  p.y = chase === null ? p.y + l : Math.max(p.y + l, cityLift(p.x, p.z) + Math.min(p.y, 0.6)); cam.updateMatrixWorld(); lifted = true
  return () => { lifted = false; p.y = y0; cam.quaternion.copy(q0); cam.updateMatrixWorld() }
}

/** Querlinien einer Straße und Stützstellen längs eines Abschnitts */
const ACROSS = [-EDGE, -14.3, -13.35, -ROAD, 0, ROAD, 13.35, 14.3, EDGE], N_ALONG = 18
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
