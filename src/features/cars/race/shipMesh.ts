import type * as T from 'three'
import { RAMP, rampLen, rampPoint, type ShipHouse } from './space'
type THREE = typeof T

/** Privates Raumschiff: weißer Rumpf, Glaskuppel, Pfeilflügel, Heckflosse, drei Triebwerke, Landebeine. Nase bei +z, Füße auf y = 0. */
export function makeShip(THREE: THREE): T.Group {
  const g = new THREE.Group()
  const mt = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.35, ...o })
  const hull = mt(0xf1f5f9), dark = mt(0x334155), accent = mt(0x2563eb), glass = mt(0x38bdf8, { transparent: true, opacity: 0.65, roughness: 0.1 })
  const glow = new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  const add = (m: T.Object3D, x: number, y: number, z: number): T.Object3D => { m.position.set(x, y, z); g.add(m); return m }
  const cylZ = (mm: T.Material, r0: number, r1: number, len: number, x: number, y: number, z: number, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), mm); m.rotation.x = Math.PI / 2; return add(m, x, y, z) }
  const Y = 1.9 // Mittellinie über dem Boden
  cylZ(hull, 1.5, 1.3, 7, 0, Y, -0.5)                       // Rumpf
  cylZ(hull, 1.3, 0.1, 4.2, 0, Y, 5.1)                      // Nase
  cylZ(accent, 1.52, 1.52, 0.35, 0, Y, 1.6)                 // Zierring
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass); dome.scale.set(1, 0.9, 1.7); add(dome, 0, Y + 1.0, 2.6)
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 3.6), hull); w.rotation.y = sx * 0.5; w.position.set(sx * 3.2, Y - 0.4, -1.4); g.add(w)
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 1.6), accent); tip.position.set(sx * 5.6, Y - 0.1, -2.3); g.add(tip)
    cylZ(dark, 0.55, 0.5, 1.6, sx * 1.3, Y - 0.3, -4.3)
    cylZ(glow, 0.4, 0.3, 0.3, sx * 1.3, Y - 0.3, -5.2)
    // Landebein
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, Y, 6), dark); leg.position.set(sx * 1.4, Y / 2, 0.4); leg.rotation.z = sx * 0.18; g.add(leg)
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 10), dark); foot.position.set(sx * 1.75, 0.04, 0.4); g.add(foot)
  }
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 2.2), accent); fin.position.set(0, Y + 1.4, -3.6); fin.rotation.x = -0.35; g.add(fin)
  cylZ(dark, 0.7, 0.62, 1.8, 0, Y, -4.6); cylZ(glow, 0.5, 0.35, 0.3, 0, Y, -5.6)
  const nl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, Y, 6), dark); nl.position.set(0, Y / 2, 3.4); g.add(nl)
  const nf = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), dark); nf.position.set(0, 0.04, 3.4); g.add(nf)
  g.userData.len = 11
  return g
}

/** Rampe rund ums Haus: dünne Platten entlang der Rampenmitte, dazu Geländer an der Außenseite. Position in Weltkoordinaten. */
export function makeRamp(THREE: THREE, b: ShipHouse): T.Group {
  const g = new THREE.Group()
  const deck = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }), rail = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  const L = rampLen(b), seg = 2
  const n = Math.ceil(L / seg)
  const plank = new THREE.BoxGeometry(RAMP.half * 2, 0.25, seg + 0.15)
  for (let i = 0; i < n; i++) {
    const s0 = i * seg, s1 = Math.min(L, s0 + seg), p0 = rampPoint(b, s0), p1 = rampPoint(b, s1)
    const m = new THREE.Mesh(plank, deck)
    m.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - 0.12, (p0.z + p1.z) / 2)
    const dx = p1.x - p0.x, dz = p1.z - p0.z, dy = p1.y - p0.y
    m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(dx, dz); m.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz))
    g.add(m)
    // Geländer außen (zur Straße hin) – nur an geraden Teilen, nach außen versetzt
    const nx = Math.abs(dx) > Math.abs(dz) ? 0 : Math.sign(p0.x - b.x), nz = Math.abs(dx) > Math.abs(dz) ? Math.sign(p0.z - b.z) : 0
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, seg), rail)
    r.position.set(m.position.x + nx * (RAMP.half - 0.05), m.position.y + 0.55, m.position.z + nz * (RAMP.half - 0.05))
    r.rotation.order = 'YXZ'; r.rotation.y = m.rotation.y; r.rotation.x = m.rotation.x
    if (nx !== 0 || nz !== 0) g.add(r)
  }
  // Landeplattform auf dem Dach
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.2, 32), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }))
  pad.position.set(b.x, b.h + 0.1, b.z); g.add(pad)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.12, 6, 40), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
  ring.rotation.x = Math.PI / 2; ring.position.set(b.x, b.h + 0.25, b.z); g.add(ring)
  return g
}
