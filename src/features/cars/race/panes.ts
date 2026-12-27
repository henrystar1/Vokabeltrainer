import type * as T from 'three'
import type { Bld } from './city'
import { frontOf, isHome } from './houseFronts'
import { layoutOf } from './interior'
import { housesOn } from './shoot'
import { WIN, windowSlots, windowsWanted } from './windows'

/** Fensterscheiben der Stadt lassen sich einschießen. Gilt nur auf dem eigenen Gerät, höchstens MAX auf einmal und LIFE lang – so kostet es fast nichts. */
export const MAX = 70, LIFE = 240000
export interface Pane { id: string; x: number; y: number; z: number; nx: number; nz: number; w: number; h: number }
const cache = new WeakMap<Bld, Pane[]>()
export function panesOf(b: Bld): Pane[] {
  let l = cache.get(b); if (l) return l
  l = []; const mk = (x: number, y: number, z: number, nx: number, nz: number, w: number, h: number) => l!.push({ id: `${x.toFixed(1)}|${y.toFixed(1)}|${z.toFixed(1)}`, x, y, z, nx, nz, w, h })
  if (isHome(b)) for (const w of frontOf(b).wins) mk(w.x, w.y, w.z, w.nx, w.nz, w.w, w.h)
  else if (windowsWanted(b) || b.kind === 'army') { const L = layoutOf(b); for (let f = 0; f < Math.min(L.floors, WIN.floorCap); f++) for (const s of windowSlots(b, f === 0)) mk(s.x, f * L.fh + WIN.mid, s.z, s.nx, s.nz, WIN.gw, WIN.gh) }
  cache.set(b, l); return l
}
/** Alle Scheiben, durch die die Schusslinie geht (höchstens zwei Häuser weit) */
export function panesHit(ax: number, ay: number, az: number, bx: number, by: number, bz: number): Pane[] {
  const out: Pane[] = [], dx = bx - ax, dy = by - ay, dz = bz - az
  for (const b of housesOn(ax, az, bx, bz)) for (const p of panesOf(b)) {
    const v = dx * p.nx + dz * p.nz; if (Math.abs(v) < 1e-6) continue
    const t = ((p.x - ax) * p.nx + (p.z - az) * p.nz) / v; if (t < 0 || t > 1.002) continue
    const u = (ax + dx * t - p.x) * (p.nz ? 1 : 0) + (az + dz * t - p.z) * (p.nx ? 1 : 0); if (Math.abs(u) < p.w / 2 && Math.abs(ay + dy * t - p.y) < p.h / 2) out.push(p)
  }
  return out
}

export function makeGlass(THREE: typeof T, scene: T.Scene): { smash: (p: Pane, now: number) => boolean; tick: (now: number, dt: number) => void; dispose: () => void; count: () => number; /** kaputte Scheibe in Griffweite */ nah: (x: number, z: number, y: number) => Pane | null } {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')
  if (g) {
    // Dunkler Raum dahinter, am Rahmen stehen noch gezackte Scherben mit heller Bruchkante
    const bg = g.createLinearGradient(0, 0, 0, 128); bg.addColorStop(0, '#141a21'); bg.addColorStop(1, '#2a323a'); g.fillStyle = bg; g.fillRect(0, 0, 128, 128)
    const N = 26, ring = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283, r = i % 2 ? 62 + ((i * 13) % 9) : 38 + ((i * 29) % 20); return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r] as const })
    const hole = () => { ring.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath() }
    g.fillStyle = '#6f93ad'; g.beginPath(); g.rect(0, 0, 128, 128); hole(); g.fill('evenodd')
    g.strokeStyle = 'rgba(238,248,255,.9)'; g.lineWidth = 1.5; g.beginPath(); hole(); g.stroke()
    g.strokeStyle = 'rgba(238,248,255,.45)'; g.lineWidth = 1; for (const [x, y] of ring) { g.beginPath(); g.moveTo(x, y); g.lineTo(64 + (x - 64) * 2, 64 + (y - 64) * 2); g.stroke() }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), geo = new THREE.PlaneGeometry(1, 1), holes = new THREE.InstancedMesh(geo, mat, MAX)
  const SH = 90, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, -0.35, -0.4, 0, 0.4, -0.3, 0], 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3))
  const sm = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.75, side: THREE.DoubleSide }), bits = new THREE.InstancedMesh(sg, sm, SH), o = new THREE.Object3D()
  const off = (m: T.InstancedMesh, i: number) => { o.position.set(0, -999, 0); o.scale.setScalar(0.001); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true }
  for (const m of [holes, bits]) { m.frustumCulled = false; m.castShadow = false; m.userData.noCast = true; for (let i = 0; i < m.count; i++) off(m, i); scene.add(m) }
  const live: Array<{ id: string; t: number; p: Pane } | null> = Array.from({ length: MAX }, () => null), fly = Array.from({ length: SH }, () => ({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, s: 0, g: 0 })); let nx = 0
  return {
    count: () => live.filter(Boolean).length,
    nah: (x, z, y) => { let b: Pane | null = null, bd = 1.7; for (const q of live) if (q && q.p.w > 0.8 && q.p.h > 0.9 && Math.abs(q.p.y - y - 1.5) < 1.3) { const d = Math.hypot(Math.max(0, Math.abs((x - q.p.x) * (q.p.nz ? 1 : 0) + (z - q.p.z) * (q.p.nx ? 1 : 0)) - q.p.w / 2), (x - q.p.x) * q.p.nx + (z - q.p.z) * q.p.nz); if (d < bd) { bd = d; b = q.p } } return b },
    smash: (p, now) => {
      if (live.some((q) => q?.id === p.id)) return false
      let i = live.findIndex((q) => !q); if (i < 0) { i = 0; live.forEach((q, k) => { if (q!.t < live[i]!.t) i = k }) }
      live[i] = { id: p.id, t: now, p }; o.position.set(p.x + p.nx * 0.24, p.y, p.z + p.nz * 0.24); o.rotation.set(0, Math.atan2(p.nx, p.nz), 0); o.scale.set(p.w * 0.96, p.h * 0.96, 1); o.updateMatrix(); holes.setMatrixAt(i, o.matrix); holes.instanceMatrix.needsUpdate = true
      for (let k = 0; k < 12; k++) { const q = fly[nx = (nx + 1) % SH], u = (Math.random() - 0.5) * p.w, s = Math.random() < 0.5 ? 1 : -1; Object.assign(q, { t: 1.6, x: p.x + p.nx * 0.2 + (p.nz ? u : 0), y: p.y + (Math.random() - 0.5) * p.h, z: p.z + p.nz * 0.2 + (p.nx ? u : 0), vx: p.nx * s * (0.6 + Math.random() * 1.8) + (Math.random() - 0.5), vy: Math.random() * 1.2, vz: p.nz * s * (0.6 + Math.random() * 1.8) + (Math.random() - 0.5), r: Math.random() * 6, s: 0.12 + Math.random() * 0.22, g: Math.max(0.3, p.y - 14) }) }
      return true
    },
    tick: (now, dt) => {
      live.forEach((q, i) => { if (q && now - q.t > LIFE) { live[i] = null; off(holes, i) } })
      fly.forEach((q, i) => { if (q.t <= 0) return; q.t -= dt; if (q.t <= 0) { off(bits, i); return } q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y = Math.max(q.g, q.y + q.vy * dt); q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.r + q.t * 7, q.r * 2 + q.t * 5, q.r); o.scale.setScalar(q.s); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); bits.instanceMatrix.needsUpdate = true })
    },
    dispose: () => { scene.remove(holes, bits); geo.dispose(); sg.dispose(); mat.dispose(); sm.dispose(); tex.dispose() },
  }
}
