import type * as T from 'three'
/** Einziger Ort, an dem Teile über Ebenen ausgeblendet werden. Mehrere Helfer (Kleinteile, Bündel, Fernbild) haben je einen eigenen Grund; gezeichnet wird ein Teil genau dann, wenn kein Grund mehr übrig ist.
 *  So kann keiner dem anderen eine alte Ebene „zurückgeben" und ein Teil für immer verschwinden lassen. */
export const KLEIN = 1, GEBUENDELT = 2, FERNBILD = 4, ICH = 8
const WEG = 1 << 6
export function aus(o: T.Object3D, grund: number, an: boolean): void {
  const u = o.userData as { aus?: number; ebene0?: number }, a0 = u.aus ?? 0, a = an ? a0 | grund : a0 & ~grund; if (a === a0) return
  if (!a0) u.ebene0 = o.layers.mask; u.aus = a; o.layers.mask = a ? WEG : (u.ebene0 ?? 1)
}
/** Ebene ohne unsere Helfer */
export const ebene = (o: T.Object3D): number => { const u = o.userData as { aus?: number; ebene0?: number }; return u.aus ? (u.ebene0 ?? 1) : o.layers.mask }
