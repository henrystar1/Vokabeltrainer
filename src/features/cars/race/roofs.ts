import type { Bld } from './city'
import { dachWeg } from './schaden'

/** Echte Dachform zum Laufen: Aus der gezeichneten Fassade merken wir uns je Haus alle Dreiecke über der Dachkante (Schrägen, Gauben, Schornsteine, Klimageräte, Brüstungen).
 *  Damit steht man immer genau auf dem, was man sieht, egal welches Dach ein Haus hat. */
const roofs = new Map<Bld, Float32Array>()
export const clearRoofs = (): void => roofs.clear()
export function setRoof(b: Bld, pos: ArrayLike<number>, idx: ArrayLike<number>, i0: number, i1: number): void {
  const out: number[] = [], lo = b.h - 0.3
  for (let i = i0; i < i1; i += 3) {
    const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3; if (Math.max(pos[A + 1], pos[B + 1], pos[C + 1]) < b.h + 0.02 || Math.min(pos[A + 1], pos[B + 1], pos[C + 1]) < lo) continue
    // senkrechte Flächen haben von oben gesehen keine Fläche
    const ar = (pos[B] - pos[A]) * (pos[C + 2] - pos[A + 2]) - (pos[C] - pos[A]) * (pos[B + 2] - pos[A + 2]); if (Math.abs(ar) < 1e-3) continue
    out.push(pos[A], pos[A + 1], pos[A + 2], pos[B], pos[B + 1], pos[B + 2], pos[C], pos[C + 1], pos[C + 2])
  }
  if (out.length) roofs.set(b, new Float32Array(out)); else roofs.delete(b)
}
/** Höhe der Dachoberfläche über diesem Punkt (mindestens das Flachdach) */
export function roofSurf(b: Bld, x: number, z: number): number {
  const t = roofs.get(b); let y = b.h; if (!t) return y
  for (let i = 0; i < t.length; i += 9) {
    const x0 = t[i], z0 = t[i + 2], x1 = t[i + 3], z1 = t[i + 5], x2 = t[i + 6], z2 = t[i + 8], d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2), a = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / d; if (a < -1e-4) continue
    const c = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / d; if (c < -1e-4 || a + c > 1.0001) continue
    y = Math.max(y, a * t[i + 1] + c * t[i + 4] + (1 - a - c) * t[i + 7])
  }
  return y
}
export const STEP = 0.6
/** Ist man oben auf diesem Haus? */
export const onTop = (b: { h: number }, y: number): boolean => !dachWeg(b as Bld) && y >= b.h - (b.h > 3 ? STEP : 0.25)
export const roofGround = (b: Bld, x: number, z: number, y: number): number => { const s = roofSurf(b, x, z); return s <= y + STEP ? s : b.h }
/** Zu hohe Stufe (Schornstein, Rückwand einer Schräge): schiebt zum nächsten Punkt, an dem man stehen kann */
export function roofPush(b: Bld, x: number, z: number, y: number): { nx: number; nz: number; depth: number } | null {
  if (roofSurf(b, x, z) <= y + STEP) return null
  for (let r = 0.1; r < 3.2; r += 0.1) for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, nx = Math.sin(a), nz = Math.cos(a), px = x + nx * r, pz = z + nz * r; if (Math.abs(px - b.x) < b.w / 2 && Math.abs(pz - b.z) < b.d / 2 && roofSurf(b, px, pz) <= y + STEP) return { nx, nz, depth: r } }
  return null
}
