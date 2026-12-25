import type * as T from 'three'
import { Batch } from './gfx/meshKit'

type THREE = typeof T
/** Ich-Ansicht im Auto: echter Innenraum um den Kopf herum. Er hängt fest am Auto – dreht man den Kopf, bleiben Lenkrad, Fensterholme und Motorhaube stehen, so sieht man immer, wohin man fährt.
 *  Kopf im Ursprung, vorne −z, rechts +x (Fahrer sitzt links). Nichts liegt näher als 0,36 m (Nahgrenze der Kamera 0,3). */
export interface Cockpit { root: T.Group; set: (color: string, bike: boolean, sleeve: string) => void; tick: (cam: T.PerspectiveCamera, base: T.Quaternion, steer: number, kmh: number, /** Augenpunkt: wo ich sitze (0 = Fahrer) */ eye?: { x: number; z: number }) => void; hide: () => void }
const LIFTED = 1 + 2 ** -20
export function makeCockpit(THREE: THREE, scene: T.Scene): Cockpit {
  const root = new THREE.Group(), carG = new THREE.Group(), bikeG = new THREE.Group(); root.add(carG, bikeG); root.visible = false; root.name = 'Cockpit'; scene.add(root)
  const S = (c: number, r = 0.8, m = 0, e = 0.22) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e })
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xc81e1e, roughness: 0.3, metalness: 0.2, clearcoat: 1 }), dash = S(0x23272e, 0.85), soft = S(0x15181d, 0.95), trim = S(0x8f98a3, 0.3, 0.8, 0.1), seat = S(0x2c3038, 0.95), roof = S(0x9a9c9e, 0.98, 0, 0.12), led = new THREE.MeshBasicMaterial({ color: 0x4cc9ff }), sleeve = S(0xdc2626, 0.9), skin = S(0xd9a07d, 0.6), mirror = S(0x7f99ab, 0.08, 0.9, 0.35)
  const b = new Batch(THREE), CX = 0.38, box = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => b.box(m, w, h, d, x, y, z, ry, rx, rz)
  /** Balken zwischen zwei Punkten */
  const bar = (m: T.Material, a: [number, number, number], c: [number, number, number], w: number, h: number) => { const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), 'YXZ'); b.box(m, w, h, l, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, e.y, e.x, e.z) }
  // Motorhaube mit Sicken und Kotflügeln
  box(paint, 1.5, 0.1, 1.25, CX, -0.52, -1.72, 0, -0.07); for (const s of [-1, 1]) { b.geo(new THREE.CapsuleGeometry(0.1, 1.15, 8, 16), paint, CX + s * 0.72, -0.5, -1.7, 0, Math.PI / 2 - 0.07); box(paint, 0.04, 0.03, 1.1, CX + s * 0.36, -0.455, -1.7, s * 0.06, -0.07) } box(soft, 1.5, 0.05, 0.16, CX, -0.44, -1.06, 0, 0.2)
  for (const x of [0.1, 0.72]) bar(soft, [x - 0.3, -0.4, -1.04], [x + 0.32, -0.36, -1.0], 0.02, 0.02)
  // Armaturenbrett: gepolsterte Oberkante, Hutze über den Anzeigen, Mittelkonsole, Lüftung
  b.geo(new THREE.CapsuleGeometry(0.11, 1.42, 8, 18), dash, CX, -0.44, -0.86, 0, 0, Math.PI / 2, [1, 1, 1.7]); box(dash, 1.62, 0.3, 0.3, CX, -0.62, -0.82); box(soft, 1.6, 0.05, 0.02, CX, -0.52, -0.665); box(led, 1.3, 0.008, 0.01, CX + 0.1, -0.5, -0.655)
  b.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 26, 1, true, Math.PI / 2, Math.PI), soft, 0, -0.42, -0.74, 0, Math.PI / 2, 0, [1.05, 1, 0.75])
  box(soft, 0.3, 0.2, 0.05, 0.42, -0.44, -0.7, 0, -0.2); for (const x of [0.2, 0.64, 1.06]) for (let i = 0; i < 4; i++) box(trim, 0.13, 0.008, 0.01, x, -0.585 - i * 0.022, -0.66)
  box(dash, 0.24, 0.3, 0.75, 0.42, -0.78, -0.4); b.cyl(trim, 0.014, 0.014, 0.16, 0.42, -0.6, -0.42, 10); b.geo(new THREE.SphereGeometry(0.034, 16, 12), soft, 0.42, -0.51, -0.42)
  // Holme, Dach, Sonnenblenden, Türen mit Fensterkante, Sitze, Heckscheibe
  for (const [x, s] of [[-0.44, -1], [1.2, 1]] as const) {
    bar(soft, [x, -0.42, -0.96], [x - s * 0.1, 0.27, -0.42], 0.055, 0.07); bar(soft, [x - s * 0.1, 0.28, -0.44], [x - s * 0.1, 0.27, 1.0], 0.06, 0.06); bar(soft, [x, -0.36, 0.5], [x - s * 0.1, 0.28, 0.44], 0.08, 0.13); bar(soft, [x, -0.3, 1.35], [x - s * 0.1, 0.27, 0.95], 0.08, 0.1)
    box(dash, 0.07, 0.42, 2.3, x + s * 0.02, -0.52, 0.2); box(soft, 0.09, 0.045, 2.3, x + s * 0.01, -0.3, 0.2); box(trim, 0.03, 0.025, 0.14, x - s * 0.035, -0.4, -0.28); box(seat, 0.08, 0.05, 0.42, x - s * 0.03, -0.5, 0.05)
    box(paint, 0.2, 0.12, 0.09, x + s * 0.17, -0.25, -0.72, s * 0.15); box(mirror, 0.16, 0.09, 0.01, x + s * 0.165, -0.25, -0.67, s * 0.15)
  }
  box(roof, 1.5, 0.04, 1.5, CX, 0.36, 0.28); bar(soft, [-0.36, 0.3, -0.45], [1.12, 0.3, -0.45], 0.07, 0.05); for (const x of [0.02, 0.76]) box(roof, 0.44, 0.02, 0.13, x, 0.31, -0.37, 0, 0.35); box(soft, 0.24, 0.07, 0.03, CX, 0.2, -0.5, 0.25); box(mirror, 0.22, 0.055, 0.01, CX, 0.2, -0.482, 0.25)
  box(seat, 0.5, 0.62, 0.13, 0.76, -0.38, 0.36, 0, 0.16); box(seat, 0.26, 0.17, 0.1, 0.76, 0.02, 0.43, 0, 0.1); box(seat, 0.5, 0.14, 0.52, 0.76, -0.7, 0.06); box(seat, 1.4, 0.6, 0.14, CX, -0.4, 1.2, 0, 0.2); for (const x of [0, 0.76]) box(seat, 0.24, 0.14, 0.09, x, -0.04, 1.27); box(soft, 1.5, 0.04, 0.4, CX, -0.18, 1.5); box(soft, 1.7, 0.03, 2.4, CX, -1, 0.2)
  b.build(carG)
  // Fahrersitz: nur zu sehen, wenn man selbst woanders sitzt
  const own = new THREE.Group(), ds = new Batch(THREE); ds.box(seat, 0.5, 0.62, 0.13, 0, -0.38, 0.36, 0, 0.16); ds.box(seat, 0.26, 0.17, 0.1, 0, 0.02, 0.43, 0, 0.1); ds.box(seat, 0.5, 0.14, 0.52, 0, -0.7, 0.06); ds.build(own); carG.add(own)
  // Lenkrad mit Händen
  const wheel = new THREE.Group(), turn = new THREE.Group(), w = new Batch(THREE), hands = new THREE.Group(), hd = new Batch(THREE); wheel.position.set(0, -0.36, -0.56); wheel.rotation.x = -0.42; wheel.add(turn, hands); carG.add(wheel)
  w.geo(new THREE.TorusGeometry(0.185, 0.017, 14, 44), soft, 0, 0, 0); w.geo(new THREE.CylinderGeometry(0.055, 0.06, 0.04, 26), dash, 0, 0, -0.01, 0, Math.PI / 2); for (const a of [0, Math.PI, -Math.PI / 2]) w.box(trim, 0.14, 0.026, 0.012, Math.cos(a) * 0.115, Math.sin(a) * 0.115, -0.006, 0, 0, a)
  for (const s of [-1, 1]) { hd.geo(new THREE.SphereGeometry(1, 16, 12), skin, s * 0.178, 0.045, 0.012, 0, 0, 0, [0.033, 0.046, 0.034]); hd.geo(new THREE.CylinderGeometry(0.034, 0.05, 0.3, 16), sleeve, s * 0.2, -0.09, 0.09, 0, 0.85, s * 0.12) } w.build(turn); hd.build(hands)
  // Tacho: eigene kleine Leinwand
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const face = () => new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), dial = face(); dial.position.set(0, -0.395, -0.74); dial.rotation.x = -0.2; carG.add(dial); let shown = -1
  const paintDial = (v: number) => { if (v === shown || !cx) return; shown = v; cx.fillStyle = '#05080d'; cx.fillRect(0, 0, 256, 128); cx.lineWidth = 9; cx.strokeStyle = '#1e2a38'; cx.beginPath(); cx.arc(128, 112, 92, Math.PI, 0); cx.stroke(); cx.strokeStyle = v > 160 ? '#ff5b4a' : '#4cc9ff'; cx.beginPath(); cx.arc(128, 112, 92, Math.PI, Math.PI * (1 + Math.min(1, v / 300))); cx.stroke(); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '900 56px Arial'; cx.fillText(String(v), 128, 98); cx.fillStyle = '#8fb3cc'; cx.font = 'bold 18px Arial'; cx.fillText('km/h', 128, 121); tex.needsUpdate = true }
  // Motorrad/Rad: Lenker, Tank, Scheibe
  const k = new Batch(THREE), bar2 = new THREE.Group(); bar2.position.set(0, -0.5, -0.62); bikeG.add(bar2)
  const h = new Batch(THREE); h.cyl(trim, 0.014, 0.014, 0.62, 0, 0, 0, 12, 0, Math.PI / 2); for (const s of [-1, 1]) { h.cyl(soft, 0.021, 0.021, 0.14, s * 0.32, 0, 0, 14, 0, Math.PI / 2); h.geo(new THREE.SphereGeometry(1, 16, 12), skin, s * 0.32, 0.012, 0.014, 0, 0, 0, [0.05, 0.035, 0.036]); h.geo(new THREE.CylinderGeometry(0.036, 0.05, 0.34, 16), sleeve, s * 0.36, -0.09, 0.14, 0, 1.05, s * 0.2); h.cyl(trim, 0.006, 0.006, 0.17, s * 0.24, 0.08, -0.02, 8, 0, -s * 0.5); h.box(soft, 0.12, 0.07, 0.02, s * 0.29, 0.17, -0.02); h.box(mirror, 0.105, 0.055, 0.006, s * 0.29, 0.17, -0.008) } h.cyl(dash, 0.03, 0.035, 0.12, 0, -0.05, -0.02, 14); h.build(bar2); const d2 = face(); d2.scale.setScalar(0.62); d2.position.set(0, 0.06, -0.03); d2.rotation.x = -0.5; bar2.add(d2)
  k.geo(new THREE.CapsuleGeometry(0.14, 0.3, 8, 18), paint, 0, -0.78, -0.42, 0, Math.PI / 2 - 0.15, 0, [1.05, 1, 0.8]); k.build(bikeG)
  root.traverse((o) => { o.frustumCulled = false; o.castShadow = false }); root.userData.noCast = true
  const inv = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), off = new THREE.Vector3(); let last = ''
  return {
    root, hide: () => { root.visible = false },
    set(color, bike, sl) { const key = `${color}|${bike}|${sl}`; if (key === last) return; last = key; paint.color.set(color); sleeve.color.set(sl); sleeve.emissive.set(sl); carG.visible = !bike; bikeG.visible = bike },
    /** `base` = Blickrichtung ohne Kopfdrehung. Direkt vor dem Zeichnen aufrufen, wenn die Kamera endgültig steht. */
    tick(cam, base, steer, kmh, eye) {
      const guest = !!eye && (eye.x !== 0 || eye.z > 0.5); own.visible = guest; hands.visible = !guest
      turn.rotation.z = -steer * 1.6; hands.rotation.z = Math.max(-0.6, Math.min(0.6, turn.rotation.z)); // die Hände greifen nach, statt sich mitzudrehen
      bar2.rotation.y = -steer * 0.4; paintDial(kmh); root.visible = true
      // Lage = Kamera, aber mit herausgerechneter Kopfdrehung
      q.copy(cam.quaternion).invert().multiply(base); off.set(guest ? -eye!.x : 0, 0, guest ? -eye!.z + 0.06 : 0).applyQuaternion(q); inv.compose(off, q, one); root.matrixWorld.multiplyMatrices(cam.matrixWorld, inv); root.matrixWorld.elements[15] = LIFTED
      for (const c of root.children) c.updateMatrixWorld(true)
    },
  }
}
