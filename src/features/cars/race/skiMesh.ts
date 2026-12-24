import type * as T from 'three'
import { AREAS, LOOP_T, PYLONS, SKI, axisOf, cablePoint, cabinState, loopAt, skiSpots, stationPos } from './skiarea'
import { hillH } from './mountains'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch, bakeStatic, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { GATE_HALF, skiGates } from './skirun'
import { KICKERS, MOGULS, alongLine, lineLen } from './skislope'
type THREE = typeof T

/** Skifahrer-Modell (gleiche Schnittstelle wie die Zweirad-Modelle): Fahrer in geduckter Haltung auf zwei Skiern, Stöcke in den Händen. */
export function buildSkier(THREE: THREE, color: string): T.Group {
  const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean)
  const m = (c: number | string, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r })
  const ski = m(color, 0.3), dark = m(0x111827), suit = m(0xef4444), skin = m(0xf1c7a0), helm = m(0xf8fafc, 0.3), pole = m(0xcbd5e1, 0.4)
  const riderG = new THREE.Group()
  const add = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, rx = 0, rz = 0, who: T.Object3D = lean) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); who.add(o); return o }
  for (const sx of [-0.14, 0.14]) {
    add(new THREE.BoxGeometry(0.1, 0.03, 1.7), ski, sx, 0.04, 0.05)
    add(new THREE.BoxGeometry(0.1, 0.03, 0.25), ski, sx, 0.1, 0.95, -0.5)
    add(new THREE.BoxGeometry(0.12, 0.1, 0.3), dark, sx, 0.12, 0)
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 6), suit, sx, 0.38, 0.05, 0.25, 0, riderG)
  }
  lean.add(riderG)
  const torso = add(new THREE.CylinderGeometry(0.15, 0.18, 0.6, 8), suit, 0, 0.88, 0.12, 0.7, 0, riderG)
  add(new THREE.SphereGeometry(0.12, 10, 8), skin, 0, 1.2, 0.34, 0, 0, riderG)
  add(new THREE.SphereGeometry(0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), helm, 0, 1.23, 0.33, 0, 0, riderG)
  add(new THREE.BoxGeometry(0.2, 0.06, 0.04), dark, 0, 1.2, 0.46, 0, 0, riderG)
  for (const sx of [-0.28, 0.28]) {
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 5), suit, sx * 0.8, 0.98, 0.3, 1.0, 0, riderG)
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 4), pole, sx * 1.3, 0.55, 0.45, -0.25, 0, riderG)
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.9), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; g.add(shadow)
  g.userData.rider = riderG; g.userData.wheels = []; g.userData.lean = lean; g.userData.paint = ski; g.userData.paint0 = new THREE.Color(color); g.userData.body = torso; g.userData.len = 1.9; g.userData.wid = 0.6
  return g
}

/** Eigene Figur (mit eigenem Skin) auf die Ski stellen: Knie gebeugt, Oberkörper nach vorn, Stöcke in den Händen */
export function putOnSkis(THREE: THREE, ski: T.Group, w: T.Group): void {
  const rd = ski.userData.rider as T.Group; for (const o of [...rd.children]) rd.remove(o)
  const u = w.userData as Record<string, T.Group>, inner = w.children[0] as T.Group, human = !!u.kneeL
  w.position.set(0, human ? -0.1 : 0.12, human ? -0.34 : 0.05); inner.rotation.order = 'YXZ'; inner.rotation.x = human ? 0.42 : 0.24
  const pole = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 }), grip = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.8 })
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1
    if (human) { u[`leg${s}`].rotation.x = -1.05; u[`knee${s}`].rotation.x = 1.0; u[`arm${s}`].rotation.x = -0.75; u[`arm${s}`].rotation.z = sg * 0.28; u[`elbow${s}`].rotation.x = -1.0 }
    else { u[`leg${s}`].rotation.x = -0.24; u[`arm${s}`].rotation.x = -0.95; u[`arm${s}`].rotation.z = sg * 0.22 }
    const g = new THREE.Group(), st = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 1.15, 6), pole), gr = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8), grip), pl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 10), grip)
    st.position.y = -0.5; pl.position.y = -1.0; g.add(st, gr, pl); g.position.set(sg * (human ? 0.4 : 0.46), human ? 0.98 : 0.98, human ? 0.42 : 0.5); g.rotation.set(0.75, 0, sg * 0.1); rd.add(g)
  }
  rd.add(w); ski.userData.skiMan = w
}

/** Moderne 8er-Gondel: Bodenwanne, Panoramascheiben, Sitzbänke, zwei Schiebetüren (öffnen sich in der Station), Gehänge mit Seilklemme. Kabinenboden bei y = −1,95. */
function cabinModel(THREE: THREE, color: number): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE)
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.2, clearcoat: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: 0x8b949c, roughness: 0.35, metalness: 0.8 }), seat = new THREE.MeshStandardMaterial({ color: 0x3b424a, roughness: 0.9 })
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fbfca, transparent: true, opacity: 0.26, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide })
  // Fahrtrichtung +z: Länge 3,0 m, Breite 2,2 m
  b.box(dark, 2.0, 0.08, 2.8, 0, -1.99, 0); for (const s of [-1, 1]) { b.geo(new RoundedBoxGeometry(2.2, 0.62, 0.12, 3, 0.05), paint, 0, -1.68, s * 1.45); b.geo(new THREE.BoxGeometry(2.1, 1.3, 0.03), glass, 0, -0.75, s * 1.45); b.box(seat, 1.9, 0.09, 0.45, 0, -1.5, s * 1.15); b.box(seat, 1.9, 0.5, 0.07, 0, -1.2, s * 1.37) }
  b.geo(new RoundedBoxGeometry(2.24, 0.22, 3.04, 4, 0.1), paint, 0, 0.02, 0)
  for (const sx of [-1, 1]) for (const z of [-1.44, -0.62, 0.62, 1.44]) b.box(paint, 0.07, 2.0, 0.07, sx * 1.07, -0.97, z)
  for (const sx of [-1, 1]) for (const z of [-1.03, 1.03]) { b.box(paint, 0.05, 0.62, 0.8, sx * 1.08, -1.68, z); b.box(glass, 0.03, 1.3, 0.8, sx * 1.08, -0.75, z) }
  for (const sx of [-1, 1]) b.box(steel, 0.12, 0.05, 1.7, sx * 1.16, -0.38, 0); b.box(steel, 0.08, 0.5, 0.5, 1.16, -1.55, -1.1) // Skiköcher
  b.cyl(steel, 0.06, 0.06, 2.6, 0, 1.4, 0, 12); b.box(steel, 0.5, 0.1, 0.9, 0, 0.16, 0); b.box(dark, 0.2, 0.28, 0.75, 0, 2.72, 0); for (const z of [-0.3, 0.3]) b.cyl(steel, 0.13, 0.13, 0.1, 0.12, 2.75, z, 16, 0, Math.PI / 2)
  b.build(g)
  const doors: T.Group[] = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const d = new THREE.Group(), db = new Batch(THREE); db.box(paint, 0.05, 0.62, 0.62, 0, -1.68, 0); db.box(glass, 0.03, 1.32, 0.6, 0, -0.75, 0); db.box(dark, 0.05, 1.95, 0.03, 0, -1.0, -sz * 0.3); db.build(d); d.position.set(sx * 1.12, 0, sz * 0.31); d.userData.z0 = sz * 0.31; d.userData.sz = sz; g.add(d); doors.push(d) }
  g.userData.doors = doors; setShadow(g)
  return g
}

function bannerTex(THREE: THREE, text: string): T.CanvasTexture { const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d')!; g.fillStyle = '#c81e28'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#fff'; for (let i = 0; i < 16; i++) if (i % 2) { g.fillRect(i * 12, 0, 12, 96); g.fillRect(1024 - i * 12, 0, 12, 96) } g.font = 'bold 74px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
const AREA_NAMES = ['Westgipfel', 'Ostgipfel', 'Hochgipfel']
function stationSign(THREE: THREE, line1: string, line2: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#b91c1c'); gr.addColorStop(1, '#7f1d1d')
  g.fillStyle = gr; g.fillRect(0, 0, 512, 160)
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 150, 512, 10)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'
  g.font = 'bold 66px sans-serif'; g.fillText(line1, 256, 62)
  g.fillStyle = '#fde68a'; g.font = 'bold 36px sans-serif'; g.fillText(line2, 256, 118)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Seilbahnstation: offene Halle mit geschwungenem Holzdach. Man geht seitlich hinein, die Kabinen laufen um die Seilscheibe und halten die Türen offen. Lokal zeigt +z zur Bahn; Maße passend zu ST_WALLS. */
function stationModel(THREE: THREE, st: 'tal' | 'berg', area: number): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE)
  const std = (color: number, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const deck = withSurface(THREE, std(0xa09d97), 'concrete', { bump: 0.02 }), base = withSurface(THREE, std(0x6f6a62), 'rock', { bump: 0.06 }), wood = withSurface(THREE, std(0x8a5a34), 'wood', { bump: 0.03 }), pale = withSurface(THREE, std(0xb98a56), 'wood', { bump: 0.02 }), steel = std(0x3a4148, 0.4, 0.75), roofM = std(0x4a4f55, 0.45, 0.6), yellow = std(0xe2b21a, 0.6), red = std(0xb3261e, 0.45), rubber = std(0x1c1e21, 0.95)
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xa8c6d0, transparent: true, opacity: 0.28, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }), lamp = new THREE.MeshBasicMaterial({ color: 0xfff1cf })
  const R = SKI.loopR
  b.box(deck, 26, 0.5, 36, 0, 0.25, -12); b.box(base, 25.6, 14, 35.6, 0, -7, -12)
  // Rampen/Stufen an den beiden Seiteneingängen und vorn
  for (const s of [-1, 1]) { b.box(deck, 1.6, 0.25, 6, s * 13.7, 0.12, -9.75); b.box(yellow, 0.18, 0.02, 6, s * 12.9, 0.51, -9.75) }
  // Kabinen-Fahrweg: Gummibelag im Bogen, gelbe Sicherheitslinie innen und außen
  b.geo(new THREE.RingGeometry(R - 1.6, R + 1.6, 40, 1, Math.PI, Math.PI), rubber, 0, 0.515, 0, 0, -Math.PI / 2, 0, [1, -1, 1]); for (const s of [-1, 1]) b.box(rubber, 3.2, 0.02, 6, s * R, 0.505, 3)
  for (const r of [R - 1.75, R + 1.75]) { b.geo(new THREE.RingGeometry(r - 0.08, r + 0.08, 48, 1, Math.PI, Math.PI), yellow, 0, 0.525, 0, 0, -Math.PI / 2, 0, [1, -1, 1]); for (const s of [-1, 1]) b.box(yellow, 0.16, 0.02, 6, s * r, 0.515, 3) }
  // Antrieb: Sockel, Umlenkscheibe mit Speichen, Motorhaube, Reifenförderer über dem Kabinenweg
  const wy = 5.15
  b.geo(new RoundedBoxGeometry(2.4, 2.2, 2.4, 3, 0.15), red, 0, 1.6, 0); b.cyl(steel, 0.4, 0.5, 2.6, 0, 3.8, 0, 18)
  b.geo(new THREE.TorusGeometry(R, 0.16, 12, 56), steel, 0, wy, 0, 0, Math.PI / 2); b.geo(new THREE.TorusGeometry(R - 0.25, 0.1, 10, 56), red, 0, wy, 0, 0, Math.PI / 2); for (let i = 0; i < 10; i++) b.box(steel, R * 2 - 0.3, 0.1, 0.16, 0, wy, 0, (i * Math.PI) / 10); b.cyl(steel, 0.7, 0.7, 0.4, 0, wy, 0, 24)
  for (let i = 0; i <= 14; i++) { const a = Math.PI + (i / 14) * Math.PI; b.cyl(rubber, 0.24, 0.24, 0.14, Math.cos(a) * (R + 0.45), wy + 0.55, Math.sin(a) * (R + 0.45), 14, Math.PI / 2, 0) }
  // Tragwerk: Leimholzbinder auf Stahlstützen, geschwungenes Dach
  const Z = [-14, -8, -2, 4.5], roofY = (x: number) => 7.2 + 2.0 * Math.cos((x / 14) * 1.35)
  for (const z of Z) { for (const s of [-1, 1]) { b.box(steel, 0.35, 7.6, 0.35, s * 11.7, 4.3, z); b.box(steel, 0.18, 3.2, 0.18, s * 10.4, 6.6, z, 0, 0, s * 0.8) } for (let i = 0; i < 12; i++) { const x0 = -13.5 + i * 2.25, x1 = x0 + 2.25, y0 = roofY(x0), y1 = roofY(x1); b.box(pale, Math.hypot(2.25, y1 - y0) + 0.05, 0.55, 0.3, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(y1 - y0, 2.25)) } }
  for (let i = 0; i < 18; i++) { const x0 = -14.4 + i * 1.6, x1 = x0 + 1.6, y0 = roofY(x0) + 0.4, y1 = roofY(x1) + 0.4, L = Math.hypot(1.6, y1 - y0) + 0.03; b.box(roofM, L, 0.14, 24, (x0 + x1) / 2, (y0 + y1) / 2 + 0.05, -4, 0, 0, Math.atan2(y1 - y0, 1.6)); b.box(pale, L, 0.05, 23.6, (x0 + x1) / 2, (y0 + y1) / 2 - 0.08, -4, 0, 0, Math.atan2(y1 - y0, 1.6)) }
  // Seitenwände aus Glas mit Pfosten, dazwischen die Eingänge mit Drehkreuzen
  for (const s of [-1, 1]) { for (const [z0, z1] of [[-15, -12.5], [-7, 5.5]] as const) { b.box(glass, 0.05, 4.4, z1 - z0, s * 12.3, 2.75, (z0 + z1) / 2); b.box(steel, 0.12, 0.12, z1 - z0, s * 12.3, 4.98, (z0 + z1) / 2); b.box(steel, 0.14, 0.3, z1 - z0, s * 12.3, 0.65, (z0 + z1) / 2); for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / Math.max(1, Math.round((z1 - z0) / 2))) b.box(steel, 0.12, 4.5, 0.12, s * 12.3, 2.75, z) }
    b.box(red, 0.3, 0.7, 5.5, s * 12.35, 5.4, -9.75); for (const z of [-12.2, -7.3]) { b.geo(new RoundedBoxGeometry(0.9, 1.05, 0.28, 2, 0.06), steel, s * 11.4, 1.02, z); b.cyl(lamp, 0.05, 0.05, 0.02, s * 11.4, 1.56, z, 12) } }
  // Betriebsgebäude: Holzschalung, Kassenfenster, Türen, Vordach, Anzeigen
  b.box(wood, 24, 5.6, 15, 0, 3.3, -22.5); b.box(roofM, 25, 0.35, 16, 0, 6.25, -22.5); b.box(base, 24.2, 0.9, 15.2, 0, 0.9, -22.5)
  for (const x of [-7.5, -3.8]) { b.box(steel, 2.6, 1.7, 0.12, x, 2.4, -14.97); b.box(glass, 2.4, 1.5, 0.04, x, 2.4, -14.88); b.box(lamp, 2.3, 0.08, 0.05, x, 3.1, -14.86); b.box(pale, 2.8, 0.1, 0.5, x, 1.5, -14.75) }
  for (const x of [3.6, 8.2]) { b.box(steel, 1.5, 2.4, 0.12, x, 1.75, -14.97); b.box(glass, 1.25, 2.1, 0.05, x, 1.7, -14.9) }
  // Bänke, Skiständer, Leuchten
  for (const x of [-1.2, 1.2]) { b.box(pale, 2, 0.1, 0.5, x, 0.98, -13.6); for (const q of [-0.8, 0.8]) b.box(steel, 0.08, 0.45, 0.4, x + q, 0.72, -13.6) }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const c = [0x2563eb, 0xdc2626, 0xf59e0b, 0x16a34a, 0x7c3aed, 0x0ea5e9][i]; b.box(std(c, 0.35), 0.1, 1.75, 0.03, s * 11.85, 1.45, -6.4 + i * 0.35, 0, 0, s * 0.12) }
  for (const s of [-1, 1]) for (const z of [-11, -5, 1]) b.box(lamp, 0.25, 0.06, 2.6, s * 8.5, roofY(8.5) - 0.45, z)
  const board = (l1: string, l2: string, w: number, x: number, y: number, z: number, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3125), new THREE.MeshBasicMaterial({ map: stationSign(THREE, l1, l2) })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m) }
  const name = AREA_NAMES[area] ?? ''
  board(st === 'tal' ? 'TALSTATION' : 'BERGSTATION', `Gondelbahn ${name}`, 8, 0, 4.9, -14.85); for (const s of [-1, 1]) board('EINGANG', st === 'tal' ? `hinauf zum ${name}` : 'hinunter ins Tal', 4.6, s * 12.56, 5.75, -9.75, (s * Math.PI) / 2)
  board(st === 'tal' ? 'TALSTATION' : 'BERGSTATION', name, 9, 0, 7.6, 4.9)
  if (st === 'berg') { // Panorama-Terrasse auf dem Betriebsgebäude
    b.box(pale, 24, 0.12, 15, 0, 6.5, -22.5); for (const [x, z, w, d] of [[0, -30, 24, 0.06], [-12, -22.5, 0.06, 15], [12, -22.5, 0.06, 15]] as const) { b.box(glass, w, 1, d, x, 7.1, z); b.box(steel, Math.max(w, 0.1), 0.08, Math.max(d, 0.1), x, 7.62, z) }
    for (const x of [-8, -3, 3, 8]) { b.cyl(steel, 0.04, 0.04, 2.4, x, 7.7, -23, 8); b.geo(new THREE.ConeGeometry(1.5, 0.5, 8), x % 2 ? red : yellow, x, 9, -23); b.cyl(pale, 0.55, 0.55, 0.06, x, 7.3, -23, 18) }
  }
  for (const s of [-1, 1]) { b.cyl(steel, 0.09, 0.06, 11, s * 15.5, 5, 4, 10); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 8, 1), new THREE.MeshStandardMaterial({ color: s > 0 ? 0xb3261e : 0xe8e8e4, side: THREE.DoubleSide, roughness: 0.9 })); const fp = f.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 2.6) * 0.16); f.position.set(s * 15.5 + 1.35, 9.5, 4); g.add(f) }
  b.build(g); setShadow(g)
  return g
}

/** Stationen, Pylonen, Seilschleife, Kabinen, Skipisten-Fähnchen, Schanzen und Buckel für alle Skigebiete. Rückgabe: tick(ms) bewegt die Kabinen. */
export function buildSkiArea(THREE: THREE, scene: T.Scene): { tick: (ms: number) => void; dispose: () => void } {
  const root = new THREE.Group(); scene.add(root)
  const steel = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 }), cableM = new THREE.MeshBasicMaterial({ color: 0x1f2937 })
  for (const A of AREAS) {
    const { ex, ez } = axisOf(A.i)
    for (const st of ['tal', 'berg'] as const) {
      const p = stationPos(st, A.i), gy = hillH(p.x, p.z), m = stationModel(THREE, st, A.i)
      const ox = st === 'tal' ? ex : -ex, oz = st === 'tal' ? ez : -ez
      m.position.set(p.x, gy, p.z); m.rotation.y = Math.atan2(ox, oz); root.add(m)
    }
  }
  for (const s of skiSpots()) {
    if (s.kind === 'gondola') continue
    const gy = hillH(s.x, s.z), c = s.kind === 'ski' ? 0x38bdf8 : 0xf97316, { ex, ez } = axisOf(s.area)
    const rack = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 0.35), new THREE.MeshStandardMaterial({ color: c })); rack.position.set(s.x, gy + 0.6, s.z); rack.rotation.y = Math.atan2(ex, ez) + Math.PI / 2; root.add(rack)
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), steel); sign.position.set(s.x + 2.8 * ex, gy + 1.3, s.z + 2.8 * ez); root.add(sign)
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 0.12), new THREE.MeshStandardMaterial({ color: c })); board.position.set(s.x + 2.8 * ex, gy + 2.8, s.z + 2.8 * ez); board.rotation.y = Math.atan2(ex, ez) + Math.PI / 2; root.add(board)
  }
  // Pylonen mit Querträger (tragen beide Seilstränge)
  for (const A of AREAS) {
    const { ex, ez } = axisOf(A.i)
    for (const sPyl of PYLONS) {
      const c = cablePoint(sPyl, A.i), gy = hillH(c.x, c.z), top = c.y + 2.9 + 1.5
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, top - gy, 8), steel); pole.position.set(c.x, (gy + top) / 2, c.z); root.add(pole)
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, SKI.loopR * 2 + 3), steel); bar.position.set(c.x, top - 0.3, c.z); bar.rotation.y = Math.atan2(ex, ez); root.add(bar)
    }
  }
  // Seilschleife (Auffahrt, Abfahrt und Halbkreise um die Scheiben) als Zylinder-Segmente nach der Zeitfunktion der Kabinen
  const N = 220, segGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 4)
  const cable = new THREE.InstancedMesh(segGeo, cableM, N * AREAS.length); cable.frustumCulled = false
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  for (const A of AREAS) for (let i = 0; i < N; i++) {
    const a = loopAt((i / N) * LOOP_T, A.i), b = loopAt(((i + 1) / N) * LOOP_T, A.i)
    const P = new THREE.Vector3(a.x, a.y + 2.9, a.z), Q = new THREE.Vector3(b.x, b.y + 2.9, b.z), d = Q.clone().sub(P), len = d.length()
    q.setFromUnitVectors(up, d.normalize()); m4.compose(P.clone().addScaledVector(d, len / 2), q, new THREE.Vector3(1, len, 1)); cable.setMatrixAt(A.i * N + i, m4)
  }
  root.add(cable)
  // Randstangen der Pisten, Slalomtore, Start- und Zielbogen
  const parts: T.Object3D[] = [], put = (geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; root.add(o); parts.push(o) }
  const redM = new THREE.MeshStandardMaterial({ color: 0xd3202a, roughness: 0.6, side: THREE.DoubleSide }), blueM = new THREE.MeshStandardMaterial({ color: 0x1d5fd0, roughness: 0.6, side: THREE.DoubleSide }), orange = new THREE.MeshStandardMaterial({ color: 0xf07818, roughness: 0.7 })
  const poleG = new THREE.CylinderGeometry(0.04, 0.04, 2, 6), gateG = new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8), panel = new THREE.PlaneGeometry(0.75, 0.55)
  for (const A of AREAS) {
    const L = lineLen(A.piste)
    for (let s = 20; s < L - 20; s += 34) { const p = alongLine(A.piste, s); for (const o of [-12.5, 12.5]) { const x = p.x - p.dz * o, z = p.z + p.dx * o; put(poleG, orange, x, hillH(x, z) + 0.9, z) } }
    for (const q of skiGates(A.i)) for (const o of [-GATE_HALF, GATE_HALF]) { const m = q.red ? redM : blueM, ry = Math.atan2(-q.nz, q.nx); for (const w of [-0.38, 0.38]) { const x = q.x + q.nx * (o + w), z = q.z + q.nz * (o + w); put(gateG, m, x, hillH(x, z) + 0.9, z) } const x = q.x + q.nx * o, z = q.z + q.nz * o; put(panel, m, x, hillH(x, z) + 1.45, z, ry) }
    for (const [s, txt] of [[16, 'START'], [L - 16, 'ZIEL']] as const) { const p = alongLine(A.piste, s), y = hillH(p.x, p.z), ry = Math.atan2(-p.dx, -p.dz); for (const o of [-9, 9]) { const x = p.x - p.dz * o, z = p.z + p.dx * o; put(new THREE.CylinderGeometry(0.16, 0.2, 5, 10), redM, x, hillH(x, z) + 2.3, z) } const bm = new THREE.MeshBasicMaterial({ map: bannerTex(THREE, txt) }); for (const f of [0, Math.PI]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.7), bm); sg.position.set(p.x, y + 4.6, p.z); sg.rotation.y = ry + f; root.add(sg) } }
    for (let i = 0; i < A.trail.length - 1; i += 6) { const [x, z] = A.trail[i]; put(poleG, blueM, x, hillH(x, z + 5.5) + 0.9, z + 5.5) }
  }
  bakeStatic(THREE, parts, root)
  // Schanzen und Buckel: Geländeflicken aus derselben Höhenfunktion wie die Physik (was man sieht, ist auch fahrbar)
  const patch = (x0: number, x1: number, z0: number, z1: number, step: number, color: number): T.Mesh => {
    const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), pos: number[] = [], idx: number[] = []
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = x0 + (i / nx) * (x1 - x0), z = z0 + (j / nz) * (z1 - z0); pos.push(x, hillH(x, z) + 0.04, z) }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; idx.push(a, b, c, b, d, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mesh.frustumCulled = false; return mesh
  }
  const lipM = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 })
  for (const k of KICKERS) {
    const xs = [k.x, k.x + k.dx * k.len, k.x - k.dz * k.w / 2, k.x + k.dz * k.w / 2, k.x + k.dx * k.len - k.dz * k.w / 2, k.x + k.dx * k.len + k.dz * k.w / 2]
    const zs = [k.z, k.z + k.dz * k.len, k.z + k.dx * k.w / 2, k.z - k.dx * k.w / 2, k.z + k.dz * k.len + k.dx * k.w / 2, k.z + k.dz * k.len - k.dx * k.w / 2]
    root.add(patch(Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1, 0.8, k.kind === 'piste' ? 0xf8fafc : 0x8a6a45))
    // rote Kante an der Abbruchstelle
    const lip = new THREE.Mesh(new THREE.BoxGeometry(k.w, 0.18, 0.25), lipM)
    const lx = k.x + k.dx * (k.len + 0.1), lz = k.z + k.dz * (k.len + 0.1)
    lip.position.set(lx, hillH(lx - k.dx * 0.5, lz - k.dz * 0.5) + 0.1, lz); lip.rotation.y = Math.atan2(k.dx, k.dz); root.add(lip)
  }
  // Buckelfelder: Mulden pro Pistenstück zusammenfassen (Gruppen ab 40 m Abstand)
  const groups: Array<typeof MOGULS> = []
  for (const m of MOGULS) { const g = groups.find((q) => q.some((n) => Math.hypot(n.x - m.x, n.z - m.z) < 40)); if (g) g.push(m); else groups.push([m]) }
  for (const g of groups) {
    const xs = g.map((m) => m.x), zs = g.map((m) => m.z), r = g[0].r + 1
    root.add(patch(Math.min(...xs) - r, Math.max(...xs) + r, Math.min(...zs) - r, Math.max(...zs) + r, 1.2, 0xf1f5f9))
  }
  const cabs: Array<{ m: T.Group; a: number; k: number }> = []
  for (const A of AREAS) for (let k = 0; k < SKI.cabins; k++) { const m = cabinModel(THREE, [0xb3261e, 0x1f5fae, 0xd9a11a][A.i]); root.add(m); cabs.push({ m, a: A.i, k }) }
  const tick = (ms: number) => {
    for (const c of cabs) { const st = cabinState(ms, c.k, c.a); c.m.position.set(st.x, st.y + 0.2, st.z); c.m.rotation.y = st.h; c.m.rotation.z = st.docked ? 0 : Math.sin(ms / 900 + c.k) * 0.025; const far = st.docked ? 1 : 0, u = c.m.userData as { open?: number; doors: T.Group[] }; u.open = (u.open ?? 0) + (far - (u.open ?? 0)) * 0.08; for (const d of u.doors) d.position.z = (d.userData.z0 as number) + (d.userData.sz as number) * 0.6 * u.open }
  }
  tick(Date.now())
  return { tick, dispose: () => { scene.remove(root) } }
}
