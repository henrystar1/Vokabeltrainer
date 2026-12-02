import type * as T from 'three'
import { AREAS, LOOP_T, PYLONS, SKI, axisOf, cablePoint, cabinState, loopAt, skiSpots, stationPos } from './skiarea'
import { hillH } from './mountains'
import { KICKERS, MOGULS } from './skislope'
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

function cabinModel(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.3 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ed8f5, transparent: true, opacity: 0.55, roughness: 0.1 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 })
  const box = (w: number, h: number, d: number, m: T.Material, y: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; g.add(o); return o }
  box(3.4, 0.3, 2.4, red, -2.1); box(3.4, 0.3, 2.4, red, -0.1); box(3.2, 2, 2.2, glass, -1.1)
  for (const sx of [-1.6, 1.6]) for (const sz of [-1.1, 1.1]) box(0.12, 2, 0.12, red, -1.1).position.set(sx, -1.1, sz)
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 6), steel); arm.position.y = 1.2; g.add(arm)
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 10), steel); wheel.rotation.x = Math.PI / 2; wheel.position.y = 2.5; g.add(wheel)
  return g
}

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

/** Große Gondelstation: Halle mit gewölbtem Dach, Glasfront, Schild, Umlenkscheibe mit Türmen, Bahnsteig, Treppe, Aussichtsterrasse (Bergstation) und Flaggen. Lokal zeigt +z zur Bahn. */
function stationModel(THREE: THREE, st: 'tal' | 'berg', area: number): T.Group {
  const g = new THREE.Group()
  const mat = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o })
  const concrete = mat(0x9ca3af), red = mat(0xdc2626, { roughness: 0.4 }), white = mat(0xf8fafc), steel = mat(0x475569, { metalness: 0.7, roughness: 0.4 })
  const glass = mat(0x7dd3fc, { transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2 })
  const box = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; g.add(o); return o }
  const R = SKI.loopR, wy = 6.3 // Höhe der Umlenkscheibe über dem Bahnsteig (Seil liegt ~0.2 darüber)
  // Bahnsteig rund um die Scheibe, Halle dahinter
  box(concrete, 26, 0.5, 36, 0, 0.25, -12)
  box(concrete, 24, 9, 34, 0, -4.2, -12) // Fundament reicht in den Hang (Stationen stehen auch auf Kuppen)
  for (const sx of [-1, 1]) box(red, 0.5, 0.6, 36, sx * 13, 0.55, -12)
  const hall = { w: 24, d: 22, h: 8.5, z0: -30 }
  const hz = hall.z0 + hall.d / 2
  box(white, hall.w, hall.h, hall.d, 0, 0.5 + hall.h / 2, hz)
  box(glass, hall.w - 3, hall.h - 3.5, 0.3, 0, 0.5 + (hall.h - 3.5) / 2 + 1.2, hall.z0 + hall.d + 0.15) // Glasfront
  for (let i = -3; i <= 3; i++) box(steel, 0.35, hall.h - 1, 0.5, i * 3.4, 0.5 + (hall.h - 1) / 2, hall.z0 + hall.d + 0.3)
  // gewölbtes Dach (Halbzylinder längs z) mit roter Kante
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(hall.w / 2 + 0.6, hall.w / 2 + 0.6, hall.d + 1.4, 20, 1, false, 0, Math.PI), white)
  roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.position.set(0, 0.5 + hall.h, hz); roof.scale.set(1, 1, 0.34); g.add(roof)
  box(red, hall.w + 1.4, 0.4, hall.d + 1.6, 0, 0.5 + hall.h - 0.2, hz)
  // Schild über der Glasfront
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), new THREE.MeshBasicMaterial({ map: stationSign(THREE, st === 'tal' ? 'TALSTATION' : 'BERGSTATION', `Gondelbahn ${AREA_NAMES[area] ?? ''}`) }))
  sign.position.set(0, 0.5 + hall.h - 2.2, hall.z0 + hall.d + 0.7); g.add(sign)
  // Umlenkscheibe: Nabe + große Scheibe + Speichen + Türme mit Querbalken
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, wy, 12), steel); hub.position.set(0, 0.5 + wy / 2, 0); g.add(hub)
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.5, 28), mat(0xe2e8f0, { metalness: 0.5, roughness: 0.3 })); disc.position.set(0, wy + 0.3, 0); g.add(disc)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.22, 8, 36), red); ring.rotation.x = Math.PI / 2; ring.position.set(0, wy + 0.6, 0); g.add(ring)
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(R * 2, 0.2, 0.3), steel); sp.position.set(0, wy + 0.6, 0); sp.rotation.y = (i * Math.PI) / 4; g.add(sp) }
  for (const sx of [-1, 1]) {
    box(red, 0.9, wy + 3, 0.9, sx * (R + 1.8), 0.5 + (wy + 3) / 2, -3)
    box(steel, 0.5, 0.5, 8, sx * (R + 1.8), wy + 3.2, -1)
  }
  box(steel, (R + 1.8) * 2 + 1, 0.6, 0.6, 0, wy + 3.6, -3)
  // rot-weiße Pfosten am Rand, Treppe, Zugang
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) box(i % 2 ? white : red, 0.25, 1.3, 0.25, sx * 12.5, 1.15, 5 - i * 6)
  for (let i = 0; i < 5; i++) box(concrete, 7, 0.3, 1.1, 0, 0.1 + i * 0.12, 9 + i * 1.1 - 0, 0)
  if (st === 'berg') { // Aussichtsterrasse auf dem Hallendach mit Geländer
    box(concrete, 14, 0.4, 8, 0, 0.5 + hall.h + 2.2, hz + 4, 0)
    for (let i = -3; i <= 3; i++) box(steel, 0.12, 1.1, 0.12, i * 2.2, 0.5 + hall.h + 2.95, hz + 7.8)
    box(steel, 14, 0.1, 0.1, 0, 0.5 + hall.h + 3.45, hz + 7.8)
  }
  // Leuchtstreifen der Halle und Flaggen
  box(new THREE.MeshBasicMaterial({ color: 0xfef08a }), hall.w - 2, 0.25, 0.1, 0, 2.2, hall.z0 + hall.d + 0.45)
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 14, 6), steel); pole.position.set(sx * 11, 0.5 + hall.h + 6, hall.z0 + hall.d - 1); g.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshBasicMaterial({ color: sx > 0 ? 0xdc2626 : 0xf8fafc, side: THREE.DoubleSide })); flag.position.set(sx * 11 + 1.6, 0.5 + hall.h + 11.8, hall.z0 + hall.d - 1); g.add(flag)
  }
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
    const rack = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 0.5), new THREE.MeshStandardMaterial({ color: c })); rack.position.set(s.x, gy + 0.6, s.z); rack.rotation.y = Math.atan2(ex, ez) + Math.PI / 2; root.add(rack)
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
  // Pistenfähnchen auf allen Bergen
  const flagM = [new THREE.MeshBasicMaterial({ color: 0xdc2626 }), new THREE.MeshBasicMaterial({ color: 0x2563eb })]
  for (const A of AREAS) for (const [pts, off, col] of [[A.piste, 11, 0], [A.trail, 5, 1]] as const) for (let i = 0; i < pts.length - 1; i++) {
    const [x, z] = pts[i]; const gy = hillH(x, z + off)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4), steel); pole.position.set(x, gy + 1.2, z + off); root.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), flagM[col]); flag.position.set(x + 0.45, gy + 2.1, z + off); flag.material.side = 2; root.add(flag)
  }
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
  for (const A of AREAS) for (let k = 0; k < SKI.cabins; k++) { const m = cabinModel(THREE); root.add(m); cabs.push({ m, a: A.i, k }) }
  const tick = (ms: number) => {
    for (const c of cabs) { const st = cabinState(ms, c.k, c.a); c.m.position.set(st.x, st.y + 0.2, st.z); c.m.rotation.y = st.h; c.m.rotation.z = Math.sin(ms / 900 + c.k) * 0.03 }
  }
  tick(Date.now())
  return { tick, dispose: () => { scene.remove(root) } }
}
