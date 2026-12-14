import type * as T from 'three'
import { BRIDGE, PAD, PLANETS, ROCKET, SEATS, TARGETS, TOWER, atmosphere, stairPos, type RocketPose } from './space'
type THREE = typeof T

function tex(THREE: THREE, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!; draw(g)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })()

function planetTex(THREE: THREE, id: string, color: number): T.CanvasTexture {
  const base = '#' + color.toString(16).padStart(6, '0')
  return tex(THREE, 512, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 256)
    if (id === 'jupiter') for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? 'rgba(120,70,40,0.45)' : 'rgba(255,235,200,0.35)'; g.fillRect(0, i * 19 + rnd() * 6, 512, 8 + rnd() * 12) }
    else for (let i = 0; i < 90; i++) {
      const x = rnd() * 512, y = rnd() * 256, r = 3 + rnd() * (id === 'mond' ? 16 : 22)
      g.fillStyle = id === 'mond' ? 'rgba(80,90,105,0.35)' : id === 'mars' ? (i % 2 ? 'rgba(90,25,5,0.4)' : 'rgba(255,170,110,0.25)') : 'rgba(255,255,255,0.18)'
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
    }
  })
}
function earthTex(THREE: THREE): T.CanvasTexture {
  return tex(THREE, 512, 256, (g) => {
    g.fillStyle = '#1d5fa8'; g.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 60; i++) { g.fillStyle = i % 3 ? '#3f8f4a' : '#8a7a4a'; g.beginPath(); g.ellipse(rnd() * 512, 30 + rnd() * 196, 10 + rnd() * 34, 6 + rnd() * 20, rnd() * 3, 0, 7); g.fill() }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 256, 14 + rnd() * 40, 3 + rnd() * 7, 0, 0, 7); g.fill() }
    g.fillStyle = '#f1f5f9'; g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14)
  })
}
function labelTex(THREE: THREE, text: string): T.CanvasTexture {
  return tex(THREE, 512, 96, (g) => {
    g.fillStyle = '#0b1b3a'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#38bdf8'; g.fillRect(0, 0, 512, 6); g.fillRect(0, 90, 512, 6)
    g.fillStyle = '#fff'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50)
  })
}

export interface SpaceFx {
  rocket: T.Group
  /** Rakete auf eine Pose setzen (Flug) */
  setPose: (p: RocketPose) => void
  /** Rakete parken (Position der Plattform, senkrecht) */
  park: (x: number, y: number, z: number) => void
  /** Weltposition eines Sitzes (in der Kabine) */
  seatWorld: (i: number, out: T.Vector3) => T.Vector3
  /** pro Bild: Himmel/Sterne/Erde je nach Kamerahöhe */
  tick: (cam: T.Vector3, t: number) => void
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
  const rocket = new THREE.Group(); rocket.rotation.order = 'YXZ'; root.add(rocket)
  const white = mat(0xf8fafc, { roughness: 0.35 }), red = mat(0xdc2626), glass = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide })
  const R = ROCKET.r, CY = ROCKET.cabinY
  const seg = (y0: number, y1: number, m: T.Material, r0 = R, r1 = R, open = false) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, open), m); c.position.y = (y0 + y1) / 2; rocket.add(c); return c }
  seg(2, CY - 2.6, white); seg(CY - 2.6, CY - 2.4, red); seg(CY - 2.4, CY + 2.6, glass, R, R, true); seg(CY + 2.6, CY + 2.8, red)
  seg(CY + 2.8, CY + 5, white)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(R, ROCKET.h - CY - 5, 28), red); nose.position.y = CY + 5 + (ROCKET.h - CY - 5) / 2; rocket.add(nose)
  seg(0.5, 2, mat(0x374151), 2.4, R)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 5), red); fin.position.set(Math.sin(a) * (R + 1.6), 5, Math.cos(a) * (R + 1.6)); fin.rotation.y = a - Math.PI / 2; fin.rotation.z = 0; rocket.add(fin)
  }
  // Kabine: Boden, Armaturenbrett, vier Sitze, Tür zur Stegseite (+x)
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.3, 24), mat(0x475569)); floor.position.y = CY - 0.3; rocket.add(floor)
  box(rocket, mat(0x0f172a), 3.2, 0.9, 0.5, 0, CY + 0.2, -1.9)
  box(rocket, new THREE.MeshBasicMaterial({ color: 0x22d3ee }), 2.6, 0.35, 0.05, 0, CY + 0.5, -1.64)
  for (const s of SEATS) { box(rocket, mat(0x2563eb), 0.9, 0.35, 0.9, s.dx, CY + 0.05, s.dz); box(rocket, mat(0x1e40af), 0.9, 0.9, 0.2, s.dx, CY + 0.55, s.dz + (s.dz < 0 ? -0.5 : 0.5)) }
  const light = new THREE.PointLight(0xdbeafe, 0.9, 9); light.position.set(0, CY + 2, 0); rocket.add(light)
  // Triebwerk + Flamme
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.85, depthWrite: false })
  const flame = new THREE.Mesh(new THREE.ConeGeometry(2.1, 14, 14), flameMat); flame.rotation.x = Math.PI; flame.position.y = -6; rocket.add(flame)
  const core = new THREE.Mesh(new THREE.ConeGeometry(1.1, 9, 12), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, depthWrite: false })); core.rotation.x = Math.PI; core.position.y = -3.6; rocket.add(core)
  flame.visible = false; core.visible = false
  rocket.position.set(ROCKET.x, 0.6, ROCKET.z)

  const park = (x: number, y: number, z: number) => { rocket.position.set(x, y, z); rocket.rotation.set(0, 0, 0); flame.visible = false; core.visible = false }
  const setPose = (p: RocketPose) => {
    rocket.position.set(p.x, p.y, p.z); rocket.rotation.set(p.tilt, p.heading, 0)
    const on = p.fire > 0.02; flame.visible = on; core.visible = on
    if (on) { const k = 0.6 + 0.4 * p.fire + 0.15 * Math.random(); flame.scale.set(1, k, 1); core.scale.set(1, k, 1); flame.position.y = -1 - 7 * k; core.position.y = -1 - 4.5 * k }
  }
  const tmpV = new THREE.Vector3()
  const seatWorld = (i: number, out: T.Vector3) => {
    const s = SEATS[Math.max(0, Math.min(SEATS.length - 1, i))]
    rocket.updateMatrixWorld(true)
    return out.copy(rocket.localToWorld(tmpV.set(s.dx, CY, s.dz)))
  }

  // ── Weltall: Sterne, Erde, Planeten und Stationen ──
  const sky = new THREE.Group(); scene.add(sky)
  const N = 2600, pos = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); pos[i * 3] = Math.cos(a) * s * 9000; pos[i * 3 + 1] = u * 9000; pos[i * 3 + 2] = Math.sin(a) * s * 9000 }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; sky.add(stars)
  const earth = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), new THREE.MeshBasicMaterial({ map: earthTex(THREE), fog: false })); earth.visible = false; scene.add(earth)
  const atmoShell = new THREE.Mesh(new THREE.SphereGeometry(3040, 40, 24), new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.22, side: THREE.BackSide, fog: false, depthWrite: false })); atmoShell.visible = false; scene.add(atmoShell)
  const world = new THREE.Group(); scene.add(world)
  const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(2000, 3000, 1000); world.add(sun)
  for (const p of PLANETS) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 48, 32), new THREE.MeshStandardMaterial({ map: planetTex(THREE, p.id, p.color), roughness: 0.95, fog: false }))
    m.position.set(p.x, p.y, p.z); world.add(m)
    if (p.id === 'jupiter') { const rg = new THREE.Mesh(new THREE.RingGeometry(p.r * 1.3, p.r * 1.9, 64), new THREE.MeshBasicMaterial({ color: 0xcdb08a, side: THREE.DoubleSide, transparent: true, opacity: 0.5, fog: false })); rg.rotation.x = Math.PI / 2.4; rg.position.copy(m.position); world.add(rg) }
  }
  for (const t of TARGETS) {
    const st = new THREE.Group(); st.position.set(t.x, t.y, t.z); world.add(st)
    const m = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, fog: false })
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 2, 32), m(0x94a3b8)); plat.position.y = -1; st.add(plat)
    const h = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.6, fog: false })); h.position.set(-24, 0, 0); st.add(h)
    const hall = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 9), m(0xe2e8f0)); hall.position.set(-24, 2, 0); st.add(hall)
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 14, 6), m(0xf1f5f9)); ant.position.set(-24, 14, 0); st.add(ant)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030, fog: false })); bulb.position.set(-24, 21, 0); st.add(bulb)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 4), new THREE.MeshBasicMaterial({ color: 0x22d3ee, fog: false })); l.position.set(Math.sin(a) * 14.5, 0.3, Math.cos(a) * 14.5); st.add(l) }
    const hl = new THREE.Mesh(new THREE.TorusGeometry(10, 0.3, 6, 36), new THREE.MeshBasicMaterial({ color: 0xfacc15, fog: false })); hl.rotation.x = Math.PI / 2; hl.position.y = 0.1; st.add(hl)
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshBasicMaterial({ map: labelTex(THREE, t.name), side: THREE.DoubleSide, fog: false })); lab.position.set(0, 12, -16); st.add(lab)
  }
  const tick = (cam: T.Vector3, t: number) => {
    const a = atmosphere(cam.y)
    sky.position.copy(cam)
    starMat.opacity = Math.max(0, Math.min(1, (0.75 - a) * 2.5))
    earth.visible = atmoShell.visible = cam.y > 560
    if (earth.visible) { earth.position.set(cam.x, 300 - 3000, cam.z); atmoShell.position.copy(earth.position); earth.rotation.y = t * 0.01 }
    const dm = domeOf?.(); if (dm) dm.visible = a > 0.35
  }
  return {
    rocket, setPose, park, seatWorld, tick,
    dispose: () => { scene.remove(root); scene.remove(sky); scene.remove(earth); scene.remove(atmoShell); scene.remove(world) },
  }
}
