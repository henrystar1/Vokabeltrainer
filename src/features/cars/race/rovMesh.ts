import type * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Batch } from './gfx/meshKit'
type THREE = typeof T
type G = T.Group

/** Zustand für die Animation. `greif` 0–1 = Greifvorgang, `yaw`/`pitch` = Blickrichtung der Kamera, `proben` = volle Röhren im Korb */
export interface RovLage { v: number; dreh: number; steig: number; greif: number; yaw: number; pitch: number; proben: number; tief: boolean; dt: number; sec: number }
export interface RovModell { g: G; tick: (l: RovLage) => void; /** Spitze des Greifers (Welt), solange er etwas hält */ hand: (out: T.Vector3) => T.Vector3 }

/** Haltungen des großen Arms: [Schulter seitlich, Schulter, Ellbogen, Hand, Finger offen] über den Greifvorgang */
export const ARM: ReadonlyArray<readonly [number, readonly [number, number, number, number, number]]> = [
  [0, [0.25, -0.75, 1.75, -0.5, 0.25]], [0.22, [0.05, 0.1, 0.35, 0.1, 1]], [0.4, [0, 0.42, 0.12, 0.2, 1]], [0.5, [0, 0.42, 0.12, 0.2, 0.12]],
  [0.72, [-0.35, -0.55, 1.5, 0.6, 0.12]], [0.86, [-0.62, -0.1, 2.05, 0.4, 0.12]], [0.92, [-0.62, -0.1, 2.05, 0.4, 1]], [1, [0.25, -0.75, 1.75, -0.5, 0.25]],
]
export function armHaltung(k: number): [number, number, number, number, number] {
  let i = 0; while (i < ARM.length - 2 && ARM[i + 1][0] <= k) i++
  const [a, p] = ARM[i], [b, q] = ARM[i + 1], u = Math.max(0, Math.min(1, (k - a) / (b - a))), s = u * u * (3 - 2 * u)
  return p.map((v, j) => v + (q[j] - v) * s) as [number, number, number, number, number]
}
/** hält der Greifer gerade eine Probe? */
export const haelt = (k: number): boolean => k > 0.48 && k < 0.9

/** Tauchroboter „KRAKE 7“: Auftriebskörper mit Schale, Glaskuppel mit beweglicher Kamera, acht Düsen mit drehenden Schrauben, zwei Greifarme, Probenkorb, Sonar und Lichtleisten */
export function baueRov(THREE: THREE): RovModell {
  const g = new THREE.Group(), M = (c: number, r = 0.5, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), L = (c: number) => new THREE.MeshBasicMaterial({ color: c })
  const schale = new THREE.MeshPhysicalMaterial({ color: 0xf2a313, roughness: 0.28, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.2 }), carbon = M(0x15191d, 0.45, 0.4), grau = M(0x39424a, 0.5, 0.5), titan = M(0xa9b4bb, 0.3, 0.85), gummi = M(0x0c0e10, 0.9, 0), weiss = M(0xeef2f4, 0.4), cyan = L(0x3fe6ff), lampe = L(0xf3fbff), rot = M(0xc9302a, 0.5)
  const b = new Batch(THREE), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const rb = (m: T.Material, w: number, h: number, d: number, r: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => b.geo(new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z, ry, rx, rz)
  const rohr = (m: T.Material, pts: Array<[number, number, number]>, r: number, seg = 24, to = b) => to.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.25), seg, r, 10), m)

  // ── Auftriebskörper: Seitenprofil mit flacher Nase und angeschnittenem Heck, oben zwei Rückenfinnen ──
  { const s = new THREE.Shape(); s.moveTo(-1.18, 0.28); s.lineTo(-1.02, 0.62); s.quadraticCurveTo(-0.92, 0.74, -0.7, 0.75); s.lineTo(0.35, 0.75); s.quadraticCurveTo(0.8, 0.73, 1.06, 0.44); s.quadraticCurveTo(1.14, 0.32, 1.02, 0.26); s.lineTo(-1.1, 0.22); s.closePath()
    const koerper = (m: T.Material, w: number, x: number) => { const e = new THREE.ExtrudeGeometry(s, { depth: w - 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 6, curveSegments: 20 }); e.translate(0, 0, -(w - 0.16) / 2); e.rotateY(-Math.PI / 2); b.geo(toCreasedNormals(e, 0.7), m, x, 0, 0) }
    for (const q of [-1, 1]) koerper(schale, 0.6, q * 0.42)
    // dunkler Kanal in der Mitte mit Lichtband
    rb(carbon, 0.3, 0.42, 1.95, 0.05, 0, 0.46, -0.05); b.box(cyan, 0.05, 0.015, 1.5, 0, 0.68, -0.1); for (let i = 0; i < 5; i++) rb(grau, 0.24, 0.05, 0.1, 0.02, 0, 0.665, -0.75 + i * 0.32)
    for (const q of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(0.55, 0); f.quadraticCurveTo(0.35, 0.1, 0.08, 0.3); f.lineTo(-0.1, 0.3); f.closePath(); const e = new THREE.ExtrudeGeometry(f, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); e.rotateY(-Math.PI / 2); b.geo(e, carbon, q * 0.56 + 0.02, 0.8, -1.0, 0, 0, 0); b.box(cyan, 0.02, 0.02, 0.24, q * 0.56, 1.11, -1.03)
      for (let i = 0; i < 4; i++) b.box(gummi, 0.02, 0.2, 0.07, q * 0.802, 0.5, -0.72 + i * 0.13, 0, 0.45); b.box(cyan, 0.02, 0.03, 0.95, q * 0.803, 0.34, 0.22); b.cyl(titan, 0.035, 0.035, 0.03, q * 0.8, 0.62, 0.55, 12, 0, Math.PI / 2) } }
  // ── Rahmen aus Carbonrohren mit Kufen ──
  for (const q of [-1, 1]) {
    rohr(carbon, [[q * 0.7, -0.5, 1.22], [q * 0.74, -0.68, 1.0], [q * 0.74, -0.7, 0], [q * 0.74, -0.68, -1.05], [q * 0.7, -0.52, -1.25]], 0.055, 36); for (const [y, z] of [[-0.5, 1.22], [-0.52, -1.25]]) b.geo(new THREE.SphereGeometry(0.062, 14, 10), schale, q * 0.7, y, z)
    for (const z of [0.72, -0.2, -0.95]) rohr(carbon, [[q * 0.74, -0.68, z], [q * 0.71, -0.2, z * 0.96], [q * 0.6, 0.3, z * 0.92]], 0.042, 14)
    rohr(titan, [[q * 0.72, -0.12, 0.72], [q * 0.74, -0.1, -0.2], [q * 0.72, -0.12, -0.95]], 0.022, 16); for (const z of [0.7, -0.7]) rb(gummi, 0.13, 0.08, 0.3, 0.03, q * 0.74, -0.72, z)
    // Druckbehälter für Elektronik und Akku
    b.cyl(titan, 0.13, 0.13, 1.35, q * 0.28, -0.12, -0.25, 24, Math.PI / 2); for (const z of [0.43, -0.93]) b.geo(new THREE.SphereGeometry(0.13, 20, 10), grau, q * 0.28, -0.12, z); for (const z of [0.2, -0.25, -0.7]) b.geo(new THREE.TorusGeometry(0.135, 0.018, 8, 24), rot, q * 0.28, -0.12, z)
    rohr(gummi, [[q * 0.28, 0.02, 0.3], [q * 0.4, 0.14, 0.1], [q * 0.55, 0.05, -0.1], [q * 0.6, 0.2, -0.3]], 0.018, 18); rohr(rot, [[q * 0.2, 0.0, -0.5], [q * 0.05, 0.14, -0.6], [0, 0.2, -0.8]], 0.014, 14)
  }
  for (const z of [0.72, -0.95]) rohr(carbon, [[-0.74, -0.45, z], [0, -0.42, z], [0.74, -0.45, z]], 0.035, 12)
  rb(grau, 0.62, 0.05, 1.3, 0.02, 0, -0.32, -0.3); rb(carbon, 0.5, 0.22, 0.7, 0.05, 0, -0.45, -0.55)
  // Kabelanschluss oben mit Knickschutz
  b.cyl(titan, 0.12, 0.09, 0.1, 0, 0.72, -0.25, 20); for (let i = 0; i < 4; i++) b.cyl(gummi, 0.07 - i * 0.008, 0.066 - i * 0.008, 0.035, 0, 0.79 + i * 0.045, -0.25, 14)
  // ── Scheinwerfer: Leiste mit vier Lampen, zwei Zielaser ──
  rohr(carbon, [[-0.62, 0.16, 1.02], [-0.3, 0.2, 1.2], [0.3, 0.2, 1.2], [0.62, 0.16, 1.02]], 0.03, 20)
  for (const [x, z] of [[-0.6, 1.05], [-0.36, 1.2], [0.36, 1.2], [0.6, 1.05]] as const) { b.cyl(grau, 0.07, 0.105, 0.16, x, 0.16, z, 22, Math.PI / 2); b.geo(new THREE.TorusGeometry(0.1, 0.016, 8, 24), titan, x, 0.16, z + 0.08); b.cyl(lampe, 0.088, 0.088, 0.012, x, 0.16, z + 0.082, 22, Math.PI / 2) }
  // ── Kuppel: Fassung, Kamera im Innern ──
  b.geo(new THREE.TorusGeometry(0.265, 0.035, 12, 40), titan, 0, 0.08, 0.95); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.cyl(grau, 0.014, 0.014, 0.05, Math.cos(a) * 0.265, 0.08 + Math.sin(a) * 0.265, 0.985, 8, Math.PI / 2) } b.cyl(carbon, 0.25, 0.25, 0.3, 0, 0.08, 0.8, 30, Math.PI / 2)
  const cyanRing = new THREE.MeshBasicMaterial({ color: 0x3fe6ff }), ring = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.013, 8, 40), cyanRing); ring.position.set(0, 0.08, 0.985); g.add(ring)
  const kuppel = new THREE.Mesh(new THREE.SphereGeometry(0.245, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfefff, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false })); kuppel.position.set(0, 0.08, 0.97); kuppel.renderOrder = 4; g.add(kuppel)
  const auge = new THREE.Group(); { const a = new Batch(THREE); a.geo(new RoundedBoxGeometry(0.2, 0.15, 0.14, 3, 0.03), weiss, 0, 0, 0); a.cyl(carbon, 0.062, 0.07, 0.08, 0, 0, 0.09, 24, Math.PI / 2); a.geo(new THREE.SphereGeometry(0.052, 20, 12), M(0x06131f, 0.05, 0.6), 0, 0, 0.115, 0, 0, 0, [1, 1, 0.5]); a.geo(new THREE.TorusGeometry(0.058, 0.008, 8, 24), cyan, 0, 0, 0.13); a.cyl(rot, 0.012, 0.012, 0.01, 0.075, 0.05, 0.072, 8, Math.PI / 2); a.build(auge) } auge.position.set(0, 0.08, 0.99); g.add(auge)
  // ── Probenkorb: Ausziehfach mit fünf Glasröhren ──
  rb(grau, 0.66, 0.05, 0.34, 0.02, 0, -0.5, 0.86); for (const z of [0.71, 1.01]) b.box(titan, 0.66, 0.03, 0.02, 0, -0.38, z); for (const x of [-0.33, 0.33]) b.box(titan, 0.02, 0.03, 0.32, x, -0.38, 0.86)
  const farben = [0xffd23f, 0xff8a4c, 0xf5a8ff, 0xff4d5e, 0x59f0a8], roehren = farben.map((c, i) => { const x = -0.25 + i * 0.125; b.cyl(titan, 0.05, 0.05, 0.03, x, -0.46, 0.86, 16); b.cyl(titan, 0.05, 0.05, 0.02, x, -0.27, 0.86, 16); const m = new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.35, roughness: 0.1, emissive: c, emissiveIntensity: 0 }), o = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.18, 16), m); o.position.set(x, -0.365, 0.86); g.add(o); return m })
  // ── Düsen: vier schräg für Fahrt und Drehung, vier senkrecht ──
  const props: Array<{ o: G; art: 'fahrt' | 'hoch'; s: number; w: number }> = [], blatt = (() => { const s = new THREE.Shape(); s.moveTo(0.02, -0.012); s.quadraticCurveTo(0.09, -0.06, 0.145, -0.035); s.lineTo(0.14, 0.035); s.quadraticCurveTo(0.08, 0.03, 0.02, 0.02); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false }); e.rotateX(0.5); return e })()
  const duese = (x: number, y: number, z: number, ry: number, rx: number, art: 'fahrt' | 'hoch', s: number) => {
    const o = new THREE.Group(), d = new Batch(THREE), pr = [[0.15, -0.09], [0.185, -0.07], [0.195, 0], [0.18, 0.08], [0.165, 0.1], [0.155, 0.07], [0.15, -0.09]].map(([r, h]) => new THREE.Vector2(r, h)), ge = new THREE.LatheGeometry(pr, 30); ge.rotateX(Math.PI / 2); d.geo(ge, carbon); d.geo(new THREE.TorusGeometry(0.17, 0.011, 8, 30), art === 'hoch' ? schale : cyan, 0, 0, 0.095); d.cyl(grau, 0.045, 0.035, 0.2, 0, 0, -0.06, 16, Math.PI / 2); for (let i = 0; i < 3; i++) d.box(grau, 0.3, 0.014, 0.05, 0, 0, -0.06, 0, 0, (i * Math.PI) / 3); d.build(o)
    const p = new THREE.Group(), q = new Batch(THREE); for (let i = 0; i < 4; i++) q.geo(blatt, titan, 0, 0, 0, 0, 0, (i * Math.PI) / 2); q.geo(new THREE.SphereGeometry(0.036, 14, 8), schale, 0, 0, 0.01); q.build(p); p.position.z = 0.03; o.add(p); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); g.add(o); props.push({ o: p, art, s, w: 0 })
  }
  for (const q of [-1, 1]) { duese(q * 0.56, -0.12, -1.12, Math.PI - q * 0.3, 0, 'fahrt', q); duese(q * 0.93, 0.02, 0.45, q * 0.35, 0, 'fahrt', -q); for (const z of [0.05, -0.62]) { duese(q * 0.98, 0.34, z, 0, -Math.PI / 2, 'hoch', q); b.box(carbon, 0.16, 0.05, 0.08, q * 0.8, 0.3, z) } b.box(carbon, 0.2, 0.05, 0.08, q * 0.78, 0.0, 0.45); b.box(carbon, 0.06, 0.2, 0.06, q * 0.56, 0.12, -1.05) }
  // ── Sonar: drehender Kopf auf dem Bug ──
  const sonar = new THREE.Group(); { const s = new Batch(THREE); s.cyl(carbon, 0.07, 0.07, 0.05, 0, 0, 0, 18); s.geo(new RoundedBoxGeometry(0.16, 0.07, 0.06, 3, 0.02), weiss, 0, 0.06, 0); s.box(cyan, 0.12, 0.012, 0.004, 0, 0.06, 0.032); s.build(sonar) } sonar.position.set(0, 0.72, 0.42); g.add(sonar)
  const blitz = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 })); blitz.position.set(0, 0.75, -0.95); g.add(blitz)

  // ── Greifarme ──
  const gelenk = (d: Batch, r: number, w: number) => { d.cyl(schale, r, r, w, 0, 0, 0, 22, 0, Math.PI / 2); d.cyl(titan, r * 0.55, r * 0.55, w + 0.03, 0, 0, 0, 16, 0, Math.PI / 2) }
  const machArm = (l1: number, l2: number, k: number) => {
    const schulter = new THREE.Group(), ell = new THREE.Group(), hand = new THREE.Group(), finger: G[] = [], halt = new THREE.Object3D()
    { const d = new Batch(THREE); gelenk(d, 0.085 * k, 0.15 * k); for (const s of [-1, 1]) d.geo(new RoundedBoxGeometry(0.03 * k, 0.09 * k, l1, 2, 0.012 * k), titan, s * 0.055 * k, 0, l1 / 2); d.cyl(carbon, 0.032 * k, 0.032 * k, l1 * 0.5, 0, 0.035 * k, l1 * 0.36, 14, Math.PI / 2); d.cyl(titan, 0.017 * k, 0.017 * k, l1 * 0.5, 0, 0.035 * k, l1 * 0.68, 12, Math.PI / 2); rohr(gummi, [[0.075 * k, 0.03, 0.05], [0.09 * k, 0.07, l1 * 0.5], [0.075 * k, 0.03, l1 * 0.95]], 0.011 * k, 14, d); d.build(schulter) }
    { const d = new Batch(THREE); gelenk(d, 0.07 * k, 0.17 * k); d.cyl(schale, 0.05 * k, 0.04 * k, l2 * 0.8, 0, 0, l2 * 0.45, 20, Math.PI / 2); for (const z of [0.3, 0.6]) d.geo(new THREE.TorusGeometry(0.05 * k, 0.01 * k, 8, 20), carbon, 0, 0, l2 * z); d.build(ell) } ell.position.z = l1; schulter.add(ell)
    { const d = new Batch(THREE); d.cyl(carbon, 0.055 * k, 0.055 * k, 0.08 * k, 0, 0, 0, 20, Math.PI / 2); d.geo(new THREE.TorusGeometry(0.056 * k, 0.008 * k, 8, 22), cyan, 0, 0, 0.03 * k); d.cyl(titan, 0.045 * k, 0.07 * k, 0.06 * k, 0, 0, 0.07 * k, 20, Math.PI / 2); d.build(hand) } hand.position.z = l2; ell.add(hand)
    for (let i = 0; i < 3; i++) { const f = new THREE.Group(), d = new Batch(THREE), a = new THREE.Group(); d.geo(new RoundedBoxGeometry(0.035 * k, 0.028 * k, 0.15 * k, 2, 0.01 * k), titan, 0, 0.02 * k, 0.07 * k, 0, -0.35); d.geo(new RoundedBoxGeometry(0.03 * k, 0.024 * k, 0.13 * k, 2, 0.01 * k), carbon, 0, 0.012 * k, 0.19 * k, 0, 0.5); d.box(rot, 0.026 * k, 0.012 * k, 0.05 * k, 0, -0.022 * k, 0.235 * k, 0, 0.5); d.build(f); a.rotation.z = (i * Math.PI * 2) / 3; f.position.set(0, 0.05 * k, 0.09 * k); a.add(f); hand.add(a); finger.push(f) }
    halt.position.z = 0.26 * k; hand.add(halt); return { schulter, ell, hand, finger, halt }
  }
  const A = machArm(0.62, 0.55, 1), B = machArm(0.46, 0.4, 0.8); A.schulter.position.set(0.5, -0.22, 1.0); B.schulter.position.set(-0.52, -0.24, 0.98); g.add(A.schulter, B.schulter); for (const x of [0.5, -0.52]) { rb(carbon, 0.22, 0.2, 0.2, 0.04, x, -0.22, 0.9); b.cyl(titan, 0.06, 0.06, 0.24, x, -0.22, 0.93, 18) }
  const setz = (a: typeof A, p: readonly number[], dreh = 0) => { a.schulter.rotation.set(p[1], p[0], 0, 'YXZ'); a.ell.rotation.x = p[2]; a.hand.rotation.set(p[3], 0, dreh, 'XYZ'); for (const f of a.finger) f.rotation.x = -0.75 * p[4] + 0.12 }

  // Lichtkegel, Zielaser
  const kegel = new THREE.Mesh(new THREE.ConeGeometry(4.2, 14, 30, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 7.4), new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); kegel.position.set(0, 0.1, 1.1); g.add(kegel)
  const laser = new THREE.Group(); for (const x of [-0.16, 0.16]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 5, 6).rotateX(Math.PI / 2).translate(0, 0, 2.5), new THREE.MeshBasicMaterial({ color: 0x4dff7a, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); l.position.set(x, -0.12, 1.12); laser.add(l); b.cyl(grau, 0.025, 0.025, 0.1, x, -0.12, 1.08, 12, Math.PI / 2) } laser.rotation.x = 0.1; g.add(laser)
  { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); if (x) { x.fillStyle = '#14181c'; x.font = '900 78px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('KRAKE 7', 256, 52) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }); for (const q of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.146), m); o.position.set(q * 0.806, 0.5, 0.2); o.rotation.y = (q * Math.PI) / 2; g.add(o) } }
  for (const o of b.build(g)) o.castShadow = o.receiveShadow = true

  let sv = 0, sd = 0, sh = 0
  return {
    g,
    hand: (out) => { A.halt.updateWorldMatrix(true, false); return out.setFromMatrixPosition(A.halt.matrixWorld) },
    tick(l) {
      const e = Math.min(1, l.dt * 5); sv += (l.v - sv) * e; sd += (l.dreh - sd) * e; sh += (l.steig - sh) * e
      for (const p of props) { p.w += ((p.art === 'hoch' ? sh * 9 : sv * 4 + sd * p.s * 14) + (l.tief ? 3 : 0)) * l.dt * 1.6; p.o.rotation.z = p.w }
      auge.rotation.set(-l.pitch * 0.7 + Math.sin(l.sec * 0.7) * 0.04, Math.max(-0.8, Math.min(0.8, l.yaw)), 0, 'YXZ'); sonar.rotation.y = l.sec * 2.4; blitz.visible = l.sec % 1.6 < 0.14
      const pu = 0.65 + 0.35 * Math.sin(l.sec * (l.greif ? 12 : 2.4)); cyanRing.color.setRGB(0.25 * pu, 0.9 * pu, pu)
      setz(A, armHaltung(l.greif), l.greif > 0.2 && l.greif < 0.5 ? (l.greif - 0.2) * 7 : 0); const w = Math.sin(l.sec * 0.9) * 0.05, h = l.greif ? 1 : 0; setz(B, [-0.2 + w - h * 0.1, -0.7 + h * 0.5 + w, 1.7 - h * 0.7, -0.4, 0.3 + 0.25 * Math.max(0, Math.sin(l.sec * 1.3))])
      kegel.visible = laser.visible = l.tief; roehren.forEach((m, i) => { const an = i < l.proben; m.emissiveIntensity = an ? 0.9 + 0.2 * Math.sin(l.sec * 3 + i) : 0; m.opacity = an ? 0.9 : 0.35 })
    },
  }
}
