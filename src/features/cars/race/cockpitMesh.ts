import type * as T from 'three'
import { buildCabin, type Cabin } from './cabinBuild'
import { cabinOf, type Place } from './cabinSpec'
import { Batch } from './gfx/meshKit'

type THREE = typeof T
/** Ich-Ansicht im Fahrzeug: echter Innenraum um den Kopf herum, für jede Art ein eigener (cabinSpec.ts = Maße, cabinBuild.ts = Bau). Er hängt fest am Auto: Dreht man den Kopf, bleiben Lenkrad, Holme und Haube stehen.
 *  Auge des Fahrers im Ursprung, vorne −z, rechts +x. */
export interface Cockpit { root: T.Group; set: (kind: string, color: string, bike: boolean, sleeve: string) => void; tick: (cam: T.PerspectiveCamera, base: T.Quaternion, steer: number, kmh: number, /** mein Platz und ob ich lenke */ at: Place, driver: boolean, /** Hecktüren 0–1 */ doors?: number) => void; hide: () => void }
const LIFTED = 1 + 2 ** -20
export function makeCockpit(THREE: THREE, scene: T.Scene): Cockpit {
  const root = new THREE.Group(), bikeG = new THREE.Group(); root.add(bikeG); root.visible = false; root.name = 'Cockpit'; root.userData.noCast = true; scene.add(root)
  const S = (c: number, r = 0.8, m = 0, e = 0.22) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e })
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xc81e1e, roughness: 0.3, metalness: 0.2, clearcoat: 1, side: THREE.DoubleSide }), dash = S(0x23272e, 0.85), soft = S(0x15181d, 0.95), trim = S(0x8f98a3, 0.3, 0.8, 0.1), sleeve = S(0xdc2626, 0.9), skin = S(0xd9a07d, 0.6), mirror = S(0x7f99ab, 0.08, 0.9, 0.35)
  const cabins = new Map<string, Cabin>(); let cab: Cabin | null = null
  // Tacho am Lenker
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.userData.live = true; tex.colorSpace = THREE.SRGBColorSpace; const face = () => new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); let shown = -1
  const paintDial = (v: number) => { if (v === shown || !cx) return; shown = v; cx.fillStyle = '#05080d'; cx.fillRect(0, 0, 256, 128); cx.lineWidth = 9; cx.strokeStyle = '#1e2a38'; cx.beginPath(); cx.arc(128, 112, 92, Math.PI, 0); cx.stroke(); cx.strokeStyle = v > 160 ? '#ff5b4a' : '#4cc9ff'; cx.beginPath(); cx.arc(128, 112, 92, Math.PI, Math.PI * (1 + Math.min(1, v / 300))); cx.stroke(); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '900 56px Arial'; cx.fillText(String(v), 128, 98); cx.fillStyle = '#8fb3cc'; cx.font = 'bold 18px Arial'; cx.fillText('km/h', 128, 121); tex.needsUpdate = true }
  // Motorrad/Rad: Lenker, Tank, Scheibe
  const k = new Batch(THREE), bar2 = new THREE.Group(); bar2.position.set(0, -0.5, -0.62); bikeG.add(bar2)
  const h = new Batch(THREE); h.cyl(trim, 0.014, 0.014, 0.62, 0, 0, 0, 12, 0, Math.PI / 2); for (const s of [-1, 1]) { h.cyl(soft, 0.021, 0.021, 0.14, s * 0.32, 0, 0, 14, 0, Math.PI / 2); h.geo(new THREE.SphereGeometry(1, 16, 12), skin, s * 0.32, 0.012, 0.014, 0, 0, 0, [0.05, 0.035, 0.036]); h.geo(new THREE.CylinderGeometry(0.036, 0.05, 0.34, 16), sleeve, s * 0.36, -0.09, 0.14, 0, 1.05, s * 0.2); h.cyl(trim, 0.006, 0.006, 0.17, s * 0.24, 0.08, -0.02, 8, 0, -s * 0.5); h.box(soft, 0.12, 0.07, 0.02, s * 0.29, 0.17, -0.02); h.box(mirror, 0.105, 0.055, 0.006, s * 0.29, 0.17, -0.008) } h.cyl(dash, 0.03, 0.035, 0.12, 0, -0.05, -0.02, 14); h.build(bar2); const d2 = face(); d2.scale.setScalar(0.62); d2.position.set(0, 0.06, -0.03); d2.rotation.x = -0.5; bar2.add(d2)
  k.geo(new THREE.CapsuleGeometry(0.14, 0.3, 8, 18), paint, 0, -0.78, -0.42, 0, Math.PI / 2 - 0.15, 0, [1.05, 1, 0.8]); k.build(bikeG)
  bikeG.traverse((o) => { o.frustumCulled = false; o.castShadow = false })
  const inv = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), off = new THREE.Vector3(); let last = ''
  return {
    root, hide: () => { root.visible = false },
    set(kind, color, bike, sl) {
      const key = `${kind}|${color}|${bike}|${sl}`; if (key === last) return; last = key; paint.color.set(color); sleeve.color.set(sl); sleeve.emissive.set(sl); bikeG.visible = bike
      // Innenräume entstehen erst beim ersten Einsteigen; die letzten acht bleiben fertig liegen
      let c = bike ? null : cabins.get(kind) ?? null; if (!bike && !c) { c = buildCabin(THREE, kind, cabinOf(kind), { paint, sleeve, skin }); root.add(c.group); if (cabins.size >= 8) { const [k0, o] = [...cabins][0]; root.remove(o.group); o.group.traverse((m) => (m as T.Mesh).geometry?.dispose()); cabins.delete(k0) } }
      if (c) { cabins.delete(kind); cabins.set(kind, c) } for (const o of cabins.values()) o.group.visible = o === c; cab = c
    },
    /** `base` = Blickrichtung ohne Kopfdrehung. Direkt vor dem Zeichnen aufrufen, wenn die Kamera endgültig steht. */
    tick(cam, base, steer, kmh, at, driver, doors = 0) {
      root.visible = true
      if (cab) { cab.own.visible = !driver; cab.hands.visible = driver; cab.doors(doors); cab.dial(kmh); if (cab.stick) { cab.turn.rotation.z = cab.hands.rotation.z = steer * 0.3 } else { cab.turn.rotation.z = steer * 1.6; cab.hands.rotation.z = Math.max(-0.6, Math.min(0.6, cab.turn.rotation.z)) } } // die Hände greifen nach, statt sich mitzudrehen
      else { bar2.rotation.y = -steer * 0.4; paintDial(kmh) }
      // Lage = Kamera, aber mit herausgerechneter Kopfdrehung und dem eigenen Sitzplatz
      q.copy(cam.quaternion).invert().multiply(base); off.set(driver ? 0 : -at.x, driver ? 0 : -(at.y + 0.66), driver ? 0 : -at.z + 0.06).applyQuaternion(q); inv.compose(off, q, one); root.matrixWorld.multiplyMatrices(cam.matrixWorld, inv); root.matrixWorld.elements[15] = LIFTED
      for (const c of root.children) if (c.visible) c.updateMatrixWorld(true)
    },
  }
}
