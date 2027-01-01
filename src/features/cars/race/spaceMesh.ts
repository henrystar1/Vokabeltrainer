import type * as T from 'three'
import { KERN_H, baueRakete } from './auroraMesh'
import { baueErde, bauePlanet } from './erdeMesh'
import { baueIss, stationsStoffe } from './issMesh'
import { Batch, setShadow } from './gfx/meshKit'
import { BRIDGE, MOON_WALK_R, PAD, PLANETS, RESEARCH, ROCKET, ROVER_HOME, SUIT_LOCKER, TARGETS, TOWER, atmosphere, researchPos, stairPos, type RocketPose, ISS_POS } from './space'
type THREE = typeof T

function tex(THREE: THREE, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!; draw(g)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })()

function labelTex(THREE: THREE, text: string): T.CanvasTexture {
  return tex(THREE, 512, 96, (g) => {
    g.fillStyle = '#0b1b3a'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#38bdf8'; g.fillRect(0, 0, 512, 6); g.fillRect(0, 90, 512, 6)
    g.fillStyle = '#fff'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50)
  })
}

/** Mondauto: offener Rahmen, zwei Sitze, Lenksäule, Drahtgeflecht-Räder mit Schutzblech, Antenne, Kamera, Probenkisten */
function makeRover(THREE: THREE): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), std = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, fog: false })
  const alu = std(0xc9cdd1, 0.35, 0.85), white = std(0xe8e9e6, 0.6), gold = std(0xc99a2e, 0.28, 0.9), dark = std(0x1d2024, 0.7), cloth = std(0x9a8f78, 0.95), orange = std(0xd96a1b, 0.6), glass = std(0x0c1522, 0.08, 0.6)
  // Rahmen und Bodenplatte
  for (const sx of [-0.78, 0.78]) b.geo(new THREE.CapsuleGeometry(0.055, 3.5, 4, 12), alu, sx, 0.72, 0, 0, Math.PI / 2)
  for (const z of [-1.7, -0.6, 0.55, 1.7]) b.geo(new THREE.CapsuleGeometry(0.045, 1.5, 4, 10), alu, 0, 0.72, z, 0, 0, Math.PI / 2)
  b.box(gold, 1.62, 0.05, 3.3, 0, 0.67, 0); b.box(dark, 1.5, 0.03, 1.5, 0, 0.77, 0.35)
  // Sitze mit Lehne und Kopfstütze
  for (const sx of [-0.4, 0.4]) { b.box(cloth, 0.56, 0.1, 0.55, sx, 1.08, -0.15); b.box(cloth, 0.56, 0.66, 0.08, sx, 1.44, -0.47, 0, -0.16); b.box(dark, 0.3, 0.16, 0.08, sx, 1.86, -0.56); for (const q of [-0.26, 0.26]) b.cyl(alu, 0.018, 0.018, 0.34, sx + q, 0.9, -0.36, 8) }
  // Armaturen, Lenkbügel, Überrollbügel
  b.box(dark, 0.66, 0.34, 0.16, 0, 1.26, 0.72, 0, -0.35); b.box(glass, 0.5, 0.2, 0.02, 0, 1.3, 0.635, 0, -0.35); b.cyl(alu, 0.03, 0.03, 0.6, 0, 1.0, 0.8, 10, 0.25)
  b.geo(new THREE.TorusGeometry(0.17, 0.02, 8, 24), dark, 0.4, 1.3, 0.42, 0, -0.6)
  b.geo(new THREE.TorusGeometry(0.8, 0.045, 10, 30, Math.PI), alu, 0, 1.45, -0.78); for (const sx of [-0.8, 0.8]) b.cyl(alu, 0.045, 0.045, 0.75, sx, 1.08, -0.78, 10)
  // Heck: Batterie, Kisten, Schirmantenne; Bug: Scheinwerfer, Kamera
  b.box(white, 1.3, 0.42, 0.62, 0, 1.0, -1.35); b.box(gold, 0.56, 0.3, 0.5, -0.34, 1.36, -1.38); b.box(orange, 0.5, 0.26, 0.46, 0.36, 1.34, -1.38)
  b.cyl(alu, 0.025, 0.025, 1.5, -0.62, 1.95, -1.2, 10); b.geo(new THREE.SphereGeometry(0.52, 28, 10, 0, Math.PI * 2, 0, Math.PI / 3.2), gold, -0.62, 3.1, -1.2, 0, Math.PI - 0.5)
  b.box(white, 1.24, 0.24, 0.5, 0, 0.92, 1.55, 0, 0.12); b.cyl(alu, 0.02, 0.02, 0.5, 0.5, 1.25, 1.5, 8); b.box(dark, 0.22, 0.16, 0.26, 0.5, 1.55, 1.52); b.cyl(glass, 0.06, 0.06, 0.05, 0.5, 1.55, 1.67, 16, Math.PI / 2)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }); for (const sx of [-0.45, 0.2]) { b.cyl(dark, 0.12, 0.1, 0.1, sx, 0.98, 1.84, 18, Math.PI / 2); b.cyl(lamp, 0.09, 0.09, 0.02, sx, 0.98, 1.9, 18, Math.PI / 2) }
  // Radaufhängung und Schutzbleche
  for (const sx of [-1, 1]) for (const z of [-1.4, 1.4]) { b.geo(new THREE.CapsuleGeometry(0.04, 0.5, 4, 8), alu, sx * 1.0, 0.66, z, 0, 0, Math.PI / 2 + sx * 0.18); b.geo(new THREE.CylinderGeometry(0.72, 0.72, 0.42, 24, 1, true, -Math.PI / 2.6, Math.PI / 1.3), orange, sx * 1.3, 0.62, z, 0, 0, Math.PI / 2) }
  b.build(g); orange.side = THREE.DoubleSide
  // Räder: Drahtgeflecht mit Stollen und Nabe, einzeln drehbar
  const wheels: T.Object3D[] = []
  for (const sx of [-1.3, 1.3]) for (const z of [-1.4, 1.4]) {
    const w = new THREE.Group(), wb = new Batch(THREE); w.position.set(sx, 0.62, z)
    wb.geo(new THREE.CylinderGeometry(0.56, 0.56, 0.36, 40, 1, true), std(0x5c6066, 0.55, 0.6), 0, 0, 0, 0, 0, Math.PI / 2); wb.geo(new THREE.TorusGeometry(0.55, 0.05, 10, 40), dark, 0.17, 0, 0, Math.PI / 2); wb.geo(new THREE.TorusGeometry(0.55, 0.05, 10, 40), dark, -0.17, 0, 0, Math.PI / 2)
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; wb.box(alu, 0.38, 0.03, 0.07, 0, Math.cos(a) * 0.585, Math.sin(a) * 0.585, 0, a, 0) }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; wb.box(gold, 0.05, 0.46, 0.05, 0, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0, a, 0) }
    wb.cyl(gold, 0.13, 0.13, 0.4, 0, 0, 0, 20, 0, Math.PI / 2); wb.build(w); g.add(w); wheels.push(w)
  }
  g.userData.wheels = wheels; setShadow(g)
  return g
}

export interface SpaceFx {
  rocket: T.Group
  /** Rakete auf eine Pose setzen (Flug) */
  setPose: (p: RocketPose, /** Start von der Erde: erst mit großer Startstufe */ vonErde: boolean, /** Sekunden seit dem Abtrennen */ t: number, dt: number) => void
  /** Rakete parken (Position der Plattform, senkrecht) */
  park: (x: number, y: number, z: number, loc: string) => void
  /** pro Bild: Himmel/Sterne/Erde je nach Kamerahöhe */
  tick: (cam: T.Vector3, t: number) => void
  /** true, solange der Himmel im Weltall schwarz gefärbt ist */
  dark: () => boolean
  /** Mondauto (Mesh, Weltposition frei setzbar) */
  rovers: Record<string, T.Group>
  /** Forschungsprobe i auf Ziel tid als erforscht markieren (grün) bzw. zurücksetzen */
  setFound: (tid: string, i: number, found: boolean) => void
  /** Planetenplatte nur zeigen, wenn die Rakete dort gelandet ist (loc = Ziel-ID oder 'erde') */
  showPlate: (loc: string) => void
  dispose: () => void
}

export function buildSpace(THREE: THREE, scene: T.Scene, domeOf?: () => T.Object3D | null): SpaceFx {
  const root = new THREE.Group(); scene.add(root)
  const mat = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3, ...o })
  const box = (g: T.Object3D, c: T.Material | number, w: number, h: number, d: number, x: number, y: number, z: number): T.Mesh => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); g.add(m); return m }

  // ── Startrampe ──
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(PAD.r, PAD.r, 0.5, 40), mat(0x9ca3af, { roughness: 0.9 })); pad.position.set(PAD.x, 0.25, PAD.z); root.add(pad)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD.r - 1, 0.25, 6, 48), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); ring.rotation.x = Math.PI / 2; ring.position.set(PAD.x, 0.55, PAD.z); root.add(ring)
  const dark = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.1, 24), mat(0x1f2937)); dark.position.set(PAD.x, 0.52, PAD.z); root.add(dark)
  // Gittertürme: vier Eckpfosten mit Streben, Wendeltreppe außen, Plattform und Steg zur Kabine
  const tw = TOWER.w / 2, th = TOWER.h
  const steel = mat(0xdc2626, { metalness: 0.5 }), grey = mat(0x64748b)
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(root, steel, 0.35, th, 0.35, TOWER.x + sx * tw * 0.6, th / 2, TOWER.z + sz * tw * 0.6)
  const bays = Math.round(th / 4)
  for (let i = 0; i <= bays; i++) {
    const y = (i / bays) * th
    box(root, steel, TOWER.w * 1.2, 0.2, 0.2, TOWER.x, y, TOWER.z + tw * 0.6); box(root, steel, TOWER.w * 1.2, 0.2, 0.2, TOWER.x, y, TOWER.z - tw * 0.6)
    box(root, steel, 0.2, 0.2, TOWER.w * 1.2, TOWER.x + tw * 0.6, y, TOWER.z); box(root, steel, 0.2, 0.2, TOWER.w * 1.2, TOWER.x - tw * 0.6, y, TOWER.z)
    if (i < bays) {
      const dy = th / bays, L = Math.hypot(TOWER.w * 1.2, dy)
      for (const sz of [-1, 1]) { const d = box(root, steel, 0.12, 0.12, L, TOWER.x + sz * tw * 0.6, y + dy / 2, TOWER.z); d.rotation.x = Math.atan2(dy, TOWER.w * 1.2) * (i % 2 ? 1 : -1) }
    }
  }
  const stepMat = mat(0xe5e7eb, { roughness: 0.8 }), rail = mat(0xfacc15)
  for (let i = 0; i < TOWER.steps; i++) {
    const p = stairPos(i)
    const s = box(root, stepMat, 2.2, 0.18, 1.5, p.x, p.y + 0.41, p.z); s.rotation.y = Math.atan2(p.x - TOWER.x, p.z - TOWER.z)
    if (i % 3 === 0) { box(root, rail, 0.08, 1.1, 0.08, TOWER.x + (p.x - TOWER.x) * 1.22, p.y + 1, TOWER.z + (p.z - TOWER.z) * 1.22) }
  }
  const topY = TOWER.steps * TOWER.stepH + 0.5
  box(root, grey, 6, 0.25, 6, TOWER.x, topY - 0.15, TOWER.z)
  // Steg von der Turmspitze zur Kabine
  box(root, grey, TOWER.x - ROCKET.x - 3, 0.25, BRIDGE.hw * 2, (TOWER.x + ROCKET.x) / 2 - 0.4, BRIDGE.y + 0.05, TOWER.z)
  box(root, steel, 0.3, ROCKET.cabinY - 0.5, 0.3, TOWER.x - 3, (ROCKET.cabinY - 0.5) / 2, TOWER.z)
  box(root, rail, TOWER.x - ROCKET.x - 3, 0.1, 0.1, (TOWER.x + ROCKET.x) / 2 - 0.4, BRIDGE.y + 0.7, TOWER.z - BRIDGE.hw)
  box(root, rail, TOWER.x - ROCKET.x - 3, 0.1, 0.1, (TOWER.x + ROCKET.x) / 2 - 0.4, BRIDGE.y + 0.7, TOWER.z + BRIDGE.hw)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: labelTex(THREE, 'RAKETENSTART'), side: THREE.DoubleSide })); sign.position.set(PAD.x - 6, 6, PAD.z + PAD.r - 3); root.add(sign)
  for (const sx of [-1, 1]) box(root, grey, 0.3, 6, 0.3, PAD.x - 6 + sx * 6.5, 3, PAD.z + PAD.r - 3)

  // ── Rakete (Ursprung = Fuß, Nase bei +y; neigt sich bei Flug zur Richtung +z) ──
  // Spind mit Astronautenanzug
  box(root, 0x1e3a8a, 2.4, 3, 1.2, SUIT_LOCKER.x, 1.5, SUIT_LOCKER.z)
  box(root, 0xf8fafc, 1.2, 1.8, 0.1, SUIT_LOCKER.x, 1.8, SUIT_LOCKER.z - 0.65)
  const lockSign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ map: labelTex(THREE, 'ASTRONAUTENANZUG'), side: THREE.DoubleSide })); lockSign.position.set(SUIT_LOCKER.x, 4.2, SUIT_LOCKER.z); root.add(lockSign)
  const rocket = new THREE.Group(), bau = baueRakete(THREE); rocket.rotation.order = 'YXZ'; rocket.add(bau.kern, bau.schiff); root.add(rocket)
  // Die Startstufe fällt nach dem Aufstieg ab; danach fliegt nur noch das Schiff
  const rest = new THREE.Group(); root.add(rest); let ab = -1, sek = 0
  const ganz = () => { ab = -1; rest.remove(bau.kern); rocket.add(bau.kern); bau.kern.position.set(0, 0, 0); bau.kern.visible = true; bau.schiff.position.y = KERN_H }
  const park = (x: number, y: number, z: number, loc: string) => {
    rocket.rotation.set(0, 0, 0); rocket.position.set(x, y, z); bau.feuer(0, true, 0); if (loc === 'erde') { ganz(); bau.beine(0); return }
    bau.kern.visible = false; ab = -1; bau.schiff.position.y = 0; if (loc === 'iss') { rocket.position.set(x, y + 0.6, z + 47); rocket.rotation.set(Math.PI / 2, Math.PI, 0); bau.beine(0) } else { rocket.position.y = y + 2.6; bau.beine(1) }
  }
  const setPose = (p: RocketPose, vonErde: boolean, t: number, dt: number) => {
    sek += dt; rocket.position.set(p.x, p.y, p.z); rocket.rotation.set(p.tilt, p.heading, 0); const auf = vonErde && (p.phase === 'count' || p.phase === 'lift')
    if (auf) { if (ab >= 0 || !bau.kern.visible || bau.kern.parent !== rocket) ganz(); bau.beine(0) } else {
      if (vonErde && ab < 0 && p.phase === 'cruise' && bau.kern.parent === rocket && bau.kern.visible) { ab = 0; rocket.updateMatrixWorld(true); rest.position.copy(rocket.position); rest.quaternion.copy(rocket.quaternion); rest.add(bau.kern) }
      if (ab >= 0) { ab += dt; rest.position.y -= (4 + ab * 9) * dt; rest.rotation.x += dt * 0.12; if (ab > 16) bau.kern.visible = false } bau.schiff.position.y = Math.max(0, KERN_H * (1 - Math.max(0, t) / 5)) * (vonErde ? 1 : 0); bau.beine(p.phase === 'land' ? Math.min(1, (1 - p.fire) * 3) : 0); if (p.phase === 'land' || p.phase === 'done') rocket.position.y += 2
    }
    bau.feuer(p.fire, auf, sek)
  }

  // ── Weltall: Sterne, Erde, Planeten und Stationen ──
  const sky = new THREE.Group(); scene.add(sky)
  const N = 2600, pos = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); pos[i * 3] = Math.cos(a) * s * 9000; pos[i * 3 + 1] = u * 9000; pos[i * 3 + 2] = Math.sin(a) * s * 9000 }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; sky.add(stars)
  // Erde und ISS entstehen erst, wenn jemand hoch genug ist: Das spart beim Laden Zeit und Speicher
  let erde: ReturnType<typeof baueErde> | null = null, issDa = false; const earth = new THREE.Group(); earth.scale.setScalar(3000); earth.rotation.set(0.5, 1.9, 0.4); earth.visible = false; scene.add(earth)
  const world = new THREE.Group(); scene.add(world)
  for (const p of PLANETS) {
    const m = bauePlanet(THREE, p.id); m.scale.setScalar(p.r)
    m.position.set(p.x, p.y, p.z); world.add(m)
    if (p.id === 'jupiter') { const rg = new THREE.Mesh(new THREE.RingGeometry(p.r * 1.3, p.r * 1.9, 64), new THREE.MeshBasicMaterial({ color: 0xcdb08a, side: THREE.DoubleSide, transparent: true, opacity: 0.5, fog: false })); rg.rotation.x = Math.PI / 2.4; rg.position.copy(m.position); world.add(rg) }
  }
  const m = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, fog: false })
  const crystals: Record<string, T.Mesh[]> = {}
  const rovers: Record<string, T.Group> = {}
  const plates: Record<string, T.Group[]> = {}
  for (const t of TARGETS) {
    if (t.id === 'iss') {
      continue
    }
    const st = new THREE.Group(); st.position.set(t.x, t.y, t.z); world.add(st)
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 2, 32), m(0x94a3b8)); plat.position.y = -1; st.add(plat)
    const h = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.6, fog: false })); h.position.set(-24, 0, 0); st.add(h)
    const hall = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 9), m(0xe2e8f0)); hall.position.set(-24, 2, 0); st.add(hall)
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 14, 6), m(0xf1f5f9)); ant.position.set(-24, 14, 0); st.add(ant)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030, fog: false })); bulb.position.set(-24, 21, 0); st.add(bulb)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 4), new THREE.MeshBasicMaterial({ color: 0x22d3ee, fog: false })); l.position.set(Math.sin(a) * 14.5, 0.3, Math.cos(a) * 14.5); st.add(l) }
    const hl = new THREE.Mesh(new THREE.TorusGeometry(10, 0.3, 6, 36), new THREE.MeshBasicMaterial({ color: 0xfacc15, fog: false })); hl.rotation.x = Math.PI / 2; hl.position.y = 0.1; st.add(hl)
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshBasicMaterial({ map: labelTex(THREE, t.name), side: THREE.DoubleSide, fog: false })); lab.position.set(0, 12, -16); st.add(lab)
    {
      // Planetenplatte: große flache Scheibe (Mesa), Proben zum Forschen und Rover – erst nach der Landung sichtbar
      const isMoon = t.id === 'mond1'
      const crt = isMoon ? ['#b8bec8', 'rgba(90,98,112,0.45)', 'rgba(225,230,238,0.5)', 0x8b93a1, 0x6b7280] as const : t.id === 'mars1' ? ['#c2562a', 'rgba(90,25,5,0.4)', 'rgba(255,170,110,0.3)', 0x9a3f1c, 0x7c2d12] as const : t.id === 'venus1' ? ['#e8c27a', 'rgba(150,100,30,0.35)', 'rgba(255,240,200,0.35)', 0xc99a4d, 0x92702e] as const : ['#c99a6c', 'rgba(120,80,50,0.35)', 'rgba(255,235,210,0.3)', 0xa8794d, 0x7c5a38] as const
      const plate = new THREE.Group(); plate.visible = false; st.add(plate); (plates[t.id] ??= []).push(plate)
      const mesaTex = tex(THREE, 512, 512, (g) => {
        g.fillStyle = crt[0]; g.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 70; i++) { const x = rnd() * 512, y = rnd() * 512, r = 6 + rnd() * 26; g.fillStyle = crt[1]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = crt[2]; g.beginPath(); g.arc(x - r * 0.15, y - r * 0.15, r * 0.7, 0, 7); g.fill() }
      })
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(MOON_WALK_R, MOON_WALK_R * 0.6, 90, 64), [new THREE.MeshStandardMaterial({ color: crt[3], roughness: 1, fog: false }), new THREE.MeshStandardMaterial({ map: mesaTex, roughness: 1, fog: false }), new THREE.MeshStandardMaterial({ color: crt[4], fog: false })])
      mesa.position.y = -2 - 45 + 0.8; plate.add(mesa)
      const rimM = new THREE.Mesh(new THREE.TorusGeometry(MOON_WALK_R - 2, 1.2, 6, 96), new THREE.MeshBasicMaterial({ color: 0x38bdf8, fog: false })); rimM.rotation.x = Math.PI / 2; rimM.position.y = 0.5; plate.add(rimM)
      RESEARCH.forEach((rs, i) => {
        const g = new THREE.Group(); g.position.set(rs.dx, 0, rs.dz); plate.add(g)
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 0.6, 12), m(0x475569)); base.position.y = 0.3; g.add(base)
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: 0xf59e0b, fog: false })); cr.position.y = 2; cr.scale.set(0.8, 1.5, 0.8); g.add(cr); (crystals[t.id] ??= [])[i] = cr
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 14, 6), new THREE.MeshBasicMaterial({ color: 0xfcd34d, transparent: true, opacity: 0.35, fog: false, depthWrite: false })); beam.position.y = 8; g.add(beam)
        void researchPos
      })
      const rover = makeRover(THREE); rover.visible = false; world.add(rover); rovers[t.id] = rover
      rover.position.set(t.x + ROVER_HOME.dx, t.y, t.z + ROVER_HOME.dz); rover.rotation.y = 0.6
      const lab3 = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: labelTex(THREE, isMoon ? 'MONDBASIS' : 'FORSCHUNGSBASIS'), side: THREE.DoubleSide, fog: false })); lab3.position.set(0, 9, 22); plate.add(lab3)
      { const back = lab3.clone(); back.rotation.y = Math.PI; lab3.material = (lab3.material as T.MeshBasicMaterial).clone(); (lab3.material as T.MeshBasicMaterial).side = THREE.FrontSide; back.material = lab3.material; back.position.z -= 0.05; plate.add(back) }
    }
  }
  const showPlate = (loc: string) => { for (const id of Object.keys(plates)) { const on = id === loc; for (const g of plates[id]) g.visible = on; const rv = rovers[id]; if (rv) rv.visible = on } }
  const setFound = (tid: string, i: number, found: boolean) => { const c = crystals[tid]?.[i]; if (c) (c.material as T.MeshBasicMaterial).color.set(found ? 0x22c55e : 0xf59e0b) }
  let dk = false
  const tick = (cam: T.Vector3, t: number) => {
    const a = atmosphere(cam.y)
    sky.position.copy(cam)
    starMat.opacity = Math.max(0, Math.min(1, (0.75 - a) * 2.5))
    earth.visible = cam.y > 560
    if (earth.visible && !erde) { erde = baueErde(THREE); earth.add(erde.g) }
    if (!issDa && cam.y > 1200) { issDa = true; const st = baueIss(THREE, stationsStoffe(THREE)); st.g.position.set(ISS_POS.x, ISS_POS.y, ISS_POS.z); st.antenne(false, 0); st.arm(2); st.sonne(0.05); world.add(st.g) }
    if (earth.visible && erde) { earth.position.set(cam.x, 300 - 3000, cam.z); erde.tick(t) }
    const dm = domeOf?.(); if (dm) dm.visible = a > 0.35
    // Im Weltall: schwarzer Hintergrund statt Himmelblau
    dk = a <= 0.35
    if (dk) { (scene.background as T.Color | null)?.setRGB(0, 0, 0); scene.fog?.color.setRGB(0, 0, 0) }
  }
  park(ROCKET.x, 0.6, ROCKET.z, 'erde') // von Anfang an auf der Rampe
  return {
    rocket, setPose, park, tick, dark: () => dk, rovers, setFound, showPlate,
    dispose: () => { scene.remove(root); scene.remove(sky); scene.remove(earth); scene.remove(world) },
  }
}
