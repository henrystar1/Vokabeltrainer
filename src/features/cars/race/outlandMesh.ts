import type * as T from 'three'
import { CITY } from './city'
import { trees } from './forest'
import { SEA_Y, coastX } from './lake'
import { GRID, PEAKS, mountainRoad, peakGrid } from './peaks'
import { MOUNTAINS, RING, hillH, outRoads, ringPath } from './mountains'
import { groundKind } from './skiarea'
import { BAD } from './freibad'
import { TERRAIN, noise2, terrainGrid } from './terrain'
import { bakeStatic } from './gfx/meshKit'
import { coniferGeometry, crownGeometry, leafMaterial } from './gfx/foliage'
import { withSurface } from './gfx/surfaces'
import type { Job } from './gfx/stages'
import { buildLandstrassen } from './landstrassenMesh'

type THREE = typeof import('three')

/** Alles rund um die Stadt: hügeliges Gelände bis zu den Randbergen, Strand, Wald, die drei Berge, Rennstrecke und Landstraßen. */
export function outlandJobs(THREE: THREE, scene: T.Scene): Job[] {
  return [() => buildTerrain(THREE, scene), () => buildRoads(THREE, scene), () => buildLandstrassen(THREE, scene), () => { peakGrid() }, () => buildMountains(THREE, scene), () => { trees() }, () => buildForest(THREE, scene)]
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
    if (Math.abs(x + cell / 2 - BAD.cx) < 90 && Math.abs(z + cell / 2 - BAD.cz) < 70) continue // Freibad zeichnet seinen Boden selbst
    if (x >= 820 && z >= -700 && z < 700) continue // Hafen: Kaimauer und Meer
    if (MOUNTAINS.some((m) => Math.max(Math.hypot(x - m.x, z - m.z), Math.hypot(x + cell - m.x, z - m.z), Math.hypot(x - m.x, z + cell - m.z), Math.hypot(x + cell - m.x, z + cell - m.z)) < m.R - 4)) continue
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1
    if (Math.max(h[a], h[b], h[c], h[d]) < SEA_Y - 2.2) continue // tiefer zeichnet marineMesh.ts den Meeresgrund
    idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals()
  const m = new THREE.Mesh(g, withSurface(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'grass', { bump: 0.05, macro: 0.6, tint: 0.75, snow: true }))
  m.receiveShadow = true; m.castShadow = false; m.name = 'Gelände'; m.userData.noCast = true; scene.add(m)
}

/** Wald: Nadelbäume an den Bergen, Mischwald auf den Hügeln (Instanzen in Kacheln, damit nur Sichtbares gezeichnet wird) */
function buildForest(THREE: THREE, scene: T.Scene): Job[] {
  const jobs: Job[] = []
  const TILE = 210, tiles = new Map<string, Array<{ x: number; z: number; s: number; i: number }>>()
  trees().forEach((t, i) => { const k = `${Math.floor(t.x / TILE)},${Math.floor(t.z / TILE)}`; const l = tiles.get(k); if (l) l.push({ ...t, i }); else tiles.set(k, [{ ...t, i }]) })
  const conG = coniferGeometry(THREE), leafG = crownGeometry(THREE, 18), trunkG = new THREE.CylinderGeometry(0.16, 0.34, 1, 6).translate(0, 0.5, 0)
  const conM = leafMaterial(THREE, true), leafM = leafMaterial(THREE, false), barkM = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }), 'bark', { bump: 0.05 })
  // in der Ferne genügen einfache Körper statt Blattkarten
  const conFar = new THREE.ConeGeometry(0.3, 0.85, 6, 2).translate(0, 0.57, 0), leafFar = new THREE.IcosahedronGeometry(1.02, 1), farM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }); farM.userData.shared = true
  { const p = conFar.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.35 * Math.sin(i * 2.7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } }
  const o = new THREE.Object3D(), c = new THREE.Color()
  for (const [key, list] of tiles) jobs.push(() => {
    const [tx, tz] = key.split(',').map((q) => (Number(q) + 0.5) * TILE)
    const con = list.filter((t) => isConifer(t.x, t.z, t.i)), lea = list.filter((t) => !isConifer(t.x, t.z, t.i))
    const add = (g: T.BufferGeometry, m: T.Material, l: typeof list, put: (t: typeof list[number]) => void, far: [number, number], tint?: (t: typeof list[number]) => void) => {
      if (!l.length) return
      const im = new THREE.InstancedMesh(g, m, l.length)
      l.forEach((t, i) => { o.rotation.set(0, t.i * 2.4, 0); put(t); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (tint) { tint(t); im.setColorAt(i, c) } })
      im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; im.userData.lod = [far[0], far[1], tx, tz]; scene.add(im)
    }
    const v = (t: { i: number }) => ((t.i * 37) % 23) / 23
    add(trunkG, barkM, list, (t) => { o.position.set(t.x, hillH(t.x, t.z) - 0.2, t.z); o.scale.set(t.s, (isConifer(t.x, t.z, t.i) ? 4 : 4.6) * t.s, t.s) }, [0, 330])
    const cp = (t: typeof list[number]) => { o.position.set(t.x, hillH(t.x, t.z) - 0.4, t.z); o.scale.set(9.5 * t.s, 12 * t.s, 9.5 * t.s) }, cc = (t: typeof list[number]) => { c.setRGB(0.10 + v(t) * 0.05, 0.19 + v(t) * 0.09, 0.09 + v(t) * 0.03) }
    add(conG, conM, con, cp, [0, 330], cc); add(conFar, farM, con, cp, [330, 1e9], (t) => { cc(t); c.multiplyScalar(0.5) })
    const lp = (t: typeof list[number]) => { o.position.set(t.x, hillH(t.x, t.z) + 6.2 * t.s, t.z); o.scale.set(3.5 * t.s, 3.3 * t.s, 3.5 * t.s) }, lc = (t: typeof list[number]) => { c.setRGB(0.17 + v(t) * 0.13, 0.27 + v(t) * 0.1, 0.07 + v(t) * 0.04) }
    add(leafG, leafM, lea, lp, [0, 330], lc); add(leafFar, farM, lea, lp, [330, 1e9], (t) => { lc(t); c.multiplyScalar(0.55) })
  })
  return jobs
}
const isConifer = (x: number, z: number, i: number): boolean => MOUNTAINS.some((m) => Math.hypot(x - m.x, z - m.z) < m.R * 1.4) ? i % 5 !== 0 : i % 5 < 2

const distNear = (x: number, z: number, l: ReadonlyArray<readonly [number, number]>): number => { let d = 1e9; for (const p of l) d = Math.min(d, Math.abs(p[0] - x) + Math.abs(p[1] - z) > 40 ? 1e9 : Math.hypot(p[0] - x, p[1] - z)); return d }

/** Berge aus dem 5-m-Raster (peaks.ts): Fels an steilen Stellen, Almwiese unten, Schnee oben; in Kacheln, damit nur das Sichtbare gezeichnet wird */
function buildMountains(THREE: THREE, scene: T.Scene): Job[] {
  const jobs: Job[] = []
  const { x0, z0, cell, nx, nz } = GRID, h = peakGrid(), W = nx + 1, T0 = 28
  const mat = withSurface(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'grass', { more: ['rock', 'plaster'], soft: true, bump: 0.09, macro: 0.5, tint: 0.75, snow: true })
  const roads = PEAKS.map((_, i) => mountainRoad(i))
  const at = (i: number, j: number) => h[Math.max(0, Math.min(nz, j)) * W + Math.max(0, Math.min(nx, i))]
  const mix = (a: number[], b: number[], t: number) => a.map((v, k) => v + (b[k] - v) * Math.max(0, Math.min(1, t)))
  const grass = [0.115, 0.17, 0.055], alm = [0.2, 0.205, 0.09], scree = [0.29, 0.275, 0.25], rock = [0.17, 0.165, 0.16], snow = [0.86, 0.89, 0.93], trail = [0.24, 0.15, 0.08]
  for (let tj = 0; tj < nz; tj += T0) for (let ti = 0; ti < nx; ti += T0) jobs.push(() => {
    const w = Math.min(T0, nx - ti), d = Math.min(T0, nz - tj), pos: number[] = [], col: number[] = [], nor: number[] = [], kind: number[] = [], idx: number[] = []
    let any = false
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) {
      const gi = ti + i, gj = tj + j, x = x0 + gi * cell, z = z0 + gj * cell, y = at(gi, gj), sx = (at(gi + 1, gj) - at(gi - 1, gj)) / (2 * cell), sz = (at(gi, gj + 1) - at(gi, gj - 1)) / (2 * cell), slope1 = Math.hypot(sx, sz), n = 1 / Math.hypot(1, slope1), slope = slope1 * 0.5 + 0.5 * Math.hypot(at(gi + 3, gj) - at(gi - 3, gj), at(gi, gj + 3) - at(gi, gj - 3)) / (6 * cell)
      pos.push(x, y, z); nor.push(-sx * n, n, -sz * n); if (y > 0.05) any = true
      const v = noise2(x / 26, z / 26) - 0.5, v2 = noise2(x / 70, z / 70)
      let c = mix(grass, alm, (y - 25 + v * 40) / 70)
      c = mix(c, scree, (slope - 0.5 + v * 0.25) * 4); c = mix(c, rock, (slope - 0.8 + v * 0.3) * 3.2); c = c.map((q) => q * (0.85 + v2 * 0.3))
      c = mix(c, snow, ((y - 112 + v * 46 + v2 * 24) / 26) * Math.max(0, Math.min(1, (1.15 - (slope * 2 - slope1) + v * 0.4) * 1.6)))
      const gk = groundKind(x, z); if (gk === 'snow') c = snow; else if (gk === 'trail') c = trail
      col.push(...c); kind.push(gk === 'snow' || c[2] > 0.62 ? 2 : gk === 'trail' ? 0 : slope + v * 0.3 > 0.62 ? 1 : 0)
      // unter der Bergstraße liegt das Gelände etwas tiefer, damit nichts durch den Asphalt sticht
      if (y > 0.05 && roads.some((l) => distNear(x, z, l) < 9.5)) pos[pos.length - 2] -= 0.4
    }
    if (!any) return
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1; if (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1] + pos[e * 3 + 1] < 0.02 && !MOUNTAINS.some((m) => Math.hypot(pos[a * 3] - m.x, pos[a * 3 + 2] - m.z) < m.R + 8)) continue; idx.push(a, c, b, b, c, e) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(idx)
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'Berge'; scene.add(m)
  })
  return jobs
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
  // Bankett: schräge Kante neben dem Asphalt, die ins Gelände läuft
  const sp: number[] = [], si: number[] = []
  const skirt = (path: Array<[number, number]>, w0: number, w1: number) => {
    const base = sp.length / 3
    path.forEach(([x, z], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (const [w, y] of [[w0, 0.12], [w1, -0.35]]) { const px = x - (dz / l) * w, pz = z + (dx / l) * w; sp.push(px, hillH(px, pz) + y, pz) } })
    for (let i = 0; i < path.length - 1; i++) { const a = base + i * 2; si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  for (const path of all) {
    const ring = path === all[all.length - 1], d = dense(path), w = ring ? RING.w - 7 : 7
    strip(pos, idx, d, [-w, -w / 2, 0, w / 2, w], 0.13)
    if (!ring) for (const s of [-1, 1]) skirt(d, s * w, s * (w + 1.5))
    if (!ring) strip(lp, li, d, [-0.12, 0.12], 0.17, 2)
    for (const s of [-1, 1]) strip(lp, li, d, [s * (w - 0.45) - 0.09, s * (w - 0.45) + 0.09], 0.17)
  }
  const mk = (P: number[], I: number[], m: T.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.noCast = true; scene.add(o) }
  mk(pos, idx, withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x3c3e42, roughness: 0.93, side: THREE.DoubleSide }), 'asphalt', { bump: 0.012, macro: 0.5 }))
  mk(sp, si, withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x5d5b57, roughness: 1, side: THREE.DoubleSide }), 'concrete', { bump: 0.01, macro: 0.5, snow: true }))
  mk(lp, li, new THREE.MeshStandardMaterial({ color: 0xc9cbc6, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
}
