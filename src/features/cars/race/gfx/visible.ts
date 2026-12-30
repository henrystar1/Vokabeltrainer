import type * as T from 'three'
import { makeBuendler, type Buendler, type Einheit } from './buendel'
import { makeFernbund, type Fernbund } from './fernbund'
import { cityLift, liftObject } from './lift'

/** Zeichnet nur, was man sehen kann. Straßennah verdecken Häuser fast die ganze Stadt: für jeden 120-m-Block wird (über mehrere Bilder verteilt) geprüft,
 *  ob eine freie Sichtlinie besteht. Außerdem fällt weg, was nur noch wenige Pixel groß wäre. Ausgeblendetes wird auch nicht animiert (keine Matrizen).
 *  `visible` wird nur während des Zeichnens umgestellt und danach zurückgesetzt – es gehört weiterhin den Besitzern der Teile. */
export interface Occluder { x: number; z: number; w: number; d: number; h: number }
const P = 120, NEAR = 85, LOW = 7, MID = 19, SHRINK = 0.8, SLOTS = 10

export class Occlusion {
  private grid = new Map<number, Array<{ x0: number; x1: number; z0: number; z1: number; top: number }>>()
  constructor(list: ReadonlyArray<Occluder>) {
    for (const b of list) {
      const e = { x0: b.x - b.w / 2 + SHRINK, x1: b.x + b.w / 2 - SHRINK, z0: b.z - b.d / 2 + SHRINK, z1: b.z + b.d / 2 - SHRINK, top: b.h + cityLift(b.x, b.z) - 0.3 }
      if (e.x1 <= e.x0 || e.z1 <= e.z0) continue
      const k = Occlusion.key(Math.floor(b.x / P), Math.floor(b.z / P)), l = this.grid.get(k); if (l) l.push(e); else this.grid.set(k, [e])
    }
  }
  static key(i: number, j: number): number { return (i + 512) * 1024 + j + 512 }
  /** Verdeckt ein Haus die Strecke von A nach B? (Häuser, in denen A oder B liegt, zählen nicht) */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az
    let i = Math.floor(ax / P), j = Math.floor(az / P); const ei = Math.floor(bx / P), ej = Math.floor(bz / P), si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1
    let tx = dx === 0 ? Infinity : ((i + (si > 0 ? 1 : 0)) * P - ax) / dx, tz = dz === 0 ? Infinity : ((j + (sj > 0 ? 1 : 0)) * P - az) / dz
    const ddx = dx === 0 ? Infinity : P / Math.abs(dx), ddz = dz === 0 ? Infinity : P / Math.abs(dz)
    for (let n = 0; n < 60; n++) {
      const l = this.grid.get(Occlusion.key(i, j))
      if (l) for (const b of l) {
        let t0 = 0, t1 = 1
        if (dx !== 0) { const p = (b.x0 - ax) / dx, q = (b.x1 - ax) / dx; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)) } else if (ax < b.x0 || ax > b.x1) continue
        if (dz !== 0) { const p = (b.z0 - az) / dz, q = (b.z1 - az) / dz; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)) } else if (az < b.z0 || az > b.z1) continue
        if (t0 >= t1 || t0 <= 0 || t1 >= 1) continue
        if (Math.max(ay + dy * t0, ay + dy * t1) < b.top) return true
      }
      if (i === ei && j === ej) return false
      if (tx < tz) { i += si; tx += ddx } else { j += sj; tz += ddz }
    }
    return false
  }
}

interface Unit { o: T.Object3D; /** Umkreis; feste Teile mit Mittelpunkt, bewegliche um ihre Position */ r: number; x: number; y: number; z: number; fixed: boolean; /** flach am Boden (Gehweg, Markierung) */ flach?: boolean; /** große Teile (> 95 m) werden einzeln geprüft */ seen: boolean; slot: number }
/** Sichtbarkeit eines Blocks für niedrige, mittlere und hohe Teile */
interface Cell { i: number; j: number; top: number; low: boolean; mid: boolean; high: boolean; slot: number }
export interface VisStats { units: number; hidden: number; /** so viele Teile sind gerade vermessen (darf nicht ewig wachsen) */ gemerkt?: number }
export interface Visibility { /** fasst Unbewegtes zusammen */ buendler: Buendler; /** ferne Viertel als eine Form */ ferne: Fernbund; /** Bündeln erlaubt? (am Anfang erst, wenn die Welt steht) */ buendeln: boolean; /** größte Zeichenentfernung (m); wächst nach dem Start */ far: number; /** größer = Kleinteile verschwinden früher */ fein: number; begin: (cam: T.PerspectiveCamera) => void; end: () => void; rebuild: () => void; stats: VisStats }

export function makeVisibility(THREE: typeof T, scene: T.Scene, occluders: ReadonlyArray<Occluder>, skip: ReadonlySet<T.Object3D>): Visibility {
  const occ = new Occlusion(occluders), cells = new Map<number, Cell>(), units = new Map<T.Object3D, Unit | null>(), hidden: T.Object3D[] = [], stats: VisStats = { units: 0, hidden: 0 }
  let fertig = false, list: Unit[] = [], loose: T.Object3D[] = [], age = 1e9, frame = 0, nextSlot = 0
  const box = new THREE.Box3(), sph = new THREE.Sphere(), v = new THREE.Vector3()
  const atZero = (o: T.Object3D) => o.position.x === 0 && o.position.y === 0 && o.position.z === 0 && o.quaternion.w === 1 && o.scale.x === 1
  /** hängt nur an unbewegten Gruppen */
  const fest = (o: T.Object3D): boolean => { for (let p = o.parent; p && p !== scene; p = p.parent) if (!atZero(p)) return false; return true }
  const measure = (o: T.Object3D): Unit | null => {
    const m = o as T.InstancedMesh
    if (!o.frustumCulled && m.isMesh) return null
    if ((o as T.Sprite).isSprite) { o.updateWorldMatrix(true, false); v.setFromMatrixPosition(o.matrixWorld); return { o, r: Math.max(o.scale.x, o.scale.y) * 0.7, x: v.x, y: v.y, z: v.z, fixed: !!o.parent && o.parent !== scene && fest(o), seen: true, slot: 0 } }
    // Figuren: immer gleich groß, auch wenn ihre Form noch gerechnet wird
    if (o.userData.neu && o.userData.rig) return { o, r: 2.6, x: 0, y: 0, z: 0, fixed: false, flach: false, seen: true, slot: 0 }
    o.updateWorldMatrix(true, true); box.makeEmpty(); let free = false
    o.traverse((c) => { const q = c as T.InstancedMesh; if (!q.isMesh) return; if (!q.frustumCulled) { free = true; return } if (q.isInstancedMesh) { if (!q.boundingSphere) q.computeBoundingSphere(); sph.copy(q.boundingSphere!) } else { if (!q.geometry.boundingSphere) q.geometry.computeBoundingSphere(); sph.copy(q.geometry.boundingSphere!) } if (sph.radius >= 0) { sph.applyMatrix4(q.matrixWorld); box.union(sph.getBoundingBox(new THREE.Box3())) } })
    if (free || box.isEmpty()) return null
    box.getBoundingSphere(sph); const flach = box.max.y - box.min.y < 1.2
    const fixed = atZero(o) && !isCar(o); o.getWorldPosition(v)
    // bewegliche Teile: etwas Luft für Türen, Rotoren, Arme
    return fixed ? { o, r: (m.isInstancedMesh || m.isMesh ? sph.radius : sph.radius + 1), x: sph.center.x, y: sph.center.y, z: sph.center.z, fixed, flach, seen: true, slot: nextSlot++ % SLOTS } : { o, r: sph.radius * 1.15 + v.distanceTo(sph.center) + 0.5, x: 0, y: 0, z: 0, fixed, flach, seen: true, slot: 0 }
  }
  /** Fahrzeug: gehört immer als Ganzes zusammen, auch wenn es beim Zählen noch im Ursprung steht */
  const isCar = (o: T.Object3D) => !!o.userData.wheels || !!o.userData.body
  /** Als Ganzes behandeln: passt in den üblichen Umkreis */
  const ganz = (o: T.Object3D): boolean => { let u = units.get(o); if (u === undefined) { u = measure(o); units.set(o, u) } return !!u && u.r < 170 }
  const collect = (o: T.Object3D, depth: number) => {
    if (o.userData.amAuge) return // klebt an der Kamera (Hände, Waffe): steht rechnerisch im Ursprung, darf nie als „weit weg“ ausgeblendet werden
    if (o.userData.fern || o.userData.wenn) ferne.push(o)
    if (o === fernB.wurzel) return
    if (skip.has(o) || (o as T.Light).isLight || (o as T.Camera).isCamera) { loose.push(o); return }
    if (!(o as T.Mesh).isMesh && o.children.length && atZero(o) && !isCar(o) && depth < 4 && !(depth > 0 && !eigen(o) && ganz(o))) { groups.push(o); for (const c of o.children) collect(c, depth + 1); return }
    let u = units.get(o); if (u === undefined) { u = measure(o); units.set(o, u) }
    if (u && u.r < (o.userData.lod ? 400 : 170)) list.push(u); else loose.push(o)
  }
  const buendler = makeBuendler(THREE), ein = new WeakMap<T.Object3D, Einheit>(), sonder = new WeakMap<T.Object3D, boolean>()
  /** Steckt in der Gruppe etwas, das eigene Sichtregeln hat? Dann muss sie zerlegt bleiben */
  const eigen = (o: T.Object3D): boolean => { let r = sonder.get(o); if (r === undefined) { r = false; for (const c of o.children) if (c.userData.lod || c.userData.fern || c.userData.wenn || c.userData.kachel || skip.has(c) || (c as T.Light).isLight || (c as T.Mesh & { isInstancedMesh?: boolean }).isInstancedMesh || isCar(c) || c.userData.neu || (!(c as T.Mesh).isMesh && eigen(c))) { r = true; break } sonder.set(o, r) } return r }
  /** Positionen nachführen; was sich nie bewegt, kostet so fast nichts mehr */
  const pflege = (o: T.Object3D, nah: boolean) => { let e = ein.get(o); if (!e) ein.set(o, (e = buendler.neu(o))); buendler.pflege(e, frame, nah) }
  const fernB = makeFernbund(THREE, scene); let fernAt = 0, planAt = 0, planN = 0
  let groups: T.Object3D[] = [], ferne: T.Object3D[] = []
  /** kleine Einzelteile direkt in der Szene */
  let lose: Einheit | null = null; const loseDa = new Set<T.Object3D>()
  const loseSuchen = () => { const l: T.Object3D[] = []; for (const u of list) { const o = u.o as T.Mesh & { isInstancedMesh?: boolean }; if (u.r < 60 && o.isMesh && !o.isInstancedMesh && o.parent === scene && !o.children.length && !o.userData.buendel && !o.userData.lod && !o.userData.fern && !o.userData.wenn && !o.userData.einzeln && !loseDa.has(o)) { loseDa.add(o); l.push(o) } } if (l.length) { if (lose) buendler.dazu(lose, l); else lose = buendler.neuListe(scene, l) } }
  /** was gerade angemeldet ist: Wiederverwendetes (Autos aus der Garage) muss nach dem Abmelden neu hinein */
  let drin = new Set<T.Object3D>()
  /** Abgeräumtes (Passanten, Autos, Trümmer) vergessen: Sonst hielte diese Liste es für immer im Speicher fest */
  const haengt = (o: T.Object3D): boolean => { let q: T.Object3D | null = o; while (q && q !== scene) q = q.parent; return q === scene }, vergiss = () => { for (const o of units.keys()) if (!haengt(o)) units.delete(o) }
  const rebuild = () => { vergiss(); stats.gemerkt = units.size; list = []; loose = []; groups = []; ferne = []; drin = new Set(scene.children); for (const o of scene.children) collect(o, 0); age = 0; if (fertig) loseSuchen(); stats.units = list.length }
  const cellOf = (x: number, z: number): Cell => {
    const i = Math.floor(x / P), j = Math.floor(z / P), k = Occlusion.key(i, j); let c = cells.get(k)
    if (!c) { c = { i, j, top: LOW, low: true, mid: true, high: true, slot: nextSlot++ % SLOTS }; cells.set(k, c) }
    return c
  }
  const seen = (c: Cell, top: number, x: number, y: number, z: number): boolean => {
    const lift = cityLift((c.i + 0.5) * P, (c.j + 0.5) * P), ty = top + Math.max(lift, cityLift(c.i * P, c.j * P), cityLift((c.i + 1) * P, (c.j + 1) * P), cityLift(c.i * P, (c.j + 1) * P), cityLift((c.i + 1) * P, c.j * P))
    for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) if (!occ.blocked(x, y, z, (c.i + a / 8) * P, ty, (c.j + b / 8) * P)) return true
    return false
  }
  const zurueck = () => { for (const o of hidden) o.visible = true; hidden.length = 0 }
  const hide = (o: T.Object3D) => { if (o.visible) { o.visible = false; hidden.push(o) } }
  return {
    stats, rebuild, far: 1e9, fein: 1, buendler, ferne: fernB, buendeln: false,
    begin(cam) {
      const far = this.far
      if (hidden.length) zurueck() // das letzte Bild wurde abgebrochen: nichts darf ausgeblendet bleiben
      frame++; age++
      if (this.buendeln && !fertig) { fertig = true; loseSuchen() }
      if (age > 90) rebuild(); else { let neu = 0; for (const o of scene.children) if (!drin.has(o)) { drin.add(o); collect(o, 0); neu++ } if (neu) stats.units = list.length }
      if (lose) buendler.pflegeListe(lose) // vor dem Ausblenden, da zählt noch die Sicht der Besitzer
      const x = cam.position.x, z = cam.position.z, y = cam.position.y, street = y - cityLift(x, z) < 45 && Math.abs(x) < 2400 && Math.abs(z) < 2600
      const px = Math.tan((cam.fov * Math.PI) / 360) * 0.0105 * this.fein // Umkreis unter ~5 Pixel
      // Im Zielfernrohr wirkt alles näher: Feinheiten und ferne Gegenden danach richten
      const zk = Math.min(1, Math.tan((cam.fov * Math.PI) / 360) / 0.62)
      if (street) for (const c of cells.values()) if (c.slot === frame % SLOTS) {
        const cx = (c.i + 0.5) * P - x, cz = (c.j + 0.5) * P - z
        if (Math.hypot(cx, cz) < 125) { c.low = c.mid = c.high = true; continue }
        c.high = seen(c, c.top, x, y, z); c.mid = c.high && (c.top <= MID || seen(c, MID, x, y, z)); c.low = c.mid && seen(c, LOW, x, y, z)
      }
      // Weit entfernte Gegenden (Flughafen, Hof, Hafen …) ganz weglassen; aus der Luft sieht man weiter
      const spar = this.fein > 2, weit = (y > 45 ? 2.6 : 1) * (spar ? 0.7 : 1), nahK = spar ? 0.42 : 1
      for (const o of ferne) { if (!o.visible) continue; const f = o.userData.fern as [number, number, number] | undefined, w = o.userData.wenn as ((x: number, y: number, z: number) => boolean) | undefined; if ((f && Math.hypot(f[0] - x, f[1] - z) > (f[2] * weit) / zk) || (w && !w(x, y, z))) hide(o) }
      for (const u of list) {
        const o = u.o; if (!o.visible || !o.parent || o.userData.gb) continue
        if (u.fixed && o.matrixAutoUpdate && (o.position.x !== 0 || o.position.z !== 0) && !(o as T.Sprite).isSprite) { const n = measure(o); if (n) Object.assign(u, n) } // stand beim Messen noch im Ursprung
        const ux = u.fixed ? u.x : o.position.x, uy = u.fixed ? u.y : o.position.y, uz = u.fixed ? u.z : o.position.z, d = Math.hypot(ux - x, uy - y, uz - z)
        if (d - u.r > far) { hide(o); continue }
        if (d - u.r > NEAR) {
          if (spar && u.flach && (d - u.r) * zk > 260 && y < 45) { hide(o); continue }
          if (u.r < d * px) { hide(o); continue }
          if (street && u.fixed && u.r >= 95) {
            if (u.slot === frame % SLOTS) {
              const e = Math.min(u.r * 0.75, 300), ty = uy + u.r * 0.6; let ok = d < u.r * 1.5
              for (let a = 0; a < 7 && !ok; a++) for (let b = 0; b < 7 && !ok; b++) ok = !occ.blocked(x, y, z, u.x + (a / 3 - 1) * e, ty, u.z + (b / 3 - 1) * e)
              u.seen = ok
            }
            if (!u.seen) { hide(o); continue }
          } else if (street && !u.fixed && u.r < 13) {
            // bewegliche Teile einzeln und in jedem Bild prüfen: Mitte und beide Seiten; im Tunnel (unter den Häusern hindurch) nie ausblenden
            if (y > -0.5 && uy > -0.5) {
              const l = cityLift(ux, uz, uy) + uy + Math.min(2.4, u.r * 0.6), sx = ((uz - z) / d) * u.r * 0.7, sz = ((x - ux) / d) * u.r * 0.7
              if (occ.blocked(x, y, z, ux, l, uz) && occ.blocked(x, y, z, ux + sx, l, uz + sz) && occ.blocked(x, y, z, ux - sx, l, uz - sz)) { hide(o); continue }
            }
          } else if (street && u.r < 95) {
            const c = cellOf(ux, uz), top = uy + u.r * (u.fixed ? 0.6 : 0.7)
            if (top > c.top) c.top = Math.min(80, top)
            if (top <= LOW ? !c.low : top <= MID ? !c.mid : !c.high) { hide(o); continue }
          }
        }
        const lod = o.userData.lod as [number, number, number, number] | undefined // [ab, bis, Kachelmitte x, z]
        if (lod) { const e = Math.hypot(lod[2] - x, lod[3] - z, uy - y) * zk; if (e < (lod[0] > 200 ? lod[0] * nahK : lod[0]) || e >= (lod[1] > 200 ? lod[1] * nahK : lod[1]) || (spar && e > 900 && y < 45)) { hide(o); continue } }
        if (o.userData.neu) liftObject(o, false); else if (this.buendeln && u.r < 13 && isCar(o) && buendler.fernbild(o, d * zk > (spar ? 26 : 48))) continue; else pflege(o, d - u.r < 30)
      }
      if (fertig) { fernB.zeige(x, z, y, hide, zk); if (frame > fernAt) { fernAt = frame + 6; if (!planAt) planAt = frame + 240; if (!fernB.baue() && frame > planAt) { planAt = frame + (++planN < 3 ? 200 : 1800); fernB.plane(list.filter((u) => u.fixed || !u.o.parent || u.o.parent === scene || fest(u.o)), spar ? 250_000 : 1_700_000) } } }
      for (const o of loose) if (o.visible && o.parent) { if ((o as T.Light).isLight || (o as T.Camera).isCamera || skip.has(o) || (o as T.Mesh).isMesh || (o as T.Sprite).isSprite) { if (isCar(o)) buendler.fernbild(o, false); o.updateMatrixWorld() } else pflege(o, true) }
      for (const o of groups) if (o.parent && o.matrixAutoUpdate) { o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix) }
      stats.hidden = hidden.length; if (this.buendeln) buendler.arbeite(1.2)
    },
    end: zurueck,
  }
}
