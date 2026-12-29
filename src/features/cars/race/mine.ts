/** Mine „Maulwurf“: ein Stollen quer durch den Ostberg. Reine Daten und Rechnungen (Ebene −3 der Figur, Boden auf y = 0). */
export const MINE = { z: 1400, /** Einschnitt West */ e0: 237, /** Portalwand West */ xs: 258, /** Portalwand Ost */ xe: 676, /** Einschnitt Ost */ e1: 707, cut: 4.6, hw: 2.7 }
export const M_LANG = MINE.xe - MINE.xs
/** bis hierhin Schlagbohrer, bis hierhin Sprengungen (Meter ab Portal) */
export const M_HAMMER = 10, M_RUNDE = 12, M_SPRENG = M_HAMMER + 3 * M_RUNDE
export const HOEHLE = { x: 470, a: 18, b: 13, h: 14 }
/** Länge der Bohrmaschine hinter dem Bohrkopf */
export const TBM_L = 14.5
/** gemeinsamer Zustand für Bild, Kollision und Ablauf: `d` = gegrabene Meter */
export const mStand = { d: 0, tbm: false, fertig: false }
export const M_STEIGER = { x: 228, z: 1394 }, M_REGAL = { x: 231.5, z: 1406.6 }
/** Zündkasten: mit Abstand zur Ortsbrust */
export const zuender = (d: number): number => MINE.xs + Math.max(-9, d - 20)
const inH = (x: number) => Math.abs(x - HOEHLE.x) < HOEHLE.a
/** halbe begehbare Breite des Stollens */
export const mBreite = (x: number): number => (x < MINE.xs || x > MINE.xe ? MINE.cut : inH(x) ? Math.max(MINE.hw, (HOEHLE.b - 1.2) * Math.sqrt(1 - ((x - HOEHLE.x) / HOEHLE.a) ** 2)) : MINE.hw)
/** lichte Höhe (Kamera) */
export const mHoehe = (x: number): number => (x < MINE.xs || x > MINE.xe ? 40 : inH(x) ? Math.max(4.4, HOEHLE.h * Math.sqrt(1 - ((x - HOEHLE.x) / HOEHLE.a) ** 2) - 2) : 4.4)
/** offener Einschnitt vor den Portalen (Ost erst nach dem Durchbruch) */
export const inSchnitt = (x: number, z: number): boolean => Math.abs(z - MINE.z) < MINE.cut + 0.3 && ((x > MINE.e0 && x < MINE.xs + 1) || (mStand.fertig && x > MINE.xe - 1 && x < MINE.e1))
/** Figur im Stollen halten; `raus` = wieder draußen auf dem Gelände */
export function mineClamp(x: number, z: number): { x: number; z: number; raus: boolean } {
  if (x < MINE.e0 || x > MINE.e1) return { x, z, raus: true }
  const ende = mStand.fertig ? 1e9 : MINE.xs + mStand.d - (mStand.tbm ? TBM_L : mStand.d < M_HAMMER ? 1.7 : 0.9); x = Math.min(x, ende)
  let dz = z - MINE.z; const w = mBreite(x)
  if (Math.abs(dz) > MINE.hw) { if (x > MINE.xs - 0.7 && x < MINE.xs + 1) x = MINE.xs - 0.7; else if (x < MINE.xe + 0.7 && x > MINE.xe - 1 && mStand.fertig) x = MINE.xe + 0.7 }
  dz = Math.max(-w, Math.min(w, dz)); return { x, z: MINE.z + dz, raus: false }
}
/** Autos dürfen nicht in den Einschnitt; Hütte, Regal und Geländer sind fest */
const FEST = [{ x0: 218, x1: 225, z0: 1386, z1: 1390.4 }, { x0: 230.6, x1: 233.6, z0: 1407.2, z1: 1408.2 }, { x0: 712, x1: 727, z0: 1379.5, z1: 1386.5 }, { x0: 229.4, x1: 234.4, z0: 1414.3, z1: 1419.7 }]
export function minePush(x: number, z: number, y: number, r = 0.35): { nx: number; nz: number; depth: number } | null {
  if (x < 215 || x > 730 || z < 1376 || z > 1421) return null
  for (const [i, q] of [...FEST, ...(y <= -90 ? [{ x0: MINE.e0 + 1, x1: MINE.xs + 1, z0: MINE.z - MINE.cut, z1: MINE.z + MINE.cut }, { x0: MINE.xe - 1, x1: MINE.e1 - 1, z0: MINE.z - MINE.cut, z1: MINE.z + MINE.cut }] : [])].entries()) {
    if ((i === 2 && !mStand.fertig) || (i < 4 && y > 3)) continue
    const a = x - q.x0 + r, b = q.x1 + r - x, c = z - q.z0 + r, d = q.z1 + r - z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue
    const m = Math.min(a, b, c, d); return m === a ? { nx: -1, nz: 0, depth: a } : m === b ? { nx: 1, nz: 0, depth: b } : m === c ? { nx: 0, nz: -1, depth: c } : { nx: 0, nz: 1, depth: d }
  }
  return null
}
/** Hier stehen keine Bäume */
export const mineFrei = (x: number, z: number): boolean => (x > 205 && x < 264 && z > 1381 && z < 1422) || (x > 668 && x < 742 && Math.abs(z - MINE.z) < 26)
/** Härte des Gesteins: Lehm 0,6 · Schiefer 1 · Granit 1,7 */
export const gestein = (d: number): { name: string; hart: number } => { const x = MINE.xs + d; if (inH(x)) return { name: 'Hohlraum', hart: 0.45 }; const k = Math.floor(d / 38) % 4; return k === 1 ? { name: 'Granit', hart: 1.7 } : k === 2 ? { name: 'Lehm', hart: 0.65 } : { name: 'Schiefer', hart: 1 } }
/** Kristalle in der Höhle */
export const KRISTALLE: ReadonlyArray<{ x: number; z: number; s: number }> = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.4; return { x: HOEHLE.x + Math.cos(a) * 11.5, z: MINE.z + Math.sin(a) * 8.2, s: 0.8 + (i % 3) * 0.25 } })
