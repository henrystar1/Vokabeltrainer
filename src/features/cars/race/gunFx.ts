import type * as T from 'three'
type THREE = typeof T

/** Schuss-Effekte aus einem festen Vorrat (kein Anlegen beim Schießen): Leuchtspur, die zum Ziel fliegt, Patronenhülsen, Funken und Staub am Einschlag */
export interface GunFx { shot: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, big?: boolean) => void; shell: (x: number, y: number, z: number, h: number, ground: number) => void; impact: (x: number, y: number, z: number, nx: number, ny: number, nz: number, blood?: boolean) => void; tick: (dt: number) => void; dispose: () => void }
export function makeGunFx(THREE: THREE, scene: T.Object3D): GunFx {
  const N = 48, NS = 40, NP = 160, o = new THREE.Object3D(), a = new THREE.Vector3(), b = new THREE.Vector3()
  const inst = (g: T.BufferGeometry, m: T.Material, n: number) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.castShadow = false; o.position.set(0, -999, 0); o.scale.setScalar(0.001); o.updateMatrix(); for (let k = 0; k < n; k++) i.setMatrixAt(k, o.matrix); i.userData.noTile = true; scene.add(i); return i }
  const tr = inst(new THREE.CylinderGeometry(1, 0.25, 1, 6, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdd88, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N)
  const sh = inst(new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 8), new THREE.MeshStandardMaterial({ color: 0xc9982e, roughness: 0.25, metalness: 0.95 }), NS)
  const sp = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NP)
  const col = new THREE.Color(); for (let i = 0; i < NP; i++) sp.setColorAt(i, col.set(0xffffff))
  interface Tr { x: number; y: number; z: number; dx: number; dy: number; dz: number; len: number; at: number; big: boolean }
  const T0: Array<Tr | null> = Array(N).fill(null), S0: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; t: number; g: number } | null> = Array(NS).fill(null), P0: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; m: number; s: number } | null> = Array(NP).fill(null)
  let nt = 0, ns = 0, np = 0
  const gone = (m: T.InstancedMesh, i: number) => { o.position.set(0, -999, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(0.001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true }
  return {
    shot(ax, ay, az, bx, by, bz, big = false) { const len = Math.hypot(bx - ax, by - ay, bz - az) || 1; T0[nt] = { x: ax, y: ay, z: az, dx: (bx - ax) / len, dy: (by - ay) / len, dz: (bz - az) / len, len, at: 0, big }; nt = (nt + 1) % N },
    shell(x, y, z, h, ground) { const r = 1.3 + Math.random() * 0.8; S0[ns] = { x, y, z, vx: -Math.cos(h) * r, vy: 1.8 + Math.random(), vz: Math.sin(h) * r, r: Math.random() * 6, t: 2.4, g: ground }; ns = (ns + 1) % NS },
    impact(x, y, z, nx, ny, nz, soft = false) {
      for (let i = 0; i < (soft ? 6 : 10); i++) { const v = soft ? 1.6 : 4.5; P0[np] = { x, y, z, vx: nx * v * 0.6 + (Math.random() - 0.5) * v, vy: ny * v + Math.random() * v * 0.6, vz: nz * v * 0.6 + (Math.random() - 0.5) * v, t: 0, m: 0.18 + Math.random() * 0.3, s: soft ? 0.035 : 0.022 }; sp.setColorAt(np, col.set(soft ? 0xb9a58c : i % 3 ? 0xffc35a : 0x8f8b84)); np = (np + 1) % NP }
      if (sp.instanceColor) sp.instanceColor.needsUpdate = true
    },
    tick(dt) {
      for (let i = 0; i < N; i++) {
        const t = T0[i]; if (!t) continue
        t.at += 420 * dt; const tail = Math.max(0, t.at - 9), head = Math.min(t.len, t.at + 3)
        if (tail >= t.len) { T0[i] = null; gone(tr, i); continue }
        const mid = (tail + head) / 2; o.position.set(t.x + t.dx * mid, t.y + t.dy * mid, t.z + t.dz * mid); o.lookAt(a.set(o.position.x + t.dx, o.position.y + t.dy, o.position.z + t.dz)); const w = t.big ? 0.05 : 0.022; o.scale.set(w, w, Math.max(0.1, head - tail)); o.updateMatrix(); tr.setMatrixAt(i, o.matrix); tr.instanceMatrix.needsUpdate = true
      }
      for (let i = 0; i < NS; i++) {
        const s = S0[i]; if (!s) continue
        s.t -= dt; if (s.t <= 0) { S0[i] = null; gone(sh, i); continue }
        s.vy -= 9.8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < s.g + 0.008) { s.y = s.g + 0.008; s.vy = s.vy < -1 ? -s.vy * 0.35 : 0; s.vx *= 0.55; s.vz *= 0.55 }
        o.position.set(s.x, s.y, s.z); o.rotation.set(s.r + s.t * 9 * Math.min(1, Math.abs(s.vx)), s.r, 1.57); o.scale.setScalar(1.3); o.updateMatrix(); sh.setMatrixAt(i, o.matrix); sh.instanceMatrix.needsUpdate = true
      }
      for (let i = 0; i < NP; i++) {
        const p = P0[i]; if (!p) continue
        p.t += dt; if (p.t >= p.m) { P0[i] = null; gone(sp, i); continue }
        p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
        o.position.set(p.x, p.y, p.z); o.lookAt(b.set(p.x + p.vx, p.y + p.vy, p.z + p.vz)); const k = p.s * (1 - p.t / p.m); o.scale.set(k, k, k * 4); o.updateMatrix(); sp.setMatrixAt(i, o.matrix); sp.instanceMatrix.needsUpdate = true
      }
    },
    dispose() { for (const m of [tr, sh, sp]) { scene.remove(m); m.geometry.dispose(); (m.material as T.Material).dispose() } },
  }
}
