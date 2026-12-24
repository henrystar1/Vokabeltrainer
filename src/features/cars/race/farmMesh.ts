import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch } from './gfx/meshKit'
import { crownGeometry, leafMaterial } from './gfx/foliage'
import type * as T from 'three'
import { ANIMALS, FARM, FARM_NAME, TRACTOR_HOME, animalAt, type AnimalKind } from './farm'

type THREE = typeof T

export interface FarmView {
  tick: (sec: number) => void
  /** Traktor (Blickrichtung +z); wird beim Fahren vom Spiel bewegt */
  tractor: T.Group
  /** Neues Reitpferd-Modell (Füße bei y = 0) */
  makeHorse: () => T.Group
  /** Pflügt Furchen an (x,z); gibt den Fortschritt 0..1 zurück oder null, wenn außerhalb des Ackers */
  plow: (x: number, z: number) => number | null
  /** Acker zurücksetzen (neue Saat) */
  resetField: () => void
}

function signTexture(THREE: THREE): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#7a4a22'; g.fillRect(0, 0, 512, 128)
  g.strokeStyle = '#f3d9a4'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116)
  g.fillStyle = '#fff3d0'; g.font = 'bold 66px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(FARM_NAME, 256, 68)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Tiermodell (Blickrichtung +z, Füße bei y = 0). */
function animalModel(THREE: THREE, kind: AnimalKind): T.Group {
  const g = new THREE.Group()
  const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c })
  const box = (c: number, w: number, h: number, d: number, x: number, y: number, z: number): T.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); g.add(m); return m
  }
  const legs = (c: number, lx: number, lz: number, h: number, w = 0.2) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(c, w, h, w, sx * lx, h / 2, sz * lz) }
  if (kind === 'cow') {
    legs(0xf2f2f2, 0.38, 0.8, 0.8, 0.22)
    box(0xf5f5f5, 1.0, 0.95, 2.0, 0, 1.2, 0)
    box(0x222222, 1.02, 0.5, 0.7, 0, 1.3, 0.3); box(0x222222, 0.5, 0.4, 0.6, 0.3, 1.45, -0.6)
    box(0xf5f5f5, 0.6, 0.6, 0.7, 0, 1.55, 1.25); box(0xe8a0a0, 0.4, 0.25, 0.2, 0, 1.4, 1.62)
    box(0xe9e2c8, 0.1, 0.25, 0.1, 0.25, 1.95, 1.2); box(0xe9e2c8, 0.1, 0.25, 0.1, -0.25, 1.95, 1.2)
    box(0x222222, 0.08, 0.7, 0.08, 0, 1.2, -1.05)
  } else if (kind === 'pig') {
    legs(0xf0a8b0, 0.25, 0.45, 0.4, 0.16)
    box(0xf4b6bd, 0.8, 0.7, 1.3, 0, 0.75, 0)
    box(0xf4b6bd, 0.5, 0.5, 0.45, 0, 0.85, 0.85); box(0xe58f9a, 0.28, 0.2, 0.15, 0, 0.78, 1.12)
    box(0xe58f9a, 0.12, 0.2, 0.1, 0.18, 1.15, 0.8); box(0xe58f9a, 0.12, 0.2, 0.1, -0.18, 1.15, 0.8)
  } else if (kind === 'sheep') {
    legs(0x2b2b2b, 0.2, 0.35, 0.5, 0.1)
    for (const [x, y, z] of [[0, 0.95, 0], [0, 0.95, 0.4], [0, 0.95, -0.4], [0.25, 1.1, 0], [-0.25, 1.1, 0]] as const) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), mat(0xf4f1e8)); m.position.set(x, y, z); g.add(m)
    }
    box(0x2b2b2b, 0.34, 0.38, 0.4, 0, 1.0, 0.8)
  } else if (kind === 'chicken') {
    legs(0xe0a030, 0.07, 0.0, 0.2, 0.04)
    box(0xf8f8f8, 0.32, 0.32, 0.45, 0, 0.38, 0)
    box(0xf8f8f8, 0.18, 0.22, 0.18, 0, 0.62, 0.2); box(0xd63a2a, 0.06, 0.1, 0.12, 0, 0.78, 0.2); box(0xe0a030, 0.08, 0.06, 0.12, 0, 0.6, 0.34)
    box(0xdddddd, 0.26, 0.2, 0.2, 0, 0.5, -0.3)
  } else {
    legs(0x4a2a14, 0.25, 0.8, 1.1, 0.2)
    box(0x6b3b1a, 0.8, 0.9, 2.2, 0, 1.55, 0)
    box(0x6b3b1a, 0.5, 1.0, 0.5, 0, 2.15, 1.1); box(0x6b3b1a, 0.4, 0.45, 0.8, 0, 2.5, 1.5)
    box(0x2a1608, 0.12, 0.8, 0.3, 0, 2.3, 0.85); box(0x2a1608, 0.12, 0.8, 0.12, 0, 1.2, -1.2)
  }
  return g
}

/** Martinshof: Scheune, Silo, Wohnhaus, Zaun, Acker, Heuballen, Traktor, Bäume, Schild und laufende Tiere. */
export function buildFarm(THREE: THREE, scene: T.Scene): FarmView {
  const root = new THREE.Group(); root.name = 'Bauernhof'; scene.add(root)
  const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c })
  const add = (m: T.Mesh, x: number, y: number, z: number, ry = 0): T.Mesh => { m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; root.add(m); return m }
  const box = (c: number, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)), x, y, z, ry)
  const cyl = (c: number, r: number, h: number, x: number, y: number, z: number, seg = 14, r2 = r) => add(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat(c)), x, y, z)
  const flat = (c: number, r: { x0: number; x1: number; z0: number; z1: number }, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0), mat(c)); m.rotation.x = -Math.PI / 2; m.position.set((r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2); m.receiveShadow = true; root.add(m); return m
  }
  const a = FARM.area
  flat(0x6fae45, a, 0.05)
  flat(0xb08a5a, { x0: 0, x1: a.x0 + 30, z0: FARM.arch.z - 4, z1: FARM.arch.z + 4 }, 0.08) // Zufahrt von der Hauptstraße
  flat(0xb99a6a, { x0: 100, x1: 220, z0: 800, z1: 862 }, 0.09)                           // Hofplatz
  flat(0x8a6a3c, FARM.pen, 0.1)                                                             // Weide (Erde)
  flat(0x7bbd4f, { x0: FARM.pen.x0 + 3, x1: FARM.pen.x1 - 3, z0: FARM.pen.z0 + 3, z1: FARM.pen.z1 - 3 }, 0.11)

  // Acker: Furchen abwechselnd Erde / Getreide
  const f = FARM.field
  flat(0x6b4a2a, f, 0.1)
  for (let z = f.z0 + 3; z < f.z1 - 2; z += 4) flat(z % 8 < 4 ? 0xd6b73a : 0x9bbf3a, { x0: f.x0 + 2, x1: f.x1 - 2, z0: z, z1: z + 2.2 }, 0.14)

  // Scheune
  const b = FARM.barn, bw = b.x1 - b.x0, bd = b.z1 - b.z0, bx = (b.x0 + b.x1) / 2, bz = (b.z0 + b.z1) / 2
  box(0xb3261e, bw, 8, bd, bx, 4, bz)
  for (const s of [-1, 1]) {
    const roof = box(0x5a2a1c, bw + 1, 0.5, bd / 2 / Math.cos(0.62) + 1, bx, 10.2, bz + s * (bd / 4 + 0.2)); roof.rotation.x = s * 0.62
  }
  box(0xb3261e, bw, 3.2, 0.4, bx, 9, bz + bd / 2 - 0.1); box(0xb3261e, bw, 3.2, 0.4, bx, 9, bz - bd / 2 + 0.1)
  box(0xfff3e0, 8, 6, 0.3, bx, 3, bz + bd / 2 + 0.1)
  for (const s of [-1, 1]) { const x = box(0xfff3e0, 0.4, 9.2, 0.35, bx, 3, bz + bd / 2 + 0.3); x.rotation.z = s * 0.58 }
  box(0xfff3e0, 8.4, 0.4, 0.4, bx, 6.1, bz + bd / 2 + 0.3)
  box(0xfff3e0, 2.2, 2.2, 0.3, bx, 9.1, bz + bd / 2 + 0.25)

  // Silo
  const s = FARM.silo, sx = (s.x0 + s.x1) / 2, sz = (s.z0 + s.z1) / 2
  cyl(0xb8c0c8, 4, 16, sx, 8, sz, 20)
  add(new THREE.Mesh(new THREE.SphereGeometry(4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x8a929a)), sx, 16, sz)
  for (const y of [4, 8, 12]) cyl(0x8a929a, 4.1, 0.3, sx, y, sz, 20)

  // Wohnhaus
  const h = FARM.house, hw = h.x1 - h.x0, hd = h.z1 - h.z0, hx = (h.x0 + h.x1) / 2, hz = (h.z0 + h.z1) / 2
  box(0xf3e3bd, hw, 5, hd, hx, 2.5, hz)
  for (const q of [-1, 1]) { const r = box(0x9a3a22, hw + 1.4, 0.4, hd / 2 / Math.cos(0.7) + 0.8, hx, 6.2, hz + q * (hd / 4 + 0.1)); r.rotation.x = q * 0.7 }
  box(0xf3e3bd, hw, 2.6, 0.3, hx, 5.3, hz + hd / 2 - 0.15); box(0xf3e3bd, hw, 2.6, 0.3, hx, 5.3, hz - hd / 2 + 0.15)
  box(0x5a3a22, 1.6, 2.8, 0.2, hx - 4, 1.4, hz + hd / 2 + 0.1)
  for (const x of [hx + 1, hx + 5, hx - 6.5]) box(0x8ccbe8, 1.6, 1.6, 0.15, x, 2.8, hz + hd / 2 + 0.08)
  box(0x6b4a2a, 1.2, 3, 1.2, hx + 5, 7.6, hz - 1)

  // Zaun mit Pfosten, Tor offen
  const p = FARM.pen, g = FARM.gate
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    for (const y of [0.55, 1.05]) box(0xf0e6d0, 0.12, 0.12, L, cx, y, cz, ang)
    const n = Math.max(1, Math.round(L / 4))
    for (let i = 0; i <= n; i++) box(0xd8c8a8, 0.22, 1.3, 0.22, x0 + ((x1 - x0) * i) / n, 0.65, z0 + ((z1 - z0) * i) / n)
  }
  fence(p.x0, p.z0, p.x1, p.z0); fence(p.x0, p.z1, p.x1, p.z1); fence(p.x1, p.z0, p.x1, p.z1)
  fence(p.x0, p.z0, p.x0, g.z0); fence(p.x0, g.z1, p.x0, p.z1)
  // Tränke und Heuballen
  box(0x8a8a8a, 5, 0.8, 1.4, p.x1 - 8, 0.4, p.z0 + 4); box(0x4aa8d8, 4.6, 0.1, 1.0, p.x1 - 8, 0.76, p.z0 + 4)
  for (const [x, z] of [[p.x0 + 5, p.z1 - 4], [p.x0 + 8.4, p.z1 - 4.4], [p.x0 + 6.6, p.z1 - 4.2]] as const) {
    const m = cyl(0xd9b94a, 1.1, 1.3, x, 0.65 + (x === p.x0 + 6.6 ? 1.2 : 0), z, 14); m.rotation.z = Math.PI / 2
  }
  // Heuballen am Hof
  for (let i = 0; i < 5; i++) { const m = cyl(0xd9b94a, 1.2, 1.4, 160 + i * 3.2, 0.7, 812 + (i % 2) * 2); m.rotation.x = Math.PI / 2 }

  // Traktor (eigene Gruppe, damit man ihn fahren kann)
  const tractor = new THREE.Group(); tractor.name = 'Traktor'
  {
    const b = new Batch(THREE), m = (c: number, r = 0.5, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me })
    const green = m(0x2c6b34, 0.38, 0.15), dark = m(0x1c1f22, 0.75), steel = m(0x8f969c, 0.35, 0.8), rubber = m(0x17181a, 0.95), rim = m(0xd9a521, 0.45, 0.3), light = new THREE.MeshBasicMaterial({ color: 0xfff3cf }), rear = new THREE.MeshBasicMaterial({ color: 0xb3221b })
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xa8c4cc, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
    // Motorhaube mit Kühlergrill, Rahmen, Auspuff
    b.geo(new RoundedBoxGeometry(0.86, 0.78, 1.75, 4, 0.14), green, 0, 1.42, 1.05); b.box(dark, 0.62, 0.56, 0.05, 0, 1.4, 1.93); for (let k = 0; k < 6; k++) b.box(steel, 0.58, 0.02, 0.03, 0, 1.2 + k * 0.08, 1.965)
    for (const sx of [-1, 1]) { b.box(dark, 0.02, 0.36, 1.1, sx * 0.435, 1.38, 1.0); b.cyl(light, 0.085, 0.085, 0.03, sx * 0.27, 1.66, 1.93, 20, Math.PI / 2) }
    b.box(dark, 0.6, 0.42, 3.1, 0, 0.92, 0.35); b.cyl(steel, 0.05, 0.05, 1.05, 0.34, 2.25, 1.15, 14); b.cyl(steel, 0.075, 0.075, 0.45, 0.34, 2.05, 1.15, 14)
    // Kabine: Boden, Pfosten, Dach, Scheiben, Kotflügel, Trittstufen, Sitz, Lenkrad
    b.box(dark, 1.3, 0.1, 1.5, 0, 1.12, -0.6); b.geo(new RoundedBoxGeometry(1.5, 0.16, 1.7, 3, 0.07), green, 0, 2.86, -0.62)
    for (const sx of [-1, 1]) { b.box(dark, 0.06, 1.7, 0.06, sx * 0.66, 1.98, 0.12, 0, -0.06); b.box(dark, 0.06, 1.7, 0.06, sx * 0.66, 1.98, -1.32, 0, 0.05); b.box(glass, 0.01, 1.35, 1.36, sx * 0.67, 2.08, -0.6); b.geo(new THREE.CylinderGeometry(1.04, 1.04, 0.52, 28, 1, true, -Math.PI * 0.42, Math.PI * 0.8), green, sx * 0.98, 0.95, -0.9, 0, 0, Math.PI / 2); for (const y of [0.45, 0.78]) b.box(steel, 0.3, 0.04, 0.34, sx * 0.72, y, 0.16); b.box(rear, 0.12, 0.09, 0.03, sx * 0.62, 1.62, -1.42) }
    b.box(glass, 1.26, 1.25, 0.01, 0, 2.12, 0.14); b.box(glass, 1.26, 1.15, 0.01, 0, 2.16, -1.36); b.box(dark, 0.52, 0.12, 0.48, 0, 1.36, -0.78); b.box(dark, 0.5, 0.6, 0.1, 0, 1.68, -1.04); b.geo(new THREE.TorusGeometry(0.2, 0.022, 8, 26), dark, 0, 1.78, -0.12, 0, -0.9)
    // Pflug am Heck
    b.box(steel, 2.1, 0.12, 0.12, 0, 0.85, -2.25); b.box(steel, 0.12, 0.12, 0.9, 0, 0.85, -1.8); for (let k = 0; k < 4; k++) b.box(steel, 0.1, 0.75, 0.24, -0.9 + k * 0.6, 0.5, -2.3, 0.35, 0.4)
    green.side = THREE.DoubleSide; b.build(tractor)
    const wheels: T.Object3D[] = []
    for (const [sx, z, r, w] of [[-1, -0.9, 0.92, 0.46], [1, -0.9, 0.92, 0.46], [-1, 1.35, 0.56, 0.32], [1, 1.35, 0.56, 0.32]] as const) {
      const g = new THREE.Group(), wb = new Batch(THREE); g.position.set(sx * (r > 0.7 ? 0.98 : 0.82), r, z); g.userData.r = r
      wb.cyl(rubber, r * 0.95, r * 0.95, w, 0, 0, 0, 34, 0, Math.PI / 2); wb.cyl(rim, r * 0.58, r * 0.58, w + 0.02, 0, 0, 0, 26, 0, Math.PI / 2); wb.cyl(dark, r * 0.18, r * 0.18, w + 0.08, 0, 0, 0, 16, 0, Math.PI / 2)
      for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; for (const q of [-1, 1]) wb.box(rubber, w * 0.55, 0.09, 0.07, q * w * 0.24, Math.cos(a + q * 0.08) * r * 0.965, Math.sin(a + q * 0.08) * r * 0.965, 0, a) }
      wb.build(g); tractor.add(g); wheels.push(g)
    }
    tractor.userData.wheels = wheels
    tractor.position.set(TRACTOR_HOME.x, 0, TRACTOR_HOME.z); root.add(tractor)
  }

  // Pflug-Spuren: eine durchsichtige Fläche über dem Acker, auf die gemalt wird
  const PX = 8 // Pixel pro Meter
  const fw = f.x1 - f.x0, fd = f.z1 - f.z0
  const pc = document.createElement('canvas'); pc.width = Math.round(fw * PX); pc.height = Math.round(fd * PX)
  const pg = pc.getContext('2d')!
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace
  const plowMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false }))
  plowMesh.rotation.x = -Math.PI / 2; plowMesh.position.set((f.x0 + f.x1) / 2, 0.16, (f.z0 + f.z1) / 2); root.add(plowMesh)
  const CELL = 4, cols = Math.ceil(fw / CELL), rows = Math.ceil(fd / CELL)
  const done = new Set<number>()
  const resetField = (): void => { done.clear(); pg.clearRect(0, 0, pc.width, pc.height); ptex.needsUpdate = true }
  const plow = (x: number, z: number): number | null => {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) return null
    const px = (x - f.x0) * PX, py = (z - f.z0) * PX
    pg.fillStyle = '#4a3016'; pg.beginPath(); pg.arc(px, py, 1.6 * PX, 0, Math.PI * 2); pg.fill()
    pg.strokeStyle = '#2e1d0c'; pg.lineWidth = 2
    for (const o of [-1, 0, 1]) { pg.beginPath(); pg.moveTo(px - 1.3 * PX, py + o * 0.9 * PX); pg.lineTo(px + 1.3 * PX, py + o * 0.9 * PX); pg.stroke() }
    ptex.needsUpdate = true
    done.add(Math.min(cols - 1, Math.floor((x - f.x0) / CELL)) + Math.min(rows - 1, Math.floor((z - f.z0) / CELL)) * cols)
    return done.size / (cols * rows)
  }

  // Bäume
  for (const [x, z] of [[100, 830], [112, 818], [236, 810], [250, 800 + 6], [300, 815], [100, 940], [200, 946], [330, 900]] as const) {
    cyl(0x6b4a2a, 0.45, 3.2, x, 1.6, z, 8)
    { const lm = leafMaterial(THREE, false); lm.color.set(0x6c8234); const cr = new THREE.Mesh(crownGeometry(THREE, 28, 5), lm); cr.scale.setScalar(3.3); add(cr, x, 5.4, z) }
  }

  // Schild-Bogen an der Zufahrt
  const ar = FARM.arch
  for (const sz of [-1, 1]) box(0x7a4a22, 0.6, 6, 0.6, ar.x, 3, ar.z + sz * 6)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: signTexture(THREE), side: THREE.DoubleSide }))
  sign.position.set(ar.x, 5.6, ar.z); sign.rotation.y = -Math.PI / 2; root.add(sign)
  box(0x7a4a22, 0.5, 0.5, 13, ar.x, 6.9, ar.z)

  // Tiere
  const animals = ANIMALS.map((an) => { const m = animalModel(THREE, an.kind); root.add(m); return m })
  const tick = (sec: number): void => {
    ANIMALS.forEach((an, i) => {
      const m = animals[i], at = animalAt(an, sec)
      m.position.set(at.x, 0.1 + Math.abs(Math.sin(sec * 5 + an.ph)) * 0.04, at.z); m.rotation.y = at.h
    })
  }
  tick(0)
  return { tick, tractor, makeHorse: () => animalModel(THREE, 'horse'), plow, resetField }
}
