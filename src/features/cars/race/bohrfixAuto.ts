import type * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch } from './gfx/meshKit'
import { nurHupe } from './goldLicht'
import { auflage, section, taster, type CarShape } from './karosserie'
/** Beschriftung und Anbauten des Bohrfix-Kombis: Schriftzug auf Türen, Haube und Heck, Dachreling mit Werkzeugrohr, Lichthupe */
const tafeln = new Map<string, T.CanvasTexture>()
const schrift = (THREE: typeof T, t: string, w: number, h: number, px: number, unten = ''): T.CanvasTexture => {
  let c = tafeln.get(t + unten); if (c) return c; const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d')
  if (x) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = `italic 900 ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`; x.fillText(t, w / 2, unten ? h * 0.36 : h * 0.54); if (unten) { x.font = `700 ${Math.round(px * 0.36)}px "Helvetica Neue", Arial, sans-serif`; x.fillText(unten, w / 2, h * 0.8) } }
  c = new THREE.CanvasTexture(k); c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = 4; tafeln.set(t + unten, c); return c
}
export function bauBohrfix(THREE: typeof T, g: T.Object3D, s: CarShape, rumpf: T.BufferGeometry): void {
  const b = new Batch(THREE), K = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.45, metalness: 0.3 }), A = new THREE.MeshStandardMaterial({ color: 0xaeb4ba, roughness: 0.3, metalness: 0.85 }), dach = s.belt + s.cabH, h = s.len / 2, z0 = s.cabZ - s.cabLen / 2 + s.rakeR + 0.15, z1 = s.cabZ + s.cabLen / 2 - s.rakeF - 0.1, l = z1 - z0, zm = (z0 + z1) / 2, x = s.wid * 0.325
  for (const q of [-1, 1]) { b.geo(new RoundedBoxGeometry(0.03, 0.03, l, 2, 0.012), A, q * x, dach + 0.07, zm); for (const z of [z0 + 0.04, zm, z1 - 0.04]) b.box(A, 0.025, 0.08, 0.06, q * x, dach + 0.03, z) }
  for (const z of [z0 + l * 0.22, z1 - l * 0.22]) b.geo(new RoundedBoxGeometry(x * 2, 0.025, 0.05, 2, 0.01), K, 0, dach + 0.09, z)
  b.cyl(A, 0.085, 0.085, l * 0.96, -0.3, dach + 0.19, zm, 24, Math.PI / 2); for (const z of [z0 + 0.02, z1 - 0.02]) b.cyl(K, 0.092, 0.092, 0.05, -0.3, dach + 0.19, z, 24, Math.PI / 2) // Rohr für lange Bohrer
  b.geo(new RoundedBoxGeometry(0.46, 0.17, 0.62, 3, 0.03), K, 0.24, dach + 0.19, zm - 0.1); b.geo(new RoundedBoxGeometry(0.47, 0.03, 0.63, 2, 0.012), A, 0.24, dach + 0.2, zm - 0.1)
  b.cyl(K, 0.006, 0.009, 0.3, 0, dach + 0.14, z0 + 0.02, 6, -0.5); b.build(g)
  if (typeof document === 'undefined') return
  const mat = (t: T.Texture) => new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.35, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }), leg = (geo: T.BufferGeometry, m: T.Material) => { const o = new THREE.Mesh(geo, m); g.add(o) }
  const gross = mat(schrift(THREE, 'BOHRFIX', 512, 160, 112, 'Löcher, wo du sie brauchst')), klein = mat(schrift(THREE, 'BOHRFIX', 512, 160, 118)), seit = taster(rumpf, 'links'), q = section(s, -0.3), y0 = q.bot + (q.top - q.bot) * 0.16, y1 = q.bot + (q.top - q.bot) * 0.74, zs = -0.02
  // links (+x): vorn ist rechts im Bild, deshalb läuft u gegen z; rechts gespiegelt
  const links = auflage(THREE, seit, 16, 3, (u, v) => [zs - 0.68 + 1.36 * (1 - u), y0 + (y1 - y0) * v], 0.007), rechts = auflage(THREE, seit, 16, 3, (u, v) => [zs - 0.68 + 1.36 * u, y0 + (y1 - y0) * v], 0.007)
  { const p = rechts.attributes.position, n = rechts.attributes.normal, ix = rechts.index!; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)) } for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a) } } leg(links, gross); leg(rechts, gross)
  leg(auflage(THREE, taster(rumpf, 'oben'), 12, 4, (u, v) => [(u - 0.5) * 0.96, h * 0.6 + 0.17 - 0.34 * v], 0.006), klein)
  const B = section(s, -h * 0.95), yh = B.bot + (B.top - B.bot) * 0.9; leg(auflage(THREE, taster(rumpf, 'hinten'), 10, 2, (u, v) => [(0.5 - u) * 0.44, yh - 0.05 + 0.13 * v], 0.008), klein)
  nurHupe(THREE, g, s.len, s.wid, 0.66)
}
