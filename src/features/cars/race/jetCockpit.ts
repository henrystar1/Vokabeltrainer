import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { achsen, type Air } from './flight'

type THREE = typeof T
/** Ich-Ansicht im Kampfjet: eigenes Cockpit um den Kopf des Piloten. Es sitzt fest am Flugzeug, nur der Kopf dreht sich darin.
 *  Maße in Metern vom Auge aus: vorn −z, rechts +x. Draußen sieht man den echten Jet (Nase, Flächen, Lenkflugkörper). */

/** Auge im Jet (planeMesh.ts: vorn +z) */
export const JET_AUGE = { y: 1.2, z: 2.45 }
/** Blickfeldanzeige: Breite, Höhe, Abstand der Scheibe; die Leiter-Textur zeigt so viele Grad */
export const GLAS = { w: 0.4, h: 0.36, z: 0.62 }, LEITER = { breit: 45, hoch: 200 }
const GRAD = 180 / Math.PI
/** Abbildung von der Scheibe (uv 0–1) auf die Leiter: Der künstliche Horizont liegt damit genau auf dem echten. `ex`/`ey` = Auge neben der Mitte (m) */
export function leiterMatrix(pitch: number, roll: number, ex = 0, ey = 0): [number, number, number, number, number, number] {
  const aw = (GLAS.w / GLAS.z) * GRAD, ah = (GLAS.h / GLAS.z) * GRAD, c = Math.cos(roll), s = Math.sin(roll), ox = -0.5 * aw - (ex / GLAS.z) * GRAD, oy = -0.5 * ah - (ey / GLAS.z) * GRAD
  return [aw * c / LEITER.breit, -ah * s / LEITER.breit, 0.5 + (ox * c - oy * s) / LEITER.breit, aw * s / LEITER.hoch, ah * c / LEITER.hoch, 0.5 + (pitch * GRAD + ox * s + oy * c) / LEITER.hoch]
}
/** Lastvielfaches, wie es der Pilot spürt (fürs Spiel gedämpft, höchstens 9) */
export const lastG = (a: Pick<Air, 'v' | 'wq' | 'ground' | 'h' | 'pitch' | 'roll'>): number => (a.ground ? 1 : Math.max(-3, Math.min(9, achsen(a).u[1] + ((a.wq ?? 0) * a.v / 9.81) * 0.42)))
/** Kollisionswarnung: So geht es in wenigen Sekunden in den Boden (nicht beim normalen Landen) */
export const hochziehen = (a: Pick<Air, 'v' | 'pitch' | 'sink' | 'ground'>, ueberGrund: number): boolean => { const s = -a.v * Math.sin(a.pitch) + a.sink; return !a.ground && s > 14 && ueberGrund / s < 3.4 }

export interface Kontakt { /** Meter rechts und vor dem Jet */ r: number; v: number; feind: boolean; ziel: boolean }
export interface JetLage { a: Air; /** Höhe über Grund */ grund: number; /** je Lenkflugkörper 0–1 geladen */ raketen: number[]; mg: boolean; ziel: number | null; kontakte: Kontakt[]; rakete: boolean; hp: number; /** Flughafen: Entfernung (m) und Peilung zur Nase (rad, + = links) */ heim: { d: number; p: number } | null; auto: boolean }
export interface JetCockpit { root: T.Group; /** setzt Kamera und Cockpit; `gier`/`nick` = Kopfdrehung */ kamera: (cam: T.PerspectiveCamera, p: { x: number; y: number; z: number }, a: Air, gier: number, nick: number, dt: number, wackeln: number) => void; tick: (d: JetLage, now: number, dt: number) => void; hide: () => void; /** 0–1: Tunnelblick bei hoher Last */ tunnel: () => number }

const GRUEN = '#5dff9b', ROT = '#ff5a48', GELB = '#ffd34d', BLAU = '#6fd8ff'
export function makeJetCockpit(THREE: THREE, scene: T.Scene): JetCockpit {
  const root = new THREE.Group(); root.name = 'Jet-Cockpit'; root.visible = false; root.userData.noCast = true; root.userData.amAuge = true; scene.add(root)
  const S = (c: number, r = 0.75, m = 0.1, e = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e })
  const L = (c: number, e = 1.5) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: c, emissiveIntensity: e })
  let fertig = false
  const griff = new THREE.Group(), schub = new THREE.Group(), leer = new THREE.Vector3()
  const bild = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.live = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return { g: c.getContext('2d'), t } }
  let hud: ReturnType<typeof bild>, mfd: ReturnType<typeof bild>, leiter: T.Texture

  const malLeiter = (): T.Texture => {
    const { g, t } = bild(512, 2048), px = 2048 / LEITER.hoch, y = (d: number) => 1024 - d * px
    if (g) {
      g.strokeStyle = g.fillStyle = GRUEN; g.shadowColor = 'rgba(0,30,10,.9)'; g.shadowBlur = 3; g.lineWidth = 3; g.font = 'bold 17px Arial'; g.textBaseline = 'middle'
      g.beginPath(); g.moveTo(24, y(0)); g.lineTo(206, y(0)); g.moveTo(306, y(0)); g.lineTo(488, y(0)); g.stroke()
      for (let d = 5; d <= 90; d += 5) for (const s of [1, -1]) {
        g.setLineDash(s < 0 ? [8, 5] : []); g.beginPath(); for (const q of [-1, 1]) { g.moveTo(256 + q * 38, y(d * s)); g.lineTo(256 + q * 74, y(d * s)); g.lineTo(256 + q * 74, y(d * s) + s * 9) } g.stroke(); g.setLineDash([])
        g.textAlign = 'right'; g.fillText(String(d), 176, y(d * s) + s * 3); g.textAlign = 'left'; g.fillText(String(d), 336, y(d * s) + s * 3)
      }
      g.lineWidth = 3; for (const s of [1, -1]) { g.beginPath(); g.arc(256, y(90 * s), 16, 0, 7); g.stroke() }
    }
    t.matrixAutoUpdate = false; return t
  }
  /** Handschuh um einen Griff (Griff steht senkrecht im Ursprung), Unterarm nach hinten außen */
  const hand = (g: T.Group, s: 1 | -1, y: number, glove: T.Material, naht: T.Material, suit: T.Material) => {
    const b = new Batch(THREE), kugel = new THREE.SphereGeometry(1, 18, 14)
    b.geo(kugel, glove, s * 0.03, y - 0.004, 0.022, 0, 0.1, 0, [0.026, 0.046, 0.043])
    for (let i = 0; i < 4; i++) { const yy = y + 0.03 - i * 0.0205, r = 0.0118 - (i === 3 ? 0.0018 : 0); b.geo(new THREE.TorusGeometry(0.029, r, 8, 14, Math.PI * 1.15), glove, 0, yy, -0.002, 0, Math.PI / 2, s > 0 ? Math.PI * 0.98 : Math.PI * 0.87, [1, 1.06, 1]); b.geo(kugel, naht, s * 0.026, yy, -0.026, 0, 0, 0, [0.009, 0.008, 0.008]) }
    b.geo(new THREE.CapsuleGeometry(0.0125, 0.038, 6, 12), glove, -s * 0.008, y + 0.047, 0.022, 0, -1.1, s * 0.9)
    // Bündchen und Unterarm
    const von = new THREE.Vector3(s * 0.034, y - 0.02, 0.05), nach = new THREE.Vector3(s * 0.1, y - 0.15, 0.36), r = nach.clone().sub(von), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), r.clone().normalize()), len = r.length()
    const an = (geo: T.BufferGeometry, m: T.Material, k: number) => { const p = von.clone().addScaledVector(r, k); geo.applyQuaternion(q); b.geo(geo, m, p.x, p.y, p.z) }
    an(new THREE.CylinderGeometry(0.037, 0.031, 0.07, 18), glove, 0.08); an(new THREE.TorusGeometry(0.036, 0.005, 8, 20).rotateX(Math.PI / 2), naht, 0.17); an(new THREE.CylinderGeometry(0.056, 0.036, len * 0.85, 18), suit, 0.6); an(new THREE.TorusGeometry(0.043, 0.006, 8, 20).rotateX(Math.PI / 2), suit, 0.42)
    b.build(g)
  }
  const bau = () => {
    fertig = true
    const dunkel = S(0x343b43, 0.85), tafel = S(0x56616c, 0.7), weich = S(0x20252b, 0.9, 0, 0.35), metall = S(0xa9b2bb, 0.32, 0.6, 0.18), rahmen = S(0x4d5762, 0.45, 0.35, 0.3), orange = S(0xff6a1a, 0.45, 0.1, 0.35), gelb = S(0xf2c21b, 0.5, 0, 0.3), rot = L(0xff3b2e, 0.9), gruen = L(0x4dff88, 0.9), blau = L(0x3cc8ff, 1.1), knopf = S(0x596470, 0.6, 0.1, 0.22), spiegel = S(0x86a2b6, 0.06, 0.95, 0.35), stoff = S(0x55643f, 0.95, 0, 0.22), handschuh = S(0x3b4346, 0.8, 0, 0.3), naht = S(0x8a968c, 0.8, 0, 0.3), gurt = S(0x8f8468, 0.9, 0, 0.22)
    const b = new Batch(THREE), rohr = (m: T.Material, p: Array<[number, number, number]>, r: number, seg = 40) => b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), seg, r, 10), m)
    // Kanzel: Bügel vorn mit Spiegeln, Bügel hinten, Seitenholme
    rohr(rahmen, [[-0.62, -0.32, -0.66], [-0.6, -0.02, -0.63], [-0.5, 0.24, -0.59], [-0.27, 0.41, -0.55], [0, 0.46, -0.54], [0.27, 0.41, -0.55], [0.5, 0.24, -0.59], [0.6, -0.02, -0.63], [0.62, -0.32, -0.66]], 0.021, 56)
    rohr(weich, [[-0.6, -0.32, -0.63], [-0.58, -0.02, -0.6], [-0.482, 0.23, -0.565], [-0.26, 0.39, -0.53], [0, 0.44, -0.52], [0.26, 0.39, -0.53], [0.482, 0.23, -0.565], [0.58, -0.02, -0.6], [0.6, -0.32, -0.63]], 0.009, 56)
    rohr(rahmen, [[-0.6, -0.3, 0.5], [-0.56, 0.12, 0.5], [-0.3, 0.42, 0.5], [0, 0.5, 0.5], [0.3, 0.42, 0.5], [0.56, 0.12, 0.5], [0.6, -0.3, 0.5]], 0.028, 40)
    for (const s of [-1, 1]) {
      b.box(rahmen, 0.07, 0.06, 1.3, s * 0.62, -0.32, -0.05); b.box(weich, 0.045, 0.03, 1.24, s * 0.6, -0.285, -0.05)
      b.box(rahmen, 0.17, 0.062, 0.022, s * 0.31, 0.335, -0.535, s * -0.32, 0.1, s * -0.42); b.box(spiegel, 0.152, 0.046, 0.004, s * 0.309, 0.334, -0.5225, s * -0.32, 0.1, s * -0.42)
      // Seitenwand, Konsole, Schalter
      b.box(dunkel, 0.03, 0.62, 1.3, s * 0.625, -0.62, -0.05); b.box(tafel, 0.25, 0.4, 1.05, s * 0.485, -0.735, -0.06); b.box(metall, 0.252, 0.005, 0.008, s * 0.485, -0.533, -0.36)
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const z = -0.28 + i * 0.13, x = s * (0.405 + k * 0.075); b.box(weich, 0.062, 0.006, 0.1, x, -0.533, z); if ((i + k) % 3 === 0) b.cyl(knopf, 0.014, 0.012, 0.02, x, -0.522, z, 14); else for (const q of [-0.025, 0.02]) { b.cyl(metall, 0.004, 0.0035, 0.026, x - 0.013, -0.52, z + q, 8, 0.35 * (q > 0 ? 1 : -1)); b.box((i * 3 + k) % 4 === 1 ? orange : knopf, 0.013, 0.007, 0.013, x + 0.014, -0.527, z + q) } }
      b.box(blau, 0.006, 0.006, 1.0, s * 0.606, -0.375, -0.05) // Stimmungslicht unter dem Holm
      // Beine, Pedale
      const bein = (p: [number, number, number], q: [number, number, number], r0: number, r1: number, m: T.Material) => { const u = new THREE.Vector3(...p), w = new THREE.Vector3(...q), d = w.clone().sub(u), g = new THREE.CapsuleGeometry(1, d.length(), 8, 18); g.scale(r0, 1, r1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); u.add(w).multiplyScalar(0.5); b.geo(g, m, u.x, u.y, u.z) }
      bein([s * 0.1, -0.72, 0.08], [s * 0.155, -0.665, -0.36], 0.078, 0.074, stoff); bein([s * 0.155, -0.68, -0.4], [s * 0.15, -0.98, -0.66], 0.056, 0.055, stoff); b.box(weich, 0.09, 0.07, 0.22, s * 0.15, -1.0, -0.74, 0, 0.5); b.box(metall, 0.11, 0.09, 0.02, s * 0.15, -0.96, -0.85, 0, 0.5)
      b.box(gurt, 0.12, 0.006, 0.085, s * 0.128, -0.594, -0.16, s * 0.1, 0.13); b.box(naht, 0.09, 0.05, 0.008, s * 0.13, -0.585, -0.27, 0, -1.4)
      b.box(gurt, 0.045, 0.34, 0.012, s * 0.085, -0.44, 0.0, 0, 0.16, s * -0.12); b.box(metall, 0.05, 0.026, 0.02, s * 0.092, -0.4, -0.012, 0, 0.16)
      b.box(tafel, 0.05, 0.5, 0.16, s * 0.21, -0.12, 0.42)
    }
    // Rumpf des Piloten, Schleudersitz mit gelb-schwarzem Griff
    b.geo(new THREE.SphereGeometry(1, 20, 14), stoff, 0, -0.56, 0.12, 0, 0, 0, [0.19, 0.26, 0.12]); b.cyl(metall, 0.028, 0.028, 0.016, 0, -0.55, -0.02, 18, Math.PI / 2)
    b.box(weich, 0.4, 0.72, 0.1, 0, -0.34, 0.42, 0, 0.08); b.box(tafel, 0.34, 0.24, 0.12, 0, 0.08, 0.44); b.box(orange, 0.34, 0.02, 0.122, 0, 0.18, 0.44); b.box(weich, 0.46, 0.1, 0.5, 0, -0.84, 0.05)
    for (let i = 0; i < 9; i++) b.geo(new THREE.TorusGeometry(0.036, 0.0075, 8, 6, Math.PI / 4.5), i % 2 ? weich : gelb, 0, -0.635, -0.13, 0, -0.35, i * Math.PI / 4.5)
    b.box(dunkel, 1.24, 0.03, 1.5, 0, -1.06, -0.2)
    // Instrumententafel mit drei Schirmen, Blendschutz darüber
    const T0 = { y: -0.41, z: -0.735, r: -0.3 }, vor = (y: number, d: number): [number, number] => [T0.y + y * Math.cos(T0.r) - d * Math.sin(T0.r), T0.z + y * Math.sin(T0.r) + d * Math.cos(T0.r)]
    b.box(tafel, 1.2, 0.34, 0.04, 0, ...vor(-0.035, -0.02), 0, T0.r); b.box(dunkel, 0.2, 0.4, 0.3, 0, -0.78, -0.79)
    for (const x of [-0.285, 0, 0.285]) {
      b.box(weich, 0.272, 0.262, 0.02, x, ...vor(-0.025, 0.005), 0, T0.r)
      for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { b.box(knopf, 0.012, 0.014, 0.008, x + q * 0.1285, ...vor(-0.025 + (i - 2) * 0.04, 0.017), 0, T0.r); b.box(knopf, 0.014, 0.011, 0.008, x + (i - 2) * 0.04, ...vor(-0.025 + q * 0.1235, 0.017), 0, T0.r) }
    }
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { b.cyl(weich, 0.034, 0.034, 0.012, s * 0.5, ...vor(0.075 - i * 0.082, 0.006), 24, Math.PI / 2 + T0.r); b.geo(new THREE.TorusGeometry(0.034, 0.004, 8, 28), metall, s * 0.5, ...vor(0.075 - i * 0.082, 0.012), 0, T0.r); b.box(i ? orange : gruen, 0.004, 0.026, 0.003, s * 0.5, ...vor(0.084 - i * 0.082, 0.014), 0, T0.r, s * (0.5 + i * 0.7)) } }
    b.cyl(metall, 0.007, 0.007, 0.07, -0.43, ...vor(-0.19, 0.045), 10, Math.PI / 2 + T0.r); b.geo(new THREE.SphereGeometry(0.018, 14, 10), rot, -0.43, ...vor(-0.19, 0.085))
    { const f = new THREE.Shape(); f.moveTo(-0.63, -0.03); f.bezierCurveTo(-0.5, 0.035, -0.24, 0.055, 0, 0.055); f.bezierCurveTo(0.24, 0.055, 0.5, 0.035, 0.63, -0.03); f.lineTo(0.63, -0.06); f.bezierCurveTo(0.5, 0.008, 0.24, 0.028, 0, 0.028); f.bezierCurveTo(-0.24, 0.028, -0.5, 0.008, -0.63, -0.06); b.geo(new THREE.ExtrudeGeometry(f, { depth: 0.62, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 }), weich, 0, -0.249, -1.36, 0, 0.035) }
    // Blickfeldanzeige: Projektor, Halter
    b.box(dunkel, 0.19, 0.03, 0.12, 0, -0.215, -0.7); b.box(tafel, 0.165, 0.01, 0.1, 0, -0.197, -0.7); b.cyl(gruen, 0.038, 0.038, 0.004, 0, -0.191, -0.7, 24)
    for (const s of [-1, 1]) { b.box(rahmen, 0.008, 0.2, 0.02, s * 0.206, -0.11, -GLAS.z); b.box(rahmen, 0.1, 0.008, 0.02, s * 0.16, -0.212, -GLAS.z) }
    // Sockel von Knüppel und Schub
    b.box(dunkel, 0.13, 0.07, 0.17, 0.42, -0.515, -0.5); b.box(dunkel, 0.13, 0.06, 0.32, -0.42, -0.515, -0.47); b.box(weich, 0.02, 0.008, 0.26, -0.42, -0.482, -0.47); for (let i = 0; i < 5; i++) b.box(i === 4 ? orange : naht, 0.016, 0.003, 0.004, -0.375, -0.484, -0.37 - i * 0.05)
    b.build(root)
    // Knüppel (rechts) und Schubhebel (links), jeweils mit der Hand daran
    { const k = new Batch(THREE); k.cyl(weich, 0.036, 0.022, 0.035, 0, 0.012, 0, 18); k.cyl(metall, 0.009, 0.009, 0.05, 0, 0.04, 0, 12); k.geo(new THREE.CapsuleGeometry(0.02, 0.1, 6, 16), dunkel, 0, 0.115, 0); k.geo(new THREE.SphereGeometry(1, 16, 12), dunkel, 0, 0.182, -0.004, 0, 0, 0, [0.026, 0.022, 0.028]); k.cyl(rot, 0.007, 0.007, 0.008, -0.01, 0.203, 0.004, 12); k.cyl(knopf, 0.006, 0.006, 0.01, 0.01, 0.203, -0.006, 10); k.build(griff); hand(griff, 1, 0.12, handschuh, naht, stoff); griff.position.set(0.42, -0.485, -0.5); griff.rotation.order = 'ZXY'; root.add(griff) }
    { const k = new Batch(THREE); k.cyl(metall, 0.01, 0.01, 0.07, 0, 0.03, 0, 12); k.geo(new THREE.CapsuleGeometry(0.022, 0.075, 6, 16), dunkel, 0, 0.1, 0); k.box(orange, 0.012, 0.016, 0.012, 0.02, 0.145, 0.004); k.build(schub); hand(schub, -1, 0.1, handschuh, naht, stoff); root.add(schub) }

    // Schirme und Scheibe
    mfd = bild(768, 300); hud = bild(512, 460); leiter = malLeiter()
    const sm = new THREE.MeshBasicMaterial({ map: mfd.t, toneMapped: false, fog: false }), schirm = (w: number, h: number, u: number, v: number, uw: number, vh: number, x: number, y: number, d: number) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u + a.getX(i) * uw, v + a.getY(i) * vh); const m = new THREE.Mesh(g, sm); m.position.set(x, ...vor(y, d)); m.rotation.x = T0.r; root.add(m) }
    for (let i = 0; i < 3; i++) schirm(0.228, 0.222, i / 3, 0, 1 / 3, 256 / 300, (i - 1) * 0.285, -0.025, 0.0165)
    schirm(0.56, 0.032, 0, 256 / 300, 1, 44 / 300, 0, 0.123, 0.008)
    const maske = (oben: number) => { const { g, t } = bild(128, 128); if (g) { g.filter = 'blur(3px)'; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(8, 122); g.lineTo(8, 34); g.quadraticCurveTo(10, 8, 40, 7); g.lineTo(88, 7); g.quadraticCurveTo(118, 8, 120, 34); g.lineTo(120, 122); g.fill() } t.colorSpace = THREE.NoColorSpace; if (g && oben) { g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, 128, oben) } return t }
    const lage = (map: T.Texture | null, o: number, i: number, farbe = 0xffffff, oben = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(GLAS.w, GLAS.h), new THREE.MeshBasicMaterial({ color: farbe, map, alphaMap: maske(oben), transparent: true, opacity: o, depthWrite: false, toneMapped: false, fog: false })); m.position.z = -GLAS.z + i * 0.0004; m.renderOrder = 40 + i; root.add(m) }
    lage(null, 0.1, 0, 0x2c7a55); lage(leiter, 0.95, 1, 0xffffff, 27); lage(hud.t, 1, 2)
    // Haube: kaum sichtbare Spiegelungen
    { const { g, t } = bild(256, 128); if (g) { const v = g.createLinearGradient(0, 0, 256, 60); for (const [k, a] of [[0, 0], [0.3, 0.02], [0.36, 0.22], [0.42, 0.03], [0.55, 0], [0.7, 0.13], [0.74, 0.02], [1, 0]]) v.addColorStop(k, `rgba(225,240,255,${a})`); g.fillStyle = v; g.fillRect(0, 0, 256, 128) }
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.5, side: THREE.BackSide, depthWrite: false, fog: false })); m.scale.set(0.72, 0.62, 1.05); m.position.set(0, -0.3, -0.1); m.renderOrder = 38; root.add(m) }
    root.traverse((o) => { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false })
  }

  const zeichneHud = (d: JetLage, now: number) => {
    const g = hud.g; if (!g) return
    const a = d.a, W = 512, H = 460, blink = now % 400 < 240, kurs = ((-a.h * GRAD + 180) % 360 + 360) % 360
    g.clearRect(0, 0, W, H); g.shadowColor = 'rgba(0,30,10,.95)'; g.shadowBlur = 4; g.strokeStyle = g.fillStyle = GRUEN; g.lineWidth = 3; g.textBaseline = 'middle'
    // Kursband
    g.save(); g.beginPath(); g.rect(126, 14, 260, 50); g.clip(); g.font = 'bold 20px Arial'; g.textAlign = 'center'
    for (let k = Math.ceil((kurs - 24) / 5) * 5; k <= kurs + 24; k += 5) { const x = 256 + (k - kurs) * 6; g.beginPath(); g.moveTo(x, 62); g.lineTo(x, k % 10 ? 55 : 48); g.stroke(); if (k % 10 === 0) { const q = (k + 360) % 360; g.fillText(q % 90 === 0 ? ['N', 'O', 'S', 'W'][q / 90] : String(q / 10).padStart(2, '0'), x, 33) } } g.restore()
    g.beginPath(); g.moveTo(256, 68); g.lineTo(248, 80); g.lineTo(264, 80); g.closePath(); g.fill()
    // Tempo und Höhe
    const kasten = (x: number, t: string, u: string) => { g.fillStyle = 'rgba(0,26,12,.42)'; g.fillRect(x, 208, 108, 44); g.strokeRect(x, 208, 108, 44); g.fillStyle = GRUEN; g.font = '900 38px Arial'; g.textAlign = 'right'; g.fillText(t, x + 101, 232); g.font = 'bold 21px Arial'; g.fillText(u, x + 101, 268) }
    const kmh = a.v * 3.6; kasten(16, String(Math.round(kmh)), 'km/h'); kasten(388, String(Math.max(0, Math.round(d.grund))), 'm')
    g.font = 'bold 24px Arial'; g.textAlign = 'left'; const gl = lastG(a); g.fillText(`G ${gl.toFixed(1).replace('.', ',')}`, 18, 150); g.fillText(`M ${(kmh / 1225).toFixed(2).replace('.', ',')}`, 18, 180)
    const st = Math.round(a.v * Math.sin(a.pitch) - a.sink); g.textAlign = 'right'; g.fillText(`${st > 0 ? '▲' : st < 0 ? '▼' : ''} ${Math.abs(st)}`, 494, 180)
    // Schub, Waffen, Fahrwerk
    g.textAlign = 'left'; g.strokeRect(22, 330, 100, 13); g.fillStyle = a.thr > 0.9 ? GELB : GRUEN; g.fillRect(24, 332, 96 * a.thr, 9); g.fillText(a.thr > 0.9 ? 'NACHBR.' : `SCHUB ${Math.round(a.thr * 100)}`, 22, 360); g.fillStyle = GRUEN
    g.textAlign = 'right'; const n = d.raketen.filter((q) => q >= 1).length; g.fillText(d.mg ? 'MG FEUER' : 'MG', 490, 336); g.fillText(`RAK ${n}`, 490, 360)
    // Flugzeugsymbol
    g.lineWidth = 4; g.beginPath(); g.moveTo(208, 230); g.lineTo(236, 230); g.lineTo(246, 242); g.lineTo(256, 230); g.lineTo(266, 242); g.lineTo(276, 230); g.lineTo(304, 230); g.stroke()
    g.textAlign = 'center'; const zeile = (t: string, y: number, f: string, gr: number) => { g.fillStyle = f; g.font = `900 ${gr}px Arial`; g.fillText(t, 256, y) }
    if (d.rakete) { if (blink) zeile('RAKETE!', 118, ROT, 38) } else if (hochziehen(a, d.grund)) { if (blink) zeile('HOCHZIEHEN', 118, ROT, 38) } else if (a.stall && !a.ground) { if (blink) zeile('ZU LANGSAM', 118, GELB, 34) } else if (d.ziel !== null) zeile(`ZIEL ${Math.round(d.ziel)} m`, 118, ROT, 24)
    if (d.auto) zeile('AUTOPILOT', 404, BLAU, 22); else if (a.ground) zeile(kmh > 165 ? 'NASE HOCH' : 'AM BODEN', 404, GRUEN, 22); else if (a.gear > 0.5) zeile('FAHRWERK', 404, GRUEN, 22)
    hud.t.needsUpdate = true
  }
  const zeichneMfd = (d: JetLage, now: number) => {
    const g = mfd.g; if (!g) return
    const a = d.a; g.shadowBlur = 0; g.fillStyle = '#03070a'; g.fillRect(0, 0, 768, 300); g.textBaseline = 'middle'
    // Warnleiste
    const lampe = (i: number, t: string, an: boolean, f: string) => { const x = 6 + i * 126; g.fillStyle = an ? f : '#10171c'; g.fillRect(x, 5, 118, 34); g.fillStyle = an ? '#050505' : '#3d4a52'; g.font = '900 19px Arial'; g.textAlign = 'center'; g.fillText(t, x + 59, 23) }
    const bl = now % 500 < 300; lampe(0, 'WARNUNG', (d.rakete || hochziehen(a, d.grund)) && bl, ROT); lampe(1, 'RAKETE', d.rakete && bl, ROT); lampe(2, 'STRÖMUNG', a.stall && !a.ground, GELB); lampe(3, 'FAHRW.', a.gear > 0.5, GRUEN); lampe(4, 'NACHBR.', a.thr > 0.9, '#ff9a3d'); lampe(5, 'AUTO', d.auto, BLAU)
    // 1: Radar, Nase oben
    const R = 100, cx = 128, cy = 44 + 140, titel = (x: number, t: string, f: string) => { g.fillStyle = f; g.font = 'bold 17px Arial'; g.textAlign = 'left'; g.fillText(t, x, 60) }
    g.save(); g.beginPath(); g.rect(0, 44, 256, 256); g.clip(); g.strokeStyle = '#1c6b45'; g.lineWidth = 2; for (const k of [1 / 3, 2 / 3, 1]) { g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.stroke() } g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke()
    const w = (now / 1800) * Math.PI * 2; for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(93,255,155,${0.5 - i * 0.035})`; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(w - i * 0.05) * R, cy - Math.cos(w - i * 0.05) * R); g.stroke() }
    if (d.heim) { const e = Math.min(1, d.heim.d / 1500), x = cx - Math.sin(d.heim.p) * R * e, y = cy - Math.cos(d.heim.p) * R * e; g.fillStyle = BLAU; g.fillRect(x - 5, y - 5, 10, 10) }
    for (const k of d.kontakte) { const x = cx + (k.r / 1500) * R, y = cy - (k.v / 1500) * R; g.fillStyle = k.feind ? ROT : GELB; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.fill(); if (k.ziel) { g.strokeStyle = ROT; g.lineWidth = 3; g.strokeRect(x - 11, y - 11, 22, 22) } }
    g.fillStyle = GRUEN; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 7, cy + 8); g.lineTo(cx - 7, cy + 8); g.fill(); titel(8, 'RADAR', GRUEN); g.textAlign = 'right'; g.fillText('1,5 km', 250, 290); g.restore()
    // 2: künstlicher Horizont
    g.save(); g.beginPath(); g.rect(260, 44, 248, 256); g.clip(); g.translate(384, 172); g.rotate(a.roll); const y0 = a.pitch * GRAD * 3.2; g.fillStyle = '#2a7fd0'; g.fillRect(-260, y0 - 700, 520, 700); g.fillStyle = '#8a5a2c'; g.fillRect(-260, y0, 520, 700); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-260, y0); g.lineTo(260, y0); g.stroke(); g.lineWidth = 2; g.font = 'bold 14px Arial'; g.textAlign = 'left'; for (let k = -80; k <= 80; k += 10) if (k) { const y = y0 - k * 3.2; g.beginPath(); g.moveTo(-28, y); g.lineTo(28, y); g.stroke(); g.fillText(String(Math.abs(k)), 34, y) } g.restore()
    g.strokeStyle = GELB; g.lineWidth = 6; g.beginPath(); g.moveTo(312, 172); g.lineTo(356, 172); g.lineTo(356, 182); g.moveTo(456, 172); g.lineTo(412, 172); g.lineTo(412, 182); g.stroke(); g.fillStyle = GELB; g.fillRect(380, 168, 8, 8)
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(264, 46, 240, 32); g.font = 'bold 18px Arial'; g.fillStyle = '#fff'; g.textAlign = 'left'; if (d.heim) { g.fillText(`Flughafen ${(d.heim.d / 1000).toFixed(1).replace('.', ',')} km`, 272, 63); g.save(); g.translate(486, 62); g.rotate(-d.heim.p); g.fillStyle = BLAU; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 4); g.lineTo(-9, 10); g.fill(); g.restore() }
    // 3: Waffen und Triebwerk
    titel(520, 'WAFFEN', '#ff9a3d'); g.save(); g.translate(640, 128); g.strokeStyle = '#8fb3cc'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -58); g.lineTo(9, -30); g.lineTo(16, -8); g.lineTo(82, 34); g.lineTo(82, 44); g.lineTo(18, 36); g.lineTo(32, 56); g.lineTo(-32, 56); g.lineTo(-18, 36); g.lineTo(-82, 44); g.lineTo(-82, 34); g.lineTo(-16, -8); g.lineTo(-9, -30); g.closePath(); g.stroke()
    d.raketen.forEach((q, i) => { const x = [-62, 62, -42, 42][i], y = 16 + Math.abs(x) * 0.12; g.fillStyle = '#26323a'; g.fillRect(x - 5, y - 20, 10, 40); g.fillStyle = q >= 1 ? GRUEN : '#ff9a3d'; g.fillRect(x - 5, y + 20 - 40 * q, 10, 40 * q) }); if (d.mg) { g.fillStyle = GELB; g.beginPath(); g.arc(0, -60, 8, 0, 7); g.fill() } g.restore()
    const balken = (y: number, t: string, k: number, f: string) => { g.fillStyle = '#b9cad6'; g.font = 'bold 15px Arial'; g.textAlign = 'left'; g.fillText(t, 520, y); g.fillStyle = '#1a242b'; g.fillRect(596, y - 7, 164, 14); g.fillStyle = f; g.fillRect(596, y - 7, 164 * Math.max(0, Math.min(1, k)), 14) }
    balken(216, 'Schub', a.thr, a.thr > 0.9 ? '#ff9a3d' : GRUEN); balken(242, 'Tempo', a.v / 170, a.stall ? GELB : BLAU); balken(268, 'Pilot', d.hp / 100, d.hp < 35 ? ROT : GRUEN); g.fillStyle = a.gear > 0.5 ? GRUEN : '#26323a'; for (const x of [0, 1, 2]) { g.beginPath(); g.arc(606 + x * 20, 288, 6, 0, 7); g.fill() } g.fillStyle = '#b9cad6'; g.fillText('Räder', 520, 288)
    mfd.t.needsUpdate = true
  }

  const m4 = new THREE.Matrix4(), rx = new THREE.Vector3(), ry = new THREE.Vector3(), rz = new THREE.Vector3(), kopf = new THREE.Vector3(), soll = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(); let neig = 0, tun = 0, hudT = 0, mfdT = 0, frisch = false, vAlt = 0
  return {
    root, tunnel: () => (root.visible ? tun : 0), hide: () => { if (root.visible) { root.visible = false; tun = 0; neig = 0; kopf.copy(leer); frisch = false } },
    kamera(cam, p, a, gier, nick, dt, wackeln) {
      const { f, u, l } = achsen(a), t = performance.now() / 1000, gl = lastG(a)
      root.quaternion.setFromRotationMatrix(m4.makeBasis(rx.set(-l[0], -l[1], -l[2]), ry.set(...u), rz.set(-f[0], -f[1], -f[2])))
      root.position.set(p.x + f[0] * JET_AUGE.z + u[0] * JET_AUGE.y, p.y + f[1] * JET_AUGE.z + u[1] * JET_AUGE.y, p.z + f[2] * JET_AUGE.z + u[2] * JET_AUGE.y)
      // Der Kopf gibt nach: Last drückt ihn herunter, Schub nach hinten, Rollen zur Seite
      const acc = frisch && dt > 0 ? Math.max(-30, Math.min(60, (a.v - vAlt) / dt)) : 0; vAlt = a.v; frisch = true
      const k = Math.min(1, dt * 6); soll.set(Math.max(-0.02, Math.min(0.02, (a.wp ?? 0) * 0.007)), Math.max(-0.035, Math.min(0.025, (1 - gl) * 0.0045)), Math.max(-0.02, Math.min(0.03, acc * 0.0007))); kopf.lerp(soll, k); neig += (Math.max(-0.06, Math.min(0.06, (a.wp ?? 0) * 0.02)) - neig) * k
      tun += (Math.max(0, Math.min(1, (gl - 5.2) / 3.4)) - tun) * Math.min(1, dt * (gl > 5.2 ? 0.9 : 1.8))
      const z = wackeln * 0.0022, sx = (Math.sin(t * 71) + Math.sin(t * 113 + 1)) * z, sy = (Math.sin(t * 83 + 2) + Math.sin(t * 127)) * z
      const g = Math.max(-2.2, Math.min(2.2, gier)); cam.position.set(kopf.x + sx - Math.sin(g) * 0.06, kopf.y + sy, kopf.z + (1 - Math.cos(g)) * 0.03).applyQuaternion(root.quaternion).add(root.position)
      cam.quaternion.copy(root.quaternion).multiply(q.setFromEuler(e.set(nick + sy * 0.5, g, neig))); cam.up.set(...u); cam.updateMatrixWorld()
    },
    tick(d, now, dt) {
      if (!fertig) bau()
      root.visible = true; const a = d.a, k = Math.min(1, dt * 10)
      griff.rotation.x += (Math.max(-1, Math.min(1, (a.wq ?? 0) / 1.1)) * 0.26 - griff.rotation.x) * k; griff.rotation.z += (Math.max(-1, Math.min(1, (a.wp ?? 0) / 2.4)) * 0.3 - griff.rotation.z) * k
      schub.position.set(-0.42, -0.485, -0.36 - a.thr * 0.2); schub.rotation.x = 0.18 - a.thr * 0.4
      const m = leiterMatrix(a.pitch, a.roll, kopf.x, kopf.y); leiter.matrix.set(m[0], m[1], m[2], m[3], m[4], m[5], 0, 0, 1)
      if (now - hudT > 66 || now < hudT) { hudT = now; zeichneHud(d, now) } else if (now - mfdT > 110 || now < mfdT) { mfdT = now; zeichneMfd(d, now) }
      root.updateMatrix(); root.updateMatrixWorld(true)
    },
  }
}
