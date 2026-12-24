import { crownGeometry, leafMaterial } from './gfx/foliage'
import { withSurface } from './gfx/surfaces'
import type * as T from 'three'
import type { Bld } from './city'
import { CITY } from './city'
import { layoutOf } from './interior'
import { windowFloors, windowSlots, winY } from './windows'

type THREE = typeof T

/** Eine Instanz (Quader/Zylinder/Kegel/Kugel) mit Farbe */
export interface Piece { x: number; y: number; z: number; rot: number; sx: number; sy: number; sz: number; c: number }
export type Layer = 'box' | 'cyl' | 'cone' | 'ball' | 'leaf'

const hash = (b: Bld, k: number) => { const s = Math.sin(b.x * 12.9898 + b.z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s) }

/** Seiten mit Vorgarten: Normale, Wandposition und Tangente (Welt) */
export function yardSides(b: Bld): Array<{ nx: number; nz: number; /** Wandmitte */ wx: number; wz: number; /** Länge der Wand */ len: number; /** Abstand Wand → Zaun */ gap: number; tx: number; tz: number }> {
  const out: ReturnType<typeof yardSides> = []
  const yd = b.yd ?? 0
  const cx = CITY.pitch * Math.floor(b.x / CITY.pitch) + CITY.pitch / 2, cz = CITY.pitch * Math.floor(b.z / CITY.pitch) + CITY.pitch / 2
  const f = 44
  if (yd & 1) out.push({ nx: 1, nz: 0, wx: b.x + b.w / 2, wz: b.z, len: b.d, gap: cx + f - (b.x + b.w / 2), tx: 0, tz: 1 })
  if (yd & 2) out.push({ nx: -1, nz: 0, wx: b.x - b.w / 2, wz: b.z, len: b.d, gap: (b.x - b.w / 2) - (cx - f), tx: 0, tz: 1 })
  if (yd & 4) out.push({ nx: 0, nz: 1, wx: b.x, wz: b.z + b.d / 2, len: b.w, gap: cz + f - (b.z + b.d / 2), tx: 1, tz: 0 })
  if (yd & 8) out.push({ nx: 0, nz: -1, wx: b.x, wz: b.z - b.d / 2, len: b.w, gap: (b.z - b.d / 2) - (cz - f), tx: 1, tz: 0 })
  return out
}

/** Geometrie des Gartens und der Balkone eines Hauses (Welt). pool = Villa: Rasen kleiner, dafür Pool + Terrasse + Palmen. */
export function decorFor(b: Bld, night = false): Record<Layer, Piece[]> {
  const L: Record<Layer, Piece[]> = { box: [], cyl: [], cone: [], ball: [], leaf: [] }
  const add = (l: Layer, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, rot = 0) => L[l].push({ x, y, z, rot, sx, sy, sz, c })
  const d = layoutOf(b).door
  const k = night ? 0.6 : 1
  const dim = (c: number) => { const r = ((c >> 16) & 255) * k, g = ((c >> 8) & 255) * k, bl = (c & 255) * k; return (r << 16) | (g << 8) | bl }
  const sides = yardSides(b)
  sides.forEach((s, si) => {
    const rot = Math.atan2(s.nx, s.nz) // lokal +z = nach außen
    const o = (u: number, v: number) => ({ x: s.wx + s.tx * u + s.nx * v, z: s.wz + s.tz * u + s.nz * v })
    const hasDoor = d.nx === s.nx && d.nz === s.nz
    const doorU = hasDoor ? (d.x - s.wx) * s.tx + (d.z - s.wz) * s.tz : 1e9
    // Rasen
    const lw = s.len + 2 * Math.min(s.gap, 6), lc = o(0, s.gap / 2)
    add('box', lc.x, 0.27, lc.z, s.tx ? lw : s.gap, 0.1, s.tx ? s.gap : lw, dim(0x3f8f3f + (Math.floor(hash(b, si) * 3) * 0x050a05)))
    // Zaun: Pfosten alle 2,6 m, zwei Latten, Lücke am Tor
    const n = Math.max(2, Math.round(lw / 2.6))
    const step = lw / n
    const gate = (u: number) => Math.abs(u - doorU) < 2
    const fence = dim(0xf1ead8)
    for (let i = 0; i <= n; i++) {
      const u = -lw / 2 + i * step
      if (gate(u)) continue
      const p = o(u, s.gap)
      add('box', p.x, 0.75, p.z, 0.14, 1.3, 0.14, fence)
    }
    // Latten als Segmente links/rechts des Tors
    const seg = (u0: number, u1: number) => {
      if (u1 - u0 < 0.3) return
      const m = o((u0 + u1) / 2, s.gap)
      for (const y of [0.45, 1.0]) add('box', m.x, y, m.z, s.tx ? u1 - u0 : 0.06, 0.1, s.tx ? 0.06 : u1 - u0, fence)
    }
    if (hasDoor) { seg(-lw / 2, doorU - 2); seg(doorU + 2, lw / 2) } else seg(-lw / 2, lw / 2)
    if (hasDoor) for (const sg of [-1, 1]) { const p = o(doorU + sg * 2, s.gap); add('box', p.x, 0.95, p.z, 0.28, 1.8, 0.28, dim(0x6b7280)); add('ball', p.x, 1.95, p.z, 0.32, 0.32, 0.32, dim(0xf8fafc)) }
    // Hecke innen am Zaun (nicht am Tor)
    const hedge = (u0: number, u1: number) => { if (u1 - u0 < 0.5) return; const m = o((u0 + u1) / 2, s.gap - 0.9); add('box', m.x, 0.5, m.z, s.tx ? u1 - u0 : 0.7, 0.9, s.tx ? 0.7 : u1 - u0, dim(0x2f6f35)) }
    if (hasDoor) { hedge(-lw / 2 + 0.5, doorU - 2.2); hedge(doorU + 2.2, lw / 2 - 0.5) } else hedge(-lw / 2 + 0.5, lw / 2 - 0.5)
    // Weg von der Tür zum Tor
    if (hasDoor) { const m = o(doorU, s.gap / 2 + 0.5); add('box', m.x, 0.33, m.z, s.tx ? 1.8 : s.gap + 1, 0.06, s.tx ? s.gap + 1 : 1.8, dim(0xb8b2a6)) }
    // Bäume (1–2) und Blumenbeete am Haus
    const nt = 1 + (hash(b, si + 9) > 0.5 ? 1 : 0)
    for (let t = 0; t < nt; t++) {
      let u = (hash(b, si * 7 + t + 3) - 0.5) * (s.len - 10)
      if (hasDoor && Math.abs(u - doorU) < 5) u = doorU + (u < doorU ? -6 : 6)
      const p = o(u, s.gap * 0.55)
      const hgt = 3.2 + hash(b, si + t) * 1.8
      add('cyl', p.x, hgt / 2, p.z, 0.35, hgt, 0.35, dim(0x6b4423))
      add('leaf', p.x, hgt + 1.0, p.z, 2.1, 2.0, 2.1, hash(b, t + 5) > 0.5 ? 0x6f8a35 : 0x5d7a30, hash(b, t) * 6)
    }
    for (let i = 0; i < 4; i++) {
      const u = (hash(b, si * 11 + i) - 0.5) * (s.len - 6)
      if (hasDoor && Math.abs(u - doorU) < 3) continue
      const p = o(u, 0.9)
      add('box', p.x, 0.3, p.z, s.tx ? 2.2 : 0.8, 0.25, s.tx ? 0.8 : 2.2, dim(0x6b4423))
      add('ball', p.x, 0.55, p.z, 0.5, 0.35, 0.5, dim([0xe11d48, 0xfacc15, 0xf472b6, 0xffffff][i % 4]))
    }
    void rot
  })
  // Balkone: an Fensterplätzen der Vorgarten-Seiten, ab 1. Obergeschoss, jede zweite Etage
  if (sides.length) {
    const nf = Math.min(windowFloors(b), 7), slots = windowSlots(b, false)
    const ds = dim(0xe5e7eb), rail = dim(0x374151)
    slots.forEach((sl, i) => {
      if (!sides.some((s) => s.nx === sl.nx && s.nz === sl.nz) || i % 2) return
      for (let f = 1; f < nf; f++) {
        if ((f + i) % 2) continue
        const fy = f * layoutOf(b).fh
        const px = sl.x + sl.nx * 0.95, pz = sl.z + sl.nz * 0.95
        const tx = sl.nz !== 0 ? 1 : 0, tz = sl.nx !== 0 ? 1 : 0
        const w = 3.4, dpt = 1.8
        const sx = tx ? w : dpt, sz = tz ? w : dpt
        add('box', px, fy + 0.05, pz, sx, 0.2, sz, ds)
        // Geländer vorn + Seiten
        add('box', sl.x + sl.nx * 1.8, fy + 0.65, sl.z + sl.nz * 1.8, tx ? w : 0.06, 0.08, tz ? w : 0.06, rail)
        add('box', sl.x + sl.nx * 1.8, fy + 0.35, sl.z + sl.nz * 1.8, tx ? w : 0.05, 0.05, tz ? w : 0.05, rail)
        for (const sg of [-1, 1]) {
          add('box', px + tx * sg * (w / 2 - 0.03), fy + 0.5, pz + tz * sg * (w / 2 - 0.03), tx ? 0.06 : dpt, 0.08, tz ? 0.06 : dpt, rail)
          add('box', sl.x + sl.nx * 1.8 + tx * sg * (w / 2 - 0.03), fy + 0.5, sl.z + sl.nz * 1.8 + tz * sg * (w / 2 - 0.03), 0.07, 1.0, 0.07, rail)
        }
        // Pflanzkasten
        add('box', sl.x + sl.nx * 1.7, fy + 0.35, sl.z + sl.nz * 1.7, tx ? 1.6 : 0.35, 0.3, tz ? 1.6 : 0.35, dim(0x15803d))
      }
    })
    void winY
  }
  return L
}

/** Alle Gärten und Balkone als wenige InstancedMeshes; je Haus lässt sich alles ausblenden (Villa/Haustil ersetzt es). */
export function buildHouseDecor(THREE: THREE, scene: T.Scene, night: boolean, buildings: ReadonlyArray<Bld>): { hide: (b: Bld, on: boolean) => void; dispose: () => void } {
  const geos: Record<Layer, T.BufferGeometry> = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.6, 1, 6), cone: new THREE.ConeGeometry(0.5, 1, 7), ball: new THREE.IcosahedronGeometry(0.5, 1), leaf: crownGeometry(THREE, 22) }
  const lists: Record<Layer, Piece[]> = { box: [], cyl: [], cone: [], ball: [], leaf: [] }
  const ranges = new Map<Bld, Record<Layer, [number, number]>>()
  for (const b of buildings) {
    if (!b.yd) continue
    const d = decorFor(b, night)
    const r = {} as Record<Layer, [number, number]>
    for (const l of ['box', 'cyl', 'cone', 'ball', 'leaf'] as Layer[]) { r[l] = [lists[l].length, lists[l].length + d[l].length]; lists[l].push(...d[l]) }
    ranges.set(b, r)
  }
  const meshes = {} as Record<Layer, T.InstancedMesh>
  const o = new THREE.Object3D(), col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }
  // Grüntöne an die Wiesen der Umgebung angleichen
  const natural = (c: T.Color) => { c.getHSL(hsl); if (hsl.h > 0.2 && hsl.h < 0.45 && hsl.s > 0.2) c.setHSL(0.24 + (hsl.h - 0.3) * 0.2, 0.36, hsl.l * 0.72); return c }
  for (const l of ['box', 'cyl', 'cone', 'ball', 'leaf'] as Layer[]) {
    const list = lists[l]
    const im = new THREE.InstancedMesh(geos[l], l === 'leaf' ? leafMaterial(THREE, false) : withSurface(THREE, new THREE.MeshStandardMaterial({ roughness: 0.92 }), 'plaster', { scale: 1.6, bump: 0.008, tint: 0.4, snow: true }), Math.max(1, list.length))
    im.count = list.length
    list.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.rot, 0); o.scale.set(q.sx, q.sy, q.sz); o.updateMatrix(); im.setMatrixAt(i, o.matrix); natural(col.setHex(q.c)); im.setColorAt(i, col) })
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.frustumCulled = false; scene.add(im); meshes[l] = im
  }
  const saved = new Map<Bld, Record<Layer, Float32Array>>()
  return {
    hide(b, on) {
      const r = ranges.get(b); if (!r) return
      if (on && !saved.has(b)) {
        const s = {} as Record<Layer, Float32Array>
        for (const l of Object.keys(r) as Layer[]) { const arr = meshes[l].instanceMatrix.array as Float32Array; s[l] = arr.slice(r[l][0] * 16, r[l][1] * 16); arr.fill(0, r[l][0] * 16, r[l][1] * 16); meshes[l].instanceMatrix.needsUpdate = true }
        saved.set(b, s)
      } else if (!on && saved.has(b)) {
        const s = saved.get(b)!
        for (const l of Object.keys(r) as Layer[]) { (meshes[l].instanceMatrix.array as Float32Array).set(s[l], r[l][0] * 16); meshes[l].instanceMatrix.needsUpdate = true }
        saved.delete(b)
      }
    },
    dispose() { for (const l of Object.keys(meshes) as Layer[]) { scene.remove(meshes[l]); meshes[l].dispose(); geos[l].dispose() } },
  }
}
