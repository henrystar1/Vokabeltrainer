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
/** Straßenform und Hügel: Jede Kreuzung ist in der Zeichnung verschoben (dx, dz) und liegt auf eigener Höhe (h). Dazwischen wird linear gemischt – Hauswände bleiben dadurch gerade –,
 *  und in der Straßenbreite (±BAND) weich überblendet, sodass Straßen an Kreuzungen sanft abbiegen. Am Stadtrand und um den See ist alles unverschoben.
 *  Alle Rechnungen im Spiel (Kollision, Türen, Verkehr, Netz) bleiben in ebenen Stadt-Koordinaten; `shown`/`unshown` rechnen um. */
const KN = 6, NN = 2 * KN + 1, BAND = 12, LIM = P * KN + BAND, HI0 = 90, HI1 = 260
const hsh = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
export const NODES: Float64Array = (() => {
  const o = new Float64Array(NN * NN * 3), r3 = (v: number) => Math.round(v * 1000) / 1000
  // Stromfunktion: Wirbel drehen ganze Viertel, ohne sie zu quetschen
  const psi = (x: number, z: number) => 5300 * Math.sin(x * 0.0062 + 0.7) * Math.cos(z * 0.0056 - 0.5) + 2700 * Math.sin(x * 0.0043 - z * 0.0088 + 1.9)
  const hill = (x: number, z: number, cx: number, cz: number, R: number, H: number) => { const d = Math.min(1, Math.hypot(x - cx, z - cz) / R); return H * (0.5 + 0.5 * Math.cos(Math.PI * d)) }
  for (let k = 0; k < NN; k++) for (let i = 0; i < NN; i++) {
    const x = (i - KN) * P, z = (k - KN) * P, edge = Math.min(1, (KN - Math.max(Math.abs(i - KN), Math.abs(k - KN))) / 1.6) * sm(262, 430, Math.hypot(x - 540, z + 540)), q = (k * NN + i) * 3
    if (edge <= 0) continue
    o[q] = r3(edge * ((psi(x, z + 1) - psi(x, z - 1)) / 2 + (hsh(i, k) - 0.5) * 11))
    o[q + 1] = r3(edge * (hill(x, z, -330, 330, 430, 13) + hill(x, z, 330, 90, 380, 9) + hill(x, z, -300, -330, 380, 8) - hill(x, z, 0, 60, 260, 3)))
    o[q + 2] = r3(edge * (-(psi(x + 1, z) - psi(x - 1, z)) / 2 + (hsh(i + 40, k) - 0.5) * 12))
  }
  return o
})()
const wA = [0, 0, 0], wB = [0, 0, 0]
/** Gewichte der drei Nachbar-Kreuzungen (Index i−1, i, i+1) für eine Koordinate; Rückgabe: i */
const weights = (v: number, w: number[]): number => {
  const i = Math.floor(v / P + 0.5), d = v - i * P
  if (d >= BAND) { w[0] = 0; w[2] = d / P } else if (d <= -BAND) { w[2] = 0; w[0] = -d / P } else { w[2] = (d + BAND) ** 2 / (4 * BAND * P); w[0] = (BAND - d) ** 2 / (4 * BAND * P) }
  w[1] = 1 - w[0] - w[2]; return i
}
const out: [number, number, number] = [0, 0, 0]
/** Verschiebung der Zeichnung an einem Punkt der Stadt (das Ergebnis-Feld wird wiederverwendet) */
export function cityShift(x: number, z: number, y = 0): [number, number, number] {
  out[0] = out[1] = out[2] = 0
  if (!(Math.abs(x) < LIM && Math.abs(z) < LIM) || y >= HI1) return out
  const i = weights(x, wA), k = weights(z, wB)
  for (let b = 0; b < 3; b++) { const wz = wB[b], kk = k + b - 1 + KN; if (wz === 0 || kk < 0 || kk >= NN) continue
    for (let a = 0; a < 3; a++) { const w = wz * wA[a], ii = i + a - 1 + KN; if (w === 0 || ii < 0 || ii >= NN) continue; const q = (kk * NN + ii) * 3; out[0] += w * NODES[q]; out[1] += w * NODES[q + 1]; out[2] += w * NODES[q + 2] } }
  if (y > HI0) { const f = 1 - sm(HI0, HI1, y); out[0] *= f; out[1] *= f; out[2] *= f }
  out[1] += streetBump(x, z, y)
  return out
}
export const cityLift = (x: number, z: number, y = 0): number => cityShift(x, z, y)[1]
/** Stadt-Koordinaten → gezeichneter Ort */
export function shown(x: number, z: number, y = 0): { x: number; y: number; z: number } { const s = cityShift(x, z, y); return { x: x + s[0], y: y + s[1], z: z + s[2] } }
/** Gezeichneter Ort → Stadt-Koordinaten (Höhe wird mit umgerechnet) */
export function unshown(X: number, Z: number, Y = 0, flat = false): { x: number; y: number; z: number } {
  let x = X, y = Y, z = Z
  for (let n = 0; n < 12; n++) { const s = cityShift(x, z, y); x = X - s[0]; z = Z - s[2]; if (!flat) y = Y - s[1] }
  return { x, y, z }
}
/** Richtung h (rad) an einem Ort, wie sie gezeichnet wird */
export function shownHeading(x: number, z: number, h: number, y = 0): number {
  const sx = Math.sin(h), sz = Math.cos(h), a = cityShift(x + sx, z + sz, y), ax = a[0], az = a[2], b = cityShift(x - sx, z - sz, y)
  if (ax === b[0] && az === b[2]) return h
  const g = Math.atan2(2 * sx + ax - b[0], 2 * sz + az - b[2]); let d = g - h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return h + d
}
/** Gezeichnete Blickrichtung → Richtung in Stadt-Koordinaten */
export function unshownHeading(x: number, z: number, H: number, y = 0): number { let h = H; for (let n = 0; n < 6; n++) h += H - shownHeading(x, z, h, y); return h }

function streetBump(x: number, z: number, y: number): number {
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

/** innere Kreuzungen (am Rand ist alles 0) */
const NI = NN - 2
const GLSL = `
#ifndef CITY_LIFT_FN
#define CITY_LIFT_FN
float clBump(float i, float j, float t, float s){
  float a = sin(i*2.7+j*4.1+s*1.9), n = sin(i*1.3-j*2.2+s) > 0.35 ? 2.0 : 1.0, u = clamp((t-${T0.toFixed(6)})/(1.0-2.0*${T0.toFixed(6)}),0.0,1.0);
  return (0.5-0.5*cos(6.2831853*n*u))*(a > 0.0 ? 1.35 : 0.8)*a*(n > 1.5 ? 0.6 : 1.0);
}
float clStreet(vec3 w){
  if (abs(w.x)>705.0 || abs(w.z)>705.0 || w.y>5.0) return 0.0;
  vec2 q = w.xz/120.0, i = floor(q+0.5), d = abs(w.xz-i*120.0); float h = 0.0;
  if (d.x < ${EDGE}) h += clBump(i.x, floor(q.y), fract(q.y), 0.0)*(1.0-smoothstep(${ROAD},${EDGE},d.x));
  if (d.y < ${EDGE}) h += clBump(i.y, floor(q.x), fract(q.x), 1.0)*(1.0-smoothstep(${ROAD},${EDGE},d.y));
  return h*(1.0-smoothstep(2.5,5.0,w.y))*smoothstep(200.0,260.0,distance(w.xz,vec2(540.0,-540.0)))*(1.0-smoothstep(640.0,700.0,max(abs(w.x),abs(w.z))));
}
const vec3 CLN[${NI * NI}] = vec3[${NI * NI}](${Array.from({ length: NI * NI }, (_, q) => `vec3(${[0, 1, 2].map((c) => NODES[((Math.floor(q / NI) + 1) * NN + (q % NI) + 1) * 3 + c].toFixed(3)).join(',')})`).join(',')});
vec3 clNode(int i, int k){ return (i < 1 || k < 1 || i > ${NI} || k > ${NI}) ? vec3(0.0) : CLN[(k-1)*${NI}+i-1]; }
vec3 clW(float d){ vec3 r; r.x = d <= -${BAND}.0 ? -d/120.0 : d >= ${BAND}.0 ? 0.0 : (${BAND}.0-d)*(${BAND}.0-d)/${4 * BAND * P}.0; r.z = d >= ${BAND}.0 ? d/120.0 : d <= -${BAND}.0 ? 0.0 : (d+${BAND}.0)*(d+${BAND}.0)/${4 * BAND * P}.0; r.y = 1.0-r.x-r.z; return r; }
vec3 cityShift(vec3 w){
  if (abs(w.x)>=${LIM}.0 || abs(w.z)>=${LIM}.0 || w.y>=${HI1}.0) return vec3(0.0);
  vec2 q = floor(w.xz/120.0+0.5); vec3 a = clW(w.x-q.x*120.0), b = clW(w.z-q.y*120.0); int i = int(q.x)+${KN}, k = int(q.y)+${KN};
  vec3 s = b.y*(a.y*clNode(i,k)+a.x*clNode(i-1,k)+a.z*clNode(i+1,k));
  if (b.x > 0.0) s += b.x*(a.y*clNode(i,k-1)+a.x*clNode(i-1,k-1)+a.z*clNode(i+1,k-1));
  if (b.z > 0.0) s += b.z*(a.y*clNode(i,k+1)+a.x*clNode(i-1,k+1)+a.z*clNode(i+1,k+1));
  s *= 1.0-smoothstep(${HI0}.0,${HI1}.0,w.y); s.y += clStreet(w); return s;
}
#endif
`
/** Wird gerade die Stadt gezeichnet? (Spiegelungen und Vorschauen laufen ohne Höhenlinien) */
let lifted = false
/** Shader-Bausteine von three für die Dauer des Spiels erweitern; Rückgabe stellt sie wieder her. */
export function installLift(THREE: typeof T): () => void {
  const C = THREE.ShaderChunk as unknown as Record<string, string>, S = THREE.ShaderLib.sprite, old = { common: C.common, pv: C.project_vertex, wp: C.worldpos_vertex, sp: S.vertexShader }
  C.common = old.common + GLSL
  C.project_vertex = old.pv.replace('mvPosition = modelViewMatrix * mvPosition;', 'vec3 clL = modelMatrix[3][3] != 1.0 ? vec3(0.0) : cityShift((modelMatrix * mvPosition).xyz);\nmvPosition = modelViewMatrix * mvPosition;\nmvPosition.xyz += mat3(viewMatrix) * clL;')
  C.worldpos_vertex = old.wp.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;\n\tif (modelMatrix[3][3] == 1.0) worldPosition.xyz += cityShift(worldPosition.xyz);')
  S.vertexShader = old.sp.replace('vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = modelViewMatrix[ 3 ];\n\tmvPosition.xyz += mat3(viewMatrix) * (modelMatrix[3][3] != 1.0 ? vec3(0.0) : cityShift(modelMatrix[3].xyz));')
  // Sichtprüfung der Teile ebenfalls auf der angehobenen Höhe (große Teile mit etwas Luft, weil sie über mehrere Höhen reichen)
  const F = THREE.Frustum.prototype, io = F.intersectsObject, is = F.intersectsSprite, sp = new THREE.Sphere(), c = new THREE.Vector3()
  F.intersectsObject = function (o: T.Object3D) {
    if (!lifted) return io.call(this, o)
    const m = o as T.Mesh & { boundingSphere?: T.Sphere | null; computeBoundingSphere?: () => void }
    if (m.boundingSphere !== undefined) { if (m.boundingSphere === null) m.computeBoundingSphere?.(); sp.copy(m.boundingSphere!) } else { if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere(); sp.copy(m.geometry.boundingSphere!) }
    sp.applyMatrix4(m.matrixWorld); if (m.matrixWorld.elements[15] !== 1) return this.intersectsSphere(sp); const s = cityShift(sp.center.x, sp.center.z, sp.center.y); if (sp.radius > 120) sp.radius += 75; else { sp.center.x += s[0]; sp.center.y += s[1]; sp.center.z += s[2]; sp.radius = sp.radius * 1.35 + (sp.radius > 12 ? 2 : 0) }
    return this.intersectsSphere(sp)
  }
  F.intersectsSprite = function (o: T.Sprite) { if (!lifted) return is.call(this, o); c.setFromMatrixPosition(o.matrixWorld); sp.center.copy(c); if (o.matrixWorld.elements[15] === 1) { const s = cityShift(c.x, c.z, c.y); sp.center.x += s[0]; sp.center.y += s[1]; sp.center.z += s[2] } sp.radius = 0.7071067811865476 * o.matrixWorld.getMaxScaleOnAxis(); return this.intersectsSphere(sp) }
  return () => { F.intersectsObject = io; F.intersectsSprite = is; C.common = old.common; C.project_vertex = old.pv; C.worldpos_vertex = old.wp; S.vertexShader = old.sp }
}

/** Kennzeichen „schon als Ganzes angehoben“: steht in der letzten Zahl der Weltmatrix und gilt damit auch für alle Unterteile (Abweichung unter 1 mm) */
const DONE = 1 + 2 ** -20
/** Einzelnes Teil (Auto, Figur, Laterne …) an seinen gezeichneten Ort setzen: Weltmatrix von Wurzel und Unterteilen neu rechnen.
 *  `mode` 2 = Fahrzeug (dreht sich mit der Straße, folgt dem Gefälle), 1 = Figur (dreht sich nur), 0 = festes Teil (verzieht sich wie das Haus, an dem es sitzt) */
export function liftObject(o: T.Object3D, mode: 0 | 1 | 2): void {
  if (o.matrixAutoUpdate) o.updateMatrix()
  const w = o.matrixWorld; if (o.parent) w.multiplyMatrices(o.parent.matrixWorld, o.matrix); else w.copy(o.matrix)
  const e = w.elements, x = e[12], y = e[13], z = e[14]
  if (Math.abs(x) < LIM && Math.abs(z) < LIM && y < HI1) {
    const D = mode === 2 ? 1.4 : 0.5, a = cityShift(x + D, z, y), ax = a[0], ay = a[1], az = a[2], b = cityShift(x - D, z, y), xx = (ax - b[0]) / (2 * D), xy = (ay - b[1]) / (2 * D), xz = (az - b[2]) / (2 * D)
    const c = cityShift(x, z + D, y), cx = c[0], cy = c[1], cz = c[2], d = cityShift(x, z - D, y), zx = (cx - d[0]) / (2 * D), zy = (cy - d[1]) / (2 * D), zz = (cz - d[2]) / (2 * D)
    if (mode === 0) { for (let k = 0; k < 12; k += 4) { const vx = e[k], vz = e[k + 2]; e[k] = vx + vx * xx + vz * zx; e[k + 1] += vx * xy + vz * zy; e[k + 2] = vz + vx * xz + vz * zz } }
    else {
      // Drehung der Blickachse (dritte Spalte) übernehmen, Form unverändert lassen
      const fl = Math.hypot(e[8], e[10]), h = fl > 1e-6 ? Math.atan2(e[8], e[10]) : 0, sx = Math.sin(h), sz = Math.cos(h), t = Math.atan2(sx + sx * xx + sz * zx, sz + sx * xz + sz * zz) - h, ct = Math.cos(t), st = Math.sin(t)
      for (let k = 0; k < 12; k += 4) { const vx = e[k], vz = e[k + 2]; e[k] = vx * ct + vz * st; e[k + 2] = vz * ct - vx * st }
      if (mode === 2 && y < 2.5) {
        // Gefälle im gezeichneten Raum (Steigung längs der beiden Stadtachsen → gezeichnete Achsen)
        const A = 1 + xx, B = xz, C = zx, E = 1 + zz, det = A * E - B * C, gx = (xy * E - B * zy) / det, gz = (A * zy - C * xy) / det
        if (gx !== 0 || gz !== 0) for (let k = 0; k < 12; k += 4) { const vx = e[k], vy = e[k + 1], vz = e[k + 2]; e[k] = vx - gx * vy; e[k + 1] = vy + gx * vx + gz * vz; e[k + 2] = vz - gz * vy }
      }
    }
    const s = cityShift(x, z, y); e[12] += s[0]; e[13] += s[1]; e[14] += s[2]; e[15] = DONE
  }
  for (const c of o.children) c.updateMatrixWorld(true)
}
/** Kamera in Stadt-Koordinaten während des Zeichnens (für Entfernungen in gfx/visible.ts) */
export const flatCam = { on: false, x: 0, y: 0, z: 0 }
/** Kamera fürs Zeichnen an ihren gezeichneten Ort setzen (Blickrichtung folgt Straße und Gefälle); Rückgabe stellt die Kamera wieder her. */
export function liftCamera(THREE: typeof T, cam: T.PerspectiveCamera): () => void {
  const p = cam.position, x0 = p.x, y0 = p.y, z0 = p.z, q0 = cam.quaternion.clone(), a = cityShift(x0, z0, y0), sx = a[0], sy = a[1], sz = a[2]
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), D = 9, fh = Math.hypot(f.x, f.z)
  if (fh > 0.05 && Math.abs(x0) < LIM + D && Math.abs(z0) < LIM + D) {
    // waagerechte Blickachse: erst drehen (um die Senkrechte), dann das Gefälle
    const nx = f.x / fh, nz = f.z / fh, b = cityShift(x0 + nx * D, z0 + nz * D, y0), hx = nx * D + b[0] - sx, hz = nz * D + b[2] - sz, t = Math.atan2(hx, hz) - Math.atan2(nx, nz)
    if (Math.abs(t) > 1e-6) { cam.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t)); f.applyAxisAngle(new THREE.Vector3(0, 1, 0), t) }
    const up = (b[1] - sy) / D; if (Math.abs(up) > 1e-5 && y0 < HI0 && fh > 0.2) { const g = f.clone(); g.y += up * fh; cam.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(f, g.normalize())) }
  }
  flatCam.on = true; flatCam.x = x0; flatCam.y = y0; flatCam.z = z0
  p.set(x0 + sx, y0 + sy, z0 + sz); cam.updateMatrixWorld(); lifted = true
  return () => { lifted = false; flatCam.on = false; p.set(x0, y0, z0); cam.quaternion.copy(q0); cam.updateMatrixWorld() }
}

/** Große feste Flächen dort feiner teilen, wo eine Kante sonst sichtbar von der gebogenen Straße abweicht. Ob eine Kante geteilt wird, hängt nur von der Kante ab – so entstehen keine Risse. */
export function refine(THREE: typeof T, m: T.Mesh): number {
  const im = m as unknown as T.InstancedMesh, g0 = m.geometry
  if (!g0?.getAttribute?.('position') || im.isInstancedMesh || (m as unknown as T.SkinnedMesh).isSkinnedMesh || Object.keys(g0.morphAttributes).length || m.userData.refined) return 0
  m.userData.refined = true
  if (!g0.boundingBox) g0.computeBoundingBox()
  const bb = g0.boundingBox!.clone().applyMatrix4(m.matrixWorld)
  if (bb.min.x > LIM || bb.max.x < -LIM || bb.min.z > LIM || bb.max.z < -LIM || bb.min.y > HI1 || Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) < 3.5) return 0
  const names = Object.keys(g0.attributes), src = names.map((n) => g0.getAttribute(n)); if (src.some((a) => (a as T.InterleavedBufferAttribute).isInterleavedBufferAttribute)) return 0
  const P0 = g0.getAttribute('position'), n0 = P0.count, data = src.map((a) => Array.from((a as T.BufferAttribute).array as ArrayLike<number>)), W: number[] = [], S: number[] = [], v = new THREE.Vector3()
  const push = (x: number, y: number, z: number) => { W.push(x, y, z); S.push(NaN, 0, 0) }, need = (i: number) => { if (S[i] !== S[i]) { const s = cityShift(W[i], W[i + 2], W[i + 1]); S[i] = s[0]; S[i + 1] = s[1]; S[i + 2] = s[2] } }
  for (let i = 0; i < n0; i++) { v.fromBufferAttribute(P0, i).applyMatrix4(m.matrixWorld); push(v.x, v.y, v.z) }
  const mids = new Map<number, number>(); let made = 0
  const mid = (a: number, b: number): number => {
    if (a > b) { const t = a; a = b; b = t }
    const key = a * 4194304 + b, have = mids.get(key); if (have !== undefined) return have
    const ax = W[a * 3], ay = W[a * 3 + 1], az = W[a * 3 + 2], dx = W[b * 3] - ax, dy = W[b * 3 + 1] - ay, dz = W[b * 3 + 2] - az; let split = false
    // im Inneren eines Blocks (oder längs einer Achse darin) ist alles linear
    const near = (v: number) => Math.abs(v - Math.floor(v / P + 0.5) * P) < 17, inside = !near(ax) && !near(az) && !near(ax + dx) && !near(az + dz) && Math.floor(ax / P) === Math.floor((ax + dx) / P) && Math.floor(az / P) === Math.floor((az + dz) / P) && Math.abs(dx * dz) < 120 && Math.max(ay, ay + dy) < HI0
    if (!inside && dx * dx + dz * dz > 9 && (need(a * 3), need(b * 3), true)) for (const t of [0.5, 0.25, 0.75, 0.125, 0.375, 0.625, 0.875]) {
      const s = cityShift(ax + dx * t, az + dz * t, ay + dy * t)
      if (Math.abs(s[1] - S[a * 3 + 1] * (1 - t) - S[b * 3 + 1] * t) > 0.02 || Math.hypot(s[0] - S[a * 3] * (1 - t) - S[b * 3] * t, s[2] - S[a * 3 + 2] * (1 - t) - S[b * 3 + 2] * t) > 0.12) { split = true; break }
    }
    if (!split) { mids.set(key, -1); return -1 }
    const o = W.length / 3; made++
    for (let q = 0; q < data.length; q++) { const l = data[q], c = src[q].itemSize; for (let j = 0; j < c; j++) l.push((l[a * c + j] + l[b * c + j]) / 2) }
    push(ax + dx / 2, ay + dy / 2, az + dz / 2); mids.set(key, o); return o
  }
  const ind = g0.index ? Array.from(g0.index.array as ArrayLike<number>) : Array.from({ length: n0 }, (_, i) => i), idx: number[] = []
  const tri = (a: number, b: number, c: number, deep: number): void => {
    const p = deep > 9 ? -1 : mid(a, b), q = deep > 9 ? -1 : mid(b, c), r = deep > 9 ? -1 : mid(c, a), d = deep + 1
    if (p < 0 && q < 0 && r < 0) { idx.push(a, b, c); return }
    if (p >= 0 && q >= 0 && r >= 0) { tri(a, p, r, d); tri(p, b, q, d); tri(r, q, c, d); tri(p, q, r, d) }
    else if (p >= 0 && q >= 0) { tri(p, b, q, d); tri(a, p, q, d); tri(a, q, c, d) } else if (q >= 0 && r >= 0) { tri(q, c, r, d); tri(a, b, q, d); tri(a, q, r, d) } else if (r >= 0 && p >= 0) { tri(a, p, r, d); tri(p, b, c, d); tri(p, c, r, d) }
    else if (p >= 0) { tri(a, p, c, d); tri(p, b, c, d) } else if (q >= 0) { tri(a, b, q, d); tri(a, q, c, d) } else { tri(a, b, r, d); tri(b, c, r, d) }
  }
  const lim = g0.drawRange.count === Infinity ? ind.length : Math.min(ind.length, g0.drawRange.start + g0.drawRange.count); if (g0.drawRange.start > 0 || lim < ind.length) return 0
  const groups = g0.groups.length ? g0.groups : [{ start: 0, count: ind.length, materialIndex: undefined }], ng: Array<[number, number, number | undefined]> = []
  for (const gr of groups) { const st = idx.length; for (let i = gr.start; i + 2 < Math.min(ind.length, gr.start + gr.count); i += 3) tri(ind[i], ind[i + 1], ind[i + 2], 0); ng.push([st, idx.length - st, gr.materialIndex]) }
  if (!made) return 0
  const g = new THREE.BufferGeometry()
  names.forEach((n, q) => { const a = src[q] as T.BufferAttribute, C = a.array.constructor as new (l: number[]) => T.TypedArray; g.setAttribute(n, new THREE.BufferAttribute(new C(data[q]), a.itemSize, a.normalized)) })
  g.setIndex(idx); if (g0.groups.length) for (const [a, b, c] of ng) g.addGroup(a, b, c)
  m.geometry = g; return made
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
    patch(ac, [z - TP, ...ad, z + TP]); patch([x - TP, x - EDGE], ad); patch([x + EDGE, x + TP], ad) // Kreuzung: gleiche Stützstellen wie die Straßen, sonst klaffen Spalten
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
