import { city, type Bld } from './city'

/** Kaputte Hauswände: Raketen und große Explosionen sprengen ein Loch in die Fassade. Reine Daten; jedes Gerät rechnet dasselbe aus demselben Einschlag. */
export interface Loch { id: string; b: Bld; /** 0 = −z, 1 = −x, 2 = +z, 3 = +x (Seite nach außen) */ seite: 0 | 1 | 2 | 3; /** Mitte an der Wand (Welt) */ x: number; y: number; z: number; r: number; /** Blick nach außen */ nx: number; nz: number; /** Auftrag vom Bauleiter */ auftrag?: boolean }
export const LOECHER_MAX = 14
const normal = (b: Bld): boolean => !b.hid && !b.kind && b.lo === undefined && b.w > 18 && b.d > 18 && b.h > 7
const kl = (v: number, a: number, c: number) => Math.max(a, Math.min(c, v))
/** Lage eines Lochs an einer Wand: Abstand zu Ecken, Boden und Dach bleibt */
export function lochAn(b: Bld, seite: Loch['seite'], u: number, y: number, r: number): Loch {
  const L = seite % 2 === 0 ? b.w : b.d, uu = Math.round(kl(u, -L / 2 + r + 0.8, L / 2 - r - 0.8) * 2) / 2, yy = Math.round(kl(y, r * 0.75 + 0.35, b.h - r - 0.9) * 2) / 2, nx = seite === 1 ? -1 : seite === 3 ? 1 : 0, nz = seite === 0 ? -1 : seite === 2 ? 1 : 0
  const x = seite % 2 === 0 ? b.x + uu : b.x + nx * (b.w / 2), z = seite % 2 === 0 ? b.z + nz * (b.d / 2) : b.z + uu
  return { id: `${Math.round(x * 2)}:${Math.round(z * 2)}:${Math.round(yy * 2)}`, b, seite, x, y: yy, z, r, nx, nz }
}
/** Trifft die Explosion eine Hauswand? `s` = Stärke (1 = Rakete) */
export function einschlag(x0: number, y0: number, z0: number, s: number): Loch | null {
  const x = Math.round(x0 * 10) / 10, y = Math.round(y0 * 10) / 10, z = Math.round(z0 * 10) / 10, R = 2.6 + s * 0.9
  let best: Loch | null = null, bd = R
  for (const b of city().buildings) {
    if (!normal(b) || Math.abs(x - b.x) > b.w / 2 + R || Math.abs(z - b.z) > b.d / 2 + R || y > b.h + 0.5 || y < -1) continue
    const px = b.w / 2 - Math.abs(x - b.x), pz = b.d / 2 - Math.abs(z - b.z), innen = px > 0 && pz > 0, quer = innen ? px < pz : px < 0 && (pz >= 0 || px < pz), d = innen ? Math.min(px, pz) : Math.hypot(Math.max(0, -px), Math.max(0, -pz)); if (d >= bd) continue
    bd = d; const seite = (quer ? (x < b.x ? 1 : 3) : z < b.z ? 0 : 2) as Loch['seite']; best = lochAn(b, seite, quer ? z - b.z : x - b.x, y, kl(1.7 + s * 0.45, 1.6, 2.7))
  }
  return best
}
/** Neues Loch in die Liste: nahe Treffer vergrößern ein altes, das älteste fällt weg. Liefert das betroffene Loch und ob es neu ist. */
export function lochDazu(l: Loch[], n: Loch): { loch: Loch; neu: boolean; weg: Loch | null } {
  const o = l.find((q) => q.b === n.b && q.seite === n.seite && Math.hypot(q.x - n.x, q.y - n.y, q.z - n.z) < q.r + n.r * 0.7)
  if (o) { o.r = Math.min(3.3, o.r + 0.35); return { loch: o, neu: false, weg: null } }
  l.push(n); let weg: Loch | null = null; if (l.length > LOECHER_MAX) { const i = l.findIndex((q) => !q.auftrag); weg = l.splice(Math.max(0, i), 1)[0] } return { loch: n, neu: true, weg }
}
/** Auftrag: eine Wand in der Nähe, von der Straße aus erreichbar */
export function auftragsWand(x: number, z: number, zufall: () => number): Loch | null {
  const l = city().buildings.filter((b) => { const d = Math.hypot(b.x - x, b.z - z); return normal(b) && d > 45 && d < 320 }); if (!l.length) return null
  const b = l[Math.floor(zufall() * l.length)], bx = Math.floor(b.x / 120) * 120 + 60, bz = Math.floor(b.z / 120) * 120 + 60, ax = Math.abs(b.x - bx) + b.w / 2, az = Math.abs(b.z - bz) + b.d / 2
  // die Seite zur Straße hin
  const seite = (ax >= az ? (b.x < bx || (b.x === bx && zufall() < 0.5) ? 1 : 3) : b.z < bz || (b.z === bz && zufall() < 0.5) ? 0 : 2) as Loch['seite'], L = seite % 2 === 0 ? b.w : b.d
  return { ...lochAn(b, seite, (zufall() - 0.5) * L * 0.6, 3 + zufall() * 3.4, 2.2), auftrag: true }
}
/** Gerüst: Zahl der Lagen und Höhe der Arbeitsbühne */
export const lagen = (l: Loch): number => Math.max(1, Math.ceil((l.y - 0.4) / 2))
export const buehne = (l: Loch): number => Math.max(0.35, l.y - 1.15)
export const REIHEN = 8, SPALTEN = 5
