import type * as T from 'three'
/** Licht auf dem Boden (Unterbodenlicht, Schein): Die Tiefe wird ein Stück zur Kamera gerückt. So verschwindet es nicht unter Fahrbahnen, Pflaster oder Hallenböden, die ein paar Zentimeter höher liegen. */
export function aufBoden<M extends T.Material>(m: M, naeher = 0.9): M {
  m.polygonOffset = false; m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 nv = mvPosition; float nl = max(length(nv.xyz), 0.001); nv.xyz *= 1.0 - min(${naeher.toFixed(2)}, nl * 0.3) / nl; vec4 np = projectionMatrix * nv; gl_Position.z = np.z / np.w * gl_Position.w; }`) }
  m.customProgramCacheKey = () => `boden${naeher}`; return m
}
/** Nur das goldene 200er: durchgehendes Rücklicht mit rotem Schein, das hell pulst, und eine Lichthupe. */
export const hatHupe = (kind: string): boolean => kind === 'zweigold'
interface Gold { rot: T.MeshBasicMaterial; hof: T.MeshBasicMaterial; boden: T.MeshBasicMaterial; lauf: T.Mesh[]; vorn: T.Group; vM: T.MeshBasicMaterial[]; kraft: number }
let rund: T.CanvasTexture | null = null, kegel: T.CanvasTexture | null = null
const male = (THREE: typeof T, w: number, h: number, f: (x: CanvasRenderingContext2D) => void): T.CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (x) f(x); return new THREE.CanvasTexture(c) }
export function bauGold(THREE: typeof T, g: T.Object3D, L: number, W: number): void {
  if (typeof document === 'undefined') return
  rund ??= male(THREE, 128, 128, (x) => { const q = x.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.22, 'rgba(255,255,255,.55)'); q.addColorStop(0.55, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128) })
  kegel ??= male(THREE, 128, 256, (x) => { for (let y = 0; y < 256; y++) { const t = y / 255, b = 10 + t * 54, a = Math.pow(1 - t, 1.4) * Math.min(1, t * 14); const q = x.createLinearGradient(64 - b, 0, 64 + b, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(64 - b, y, 2 * b, 1) } })
  const add = (c: number, map: T.Texture | null, o = 1) => new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide })
  const setz = (p: T.Object3D, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, ro = 3) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = ro; o.userData.noCast = true; p.add(o); return o }
  const heck = new THREE.Group(), vorn = new THREE.Group(), rot = new THREE.MeshBasicMaterial({ color: 0xff1a10, toneMapped: false }), hof = add(0xff2010, rund, 0.9), boden = aufBoden(add(0xff1808, rund, 0.75)); heck.name = 'Gold-Rücklicht'
  // Leuchtband über die ganze Breite, zwei Haken nach unten, Band am Flügel
  setz(heck, new THREE.BoxGeometry(W * 0.93, 0.055, 0.03), rot, 0, 0.745, -L / 2 - 0.03); setz(heck, new THREE.BoxGeometry(W * 0.86, 0.022, 0.02), rot, 0, 1.205, -L / 2 - 0.045); for (const s of [-1, 1]) { setz(heck, new THREE.BoxGeometry(0.05, 0.24, 0.03), rot, s * W * 0.44, 0.62, -L / 2 - 0.03); setz(heck, new THREE.BoxGeometry(0.3, 0.05, 0.03), rot, s * W * 0.37, 0.52, -L / 2 - 0.03); setz(heck, new THREE.PlaneGeometry(1.7, 1.5), hof, s * W * 0.36, 0.66, -L / 2 - 0.09) }
  setz(heck, new THREE.PlaneGeometry(W * 2.1, 0.9), hof, 0, 0.75, -L / 2 - 0.1); setz(heck, new THREE.PlaneGeometry(W * 2.3, 4.6).rotateX(-Math.PI / 2), boden, 0, 0.09, -L / 2 - 1.1, 2)
  const hell = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), lauf = [-1, 1].map((s) => setz(heck, new THREE.BoxGeometry(0.2, 0.06, 0.035), hell, s * 0.2, 0.745, -L / 2 - 0.036, 4))
  // Lichthupe: Blendflecken, Kegel in der Luft und Licht auf der Straße
  const vM = [add(0xfff6df, rund, 1), add(0xffe9b8, kegel, 0.5), aufBoden(add(0xffedc4, kegel, 0.95))]
  for (const s of [-1, 1]) { const x = s * W * 0.34; for (const r of [0, 0.7]) { const m = setz(vorn, new THREE.PlaneGeometry(2.6 - r, 2.6 - r), vM[0], x, 0.6, L / 2 + 0.1 + r * 0.1); m.rotation.z = r } for (const q of [0, 1]) { const m = setz(vorn, new THREE.PlaneGeometry(3.4, 17).translate(0, -8.5, 0).rotateX(-Math.PI / 2).scale(1, 1, 1).rotateZ(q * Math.PI / 2), vM[1], x, 0.62, L / 2); m.rotation.x = 0.01 } setz(vorn, new THREE.PlaneGeometry(6, 30).translate(0, -15, 0).rotateX(-Math.PI / 2), vM[2], x, 0.1, L / 2, 2) }
  vorn.visible = false; g.add(heck, vorn); g.userData.goldL = { rot, hof, boden, lauf, vorn, vM, kraft: 0 } satisfies Gold
}
/** `an` = Lichthupe gedrückt, `nacht` 0 … 1 */
export function tickGold(g: T.Object3D, an: boolean, brems: boolean, now: number, nacht = 0): void {
  const q = g.userData.goldL as Gold | undefined; if (!q) return
  const puls = 0.5 + 0.5 * Math.sin(now / 340), t = (now / 900) % 1, w = 0.86 * (g.userData.wid as number ?? 2) * 0.5; q.hof.opacity = brems ? 1.25 : 0.62 + puls * 0.4; q.boden.opacity = (brems ? 1.1 : 0.5 + puls * 0.35) * (0.65 + nacht * 0.35); q.rot.color.setRGB(1, brems ? 0.3 : 0.05 + puls * 0.12, brems ? 0.2 : 0.03)
  q.lauf.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.1 + t * (w - 0.1)); m.visible = !brems })
  // Doppelblitz beim Antippen, dann dauerhaft
  const soll = an ? (now % 260 < 190 ? 1 : 0.35) : 0; q.kraft += (soll - q.kraft) * (soll > q.kraft ? 0.7 : 0.3); q.vorn.visible = q.kraft > 0.03; q.vM[0].opacity = q.kraft; q.vM[1].opacity = q.kraft * (0.22 + nacht * 0.3); q.vM[2].opacity = q.kraft * (0.5 + nacht * 0.5)
}
