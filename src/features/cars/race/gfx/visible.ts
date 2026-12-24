import type * as T from 'three'
import { cityLift, flatCam, liftObject, refine, shown } from './lift'

/** Zeichnet nur, was man sehen kann. Straßennah verdecken Häuser fast die ganze Stadt: für jeden 120-m-Block wird (über mehrere Bilder verteilt) geprüft,
 *  ob eine freie Sichtlinie besteht. Außerdem fällt weg, was nur noch wenige Pixel groß wäre. Ausgeblendetes wird auch nicht animiert (keine Matrizen).
 *  `visible` wird nur während des Zeichnens umgestellt und danach zurückgesetzt – es gehört weiterhin den Besitzern der Teile. */
export interface Occluder { x: number; z: number; w: number; d: number; h: number }
const P = 120, NEAR = 85, LOW = 7, MID = 19, SHRINK = 0.8, SLOTS = 10

/** Hausgrundriss, wie er gezeichnet wird: ein leicht gedrehtes Viereck, als vier Halbebenen (nx·x + nz·z ≤ c) */
interface Quad { n: number[]; top: number; mark: number }
export class Occlusion {
  private grid = new Map<number, Quad[]>(); private mark = 0
  constructor(list: ReadonlyArray<Occluder>) {
    for (const b of list) {
      const hw = b.w / 2 - SHRINK, hd = b.d / 2 - SHRINK; if (hw <= 0 || hd <= 0) continue
      const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => shown(b.x + u, b.z + v)), n: number[] = []
      for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], nx = q.z - p.z, nz = p.x - q.x; n.push(nx, nz, nx * p.x + nz * p.z) }
      const e: Quad = { n, top: b.h + Math.min(...c.map((p) => p.y)) - 0.3, mark: 0 }
      const i0 = Math.floor(Math.min(...c.map((p) => p.x)) / P), i1 = Math.floor(Math.max(...c.map((p) => p.x)) / P), j0 = Math.floor(Math.min(...c.map((p) => p.z)) / P), j1 = Math.floor(Math.max(...c.map((p) => p.z)) / P)
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = Occlusion.key(i, j), l = this.grid.get(k); if (l) l.push(e); else this.grid.set(k, [e]) }
    }
  }
  static key(i: number, j: number): number { return (i + 512) * 1024 + j + 512 }
  /** Verdeckt ein Haus die Strecke von A nach B (gezeichnete Orte)? Häuser, in denen A oder B liegt, zählen nicht. */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, mk = ++this.mark
    let i = Math.floor(ax / P), j = Math.floor(az / P); const ei = Math.floor(bx / P), ej = Math.floor(bz / P), si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1
    let tx = dx === 0 ? Infinity : ((i + (si > 0 ? 1 : 0)) * P - ax) / dx, tz = dz === 0 ? Infinity : ((j + (sj > 0 ? 1 : 0)) * P - az) / dz
    const ddx = dx === 0 ? Infinity : P / Math.abs(dx), ddz = dz === 0 ? Infinity : P / Math.abs(dz)
    for (let q = 0; q < 60; q++) {
      const l = this.grid.get(Occlusion.key(i, j))
      if (l) for (const b of l) {
        if (b.mark === mk) continue; b.mark = mk
        let t0 = 0, t1 = 1; const n = b.n
        for (let e = 0; e < 12 && t0 < t1; e += 3) { const s = n[e] * ax + n[e + 1] * az - n[e + 2], v = n[e] * dx + n[e + 1] * dz; if (v === 0) { if (s > 0) t0 = 2 } else if (v < 0) t0 = Math.max(t0, -s / v); else t1 = Math.min(t1, -s / v) }
        if (t0 >= t1 || t0 <= 0 || t1 >= 1) continue
        if (Math.max(ay + dy * t0, ay + dy * t1) < b.top) return true
      }
      if (i === ei && j === ej) return false
      if (tx < tz) { i += si; tx += ddx } else { j += sj; tz += ddz }
    }
    return false
  }
}

interface Unit { o: T.Object3D; /** Umkreis; feste Teile mit Mittelpunkt, bewegliche um ihre Position */ r: number; x: number; y: number; z: number; fixed: boolean; /** große Teile (> 95 m) werden einzeln geprüft */ seen: boolean; slot: number }
/** Sichtbarkeit eines Blocks für niedrige, mittlere und hohe Teile */
interface Cell { i: number; j: number; /** 9 × 9 Prüfpunkte an ihrem gezeichneten Ort */ pts: Array<{ x: number; z: number }>; top: number; low: boolean; mid: boolean; high: boolean; slot: number }
export interface VisStats { units: number; hidden: number }
export interface Visibility { /** größte Zeichenentfernung (m); wächst nach dem Start */ far: number; begin: (cam: T.PerspectiveCamera) => void; end: () => void; rebuild: () => void; stats: VisStats }

const liftMode = (o: T.Object3D): 0 | 1 | 2 => (o.userData.wheels ? 2 : o.userData.legL || o.userData.wk || o.userData.fly ? 1 : 0)

export function makeVisibility(THREE: typeof T, scene: T.Scene, occluders: ReadonlyArray<Occluder>, skip: ReadonlySet<T.Object3D>): Visibility {
  const occ = new Occlusion(occluders), cells = new Map<number, Cell>(), units = new Map<T.Object3D, Unit | null>(), hidden: T.Object3D[] = [], stats: VisStats = { units: 0, hidden: 0 }
  let list: Unit[] = [], loose: T.Object3D[] = [], known = -1, age = 0, frame = 0, nextSlot = 0
  const box = new THREE.Box3(), sph = new THREE.Sphere(), v = new THREE.Vector3()
  const atZero = (o: T.Object3D) => o.position.x === 0 && o.position.y === 0 && o.position.z === 0 && o.quaternion.w === 1 && o.scale.x === 1
  const measure = (o: T.Object3D): Unit | null => {
    const m = o as T.InstancedMesh
    if (!o.frustumCulled && m.isMesh) return null
    o.updateWorldMatrix(true, true); box.makeEmpty(); let free = false
    o.traverse((c) => { const q = c as T.InstancedMesh; if (!q.isMesh) return; if (!q.frustumCulled) { free = true; return } if (q.isInstancedMesh) { if (!q.boundingSphere) q.computeBoundingSphere(); sph.copy(q.boundingSphere!) } else { if (!q.geometry.boundingSphere) q.geometry.computeBoundingSphere(); sph.copy(q.geometry.boundingSphere!) } if (sph.radius >= 0) { sph.applyMatrix4(q.matrixWorld); box.union(sph.getBoundingBox(new THREE.Box3())) } })
    if (free || box.isEmpty()) return null
    box.getBoundingSphere(sph)
    const fixed = atZero(o); o.getWorldPosition(v)
    // bewegliche Teile: etwas Luft für Türen, Rotoren, Arme
    return fixed ? { o, r: (m.isInstancedMesh || m.isMesh ? sph.radius : sph.radius + 1), x: sph.center.x, y: sph.center.y, z: sph.center.z, fixed, seen: true, slot: nextSlot++ % SLOTS } : { o, r: sph.radius * 1.15 + v.distanceTo(sph.center) + 0.5, x: 0, y: 0, z: 0, fixed, seen: true, slot: 0 }
  }
  const collect = (o: T.Object3D, depth: number) => {
    if (skip.has(o) || (o as T.Light).isLight || (o as T.Camera).isCamera) { loose.push(o); return }
    if (!(o as T.Mesh).isMesh && o.children.length && atZero(o) && depth < 4) { groups.push(o); for (const c of o.children) collect(c, depth + 1); return }
    let u = units.get(o); if (u === undefined) { u = measure(o); units.set(o, u); if (!u || u.fixed || u.r >= 13) o.traverse((c) => { if ((c as T.Mesh).isMesh) refine(THREE, c as T.Mesh) }) }
    if (u && u.r < (o.userData.lod ? 400 : 170)) list.push(u); else loose.push(o)
  }
  let groups: T.Object3D[] = []
  const rebuild = () => { list = []; loose = []; groups = []; for (const o of scene.children) collect(o, 0); known = scene.children.length; age = 0; stats.units = list.length }
  const cellOf = (x: number, z: number): Cell => {
    const i = Math.floor(x / P), j = Math.floor(z / P), k = Occlusion.key(i, j); let c = cells.get(k)
    if (!c) { c = { i, j, pts: Array.from({ length: 81 }, (_, q) => shown((i + Math.floor(q / 9) / 8) * P, (j + (q % 9) / 8) * P)), top: LOW, low: true, mid: true, high: true, slot: nextSlot++ % SLOTS }; cells.set(k, c) }
    return c
  }
  const seen = (c: Cell, top: number, x: number, y: number, z: number): boolean => {
    const lift = cityLift((c.i + 0.5) * P, (c.j + 0.5) * P), ty = top + Math.max(lift, cityLift(c.i * P, c.j * P), cityLift((c.i + 1) * P, (c.j + 1) * P), cityLift(c.i * P, (c.j + 1) * P), cityLift((c.i + 1) * P, c.j * P))
    for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) if (!occ.blocked(x, y, z, c.pts[a * 9 + b].x, ty, c.pts[a * 9 + b].z)) return true
    return false
  }
  const hide = (o: T.Object3D) => { if (o.visible) { o.visible = false; hidden.push(o) } }
  return {
    stats, rebuild, far: 1e9,
    begin(cam) {
      const far = this.far
      frame++; age++
      if (age > 90 || Math.abs(scene.children.length - known) > 6) rebuild()
      // Entfernungen in Stadt-Koordinaten (x, y, z), Sichtlinien im gezeichneten Raum (vx, vy, vz)
      const f = flatCam.on ? flatCam : cam.position, x = f.x, y = f.y, z = f.z, vx = cam.position.x, vy = cam.position.y, vz = cam.position.z, street = y < 45 && Math.abs(x) < 2400 && Math.abs(z) < 2600
      const px = Math.tan((cam.fov * Math.PI) / 360) * 0.0105 // Umkreis unter ~5 Pixel
      if (street) for (const c of cells.values()) if (c.slot === frame % SLOTS) {
        const cx = (c.i + 0.5) * P - x, cz = (c.j + 0.5) * P - z
        if (Math.hypot(cx, cz) < 125) { c.low = c.mid = c.high = true; continue }
        c.high = seen(c, c.top, vx, vy, vz); c.mid = c.high && (c.top <= MID || seen(c, MID, vx, vy, vz)); c.low = c.mid && seen(c, LOW, vx, vy, vz)
      }
      hidden.length = 0
      for (const u of list) {
        const o = u.o; if (!o.visible || !o.parent) continue
        const ux = u.fixed ? u.x : o.position.x, uy = u.fixed ? u.y : o.position.y, uz = u.fixed ? u.z : o.position.z, d = Math.hypot(ux - x, uy - y, uz - z)
        if (d - u.r > far) { hide(o); continue }
        if (d - u.r > NEAR) {
          if (u.r < d * px) { hide(o); continue }
          if (street && u.fixed && u.r >= 95) {
            if (u.slot === frame % SLOTS) {
              const e = Math.min(u.r * 0.75, 300), ty = uy + u.r * 0.6; let ok = d < u.r * 1.5
              for (let a = 0; a < 7 && !ok; a++) for (let b = 0; b < 7 && !ok; b++) { const p = shown(u.x + (a / 3 - 1) * e, u.z + (b / 3 - 1) * e); ok = !occ.blocked(vx, vy, vz, p.x, ty + p.y, p.z) }
              u.seen = ok
            }
            if (!u.seen) { hide(o); continue }
          } else if (street && u.r < 95) {
            const c = cellOf(ux, uz), top = uy + u.r * (u.fixed ? 0.6 : 0.7)
            if (top > c.top) c.top = Math.min(80, top)
            if (top <= LOW ? !c.low : top <= MID ? !c.mid : !c.high) { hide(o); continue }
          }
        }
        const lod = o.userData.lod as [number, number, number, number] | undefined // [ab, bis, Kachelmitte x, z]
        if (lod) { const e = Math.hypot(lod[2] - x, lod[3] - z, uy - y); if (e < lod[0] || e >= lod[1]) { hide(o); continue } }
        if (!u.fixed && u.r < 13) liftObject(o, liftMode(o)); else o.updateMatrixWorld()
      }
      for (const o of loose) if (o.visible && o.parent) o.updateMatrixWorld()
      for (const o of groups) if (o.parent && o.matrixAutoUpdate) { o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix) }
      // neue Teile, die noch nicht in der Liste stehen
      if (scene.children.length !== known) for (const o of scene.children) if (!units.has(o) && o.visible) { if ((o as T.Mesh).isMesh || (o as T.Light).isLight || atZero(o)) o.updateMatrixWorld(); else liftObject(o, liftMode(o)) }
      stats.hidden = hidden.length
    },
    end() { for (const o of hidden) o.visible = true; hidden.length = 0 },
  }
}
