import type * as T from 'three'

/** Stehende Autos sind für die eigene Figur fest: Man läuft außen herum, kann draufspringen und über Haube und Dach gehen.
 *  Die Oberfläche kommt aus dem gezeichneten Modell (ein Raster je Fahrzeugart), passt also auch für Bus, LKW und SWAT-Wagen. */
export const NU = 9, NV = 26
/** Höhen über dem Boden des Autos, Zeile für Zeile vom Heck zur Front */
export type CarTop = Float32Array
export interface SolidCar { x: number; y: number; z: number; h: number; hw: number; hl: number; top: CarTop }
/** So hoch steigt man ohne Sprung */
export const CAR_STEP = 0.35
let cars: SolidCar[] = [], solid = false
/** `block`: Autos stehen auch im Weg (nur während die eigene Figur läuft; Polizisten und Passanten finden sonst nicht herum) */
export function setSolidCars(l: SolidCar[], block: boolean): void { cars = l; solid = block }
export const blockCars = (on: boolean): void => { solid = on }
const cell = (c: SolidCar, u: number, v: number): number => c.top[Math.min(NV - 1, Math.max(0, Math.floor(((v + c.hl) / (2 * c.hl)) * NV))) * NU + Math.min(NU - 1, Math.max(0, Math.floor(((u + c.hw) / (2 * c.hw)) * NU)))]
const local = (c: SolidCar, x: number, z: number): [number, number] => { const dx = x - c.x, dz = z - c.z, s = Math.sin(c.h), k = Math.cos(c.h); return [k * dx - s * dz, s * dx + k * dz] }
/** Oberkante eines Autos unter der Figur (−∞: keines, oder zu hoch zum Draufsteigen) */
export function carTop(x: number, z: number, y: number): number {
  let g = -Infinity
  for (const c of cars) { if (Math.abs(x - c.x) > 9 || Math.abs(z - c.z) > 9 || (!solid && y < c.y + 0.3)) continue; const [u, v] = local(c, x, z); if (Math.abs(u) > c.hw || Math.abs(v) > c.hl) continue; const h = c.y + cell(c, u, v); if (h <= y + CAR_STEP) g = Math.max(g, h) }
  return g
}
/** Steht der Punkt seitlich in einem Auto? Dann den kürzesten Weg hinaus. */
export function carPush(x: number, z: number, y: number): { nx: number; nz: number; depth: number } | null {
  if (!solid) return null
  for (const c of cars) {
    if (Math.abs(x - c.x) > 9 || Math.abs(z - c.z) > 9 || y + 1.8 < c.y) continue
    const [u, v] = local(c, x, z), pu = c.hw - Math.abs(u), pv = c.hl - Math.abs(v); if (pu <= 0 || pv <= 0 || c.y + cell(c, u, v) <= y + CAR_STEP) continue
    const s = Math.sin(c.h), k = Math.cos(c.h), a = pu < pv ? Math.sign(u) || 1 : 0, b = pu < pv ? 0 : Math.sign(v) || 1
    return { nx: k * a + s * b, nz: -s * a + k * b, depth: Math.min(pu, pv) }
  }
  return null
}
/** Dreiecke (x, y, z je Ecke, im System des Autos) von oben auf das Raster legen */
export function topOf(tris: ArrayLike<number>, hw: number, hl: number): CarTop {
  const g = new Float32Array(NU * NV), du = (2 * hw) / NU, dv = (2 * hl) / NV
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const ax = tris[i], ay = tris[i + 1], az = tris[i + 2], bx = tris[i + 3], by = tris[i + 4], bz = tris[i + 5], cx = tris[i + 6], cy = tris[i + 7], cz = tris[i + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + hw) / du - 0.5)), i1 = Math.min(NU - 1, Math.floor((Math.max(ax, bx, cx) + hw) / du - 0.5)), j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) + hl) / dv - 0.5)), j1 = Math.min(NV - 1, Math.floor((Math.max(az, bz, cz) + hl) / dv - 0.5))
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const x = -hw + (q + 0.5) * du, z = -hl + (j + 0.5) * dv, l = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, m = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (l < -1e-6 || m < -1e-6 || l + m > 1.000001) continue; const y = l * ay + m * by + (1 - l - m) * cy, k = j * NU + q; if (y > g[k] && y < 5) g[k] = y }
  }
  // Lücken und dünne Kanten schließen: jede Zelle mindestens so hoch wie der kleinere ihrer Nachbarn längs oder quer; außen nie flacher als eine Stoßstange
  const o = g.slice(); for (let j = 0; j < NV; j++) for (let q = 0; q < NU; q++) { const at = (a: number, b: number) => (a < 0 || b < 0 || a >= NU || b >= NV ? 0 : o[b * NU + a]); g[j * NU + q] = Math.max(0.45, o[j * NU + q], Math.min(at(q - 1, j), at(q + 1, j)), Math.min(at(q, j - 1), at(q, j + 1))) }
  return g
}
const tops = new Map<string, CarTop>()
/** Raster einer Fahrzeugart, einmal aus dem Modell berechnet */
export function carTopOf(THREE: typeof T, key: string, mesh: T.Object3D, hw: number, hl: number): CarTop {
  let t = tops.get(key); if (t) return t
  mesh.updateWorldMatrix(true, true)
  const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), out: number[] = [], skip = mesh.userData.jets as T.Object3D | undefined, puffs = new Set(mesh.userData.puffs as T.Object3D[] | undefined)
  const visit = (o: T.Object3D): void => {
    if (o === skip || puffs.has(o) || (o as T.Sprite).isSprite || o.userData.noCast) return
    const q = o as T.Mesh; if (q.isMesh && q.visible && q.geometry.attributes.position) { const p = q.geometry.attributes.position, ix = q.geometry.index, n = ix ? ix.count : p.count; m.multiplyMatrices(inv, q.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); out.push(v.x, v.y, v.z) } }
    for (const c of o.children) visit(c)
  }
  visit(mesh); t = topOf(out, hw, hl); tops.set(key, t); return t
}
