import type * as T from 'three'
import { setShadow, Batch } from './gfx/meshKit'
import type { FixKind } from './shopPlan'
import { makeMarker } from '../../arena/arenaMesh'

/** Paintball- und Lasertag-Halle in der Stadt: Einrichtung (Luftkissen, Neonwände, Leihgeräte) und Schmuck der Fassade */
interface Mats { M: (c: number, r?: number, m?: number, em?: number) => T.Material; dark: T.Material; chrome: T.Material; lamp: T.Material; sign: (t: string, w: number, h: number, bg: string, fg: string) => T.Material }
const PB = [0xff7a10, 0x1f7bff, 0xf0c419], LT = [0xff2fb4, 0x18e8d8, 0x8a5cff], glowM = new Map<number, T.Material>()
const glow = (THREE: typeof T, c: number): T.Material => { let m = glowM.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c }); m.userData.shared = true; glowM.set(c, m) } return m }
export function drawHallFix(THREE: typeof T, b: Batch, k: FixKind, [w, d, h]: readonly [number, number, number], n: number, m: Mats): void {
  const v = m.M(PB[n % 3], 0.32, 0, 0.3), g = glow(THREE, LT[n % 3]), seam = m.M(0xf3f4f5, 0.5)
  if (k === 'bunker') {
    if (n % 3 === 0) { b.geo(new THREE.CapsuleGeometry(d / 2, w - d, 8, 24), v, 0, h / 2, 0, 0, 0, Math.PI / 2, [h / d, 1, 1]); for (const x of [-0.8, 0, 0.8]) b.geo(new THREE.TorusGeometry(d / 2 + 0.01, 0.025, 6, 26), seam, x, h / 2, 0, Math.PI / 2, 0, 0, [1, h / d, 1]) }
    else if (n % 3 === 1) for (const x of [-0.75, 0.75]) { b.geo(new THREE.CylinderGeometry(0.72, 0.74, h, 26), v, x, h / 2, 0); for (const y of [0.35, 1, 1.65]) b.geo(new THREE.TorusGeometry(0.735, 0.022, 6, 26), seam, x, y, 0, 0, Math.PI / 2) }
    else { b.geo(new THREE.CylinderGeometry(0.25, 0.8, h, 26), v, -0.6, h / 2, 0); b.geo(new THREE.CylinderGeometry(0.2, 0.62, h * 0.72, 26), m.M(PB[0], 0.32, 0, 0.3), 0.8, h * 0.36, 0.05); b.geo(new THREE.TorusGeometry(0.53, 0.022, 6, 26), seam, -0.6, h / 2, 0, 0, Math.PI / 2) }
  } else if (k === 'neonwall') {
    b.box(m.M(0x0c0b18, 0.5, 0.4, 0.1), w, h, d, 0, h / 2, 0); for (const z of [-1, 1]) { for (const y of [0.06, h - 0.02]) b.box(g, w + 0.04, 0.05, 0.05, 0, y, z * (d / 2)); for (const x of [-1, 1]) b.box(g, 0.05, h, 0.05, x * (w / 2), h / 2, z * (d / 2)); for (let i = 0; i < 3; i++) { b.box(m.M(0x17142c, 0.4, 0.5, 0.2), 1.7, h - 0.7, 0.04, -2 + i * 2, h / 2, z * (d / 2 + 0.02)); b.box(g, 0.9, 0.04, 0.03, -2 + i * 2, h * 0.7, z * (d / 2 + 0.05), 0, 0, i % 2 ? 0.5 : -0.5) } }
  } else if (k === 'markerwall') {
    const mode = n ? 'lasertag' : 'paintball', c = n ? LT[0] : PB[0]; b.box(m.M(n ? 0x17142c : 0x2b313c, 0.7, 0.1, 0.35), w, h, 0.14, 0, h / 2, d / 2 - 0.08); b.box(m.lamp, w - 0.4, 0.05, 0.14, 0, h - 0.06, 0); b.box(glow(THREE, c), w, 0.05, 0.05, 0, 0.12, d / 2 - 0.18)
    const ms = [0, 1].map((t) => makeMarker(THREE, mode, t as 0 | 1)); for (const q of ms) q.updateMatrixWorld(true)
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) for (const o of ms[(r + i) % 2].children as T.Mesh[]) { const x = -w / 2 + 0.65 + i * 0.94, y = 0.6 + r * 0.62; b.geo(o.geometry, o.material as T.Material, x - 0.1, y, d / 2 - 0.27, Math.PI / 2, 0, 0, [1.35, 1.35, 1.35]) }
  } else if (k === 'barrier') {
    if (n) { b.box(m.dark, w, h, 0.16, 0, h / 2, 0); b.box(glow(THREE, LT[1]), w, 0.05, 0.18, 0, h, 0); b.box(glow(THREE, LT[0]), w, 0.05, 0.18, 0, 0.12, 0) } else for (let i = 0; i < 4; i++) { b.box(m.M(PB[i % 2], 0.5, 0, 0.25), w / 4 - 0.05, h - 0.12, d, -w / 2 + (i + 0.5) * (w / 4), (h - 0.12) / 2, 0); b.box(seam, w / 4 - 0.05, 0.1, d + 0.02, -w / 2 + (i + 0.5) * (w / 4), h - 0.06, 0) }
  } else if (k === 'arch') {
    const s = m.sign(n ? 'LASERTAG' : 'PAINTBALL', 6.6, 1.2, n ? '#140a2a' : '#c2410c', '#ffffff'); for (const x of [-1, 1]) { if (n) { b.box(m.dark, 0.6, 4, 0.8, x * 3.1, 2, 0); for (const z of [-1, 1]) b.box(glow(THREE, x < 0 ? LT[0] : LT[1]), 0.12, 3.9, 0.06, x * 3.1, 2, z * 0.42) } else { b.geo(new THREE.CylinderGeometry(0.42, 0.46, 4, 24), m.M(x < 0 ? PB[0] : PB[1], 0.32, 0, 0.3), x * 3.05, 2, 0); for (const y of [0.8, 2, 3.2]) b.geo(new THREE.TorusGeometry(0.45, 0.025, 6, 26), seam, x * 3.05, y, 0, 0, Math.PI / 2) } }
    b.box(m.dark, w, 1.4, 0.5, 0, 4.6, 0); for (const z of [-1, 1]) b.geo(new THREE.PlaneGeometry(6.6, 1.2), s, 0, 4.6, z * 0.27, z < 0 ? Math.PI : 0)
  }
}
/** Farbkleckse als Bild: gleiche Form, viele Farben */
function splats(THREE: typeof T, seed: number, w: number, h: number): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); const g = c.getContext('2d'); let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647
  if (g) for (let i = 0; i < 13; i++) { const x = 60 + R() * 904, y = 40 + R() * (c.height - 80), r = 18 + R() * 46; g.fillStyle = ['#ff7a10', '#1f7bff', '#f0c419', '#38c95c', '#ff3f8f'][i % 5]; g.beginPath(); for (let k = 0; k <= 44; k++) { const a = (k / 44) * 6.283, q = r * (0.8 + Math.sin(a * 5 + i) * 0.16 + R() * 0.16); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.fill(); for (let k = 0; k < 14; k++) { const a = R() * 6.283, q = r * (1.15 + R() * 0.9); g.beginPath(); g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, 1.5 + R() * r * 0.14, 0, 7); g.fill() } for (let k = 0; k < 3; k++) { const dx = (R() - 0.5) * r; g.fillRect(x + dx, y + r * 0.4, 3 + R() * 5, r * (0.6 + R() * 1.4)) } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
/** Fassade: Farbkleckse links, Neonlinien rechts, große Kugeln auf dem Dach; innen Rasen und Leuchtraster */
export function hallDecor(THREE: typeof T, g: T.Group, inside: T.Group, W: number, D: number, H: number, FL: number, sign: Mats['sign']): void {
  const o = new THREE.Group(), b = new Batch(THREE), wallAt = (w: number, h: number, x: number, y: number, z: number, ry: number, seed: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: splats(THREE, seed, w, h), transparent: true, alphaTest: 0.4, roughness: 0.35 })); m.position.set(x, y, z); m.rotation.y = ry; o.add(m) }
  wallAt(D * 2 - 2, H - 1.5, -W - 0.03, H / 2 + 0.2, 0, -Math.PI / 2, 77); wallAt(W - 2, H - 1.5, W / 2, H / 2 + 0.2, D + 0.03, 0, 901)
  const na = glow(THREE, LT[0]), nb = glow(THREE, LT[1]), nv = glow(THREE, LT[2])
  for (let i = 0; i < 9; i++) { const z = -D + 3 + i * 5.5; b.box([na, nv, nb][i % 3], 0.07, H - 2.2, 0.14, W + 0.04, H / 2 + 0.2, z, 0, i % 2 ? 0.32 : -0.32) } b.box(nb, 0.08, 0.12, D * 2 - 1, W + 0.04, H - 0.75, 0); b.box(na, 0.08, 0.12, D * 2 - 1, W + 0.04, 0.9, 0)
  for (const [x, r, c, z] of [[-W + 5, 2.3, PB[0], -D + 5], [-W + 10.2, 1.7, PB[1], -D + 4.4], [-W + 7.6, 1.25, PB[2], -D + 8.6]] as const) b.geo(new THREE.SphereGeometry(r, 34, 24), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 1 }), x, H + r + 0.05, z)
  // rechts auf dem Dach: Zielscheibe aus Leuchtringen
  b.box(new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.6 }), 0.5, 3, 0.5, W - 7, H + 1.4, -D + 4); for (const [r, m] of [[2.4, na], [1.6, nv], [0.8, nb]] as const) b.geo(new THREE.TorusGeometry(r, 0.1, 10, 44), m, W - 7, H + 3.2, -D + 3.6); b.geo(new THREE.SphereGeometry(0.28, 16, 12), nb, W - 7, H + 3.2, -D + 3.6)
  // Schaufront: links Paintball mit Klecksen, rechts Lasertag mit Leuchtrahmen
  const bw = W - 11, bh = H - 5.7, by = 4.75 + bh / 2, z = -D - 0.05, plate = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.8 }), night = new THREE.MeshStandardMaterial({ color: 0x0c0a1c, roughness: 0.5, metalness: 0.4 })
  for (const [x, back, txt, bg, fg] of [[-W + 2 + bw / 2, plate, 'PAINTBALL', '', '#1b2333'], [W - 2 - bw / 2, night, 'LASERTAG', '#0c0a1c', '#ff63cb']] as const) {
    b.box(back, bw, bh, 0.16, x, by, z); const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.5), sign(txt, 13, 2.5, bg || '#f1ede4', fg)); m.position.set(x + (bg ? -1 : 1) * 3.2, by, z - 0.11); m.rotation.y = Math.PI; o.add(m)
    if (bg) { for (const y of [-1, 1]) b.box(na, bw, 0.12, 0.1, x, by + (y * bh) / 2, z - 0.1); for (const s of [-1, 1]) b.box(nb, 0.12, bh, 0.1, x + (s * bw) / 2, by, z - 0.1); for (let i = 0; i < 5; i++) b.box([nb, nv, na][i % 3], 0.09, bh * 0.8, 0.06, x + bw / 2 - 1.4 - i * 1.2, by, z - 0.12, 0, 0, 0.4) } else wallAt(8.6, bh, x - bw / 2 + 4.4, by, z - 0.13, Math.PI, 311)
  }
  b.build(o); setShadow(o); g.add(o)
  // innen: Kunstrasen links, Leuchtraster rechts, Trennwand
  const tex = (draw: (q: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const q = c.getContext('2d'); if (q) draw(q); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }
  const turf = tex((q) => { for (let i = 0; i < 2; i++) { q.fillStyle = i ? '#3f8a3c' : '#4a9a47'; q.fillRect(i * 256, 0, 256, 512) } for (let i = 0; i < 9000; i++) { q.fillStyle = i % 2 ? '#2f6f3088' : '#62b25e66'; q.fillRect((i * 73.7) % 512, (i * 131.3) % 512, 1.5, 5) } }), grid = tex((q) => { q.fillStyle = '#0a0818'; q.fillRect(0, 0, 512, 512); q.lineWidth = 5; for (let i = 0; i < 4; i++) { q.strokeStyle = i % 2 ? '#d02a96' : '#16b8ac'; q.strokeRect(i * 128, -10, 128, 532); q.strokeRect(-10, i * 128, 532, 128) } })
  turf.repeat.set(4, 3.4); grid.repeat.set(4, 3.4); const len = D + 3.4
  for (const [t, x, em] of [[turf, -W / 2, 0.22], [grid, W / 2, 0.8]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, len), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: em, roughness: em > 0.5 ? 0.3 : 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(x, FL + 0.012, D - 0.4 - len / 2); inside.add(m) }
  const n = new Batch(THREE), q = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: 0x0d0c1a, roughness: 0.6, metalness: 0.3, emissive: 0x0d0c1a, emissiveIntensity: 0.4 }); n.box(blk, 0.3, H - 0.6, len, 0, H / 2, D - 0.4 - len / 2); n.box(blk, W - 0.8, H - 0.8, 0.06, W / 2, H / 2, D - 0.45); n.box(blk, 0.06, H - 0.8, len, W - 0.45, H / 2, D - 0.4 - len / 2); n.box(blk, W - 0.6, 0.08, len, W / 2, H - 0.62, D - 0.4 - len / 2)
  for (let i = 0; i < 6; i++) { n.box([na, nv, nb][i % 3], 0.07, 4.6, 0.05, 4 + i * 5.6, 3.6, D - 0.5, 0, 0, i % 2 ? 0.45 : -0.45); n.box([nb, na, nv][i % 3], W - 1.6, 0.06, 0.1, W / 2, H - 0.7, i * 4.4) } n.build(q); inside.add(q)
}
