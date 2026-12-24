import type * as T from 'three'
import { snowAmount } from './surfaces'
type THREE = typeof T

let leafT: T.CanvasTexture | null = null, needleT: T.CanvasTexture | null = null
/** Zweig mit vielen Blättern bzw. Nadeln (Alpha), helle Graustufen – die Farbe kommt je Baum */
function spray(THREE: THREE, needle: boolean): T.CanvasTexture {
  const ex = needle ? needleT : leafT; if (ex) return ex
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!; let s = needle ? 5 : 9; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  if (needle) {
    for (let b = 0; b < 26; b++) { const y = 20 + b * 8.6, w = 16 + b * 4.2; for (const sg of [-1, 1]) for (let k = 0; k < 26; k++) { const u = k / 26, x = S / 2 + sg * u * w, yy = y + u * 22, v = 110 + R() * 130; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + sg * (3 + R() * 7), yy + 7 + R() * 9); g.stroke() } }
  } else for (let i = 0; i < 330; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * S * 0.43, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, v = 105 + R() * 140
    g.save(); g.translate(x, y); g.rotate(R() * 6.28); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 5 + R() * 5, 3 + R() * 3, 0, 0, 7); g.fill(); g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (needle) needleT = t; else leafT = t
  return t
}
/** Laub-/Nadelmaterial: Blattkarten mit Alphatest, weiche Beleuchtung über nach außen zeigende Normalen */
export function leafMaterial(THREE: THREE, needle: boolean): T.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: spray(THREE, needle), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.5 })
  m.userData.shared = true
  m.onBeforeCompile = (sh) => {
    sh.uniforms.sfSnow = snowAmount
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float sfSnow;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.96) * (0.6 + 0.4 * diffuseColor.g), sfSnow * 0.65);')
      // Rückseiten nicht umdrehen: die Krone soll wie ein Körper beleuchtet werden
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n nonPerturbedNormal = normal;\n#endif')
  }
  return m
}
/** Laubkrone (Mitte im Ursprung, Radius ~1): gekreuzte Blattkarten auf mehreren Kugeln verteilt */
export function crownGeometry(THREE: THREE, cards = 26, seed = 3): T.BufferGeometry {
  let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const o = new THREE.Object3D(), v = new THREE.Vector3()
  for (let i = 0; i < cards; i++) {
    const y = 1 - (2 * (i + 0.5)) / cards, a = i * 2.39996, r = Math.sqrt(1 - y * y), k = 0.62 + R() * 0.12
    o.position.set(Math.cos(a) * r * k, y * k * 0.85, Math.sin(a) * r * k); o.rotation.set(R() * 3, R() * 6.28, R() * 3); const sz = 0.62 + R() * 0.28; o.scale.setScalar(sz); o.updateMatrix()
    const b = pos.length / 3
    for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(px * 0.75, py * 0.75, 0).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z); v.normalize(); nor.push(v.x, v.y * 0.9 + 0.25, v.z); uv.push((px + 1) / 2, (py + 1) / 2) }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  return pack(THREE, pos, nor, uv, idx)
}
/** Nadelbaum-Krone: Fuß im Ursprung, Höhe 1, Radius ~0,32 */
export function coniferGeometry(THREE: THREE): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const tiers = 6
  for (let t = 0; t < tiers; t++) for (let k = 0; k < 5; k++) {
    const y1 = 0.2 + (t + 1.3) / (tiers + 0.3) * 0.8, y0 = y1 - 0.34, rad = 0.36 * (1 - t / (tiers + 0.6)), a = (k / 5) * 6.283 + t * 0.7, c = Math.cos(a), sn = Math.sin(a), w = rad * 0.85, b = pos.length / 3
    const P: Array<[number, number, number, number, number]> = [[c * rad - sn * w, y0, sn * rad + c * w, 0, 0], [c * rad + sn * w, y0, sn * rad - c * w, 1, 0], [sn * w * 0.15, y1, -c * w * 0.15, 1, 1], [-sn * w * 0.15, y1, c * w * 0.15, 0, 1]]
    for (const [x, y, z, u, v] of P) { pos.push(x, y, z); nor.push(c * 0.8 + x, 0.5, sn * 0.8 + z); uv.push(u, v) }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  return pack(THREE, pos, nor, uv, idx)
}
function pack(THREE: THREE, pos: number[], nor: number[], uv: number[], idx: number[]): T.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.normalizeNormals(); return g
}
