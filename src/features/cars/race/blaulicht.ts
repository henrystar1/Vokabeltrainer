import type * as T from 'three'
type THREE = typeof T
/** Schein des Blaulichts: zwei umlaufende Lichtkegel auf der Straße und zwei Höfe am Dach. Ohne echte Lampen (die würden alle Materialien neu übersetzen). */
let stoff: { boden: T.MeshBasicMaterial; geo: T.PlaneGeometry; hof: T.Texture } | null = null
function stoffe(THREE: THREE) {
  if (stoff) return stoff
  const mal = (n: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  // zwei gegenüberliegende Keulen, nach außen auslaufend
  const kegel = mal(256, (g) => { g.translate(128, 128); for (const s of [0, Math.PI]) for (let i = 0; i < 14; i++) { const w = 0.62 * (1 - i / 14), r = g.createRadialGradient(0, 0, 14, 0, 0, 126); r.addColorStop(0, 'rgba(40,110,255,.11)'); r.addColorStop(0.45, 'rgba(24,80,255,.06)'); r.addColorStop(1, 'rgba(0,30,255,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 126, s - w, s + w); g.fill() } })
  const hof = mal(128, (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(215,232,255,1)'); r.addColorStop(0.16, 'rgba(70,140,255,.75)'); r.addColorStop(0.5, 'rgba(20,70,255,.2)'); r.addColorStop(1, 'rgba(0,20,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })
  return (stoff = { geo: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), hof, boden: new THREE.MeshBasicMaterial({ map: kegel, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }) })
}
interface Schein { g: T.Group; b: T.Mesh; h: T.Sprite[] }
/** Jedes Bild aufrufen: zeigt oder versteckt den Schein an einem Fahrzeug */
export function blauschein(THREE: THREE, m: T.Object3D, an: boolean, ms: number): void {
  let s = m.userData.blauschein as Schein | undefined; if (!an) { if (s) s.g.visible = false; return }
  if (!s) {
    const F = stoffe(THREE), sir = m.userData.siren as { red: T.Object3D; blue: T.Object3D } | undefined; m.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), g = new THREE.Group(), b = new THREE.Mesh(F.geo, F.boden)
    const ort = (o: T.Object3D | undefined, x: number) => { if (!o) return new THREE.Vector3(x, 1.6, 0); const v = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).applyMatrix4(inv); return Number.isFinite(v.x) ? v : new THREE.Vector3(x, 1.6, 0) }
    b.scale.setScalar(19); b.position.y = 0.06; b.renderOrder = 3; b.userData.noDent = b.userData.einzeln = true; b.raycast = () => undefined; b.castShadow = b.receiveShadow = false
    const h = [ort(sir?.red, 0.4), ort(sir?.blue, -0.4)].map((p) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: F.hof, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); q.position.copy(p); q.position.y += 0.05; q.raycast = () => undefined; return q })
    g.add(b, ...h); g.userData.blau = true; m.add(g); m.userData.blauschein = s = { g, b, h }
  }
  s.g.visible = true; s.b.rotation.y = ms / 190
  s.h.forEach((q, i) => { const t = (ms / 520 + i * 0.5) % 1, k = t < 0.16 || (t > 0.24 && t < 0.4) ? 1 : 0.12; q.scale.setScalar(0.5 + 1.5 * k); (q.material as T.SpriteMaterial).opacity = 0.25 + 0.75 * k })
}
