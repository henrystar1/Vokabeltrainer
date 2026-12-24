import type * as T from 'three'
import { partKit } from './gfx/partKit'

type THREE = typeof T
type P3 = [number, number, number]
type Kit = ReturnType<typeof partKit>

/** Tarnlack: drei Farbtöne als Flecken im Raum des Modells (kein Bild nötig, passt auf jede Form), dazu leichter Staub nach unten */
const camos = new Map<string, T.MeshStandardMaterial>()
export function camoMat(THREE: THREE, cols: readonly [number, number, number], size = 0.95, rough = 0.78, dust = 0.3): T.MeshStandardMaterial {
  const key = `${cols}|${size}|${rough}|${dust}`, have = camos.get(key); if (have) return have
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0.12 }), c = cols.map((q) => new THREE.Color(q))
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { cA: { value: c[0] }, cB: { value: c[1] }, cC: { value: c[2] }, cS: { value: 1 / size }, cD: { value: dust } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCam;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCam = position;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCam; uniform vec3 cA, cB, cC; uniform float cS, cD;
float cH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(cH(i), cH(i + vec3(1,0,0)), f.x), mix(cH(i + vec3(0,1,0)), cH(i + vec3(1,1,0)), f.x), f.y), mix(mix(cH(i + vec3(0,0,1)), cH(i + vec3(1,0,1)), f.x), mix(cH(i + vec3(0,1,1)), cH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = vCam * cS * vec3(1., 1.5, .75); float n = cN(q) * .7 + cN(q * 2.3 + 7.) * .3, o = cN(q * .9 + 31.) * .7 + cN(q * 2.1 + 3.) * .3, w = .03;
vec3 k = mix(cA, cB, smoothstep(.54 - w, .54 + w, n)); k = mix(k, cC, smoothstep(.62 - w, .62 + w, o)); k *= .9 + .2 * cN(vCam * 9.); k = mix(k, vec3(.36, .31, .23), cD * (1. - smoothstep(.2, 1.3, vCam.y)) * step(-.5, vCam.y)); diffuseColor.rgb *= k; }`)
  }
  m.customProgramCacheKey = () => 'camo'; m.userData.shared = true; camos.set(key, m); return m
}
const WOOD = [0x4a5636, 0x2f3524, 0x5b4a33] as const
let mats: Record<'dark' | 'rubber' | 'steel' | 'track' | 'glass' | 'lamp' | 'red' | 'canvas' | 'black' | 'yellow' | 'brass', T.MeshStandardMaterial> | null = null
const M = (THREE: THREE) => (mats ??= (() => {
  const m = (color: number, roughness: number, metalness: number, o: object = {}) => { const q = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o }); q.userData.shared = true; return q }
  return { dark: m(0x23271f, 0.8, 0.2), rubber: m(0x17181a, 0.95, 0), steel: m(0x6a7075, 0.42, 0.8), track: m(0x35322d, 0.7, 0.55), glass: m(0x16242c, 0.06, 0.75), lamp: m(0xf3efe0, 0.2, 0.2, { emissive: 0xffeec2, emissiveIntensity: 0.4 }), red: m(0x8f1712, 0.4, 0.1, { emissive: 0xc01810, emissiveIntensity: 0.3 }), canvas: m(0x6f6a4c, 0.95, 0), black: m(0x0c0d0e, 0.6, 0.3), yellow: m(0xd9a514, 0.55, 0.1), brass: m(0xb08d3c, 0.35, 0.8) }
})())

/** Körper aus gleich großen Vielecken übereinander (Panzerplatten, Rümpfe): harte Kanten, oben und unten geschlossen */
function plates(THREE: THREE, rings: P3[][], smooth = false): T.BufferGeometry {
  const n = rings[0].length, pos: number[] = [], idx: number[] = []
  for (const r of rings) for (const p of r) pos.push(...p)
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); idx.push(a, b, a + n, b, b + n, a + n) }
  for (const [k, f] of [[0, -1], [rings.length - 1, 1]] as const) { const c = pos.length / 3, r = rings[k]; pos.push(r.reduce((a, p) => a + p[0], 0) / n, r.reduce((a, p) => a + p[1], 0) / n, r.reduce((a, p) => a + p[2], 0) / n); for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); if (f > 0) idx.push(a, b, c); else idx.push(b, a, c) } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  if (!smooth) g = g.toNonIndexed(); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g
}
/** Vieleck in der Ebene y (Punkte [x, z] der rechten Hälfte von vorn nach hinten, gespiegelt); Umlauf so, dass die Außenseite nach außen zeigt */
const deck = (half: Array<[number, number]>, y: number): P3[] => [...half.map(([x, z]) => [-x, y, z] as P3).reverse(), ...half.map(([x, z]) => [x, y, z] as P3)]
/** Weiche Beschriftung (Fahrzeugnummer) */
function label(THREE: THREE, t: string, w: number, h: number, color = '#d8d4bf'): T.Mesh | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); if (!g) return null
  g.fillStyle = color; g.font = '900 54px "Arial Narrow", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 34)
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: x, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); m.castShadow = false; m.userData.noCast = true; return m
}
function ground(THREE: THREE, g: T.Object3D, w: number, l: number): void { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.05; g.add(s) }

/** Drehpunkt des Turms, der Kanone und Länge bis zur Mündung (für Zielen und Schuss) */
export const TANK = { ty: 1.62, tz: -0.35, gy: 0.46, gz: 1.35, muzzle: 5.15, rate: 1.15, up: 0.34, down: 0.13, hatch: { x: 0.62, y: 2.62, z: -0.75 } } as const
/** Luke, Kanzelhaube oder Tür öffnen (0–1); `side`: Seite, von der man einsteigt (+1 = links) */
export type OpenFn = (k: number, side: 1 | -1) => void
export interface TankRig { /** Turm (rad, relativ zur Wanne), Rohr (rad, + = hoch), Rückstoß 0–1, Luke 0–1 */ aim: (yaw: number, pitch: number, recoil?: number) => void; hatch: (k: number) => void; /** Ketten um d Meter weiter (links, rechts) */ roll: (dl: number, dr: number) => void; muzzle: T.Object3D }

function makeTank(THREE: THREE): T.Group {
  const g = new THREE.Group(), m = M(THREE), paint = camoMat(THREE, WOOD), k: Kit = partKit(THREE), HW = 1.12
  // Wanne: keilförmiger Bug, schräge Seiten, Motordeck hinten
  k.put(paint, plates(THREE, [deck([[0.95, 2.95], [HW, 2.5], [HW, -3.1], [1, -3.3]], 0.42), deck([[1.05, 3.62], [HW, 3.3], [HW, -3.45], [1.05, -3.55]], 0.92), deck([[1.02, 3.3], [HW + 0.06, 3.05], [HW + 0.06, -3.5], [1.05, -3.6]], 1.12), deck([[1.0, 1.55], [HW + 0.02, 1.45], [HW + 0.02, -3.5], [1.05, -3.56]], 1.5)]))
  // Kettenschutz oben, Schürzen aus einzelnen Platten
  for (const s of [-1, 1]) {
    k.box(paint, 0.72, 0.07, 6.9, s * 1.5, 1.2, -0.08); k.box(paint, 0.72, 0.07, 0.6, s * 1.5, 1.07, 3.55, 0.5)
    for (let i = 0; i < 6; i++) { k.box(paint, 0.075, i > 3 ? 0.42 : 0.56, 1.06, s * 1.86, i > 3 ? 0.98 : 0.91, 2.75 - i * 1.12); k.box(m.dark, 0.02, 0.05, 0.05, s * 1.905, 1.1, 2.4 - i * 1.12); k.box(m.dark, 0.02, 0.05, 0.05, s * 1.905, 1.1, 3.1 - i * 1.12) }
    // Staukästen, Werkzeug, Auspuff
    k.box(paint, 0.5, 0.26, 1.3, s * 1.5, 1.36, -2.4); k.box(paint, 0.5, 0.26, 1.0, s * 1.5, 1.36, -0.9); k.box(m.dark, 0.06, 0.05, 0.03, s * 1.5, 1.4, -1.73)
    k.tube(m.canvas, 0.028, [[s * 1.35, 1.27, 0.2], [s * 1.35, 1.27, 1.7]], 8); k.box(m.dark, 0.18, 0.02, 0.26, s * 1.35, 1.27, 1.8)
    // Scheinwerfer mit Schutzbügel, Rückleuchten, Abschlepphaken
    k.disc(m.black, 0.12, 0.16, s * 0.82, 1.2, 3.12, 16); k.rod(m.lamp, 0.1, 3.13, 3.23, 1.2, s * 0.82, 16); k.tube(m.dark, 0.018, [[s * 0.64, 1.05, 3.2], [s * 0.66, 1.36, 3.22], [s * 0.98, 1.36, 3.22], [s * 1, 1.05, 3.2]], 6)
    k.box(m.red, 0.16, 0.07, 0.03, s * 0.92, 1.12, -3.64); k.tube(m.steel, 0.045, [[s * 0.6, 0.66, 3.42], [s * 0.6, 0.62, 3.62], [s * 0.6, 0.8, 3.62]], 8); k.tube(m.steel, 0.045, [[s * 0.6, 0.7, -3.5], [s * 0.6, 0.66, -3.68], [s * 0.6, 0.84, -3.68]], 8)
    // Abschleppseil
    k.tube(m.steel, 0.025, [[s * 0.95, 1.53, 1.2], [s * 1.03, 1.54, 0], [s * 0.98, 1.54, -1.4], [s * 0.9, 1.54, -2.2]], 6)
  }
  // Fahrerluke mit Winkelspiegeln, Bugplatten-Nähte, Ersatzkettenglieder
  k.disc(paint, 0.001, 0.001, 0, 1, 0, 6); k.put(paint, new THREE.CylinderGeometry(0.34, 0.36, 0.07, 24).translate(0.42, 1.52, 1.28)); for (const x of [-0.24, 0, 0.24]) k.box(m.glass, 0.17, 0.08, 0.07, 0.42 + x, 1.52, 1.62)
  for (let i = 0; i < 5; i++) k.box(m.track, 0.3, 0.07, 0.17, -0.7 + i * 0.35, 1.07 + 0.02, 3.18, 0.42)
  // Motordeck: Lüftergitter, runde Lüfter, Klappen
  for (const s of [-1, 1]) { k.put(m.black, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 28).translate(s * 0.52, 1.51, -2.85)); for (let i = 0; i < 7; i++) k.box(paint, 0.03, 0.03, 0.84, s * 0.52 - 0.36 + i * 0.12, 1.535, -2.85); for (let i = 0; i < 6; i++) k.box(m.black, 0.8, 0.02, 0.06, s * 0.52, 1.51, -1.9 - i * 0.09) }
  for (let i = 0; i < 8; i++) k.box(m.black, 1.5, 0.045, 0.03, 0, 0.72 + i * 0.075, -3.6); for (const s of [-1, 1]) k.rod(m.black, 0.12, -3.72, -3.5, 1.02, s * 0.72, 16)
  k.flush(g)

  // Laufwerk: Laufrollen, Treibrad, Leitrad; Ketten aus einzelnen Gliedern auf einer Bahn
  const RW = 0.36, zs = Array.from({ length: 7 }, (_, i) => 2.35 - i * 0.78), wk = partKit(THREE), wg = new THREE.Group()
  wk.disc(m.rubber, RW, 0.16, 0.13, 0, 0, 26); wk.disc(m.rubber, RW, 0.16, -0.13, 0, 0, 26); wk.disc(paint, RW * 0.8, 0.44, 0, 0, 0, 22); wk.disc(m.dark, RW * 0.58, 0.455, 0, 0, 0, 20); wk.disc(paint, 0.13, 0.5, 0, 0, 0, 14); for (let i = 0; i < 6; i++) { const a = i * 1.047; wk.disc(m.steel, 0.022, 0.47, 0, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 6) }
  const parts = [...wk.flush(wg).values()], spots: P3[] = []; for (const s of [-1, 1]) { for (const z of zs) spots.push([s * 1.5, RW + 0.09, z]); spots.push([s * 1.5, 0.68, 3.1], [s * 1.5, 0.7, -3.05]) }
  const wheels = parts.map((p) => { const im = new THREE.InstancedMesh(p.geometry, p.material as T.Material, spots.length); im.castShadow = false; g.add(im); return im })
  // Kettenbahn: unten gerade, vorn und hinten um die Räder, oben leicht durchhängend
  const path: Array<[number, number]> = [], arc = (z: number, y: number, r: number, a0: number, a1: number) => { for (let i = 0; i <= 10; i++) { const a = a0 + ((a1 - a0) * i) / 10; path.push([z + Math.cos(a) * r, y + Math.sin(a) * r]) } }
  arc(3.1, 0.68, 0.42, -0.85, Math.PI / 2); for (let i = 1; i < 12; i++) path.push([3.1 - (6.15 * i) / 12, 1.1 - Math.sin((i / 12) * Math.PI * 3) ** 2 * 0.035]); arc(-3.05, 0.7, 0.42, Math.PI / 2, Math.PI + 0.85); for (let i = 0; i <= 14; i++) path.push([-2.42 + (4.86 * i) / 14, 0.045])
  path.push(path[0]); const acc = [0]; for (let i = 1; i < path.length; i++) acc.push(acc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const len = acc[acc.length - 1], NL = Math.round(len / 0.19)
  const lk = partKit(THREE), lg = new THREE.Group(); lk.box(m.track, 0.6, 0.05, 0.15, 0, 0, 0); for (const x of [-0.16, 0.16]) lk.box(m.rubber, 0.24, 0.05, 0.1, x, -0.04, 0); lk.box(m.track, 0.06, 0.1, 0.07, 0, 0.06, 0); for (const x of [-0.31, 0.31]) lk.box(m.steel, 0.05, 0.065, 0.13, x, 0, 0.05)
  const links = [...lk.flush(lg).values()].map((p) => { const im = new THREE.InstancedMesh(p.geometry, p.material as T.Material, NL * 2); im.castShadow = false; g.add(im); return im })
  const mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), off = [0, 0]
  const setTracks = () => {
    for (let s = 0; s < 2; s++) { let j = 1; for (let i = 0; i < NL; i++) { const d = ((((i + 0.0) * len) / NL + (((-off[s] % len) + len) % len)) % len); if (i === 0 || d < acc[j - 1]) j = 1; while (acc[j] < d) j++; const a = path[j - 1], b = path[j], t = (d - acc[j - 1]) / (acc[j] - acc[j - 1] || 1), dz = b[0] - a[0], dy = b[1] - a[1]; qt.setFromAxisAngle(X, Math.atan2(-dy, dz) + Math.PI); mt.compose(ps.set(s ? 1.5 : -1.5, a[1] + dy * t, a[0] + dz * t), qt, one); for (const l of links) l.setMatrixAt(s * NL + i, mt) } }
    spots.forEach((p, i) => { const s = p[0] < 0 ? 0 : 1; qt.setFromAxisAngle(X, off[s] / RW); mt.compose(ps.set(...p), qt, one); for (const w of wheels) w.setMatrixAt(i, mt) })
    for (const q of [...links, ...wheels]) q.instanceMatrix.needsUpdate = true
  }
  setTracks()

  // Turm: flache Keilpanzerung, Heckkorb, Kommandantenkuppel
  const tp = camoMat(THREE, WOOD, 0.95, 0.78, 0), turret = new THREE.Group(); turret.position.set(0, TANK.ty, TANK.tz); g.add(turret); const t = partKit(THREE)
  t.put(m.dark, new THREE.CylinderGeometry(1.0, 1.05, 0.16, 36).translate(0, -0.05, 0))
  t.put(tp, plates(THREE, [deck([[0.62, 1.55], [1.3, 0.95], [1.42, -0.4], [1.25, -1.75], [0.9, -1.85]], 0.04), deck([[0.6, 2.05], [1.42, 1.15], [1.52, -0.4], [1.32, -1.95], [0.92, -2.05]], 0.4), deck([[0.5, 1.15], [1.05, 0.85], [1.18, -0.4], [1.08, -1.85], [0.85, -1.95]], 0.86)]))
  t.box(tp, 1.5, 0.05, 1.1, 0, 0.88, -1.1); for (const x of [-0.5, 0, 0.5]) t.box(m.dark, 0.012, 0.01, 1.05, x, 0.91, -1.1)
  // Kuppel mit Luke, Winkelspiegel ringsum, Panoramaoptik
  const H = TANK.hatch, hx = H.x, hz = H.z - TANK.tz; t.put(tp, new THREE.CylinderGeometry(0.42, 0.47, 0.14, 28, 1, true).translate(hx, 0.93, hz)); t.put(m.black, new THREE.CylinderGeometry(0.36, 0.36, 0.02, 24).translate(hx, 0.9, hz)); for (let i = 0; i < 8; i++) { const a = i * 0.785; t.put(m.glass, new THREE.BoxGeometry(0.17, 0.08, 0.06).rotateY(-a + Math.PI / 2).translate(hx + Math.cos(a) * 0.46, 0.95, hz + Math.sin(a) * 0.46)) }
  t.put(tp, new THREE.CylinderGeometry(0.33, 0.35, 0.06, 24).translate(-0.55, 0.9, hz)); t.box(tp, 0.34, 0.34, 0.34, 0.5, 1.03, 0.5); t.box(m.glass, 0.24, 0.17, 0.02, 0.5, 1.08, 0.675); t.box(tp, 0.4, 0.24, 0.5, -0.6, 0.97, 0.45); t.box(m.glass, 0.28, 0.14, 0.02, -0.6, 0.99, 0.705)
  // Maschinengewehr des Ladeschützen, Nebelwerfer, Antennen, Korb mit Gepäck
  t.tube(m.steel, 0.03, [[-0.55, 0.92, hz + 0.36], [-0.55, 1.2, hz + 0.36]], 8); t.box(m.black, 0.09, 0.13, 0.55, -0.55, 1.26, hz + 0.45); t.rod(m.black, 0.024, hz + 0.7, hz + 1.45, 1.28, -0.55, 10); t.box(tp, 0.16, 0.16, 0.24, -0.42, 1.24, hz + 0.4)
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) t.put(m.dark, new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12).rotateX(1.05).rotateY(s * (0.25 + i * 0.16)).translate(s * 1.42, 0.66 + (i % 2) * 0.13, 0.25 - Math.floor(i / 2) * 0.16)); t.tube(m.black, 0.012, [[s * 1.0, 0.85, -1.75], [s * 1.02, 3.1, -1.95]], 6, 0.004); t.disc(m.black, 0.045, 0.09, s * 1.0, 0.9, -1.75, 10) }
  for (const y of [0.2, 0.42, 0.64]) t.tube(m.dark, 0.016, [[-1.18, y, -1.9], [-1.1, y, -2.45], [1.1, y, -2.45], [1.18, y, -1.9]], 5); for (let i = 0; i < 6; i++) t.tube(m.dark, 0.013, [[-1.05 + i * 0.42, 0.2, -2.45], [-1.05 + i * 0.42, 0.64, -2.45]], 5)
  t.put(m.canvas, new THREE.CapsuleGeometry(0.15, 0.7, 4, 12).rotateZ(Math.PI / 2).translate(-0.45, 0.42, -2.2)); t.put(m.canvas, new THREE.CapsuleGeometry(0.13, 0.55, 4, 12).rotateZ(Math.PI / 2).translate(0.5, 0.4, -2.2)); t.box(m.dark, 0.16, 0.4, 0.3, 0.98, 0.42, -2.2)
  t.flush(turret)
  for (const s of [-1, 1]) { const n = label(THREE, '204', 0.9, 0.45); if (n) { n.position.set(s * 1.912, 0.93, -0.62); n.rotation.y = s * Math.PI / 2; g.add(n) } }
  // Deckel der Luke (klappt nach hinten auf)
  const lid = new THREE.Group(); lid.position.set(hx, 1.0, hz - 0.4); const ld = partKit(THREE); ld.put(tp, new THREE.CylinderGeometry(0.4, 0.42, 0.07, 26).translate(0, 0, 0.4)); ld.tube(m.steel, 0.015, [[-0.1, 0.05, 0.4], [0, 0.1, 0.4], [0.1, 0.05, 0.4]], 6); ld.flush(lid); turret.add(lid)
  // Kanone: Blende, Rohr mit Wärmeschutz, Rauchabsauger, Mündung
  const gun = new THREE.Group(); gun.position.set(0, TANK.gy, TANK.gz); turret.add(gun); const slide = new THREE.Group(); gun.add(slide); const b = partKit(THREE)
  b.put(tp, plates(THREE, [deck([[0.52, 0.5], [0.58, 0.1], [0.55, -0.3]], -0.3), deck([[0.44, 0.78], [0.6, 0.2], [0.55, -0.3]], 0), deck([[0.38, 0.45], [0.5, 0.1], [0.5, -0.3]], 0.3)])); b.flush(gun)
  b.rod(tp, 0.17, 0.5, 1.2, 0, 0, 24, 0.14); for (const [z0, z1, r] of [[1.15, 2.1, 0.115], [2.15, 2.95, 0.11], [3.65, 4.95, 0.095]] as const) b.rod(tp, r, z0, z1, 0, 0, 22, r - 0.006); for (const z of [2.12, 2.98, 3.62]) b.rod(m.dark, 0.122, z - 0.025, z + 0.025, 0, 0, 20); b.rod(tp, 0.155, 3.0, 3.6, 0, 0, 24); b.rod(m.dark, 0.115, 4.93, TANK.muzzle, 0, 0, 22); b.rod(m.black, 0.07, TANK.muzzle - 0.01, TANK.muzzle + 0.004, 0, 0, 20); b.box(m.dark, 0.06, 0.05, 0.05, 0, 0.13, 5.02); b.rod(m.black, 0.03, 0.6, 0.98, 0.06, -0.3, 10); b.flush(slide)
  const muzzle = new THREE.Object3D(); muzzle.position.z = TANK.muzzle; slide.add(muzzle)
  const rig: TankRig = { muzzle, aim: (y, p, r = 0) => { turret.rotation.y = y; gun.rotation.x = -p; slide.position.z = -0.42 * r }, hatch: (h) => { lid.rotation.x = -1.9 * h }, roll: (dl, dr) => { if (Math.abs(dl) + Math.abs(dr) < 0.0005) return; off[0] += dr; off[1] += dl; setTracks() } }
  g.userData.open = ((o) => rig.hatch(o)) satisfies OpenFn; g.userData.turret = turret; g.userData.tank = rig; ground(THREE, g, 4.3, 7.9)
  return g
}

/** Rumpf aus Ovalen entlang der Länge: [z, Mitte y, halbe Breite, halbe Höhe oben, halbe Höhe unten] */
function fuselage(THREE: THREE, st: ReadonlyArray<readonly [number, number, number, number, number]>, e = 2.6, seg = 28): T.BufferGeometry {
  return plates(THREE, [...st].map(([z, y, w, hu, hd]) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w, y + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * (s > 0 ? hu : hd), z] as P3 })), true)
}
function makeHeli(THREE: THREE, color?: string): T.Group {
  const g = new THREE.Group(), m = M(THREE), white = color?.toLowerCase() === '#f8fafc', own = !!color && !white && color.toLowerCase() !== '#4d5d3a', k = partKit(THREE)
  const paint: T.MeshStandardMaterial = white || own ? new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.25 }) : camoMat(THREE, [0x3f4a34, 0x2a3024, 0x4c4a36], 1.5, 0.7)
  // Rumpf vom Heck zur Nase, Kanzel in zwei Stufen (Schütze vorn, Pilot dahinter)
  k.put(paint, fuselage(THREE, [[-7.5, 2.72, 0.1, 0.14, 0.12], [-6.6, 2.6, 0.17, 0.2, 0.2], [-4.6, 2.42, 0.27, 0.28, 0.3], [-3, 2.28, 0.44, 0.42, 0.5], [-1.9, 2.12, 0.66, 0.62, 0.7], [-0.6, 2.02, 0.76, 0.76, 0.82], [0.8, 1.95, 0.72, 0.6, 0.8], [2, 1.82, 0.62, 0.42, 0.68], [3.05, 1.66, 0.48, 0.32, 0.52], [3.7, 1.54, 0.3, 0.22, 0.34], [3.95, 1.5, 0.1, 0.09, 0.12]]))
  const hood = partKit(THREE); hood.put(m.glass, fuselage(THREE, [[-0.35, 2.62, 0.36, 0.18, 0.2], [0.05, 2.62, 0.5, 0.42, 0.3], [0.7, 2.52, 0.55, 0.5, 0.36], [1.35, 2.36, 0.53, 0.42, 0.36]], 3.2, 24))
  k.put(m.glass, fuselage(THREE, [[1.36, 2.3, 0.53, 0.42, 0.34], [1.5, 2.2, 0.53, 0.36, 0.3], [2.1, 2.1, 0.5, 0.36, 0.3], [2.75, 1.92, 0.4, 0.22, 0.25], [3.05, 1.86, 0.26, 0.08, 0.12]], 3.2, 24))
  // Rahmen der Kanzel
  const rib = (z: number, y: number, w: number, h: number, on = k) => on.tube(paint, 0.028, [[-w, y - 0.1, z], [-w * 0.86, y + h * 0.72, z], [0, y + h + 0.02, z], [w * 0.86, y + h * 0.72, z], [w, y - 0.1, z]], 8)
  rib(0.05, 2.62, 0.52, 0.42, hood); rib(0.72, 2.52, 0.57, 0.5, hood); rib(1.32, 2.37, 0.55, 0.43, hood); rib(1.42, 2.3, 0.55, 0.42); rib(2.1, 2.1, 0.52, 0.36); for (const s of [-1, 1]) { hood.tube(paint, 0.022, [[s * 0.44, 2.92, 0.05], [s * 0.46, 2.88, 0.72], [s * 0.45, 2.66, 1.33]], 6); k.tube(paint, 0.022, [[s * 0.44, 2.45, 1.45], [s * 0.42, 2.38, 2.1], [s * 0.3, 2.06, 2.8]], 6) }
  // Platz des Piloten: sichtbar, sobald die Haube offen ist
  k.put(m.black, fuselage(THREE, [[-0.3, 2.56, 0.3, 0.2, 0.1], [0.1, 2.5, 0.43, 0.2, 0.1], [0.75, 2.42, 0.45, 0.17, 0.1], [1.28, 2.3, 0.4, 0.17, 0.1]], 3.2, 24)); k.box(m.canvas, 0.46, 0.52, 0.1, 0, 2.66, -0.12, -0.16); k.box(m.canvas, 0.24, 0.14, 0.1, 0, 2.9, -0.17, -0.16); k.box(m.dark, 0.7, 0.2, 0.16, 0, 2.52, 1.2, -0.3); for (const x of [-0.2, 0, 0.2]) k.box(m.lamp, 0.13, 0.09, 0.02, x, 2.55, 1.11, -0.3)
  const lid = new THREE.Group(), lidIn = new THREE.Group(); lid.position.set(0, 2.72, -0.35); lidIn.position.set(0, -2.72, 0.35); hood.flush(lidIn); lid.add(lidIn); g.add(lid)
  g.userData.open = ((o) => { lid.rotation.x = -1.12 * o }) satisfies OpenFn
  // Triebwerke mit Einlass und Auspuff, Getriebehaube
  k.put(paint, fuselage(THREE, [[-2.2, 2.95, 0.12, 0.12, 0.3], [-1.6, 2.98, 0.4, 0.42, 0.4], [-0.5, 3.0, 0.46, 0.5, 0.4], [0.15, 2.92, 0.34, 0.24, 0.3], [0.35, 2.85, 0.1, 0.08, 0.1]]))
  for (const s of [-1, 1]) {
    k.put(paint, fuselage(THREE, [[-1.95, 2.86, 0.26, 0.26, 0.26], [-1.5, 2.86, 0.33, 0.33, 0.33], [-0.2, 2.86, 0.34, 0.34, 0.34], [0.2, 2.86, 0.27, 0.27, 0.27]]).translate(s * 0.74, 0, 0)); k.rod(m.black, 0.23, 0.18, 0.23, 2.86, s * 0.74, 22); k.rod(m.steel, 0.09, 0.2, 0.36, 2.86, s * 0.74, 16, 0.02)
    k.put(m.dark, new THREE.CylinderGeometry(0.2, 0.25, 0.55, 20, 1, true).rotateX(Math.PI / 2).rotateY(s * 0.5).translate(s * 0.84, 2.88, -2.15)); k.put(m.black, new THREE.CircleGeometry(0.2, 20).rotateY(Math.PI + s * 0.5).translate(s * 0.93, 2.88, -2.3))
    // Fahrwerk mit Stoßdämpfer und Reifen
    k.tube(m.steel, 0.055, [[s * 0.6, 1.55, 0.9], [s * 1.08, 0.72, 1.05]], 10); k.tube(m.steel, 0.035, [[s * 0.66, 1.4, 0.35], [s * 1.05, 0.62, 1.0]], 8); k.disc(m.rubber, 0.33, 0.2, s * 1.2, 0.35, 1.05, 24); k.disc(m.steel, 0.17, 0.215, s * 1.2, 0.35, 1.05, 16)
    k.disc(m.red, 0.035, 0.06, s * 0.33, 2.55, -4.9, 8)
    // Lamellen und Trittstufen
    for (let i = 0; i < 5; i++) k.box(m.black, 0.02, 0.05, 0.4, s * 0.745, 2.02 + i * 0.08, -0.9); k.box(m.dark, 0.04, 0.05, 0.22, s * 0.7, 1.45, 1.5)
  }
  k.tube(m.steel, 0.045, [[0, 1.75, -3.1], [0, 0.24, -3.75]], 8); k.tube(m.steel, 0.03, [[0, 1.85, -3.9], [0, 0.5, -3.65]], 8); k.disc(m.rubber, 0.22, 0.13, 0, 0.24, -3.78, 18)
  // Heck: Seitenflosse, Höhenleitwerk
  k.slab(paint, [[-6.6, 2.7], [-7.35, 4.25], [-7.95, 4.25], [-7.6, 2.62]], 0.13, 0, 0.03); k.slab(paint, [[-6.7, 2.55], [-7.35, 1.95], [-7.6, 1.98], [-7.5, 2.6]], 0.1, 0, 0.02); k.box(paint, 2.5, 0.07, 0.55, 0, 2.66, -6.35)
  if (!white) {
    // Stummelflügel mit Raketenbehältern und Lenkraketen
    for (const s of [-1, 1]) {
      k.put(paint, plates(THREE, [deck([[0.6, 0.55], [0.6, -0.55]], 0), deck([[0.6, 0.5], [0.6, -0.5]], 0.12)]).scale(1.55, 1, 0.9).translate(s * 1.5, 1.86, -0.1)); k.box(m.dark, 0.06, 0.2, 0.7, s * 1.25, 1.75, -0.05); k.box(m.dark, 0.06, 0.2, 0.7, s * 2.05, 1.75, -0.05)
      k.rod(paint, 0.23, -0.75, 0.75, 1.48, s * 1.25, 24); k.rod(m.dark, 0.235, 0.7, 0.78, 1.48, s * 1.25, 24); for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i === 6 ? 0 : 0.14; k.rod(m.black, 0.05, 0.77, 0.785, 1.48 + Math.sin(a) * r, s * 1.25 + Math.cos(a) * r, 12) }
      for (const [x, y] of [[-0.13, 1.62], [0.13, 1.62], [-0.13, 1.36], [0.13, 1.36]] as const) { k.rod(m.dark, 0.075, -0.7, 0.72, y, s * 2.05 + x, 14); k.rod(m.glass, 0.075, 0.72, 0.86, y, s * 2.05 + x, 14, 0.02); k.box(m.dark, 0.26, 0.015, 0.16, s * 2.05 + x, y, -0.55); k.box(m.dark, 0.015, 0.26, 0.16, s * 2.05 + x, y, -0.55); k.rod(m.yellow, 0.077, 0.3, 0.34, y, s * 2.05 + x, 14) }
      const n = label(THREE, '07', 0.62, 0.34); if (n) { n.position.set(s * 0.4, 2.45, -3.9); n.rotation.y = s * Math.PI / 2; g.add(n) }
    }
    // Sensorkugel und Bugkanone (schwenkbar)
    k.put(m.dark, new THREE.CylinderGeometry(0.17, 0.2, 0.2, 20).translate(0, 1.27, 3.35)); k.put(m.black, new THREE.SphereGeometry(0.2, 20, 14).translate(0, 1.13, 3.38)); k.rod(m.glass, 0.09, 3.52, 3.58, 1.13, 0, 16)
    const chin = new THREE.Group(); chin.position.set(0, 1.12, 2.45); const c = partKit(THREE); c.put(m.dark, new THREE.CylinderGeometry(0.19, 0.24, 0.3, 20)); c.box(m.black, 0.2, 0.2, 0.7, 0, -0.16, 0.12); c.rod(m.black, 0.04, 0.4, 1.5, -0.16, 0, 14); c.rod(m.dark, 0.06, 1.42, 1.56, -0.16, 0, 12); c.tube(m.brass, 0.04, [[0.1, -0.1, 0], [0.26, 0.02, -0.1], [0.12, 0.16, -0.2]], 6); c.flush(chin); g.add(chin); g.userData.chin = chin
  } else {
    const red = new THREE.MeshStandardMaterial({ color: 0xd31f1f, roughness: 0.5 }); for (const s of [-1, 1]) { k.box(red, 0.03, 0.62, 0.2, s * 0.755, 2.05, -0.55); k.box(red, 0.03, 0.2, 0.62, s * 0.755, 2.05, -0.55) } k.box(red, 0.1, 0.2, 2.6, 0, 2.62, -4.7); k.put(m.lamp, new THREE.SphereGeometry(0.13, 16, 10).translate(0, 1.2, 2.6))
  }
  // Mast, Rotorkopf
  k.tube(m.steel, 0.09, [[0, 3.4, -0.5], [0, 3.95, -0.5]], 16); k.flush(g)
  const rotor = new THREE.Group(); rotor.position.set(0, 4.0, -0.5); const r = partKit(THREE); r.put(m.dark, new THREE.CylinderGeometry(0.2, 0.26, 0.2, 20)); r.put(m.steel, new THREE.CylinderGeometry(0.1, 0.14, 0.12, 16).translate(0, 0.15, 0))
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, put = (mt2: T.Material, w: number, h: number, l: number, at: number, y: number) => r.put(mt2, new THREE.BoxGeometry(w, h, l).rotateZ(0.09).translate(0, y, at).rotateY(a)); put(m.steel, 0.12, 0.09, 0.7, 0.5, 0); put(m.black, 0.36, 0.035, 4.4, 3, -0.02); put(m.black, 0.36, 0.034, 0.5, 5.45, -0.02); put(m.yellow, 0.362, 0.038, 0.14, 5.62, -0.02) }
  r.flush(rotor); g.add(rotor); g.userData.rotor = rotor
  const tail = new THREE.Group(); tail.position.set(0.2, 3.95, -7.5); const q = partKit(THREE); q.disc(m.dark, 0.08, 0.14, 0, 0, 0, 14); for (let i = 0; i < 4; i++) q.put(m.black, new THREE.BoxGeometry(0.03, 0.72, 0.13).translate(0, 0.44, 0).rotateX((i * Math.PI) / 2)); q.flush(tail); g.add(tail); g.userData.tailRotor = tail
  ground(THREE, g, 3, 9); return g
}

function makeArmyCar(THREE: THREE, color?: string): T.Group {
  const doors: Array<[number, T.Group]> = []
  const g = new THREE.Group(), m = M(THREE), k = partKit(THREE), paint = camoMat(THREE, color?.toLowerCase() === '#6d6548' ? [0x8b7c58, 0x6a5c40, 0x9d9072] : WOOD, 0.8)
  // Gepanzerter Geländewagen: V-förmige Wanne, kantige Haube, steile Kabine
  k.put(paint, plates(THREE, [deck([[0.45, 2.1], [0.55, -2.1]], 0.5), deck([[0.86, 2.36], [0.95, -2.36]], 0.86), deck([[0.84, 2.38], [0.96, 0.95], [0.96, -2.38]], 1.22), deck([[0.7, 2.18], [0.92, 0.95], [0.92, -2.34]], 1.32)]))
  k.put(paint, plates(THREE, [deck([[0.86, 1.02], [0.95, 0.9], [0.95, -1.5], [0.9, -1.55]], 1.3), deck([[0.78, 0.62], [0.82, 0.55], [0.82, -1.35], [0.78, -1.4]], 1.98)])); k.box(paint, 1.55, 0.06, 1.9, 0, 2.0, -0.4)
  for (const s of [-1, 1]) {
    for (const [z, l] of [[-0.72, 0.72]] as const) { const p = new THREE.PlaneGeometry(l, 0.42).rotateY(s * Math.PI / 2); p.rotateZ(s * 0.19); k.put(m.glass, p.translate(s * 0.897, 1.66, z)); k.box(m.dark, 0.03, 0.03, l + 0.06, s * 0.94, 1.42, z); k.box(m.dark, 0.05, 0.04, 0.16, s * 0.965, 1.25, z - l * 0.3) }
    k.box(m.dark, 0.02, 0.75, 0.02, s * 0.965, 1.05, -0.24); k.box(m.dark, 0.02, 0.75, 0.02, s * 0.965, 1.05, 0.68)
    // Panzertür: Türblatt mit Scheibe, dahinter der dunkle Einstieg mit Sitz
    k.box(m.black, 0.02, 0.5, 0.86, s * 0.958, 1.05, 0.22); { const q = new THREE.PlaneGeometry(0.8, 0.62).rotateY(s * Math.PI / 2); q.rotateZ(s * 0.19); k.put(m.black, q.translate(s * 0.893, 1.63, 0.2)) } k.box(m.canvas, 0.03, 0.14, 0.44, s * 0.965, 1.12, 0.12); k.box(m.canvas, 0.03, 0.5, 0.12, s * 0.935, 1.42, -0.1, -0.14)
    { const leaf = new THREE.Group(), d = partKit(THREE), off = s * 0.965; leaf.position.set(off, 0, 0.67); d.box(paint, 0.075, 0.56, 0.9, s * 0.02, 1.05, -0.45); d.box(m.dark, 0.04, 0.44, 0.78, -s * 0.03, 1.05, -0.45)
      const up = (w: number, h: number, y: number, z: number, mt: T.Material, t = 0.05) => { const b = new THREE.BoxGeometry(t, h, w).rotateZ(s * 0.19); d.put(mt, b.translate(s * (0.945 - (y - 1.3) * 0.195) - off, y, z)) }
      up(0.86, 0.13, 1.38, -0.45, paint); up(0.8, 0.08, 1.92, -0.45, paint); up(0.1, 0.6, 1.64, -0.84, paint); up(0.1, 0.6, 1.64, -0.08, paint); up(0.66, 0.44, 1.66, -0.46, m.glass, 0.035); d.box(m.steel, 0.05, 0.04, 0.17, s * 0.075, 1.24, -0.76); for (const y of [0.9, 1.22]) d.box(m.dark, 0.06, 0.09, 0.05, s * 0.05, y, 0)
      d.flush(leaf); g.add(leaf); doors.push([s, leaf]) }
    // Radkästen, Trittbrett, Spiegel, Leuchten
    for (const z of [1.5, -1.5]) { k.box(paint, 0.34, 0.07, 1.3, s * 1.02, 1.22, z); k.box(paint, 0.34, 0.07, 0.4, s * 1.02, 1.07, z + 0.78, 0.8); k.box(paint, 0.34, 0.07, 0.4, s * 1.02, 1.07, z - 0.78, -0.8) }
    k.box(m.dark, 0.22, 0.05, 1.5, s * 1.03, 0.62, 0); k.box(m.black, 0.14, 0.22, 0.05, s * 1.14, 1.62, 0.92); k.tube(m.black, 0.015, [[s * 0.9, 1.5, 0.9], [s * 1.1, 1.6, 0.93]], 6)
    k.rod(m.black, 0.13, 2.36, 2.42, 1.02, s * 0.62, 20); k.rod(m.lamp, 0.105, 2.4, 2.44, 1.02, s * 0.62, 18); k.box(m.yellow, 0.1, 0.05, 0.03, s * 0.62, 1.2, 2.39); k.box(m.red, 0.1, 0.16, 0.03, s * 0.82, 1.05, -2.4)
    k.box(m.canvas, 0.2, 0.42, 0.34, s * 0.62, 1.55, -1.95); k.tube(m.steel, 0.03, [[s * 0.4, 0.75, 2.36], [s * 0.4, 0.72, 2.52], [s * 0.4, 0.86, 2.52]], 8)
  }
  { const p = new THREE.PlaneGeometry(0.72, 0.5).rotateX(-0.55); for (const x of [-0.4, 0.4]) k.put(m.glass, p.clone().translate(x, 1.67, 0.87)); k.box(paint, 0.07, 0.62, 0.05, 0, 1.67, 0.84, -0.55) }
  for (let i = 0; i < 6; i++) k.box(m.black, 0.75, 0.035, 0.03, 0, 0.93 + i * 0.05, 2.39); k.box(m.dark, 1.9, 0.18, 0.16, 0, 0.72, 2.46); k.disc(m.steel, 0.06, 0.5, 0, 0.78, 2.56, 14); for (let i = 0; i < 4; i++) k.box(m.black, 0.6, 0.012, 0.03, 0, 1.345, 1.4 + i * 0.09)
  // Ersatzrad, Kanister, Antenne
  k.put(m.rubber, new THREE.TorusGeometry(0.36, 0.15, 12, 28).translate(0, 1.32, -2.5)); k.rod(m.dark, 0.26, -2.55, -2.42, 1.32, 0, 20); k.tube(m.black, 0.012, [[-0.8, 1.32, -2.2], [-0.82, 3.2, -2.35]], 6, 0.004)
  k.flush(g)
  // Geschützstand auf dem Dach mit Schutzschild
  const mount = new THREE.Group(); mount.position.set(0, 2.03, -0.55); const c = partKit(THREE); c.put(m.dark, new THREE.CylinderGeometry(0.5, 0.54, 0.1, 28)); for (const s of [-1, 1]) { c.box(paint, 0.05, 0.46, 0.7, s * 0.46, 0.3, 0.1); c.box(paint, 0.36, 0.5, 0.05, s * 0.28, 0.32, 0.5) } c.tube(m.steel, 0.05, [[0, 0, 0.1], [0, 0.42, 0.1]], 10); c.box(m.black, 0.16, 0.18, 0.75, 0, 0.5, 0.25); c.rod(m.black, 0.035, 0.6, 1.75, 0.5, 0, 14); c.rod(m.dark, 0.055, 1.6, 1.78, 0.5, 0, 12); c.box(paint, 0.22, 0.2, 0.3, 0.2, 0.44, 0.2); c.flush(mount); g.add(mount)
  const wheels: T.Group[] = [], R = 0.52
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) { const w = new THREE.Group(), w1 = new THREE.Group(), p = partKit(THREE); p.disc(m.rubber, R, 0.34, 0, 0, 0, 30); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; for (const s of [-1, 1]) p.put(m.rubber, new THREE.BoxGeometry(0.17, 0.05, 0.08).translate(s * 0.09, R + 0.012, (s * 0.04)).rotateX(a)) } p.disc(paint, R * 0.6, 0.355, 0, 0, 0, 22); p.disc(m.dark, R * 0.36, 0.37, 0, 0, 0, 18); for (let i = 0; i < 8; i++) { const a = i * 0.785; p.disc(m.steel, 0.022, 0.38, 0, Math.cos(a) * 0.25, Math.sin(a) * 0.25, 6) } p.flush(w1); w.add(w1); w.position.set(sx * 0.98, R, sz * 1.5); w.name = sz > 0 ? 'front' : 'rear'; g.add(w); wheels.push(w) }
  g.userData.open = ((o, side) => { for (const [s, l] of doors) l.rotation.y = s === side ? -s * 1.2 * o : 0 }) satisfies OpenFn
  g.userData.wheels = wheels; g.userData.wheelR = R; ground(THREE, g, 2.7, 5.2); return g
}

/** Armee-Fahrzeuge: Panzer, Kampfhubschrauber, Waffenauto (eigene Entwürfe). Vorne ist +z, wie bei allen Fahrzeugen. */
export function makeArmyModel(THREE: THREE, kind: string, color?: string): T.Group {
  const g = kind === 'tank' ? makeTank(THREE) : kind === 'heli' ? makeHeli(THREE, color) : makeArmyCar(THREE, color)
  g.userData.len = kind === 'tank' ? 7.4 : kind === 'heli' ? 8.5 : 4.8
  g.userData.wid = kind === 'tank' ? 3.6 : kind === 'heli' ? 3.0 : 2.2
  return g
}
