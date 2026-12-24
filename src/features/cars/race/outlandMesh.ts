import type * as T from 'three'
import { CITY } from './city'
import { trees } from './forest'
import { SEA_Y, coastX } from './lake'
import { MOUNTAINS, RING, baseHillH, hillH, outRoads, ringPath } from './mountains'
import { groundKind } from './skiarea'
import { TERRAIN, noise2, terrainGrid } from './terrain'
import { bakeStatic } from './gfx/meshKit'
import { coniferGeometry, crownGeometry, leafMaterial } from './gfx/foliage'
import { withSurface } from './gfx/surfaces'

type THREE = typeof import('three')

/** Alles rund um die Stadt: hügeliges Gelände bis zu den Randbergen, Strand, Wald, die drei Berge, Rennstrecke und Landstraßen. */
export function buildOutland(THREE: THREE, scene: T.Scene): void {
  buildTerrain(THREE, scene)
  buildForest(THREE, scene)
  buildMountains(THREE, scene)
  buildRoads(THREE, scene)
}

/** Gelände aus dem Höhenraster von terrain.ts (gleiche Dreiecke wie in der Physik) */
function buildTerrain(THREE: THREE, scene: T.Scene): void {
  const { x0, z0, cell, nx, nz } = TERRAIN, h = terrainGrid(), W = nx + 1
  const pos = new Float32Array(W * (nz + 1) * 3), col = new Float32Array(W * (nz + 1) * 3), idx: number[] = []
  const grass = [0.105, 0.16, 0.05], dry = [0.21, 0.2, 0.085], sand = [0.56, 0.47, 0.33], rock = [0.2, 0.19, 0.165]
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * W + i, x = x0 + i * cell, z = z0 + j * cell, y = h[k]
    pos[k * 3] = x; pos[k * 3 + 1] = y - 0.03; pos[k * 3 + 2] = z
    const slope = Math.hypot(h[Math.min(k + 1, h.length - 1)] - y, h[Math.min(k + W, h.length - 1)] - y) / cell
    const d = noise2(x / 90, z / 90), s = Math.max(0, Math.min(1, (x - coastX(z) + 34) / 26)), r = Math.max(0, Math.min(1, Math.max((slope - 0.42) * 4, (y - 120) / 70)))
    for (let c = 0; c < 3; c++) { let v = grass[c] + (dry[c] - grass[c]) * d * 0.75; v += (rock[c] - v) * r; v += (sand[c] - v) * s; col[k * 3 + c] = v }
  }
  const H = CITY.half
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell
    if (x >= -H && x + cell <= H && z >= -H && z + cell <= H) continue
    if (x >= 820 && z >= -700 && z < 700) continue // Hafen: Kaimauer und Meer
    if (MOUNTAINS.some((m) => Math.max(Math.hypot(x - m.x, z - m.z), Math.hypot(x + cell - m.x, z - m.z), Math.hypot(x - m.x, z + cell - m.z), Math.hypot(x + cell - m.x, z + cell - m.z)) < m.R - 4)) continue
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1
    if (Math.max(h[a], h[b], h[c], h[d]) < SEA_Y - 8) continue
    idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals()
  const m = new THREE.Mesh(g, withSurface(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'grass', { bump: 0.05, macro: 0.6, tint: 0.75, snow: true }))
  m.receiveShadow = true; m.name = 'Gelände'; scene.add(m)
}

/** Wald: Nadelbäume an den Bergen, Mischwald auf den Hügeln (Instanzen in Kacheln, damit nur Sichtbares gezeichnet wird) */
function buildForest(THREE: THREE, scene: T.Scene): void {
  const TILE = 420, tiles = new Map<string, Array<{ x: number; z: number; s: number; i: number }>>()
  trees().forEach((t, i) => { const k = `${Math.floor(t.x / TILE)},${Math.floor(t.z / TILE)}`; const l = tiles.get(k); if (l) l.push({ ...t, i }); else tiles.set(k, [{ ...t, i }]) })
  const conG = coniferGeometry(THREE), leafG = crownGeometry(THREE, 18), trunkG = new THREE.CylinderGeometry(0.16, 0.34, 1, 6).translate(0, 0.5, 0)
  const conM = leafMaterial(THREE, true), leafM = leafMaterial(THREE, false), barkM = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }), 'bark', { bump: 0.05 })
  const o = new THREE.Object3D(), c = new THREE.Color()
  for (const list of tiles.values()) {
    const con = list.filter((t) => isConifer(t.x, t.z, t.i)), lea = list.filter((t) => !isConifer(t.x, t.z, t.i))
    const add = (g: T.BufferGeometry, m: T.Material, l: typeof list, put: (t: typeof list[number]) => void, tint?: (t: typeof list[number]) => void) => {
      if (!l.length) return
      const im = new THREE.InstancedMesh(g, m, l.length)
      l.forEach((t, i) => { o.rotation.set(0, t.i * 2.4, 0); put(t); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (tint) { tint(t); im.setColorAt(i, c) } })
      im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; scene.add(im)
    }
    const v = (t: { i: number }) => ((t.i * 37) % 23) / 23
    add(trunkG, barkM, list, (t) => { o.position.set(t.x, hillH(t.x, t.z) - 0.2, t.z); o.scale.set(t.s, (isConifer(t.x, t.z, t.i) ? 4 : 4.6) * t.s, t.s) })
    add(conG, conM, con, (t) => { o.position.set(t.x, hillH(t.x, t.z) - 0.4, t.z); o.scale.set(9.5 * t.s, 12 * t.s, 9.5 * t.s) }, (t) => c.setRGB(0.10 + v(t) * 0.05, 0.19 + v(t) * 0.09, 0.09 + v(t) * 0.03))
    add(leafG, leafM, lea, (t) => { o.position.set(t.x, hillH(t.x, t.z) + 6.2 * t.s, t.z); o.scale.set(3.5 * t.s, 3.3 * t.s, 3.5 * t.s) }, (t) => c.setRGB(0.17 + v(t) * 0.13, 0.27 + v(t) * 0.1, 0.07 + v(t) * 0.04))
  }
}
const isConifer = (x: number, z: number, i: number): boolean => MOUNTAINS.some((m) => Math.hypot(x - m.x, z - m.z) < m.R * 1.4) ? i % 5 !== 0 : i % 5 < 2

function buildMountains(THREE: THREE, scene: T.Scene): void {
    for (const m of MOUNTAINS) {
      const RA = 200, RR = 110, // feines Netz: auf jedem Berg liegen Piste, Trail, Schanzen und Buckel
      pos: number[] = [], col: number[] = [], idx: number[] = []
      for (let i = 0; i <= RR; i++) for (let j = 0; j < RA; j++) {
        const r = (i / RR) * m.R, a = (j / RA) * Math.PI * 2
        const x = m.x + r * Math.sin(a), z = m.z + r * Math.cos(a), h = baseHillH(x, z), f = h / m.H
        pos.push(x, h, z)
        const e = Math.max(0, Math.min(1, f + (noise2(x / 34, z / 34) - 0.5) * 0.26)), c = e < 0.3 ? [0.13, 0.19, 0.07] : e < 0.55 ? [0.2, 0.21, 0.11] : e < 0.84 ? [0.28, 0.265, 0.24] : e < 0.92 ? [0.42, 0.42, 0.42] : [0.86, 0.89, 0.93]
        { const gk = groundKind(x, z); if (gk === 'snow') { c[0] = 0.86; c[1] = 0.89; c[2] = 0.93 } else if (gk === 'trail') { c[0] = 0.24; c[1] = 0.15; c[2] = 0.08 } }
        col.push(c[0], c[1], c[2])
      }
      for (let i = 0; i < RR; i++) for (let j = 0; j < RA; j++) {
        const a = i * RA + j, b = i * RA + (j + 1) % RA, c2 = (i + 1) * RA + j, d = (i + 1) * RA + (j + 1) % RA
        idx.push(a, c2, b, b, c2, d)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals()
      const mm = new THREE.Mesh(g, withSurface(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 'rock', { bump: 0.08, macro: 0.5, tint: 0.7, snow: true })); mm.receiveShadow = true; scene.add(mm)
    }
}

function buildRoads(THREE: THREE, scene: T.Scene): void {
  const first = scene.children.length
    // Start/Ziel der Rennstrecke (Schachbrett) mit Torbogen
    {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256
      const cg = cv.getContext('2d')!
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { cg.fillStyle = (i + j) % 2 ? '#111' : '#fff'; cg.fillRect(j * 32, i * 32, 32, 32) }
      const st = new THREE.Mesh(new THREE.PlaneGeometry(4, 30), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.8 }))
      st.rotation.x = -Math.PI / 2; st.position.set(0, 0.2, -RING.h); scene.add(st)
      for (const sx of [-RING.w - 2, RING.w + 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 1.4), new THREE.MeshStandardMaterial({ color: 0x1f2937 })); p.position.set(sx, 5.5, -RING.h); scene.add(p) }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(RING.w * 2 + 6, 2.4, 1.6), new THREE.MeshBasicMaterial({ color: 0xdc2626 })); bar.position.set(0, 11, -RING.h); scene.add(bar)
    }
    // Randsteine der Rennstrecke (rot/weiß) innen und außen
    {
      const rpts = ringPath(6), mat = [new THREE.MeshStandardMaterial({ color: 0xb02020, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.7 })]
      const geo = new THREE.BoxGeometry(1.2, 0.18, 6.2)
      const inst = [new THREE.InstancedMesh(geo, mat[0], rpts.length * 2), new THREE.InstancedMesh(geo, mat[1], rpts.length * 2)]
      const cnt = [0, 0], dm = new THREE.Object3D()
      for (let i = 0; i < rpts.length - 1; i++) {
        const [x, z] = rpts[i], [x2, z2] = rpts[i + 1], dx = x2 - x, dz = z2 - z, dl = Math.hypot(dx, dz) || 1, nx = -dz / dl, nz = dx / dl, k = i % 2
        for (const sd of [-1, 1]) { dm.position.set(x + nx * sd * (RING.w - 7.3), 0.1, z + nz * sd * (RING.w - 7.3)); dm.rotation.set(0, Math.atan2(dx, dz), 0); dm.updateMatrix(); inst[k].setMatrixAt(cnt[k]++, dm.matrix) }
      }
      inst.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; scene.add(m) })
    }
  bakeStatic(THREE, scene.children.slice(first), scene)
  // Asphaltbänder: alle ~4 m eine Reihe Ecken, damit sie auf dem Gelände aufliegen; Mittel- und Randlinien als eigene schmale Bänder
  const pos: number[] = [], idx: number[] = [], lp: number[] = [], li: number[] = []
  const all = outRoads(), dense = (p: ReadonlyArray<readonly [number, number]>) => { const o: Array<[number, number]> = []; for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) o.push([p[i][0] + ((p[i + 1][0] - p[i][0]) * k) / n, p[i][1] + ((p[i + 1][1] - p[i][1]) * k) / n]) } o.push([...p[p.length - 1]]); return o }
  const strip = (P: number[], I: number[], path: Array<[number, number]>, lats: number[], y: number, gap = 0) => {
    const base = P.length / 3, n = lats.length
    path.forEach(([x, z], i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1
      for (const w of lats) { const px = x - (dz / l) * w, pz = z + (dx / l) * w; P.push(px, hillH(px, pz) + y, pz) }
    })
    for (let i = 0; i < path.length - 1; i++) { if (gap && i % (gap * 2) >= gap) continue; for (let k = 0; k < n - 1; k++) { const a = base + i * n + k; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) } }
  }
  for (const path of all) {
    const ring = path === all[all.length - 1], d = dense(path), w = ring ? RING.w - 7 : 8
    strip(pos, idx, d, [-w, -w / 2, 0, w / 2, w], 0.13)
    if (!ring) strip(lp, li, d, [-0.12, 0.12], 0.17, 2)
    for (const s of [-1, 1]) strip(lp, li, d, [s * (w - 0.45) - 0.09, s * (w - 0.45) + 0.09], 0.17)
  }
  const mk = (P: number[], I: number[], m: T.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o) }
  mk(pos, idx, withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x3c3e42, roughness: 0.93, side: THREE.DoubleSide }), 'asphalt', { bump: 0.012, macro: 0.5 }))
  mk(lp, li, new THREE.MeshStandardMaterial({ color: 0xc9cbc6, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
}
