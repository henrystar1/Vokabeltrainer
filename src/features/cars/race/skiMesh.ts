import type * as T from 'three'
import { PYLONS, SKI, SKI_PISTE, MTB_TRAIL, cablePoint, cabinState, skiSpots, stationPos } from './skiarea'
import { hillH } from './mountains'
import { KICKERS, MOGULS } from './skislope'
type THREE = typeof T

/** Skifahrer-Modell (gleiche Schnittstelle wie die Zweirad-Modelle): Fahrer in geduckter Haltung auf zwei Skiern, Stöcke in den Händen. */
export function buildSkier(THREE: THREE, color: string): T.Group {
  const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean)
  const m = (c: number | string, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r })
  const ski = m(color, 0.3), dark = m(0x111827), suit = m(0xef4444), skin = m(0xf1c7a0), helm = m(0xf8fafc, 0.3), pole = m(0xcbd5e1, 0.4)
  const add = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); lean.add(o); return o }
  for (const sx of [-0.14, 0.14]) {
    add(new THREE.BoxGeometry(0.1, 0.03, 1.7), ski, sx, 0.04, 0.05)
    add(new THREE.BoxGeometry(0.1, 0.03, 0.25), ski, sx, 0.1, 0.95, -0.5)
    add(new THREE.BoxGeometry(0.12, 0.1, 0.3), dark, sx, 0.12, 0)
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 6), suit, sx, 0.38, 0.05, 0.25)
  }
  const torso = add(new THREE.CylinderGeometry(0.15, 0.18, 0.6, 8), suit, 0, 0.88, 0.12, 0.7)
  add(new THREE.SphereGeometry(0.12, 10, 8), skin, 0, 1.2, 0.34)
  add(new THREE.SphereGeometry(0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), helm, 0, 1.23, 0.33)
  add(new THREE.BoxGeometry(0.2, 0.06, 0.04), dark, 0, 1.2, 0.46)
  for (const sx of [-0.28, 0.28]) {
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 5), suit, sx * 0.8, 0.98, 0.3, 1.0)
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 4), pole, sx * 1.3, 0.55, 0.45, -0.25)
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.9), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; g.add(shadow)
  g.userData.wheels = []; g.userData.lean = lean; g.userData.paint = ski; g.userData.paint0 = new THREE.Color(color); g.userData.body = torso; g.userData.len = 1.9; g.userData.wid = 0.6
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

/** Tal- und Bergstation, Pylonen, Seil, zwei Gondeln, Skipisten-Fähnchen. Rückgabe: tick(ms) bewegt die Gondeln. */
export function buildSkiArea(THREE: THREE, scene: T.Scene): { tick: (ms: number) => void; dispose: () => void } {
  const root = new THREE.Group(); scene.add(root)
  const wood = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.9 }), roofM = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 }), cableM = new THREE.MeshBasicMaterial({ color: 0x1f2937 })
  for (const st of ['tal', 'berg'] as const) {
    const p = stationPos(st), gy = hillH(p.x, p.z)
    const hut = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 11), wood); hut.position.set(p.x, gy + 3, p.z); root.add(hut)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(16, 1, 13), roofM); roof.position.set(p.x, gy + 6.5, p.z); root.add(roof)
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 6), new THREE.MeshStandardMaterial({ color: 0x1e293b })); door.position.set(p.x + (st === 'tal' ? 7 : -7), gy + 2, p.z); root.add(door)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, SKI.cableH + 1, 6), steel); mast.position.set(p.x + (st === 'tal' ? 6 : -6), gy + (SKI.cableH + 1) / 2, p.z); root.add(mast)
  }
  for (const s of skiSpots()) {
    if (s.kind === 'gondola') continue
    const gy = hillH(s.x, s.z), c = s.kind === 'ski' ? 0x38bdf8 : 0xf97316
    const rack = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 0.5), new THREE.MeshStandardMaterial({ color: c })); rack.position.set(s.x, gy + 0.6, s.z); root.add(rack)
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), steel); sign.position.set(s.x + 2.8, gy + 1.3, s.z); root.add(sign)
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 0.12), new THREE.MeshStandardMaterial({ color: c })); board.position.set(s.x + 2.8, gy + 2.8, s.z); root.add(board)
  }
  for (const s of PYLONS) {
    const c = cablePoint(s), gy = hillH(c.x, c.z)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, SKI.cableH + 2, 6), steel); pole.position.set(c.x, gy + (SKI.cableH + 2) / 2, c.z); root.add(pole)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 5), steel); bar.position.set(c.x, c.y + 1.3, c.z); root.add(bar)
  }
  // Seile (Tal → Berg), zwei parallele Stränge als Segmente entlang des Geländes
  const N = 28
  for (const dz of [-1.3, 1.3]) for (let i = 0; i < N; i++) {
    const a = cablePoint(i / N), b = cablePoint((i + 1) / N)
    const A = new THREE.Vector3(a.x, a.y + 2.7, a.z + dz), B = new THREE.Vector3(b.x, b.y + 2.7, b.z + dz), d = B.clone().sub(A)
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, d.length(), 4), cableM)
    seg.position.copy(A).addScaledVector(d, 0.5); seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); root.add(seg)
  }
  // Pistenfähnchen
  const flagM = [new THREE.MeshBasicMaterial({ color: 0xdc2626 }), new THREE.MeshBasicMaterial({ color: 0x2563eb })]
  for (const [pts, off, col] of [[SKI_PISTE, 11, 0], [MTB_TRAIL, 5, 1]] as const) for (let i = 0; i < pts.length - 1; i++) {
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
  const cabs = [cabinModel(THREE), cabinModel(THREE)]; cabs.forEach((c) => root.add(c))
  const tick = (ms: number) => {
    cabs.forEach((c, k) => { const st = cabinState(ms, k as 0 | 1), p = cablePoint(st.s); c.position.set(p.x, p.y + 0.2, p.z); c.rotation.z = Math.sin(ms / 900 + k) * 0.03 })
  }
  tick(Date.now())
  return { tick, dispose: () => { scene.remove(root) } }
}
