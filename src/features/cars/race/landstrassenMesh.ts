import type * as T from 'three'
import { AUSSICHT, LANDSTRASSEN, LS_W, landWege, naheStrassen } from './landstrassen'
import { hillH } from './mountains'
import { withSurface } from './gfx/surfaces'

type THREE = typeof T
/** Alles neben der Fahrbahn der Landstraßen: Leitpfosten, Kurventafeln, Namensschilder, Parkbuchten mit Bank. Reines Aussehen, nichts davon ist fest. */
export function buildLandstrassen(THREE: THREE, scene: T.Scene): void {
  const W = landWege(), o = new THREE.Object3D(), std = (c: number, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  const lage = (w: Array<[number, number]>, i: number) => { const a = w[Math.max(0, i - 1)], b = w[Math.min(w.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: w[i][0], z: w[i][1], dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l } }
  /** nichts auf eine andere Straße, in die Stadt oder auf die Rennstrecke stellen */
  const frei = (x: number, z: number): boolean => Math.max(Math.abs(x), Math.abs(z)) > 830 && naheStrassen(x, z).every((q) => q.d > LS_W + 0.4)
  const viele = (g: T.BufferGeometry, m: T.Material, l: T.Matrix4[], schatten = false) => {
    // in Kacheln, damit nur Nahes gezeichnet wird
    const k = new Map<string, T.Matrix4[]>(); for (const q of l) { const e = `${Math.floor(q.elements[12] / 420)},${Math.floor(q.elements[14] / 420)}`, z = k.get(e); if (z) z.push(q); else k.set(e, [q]) }
    for (const [e, z] of k) { const im = new THREE.InstancedMesh(g, m, z.length); z.forEach((q, i) => im.setMatrixAt(i, q)); im.computeBoundingSphere(); im.castShadow = schatten; im.receiveShadow = true; const [a, b] = e.split(',').map((q) => (Number(q) + 0.5) * 420); im.userData.lod = [0, 480, a, b]; scene.add(im) }
  }
  const setz = (l: T.Matrix4[], x: number, y: number, z: number, h: number) => { o.position.set(x, y, z); o.rotation.set(0, h, 0); o.scale.setScalar(1); o.updateMatrix(); l.push(o.matrix.clone()) }
  const pf: T.Matrix4[] = [], ka: T.Matrix4[] = []
  for (const w of W) {
    for (let i = 3; i < w.length - 3; i += 4) for (const s of [-1, 1]) { const q = lage(w, i), x = q.x - q.dz * s * 8.6, z = q.z + q.dx * s * 8.6; if (frei(x, z)) setz(pf, x, hillH(x, z), z, Math.atan2(q.dx, q.dz)) }
    // enge Kurven: rot-weiße Tafeln außen
    for (let i = 6; i < w.length - 6; i += 3) { const a = lage(w, i - 4), b = lage(w, i + 4), k = a.dx * b.dz - a.dz * b.dx; if (Math.abs(k) < 0.72) continue; const q = lage(w, i), s = k > 0 ? -1 : 1, x = q.x - q.dz * s * 10, z = q.z + q.dx * s * 10; if (frei(x, z)) setz(ka, x, hillH(x, z), z, Math.atan2(q.dz * s, -q.dx * s)) }
  }
  const weiss = std(0xe9ebec, 0.6), schwarz = std(0x17191c, 0.7), holz = std(0x6b4a2e, 0.9), stahl = std(0x9aa0a6, 0.4, 0.7)
  const refl = new THREE.MeshStandardMaterial({ color: 0xffb545, emissive: 0xff9a20, emissiveIntensity: 0.6, roughness: 0.4 })
  viele(new THREE.BoxGeometry(0.12, 1.05, 0.1).translate(0, 0.5, 0), weiss, pf); viele(new THREE.BoxGeometry(0.125, 0.2, 0.105).translate(0, 0.82, 0), schwarz, pf); viele(new THREE.BoxGeometry(0.06, 0.12, 0.115).translate(0, 0.82, 0), refl, pf)
  const bild = (b: number, h: number, mal: (g: CanvasRenderingContext2D) => void): T.MeshStandardMaterial => { const c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d'); if (g) mal(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 }) }
  viele(new THREE.BoxGeometry(1.5, 0.5, 0.05).translate(0, 1.1, 0), bild(192, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 192, 64); g.fillStyle = '#c4161c'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(8 + i * 64, 0); g.lineTo(34 + i * 64, 0); g.lineTo(58 + i * 64, 32); g.lineTo(34 + i * 64, 64); g.lineTo(8 + i * 64, 64); g.lineTo(32 + i * 64, 32); g.fill() } }), ka); viele(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8).translate(0, 0.55, 0), stahl, ka)
  // Namensschild am Anfang und Ende
  W.forEach((w, r) => { const m = bild(512, 128, (g) => { g.fillStyle = '#f4c21a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#17191c'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#17191c'; g.font = '900 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(LANDSTRASSEN[r].name, 256, 68, 470) })
    for (const e of [0, 1]) for (let k = 3; k < 14; k++) { const i = e ? w.length - 1 - k : k, q = lage(w, i), s = e ? 1 : -1, x = q.x - q.dz * s * 11, z = q.z + q.dx * s * 11; if (!frei(x, z)) continue; const y = hillH(x, z), g = new THREE.Group(), t = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 0.06), [stahl, stahl, stahl, stahl, m, m]); t.position.y = 2.2; g.add(t); for (const a of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 8), stahl); p.position.set(a, 1.3, -0.06); g.add(p) } g.position.set(x, y, z); g.rotation.y = Math.atan2(q.dx, q.dz) + (e ? 0 : Math.PI); g.userData.fern = [x, z, 420]; scene.add(g); break } })
  // Parkbuchten: Kies, Bank, Geländer, Tafel
  const kies = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x8d8472, roughness: 1, side: THREE.DoubleSide }), 'concrete', { bump: 0.02, macro: 0.6 })
  for (const A of AUSSICHT) {
    const w = W[A.r], i = Math.round(w.length * A.t), pos: number[] = [], ix: number[] = [], n = 7, m = 6, q0 = lage(w, i); for (let a = 0; a <= n; a++) { const q = lage(w, i - 3 + Math.round((a / n) * 6)), br = 4 + 9 * Math.sin((a / n) * Math.PI); for (let b = 0; b <= m; b++) { const e = 6.6 + (b / m) * br, x = q.x - q.dz * A.s * e, z = q.z + q.dx * A.s * e; pos.push(x, hillH(x, z) + 0.09, z) } }
    for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const k = a * (m + 1) + b; ix.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) if (nn.getY(k) < 0) nn.setXYZ(k, -nn.getX(k), -nn.getY(k), -nn.getZ(k)); const p = new THREE.Mesh(g, kies); p.receiveShadow = true; p.userData.noCast = true; scene.add(p)
    const ort = (e: number, l: number) => { const x = q0.x - q0.dz * A.s * e + q0.dx * l, z = q0.z + q0.dx * A.s * e + q0.dz * l; return { x, y: hillH(x, z), z } }, grp = new THREE.Group(), h = Math.atan2(-q0.dz * A.s, q0.dx * A.s), box = (mt: T.Material, b: number, hh: number, t: number, e: number, l: number, y: number, rx = 0) => { const c = ort(e, l), k = new THREE.Mesh(new THREE.BoxGeometry(b, hh, t), mt); k.position.set(c.x, c.y + y, c.z); k.rotation.order = 'YXZ'; k.rotation.set(rx, h, 0); k.castShadow = true; grp.add(k) }
    for (const l of [-3, 3]) { box(holz, 2, 0.07, 0.42, 17.4, l, 0.48); box(holz, 2, 0.4, 0.06, 17.12, l, 0.85, -0.15); for (const u of [-0.8, 0.8]) box(schwarz, 0.08, 0.48, 0.4, 17.4, l + u, 0.24) } for (let l = -8; l <= 8; l += 2) box(holz, 0.14, 1.1, 0.14, 19.6, l, 0.5); for (const y of [0.55, 1]) for (let l = -7; l <= 7; l += 2) box(holz, 2.02, 0.09, 0.07, 19.6, l, y)
    grp.userData.fern = [q0.x, q0.z, 380]; scene.add(grp)
  }
}
