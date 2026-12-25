import type * as T from 'three'
type THREE = typeof T

/** Wasserspritzer (Update 213): Tropfen fliegen als Krone und Säule hoch und fallen zurück, dazu Ringe, Schaum und unter Wasser Luftblasen. Alles aus festen Vorräten, nichts entsteht im Spiel neu. */
export interface Splash { /** Einschlag: Stärke 0,2 (Schritt) bis 3 (Arschbombe vom Zehner), Schwung der Figur */ hit: (x: number, y: number, z: number, k: number, vx?: number, vz?: number) => void; /** einzelne Spritzer in eine Richtung */ spray: (x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number) => void; ring: (x: number, y: number, z: number, r: number, life: number) => void; bubbles: (x: number, y: number, z: number, n: number, top: number) => void; tick: (dt: number) => void; dispose: () => void; /** gerade sichtbare Tropfen (Test) */ live: () => number }
const ND = 1500, NR = 16, NF = 8, NB = 160
export function makeSplash(THREE: THREE, scene: T.Object3D): Splash {
  const group = new THREE.Group(); group.name = 'Spritzer'; group.userData.noCast = true; scene.add(group)
  const canvas = (f: (g: CanvasRenderingContext2D) => void): T.Texture => { if (typeof document === 'undefined') return new THREE.Texture(); const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); if (g) f(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  const ringT = canvas((g) => { const r = g.createRadialGradient(128, 128, 60, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,.12)'); r.addColorStop(0.8, 'rgba(255,255,255,.95)'); r.addColorStop(0.9, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256) })
  const foamT = canvas((g) => { for (let i = 0; i < 420; i++) { const a = i * 2.399, q = Math.sqrt(i / 420) * 118, r = 4 + ((i * 37) % 13) * (1 - q / 150); g.strokeStyle = `rgba(255,255,255,${0.35 + ((i * 17) % 10) / 18})`; g.lineWidth = 2; g.beginPath(); g.arc(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, r, 0, 7); g.stroke(); if (i % 3 === 0) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fill() } } })
  const dropM = new THREE.MeshStandardMaterial({ color: 0xe9f8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x9fd8ee, emissiveIntensity: 0.25 }), drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), dropM, ND)
  const bubM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false, emissive: 0xbfefff, emissiveIntensity: 0.3 }), bubs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), bubM, NB)
  for (const m of [drops, bubs]) { m.frustumCulled = false; m.castShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.renderOrder = 3; group.add(m) }
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), disc = (t: T.Texture) => { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 4; group.add(m); return { m, t: 9, life: 1, r: 1, k: 1 } }
  const rings = Array.from({ length: NR }, () => disc(ringT)), foams = Array.from({ length: NF }, () => disc(foamT))
  // Tropfen: Ort, Tempo, Größe, Wasserspiegel (darunter verschwinden sie)
  const P = new Float32Array(ND * 8), B = new Float32Array(NB * 5), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(); let nd = 0, nr = 0, nf = 0, nb = 0, live = 0
  const drop = (x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, level: number) => { const i = nd * 8; nd = (nd + 1) % ND; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = vx; P[i + 4] = vy; P[i + 5] = vz; P[i + 6] = r; P[i + 7] = level }
  const ring = (x: number, y: number, z: number, r: number, life: number) => { const o = rings[nr]; nr = (nr + 1) % NR; o.t = 0; o.life = life; o.r = r; o.k = 0.7; o.m.position.set(x, y + 0.03 + nr * 0.0006, z) }
  const R = Math.random
  return {
    ring,
    hit(x, y, z, k, vx = 0, vz = 0) {
      // Krone: Ring aus Tropfen schräg nach außen; Säule: kurz danach senkrecht hoch (Rückprall); feiner Sprühnebel dazwischen
      const n = Math.min(620, Math.round(60 + k * 190)), r0 = 0.22 + k * 0.12
      for (let i = 0; i < n; i++) { const a = R() * 6.283, f = i / n, mist = f > 0.72, col = f > 0.52 && !mist, sp = col ? R() * 0.5 : (1 + R() * 1.5) * (0.7 + k * 0.55), v = col ? (2.6 + R() * 2.6) * (0.75 + k * 0.5) : (1.5 + R() * 2) * (0.7 + k * 0.45); drop(x + Math.cos(a) * r0 * (col ? 0.4 : 1), y + 0.02, z + Math.sin(a) * r0 * (col ? 0.4 : 1), Math.cos(a) * sp + vx * 0.22, v, Math.sin(a) * sp + vz * 0.22, mist ? 0.005 + R() * 0.008 : 0.008 + R() * R() * R() * 0.05 * (0.6 + k * 0.4), y) }
      ring(x, y, z, 1.2 + k * 1.3, 1.1 + k * 0.3); if (k > 0.5) ring(x, y, z, 2.2 + k * 2.2, 1.9 + k * 0.4); if (k > 1.2) ring(x, y, z, 3.4 + k * 2.6, 2.8)
      if (k > 0.35) { const o = foams[nf]; nf = (nf + 1) % NF; o.t = 0; o.life = 2 + k * 0.9; o.r = 0.55 + k * 0.75; o.k = Math.min(0.9, 0.45 + k * 0.25); o.m.position.set(x, y + 0.022, z); o.m.rotation.y = R() * 6 }
    },
    spray(x, y, z, vx, vy, vz, n) { for (let i = 0; i < n; i++) drop(x + (R() - 0.5) * 0.3, y, z + (R() - 0.5) * 0.3, vx + (R() - 0.5) * 1.6, vy * (0.5 + R() * 0.8), vz + (R() - 0.5) * 1.6, 0.006 + R() * R() * 0.022, y - 1.2) },
    bubbles(x, y, z, n, top) { for (let k = 0; k < n; k++) { const i = nb * 5; nb = (nb + 1) % NB; B[i] = x + (R() - 0.5) * 0.7; B[i + 1] = y + (R() - 0.5) * 0.8; B[i + 2] = z + (R() - 0.5) * 0.7; B[i + 3] = 0.008 + R() * R() * 0.04; B[i + 4] = top } },
    tick(dt) {
      live = 0
      for (let i = 0; i < ND; i++) {
        const o = i * 8; if (P[o + 6] <= 0) { m4.makeScale(0, 0, 0); drops.setMatrixAt(i, m4); continue }
        P[o + 4] -= 9.81 * dt; const air = Math.exp(-dt * 0.5); P[o + 3] *= air; P[o + 5] *= air; P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt
        if (P[o + 1] < P[o + 7] && P[o + 4] < 0) { P[o + 6] = 0; m4.makeScale(0, 0, 0); drops.setMatrixAt(i, m4); continue }
        live++; const v = Math.hypot(P[o + 3], P[o + 4], P[o + 5]), r = P[o + 6]; d.set(P[o + 3] / (v || 1), P[o + 4] / (v || 1), P[o + 5] / (v || 1)); q.setFromUnitVectors(up, d); p.set(P[o], P[o + 1], P[o + 2]); s.set(r, r * (1 + v * 0.13), r); drops.setMatrixAt(i, m4.compose(p, q, s))
      }
      drops.visible = live > 0; drops.instanceMatrix.needsUpdate = true
      let any = false; for (let i = 0; i < NB; i++) { const o = i * 5; if (B[o + 3] <= 0) { m4.makeScale(0, 0, 0); bubs.setMatrixAt(i, m4); continue } any = true; B[o + 1] += dt * (0.7 + B[o + 3] * 22); B[o] += Math.sin(B[o + 1] * 6 + i) * dt * 0.12; const r = B[o + 3]; m4.makeScale(r, r * 0.85, r).setPosition(B[o], B[o + 1], B[o + 2]); bubs.setMatrixAt(i, m4); if (B[o + 1] > B[o + 4]) B[o + 3] = 0 }
      bubs.visible = any; bubs.instanceMatrix.needsUpdate = true
      for (const o of rings) { o.t += dt; const f = o.t / o.life; o.m.visible = f < 1; if (f < 1) { const e = 1 - (1 - f) ** 2; o.m.scale.setScalar(0.15 + o.r * e); (o.m.material as T.MeshBasicMaterial).opacity = o.k * (1 - f) ** 1.4 } }
      for (const o of foams) { o.t += dt; const f = o.t / o.life; o.m.visible = f < 1; if (f < 1) { o.m.scale.setScalar(o.r * (0.45 + 0.75 * Math.sqrt(f))); (o.m.material as T.MeshBasicMaterial).opacity = o.k * Math.min(1, f * 12) * (1 - f) } }
    },
    live: () => live,
    dispose() { scene.remove(group); ringT.dispose(); foamT.dispose() },
  }
}
