import { badPush } from './freibad'
import { bkPush } from './baukasten'
import { bwPush } from './bauwerk'
import { cityPush } from './city'
import { customPush } from './customData'
import { deckPush } from './meer'
import { durchLoch } from './schaden'
import { groundAt } from './foot'
import { hillH } from './mountains'
import { huettePush } from './huette'
import { inselPush } from './insel'
import { buildingAt, interiorPush } from './interior'
import { minePush } from './mine'
import { onTop } from './roofs'
import { parkPush } from './parkhaus'
import { portPush } from './port'
import { stationPush } from './skiarea'
import { transitPush } from './transit'
import { villaPush } from './villa'

/** Fliegen im Fluganzug zwischen und in Gebäuden: Dächer und Decken halten von oben und von unten, Wände von beiden Seiten.
 *  Es gelten dieselben Böden und Wände wie zu Fuß (foot.ts), nur ohne Bäume und Autos. */
type P = { x: number; y: number; z: number; h: number }
type Stoss = { nx: number; nz: number; depth: number } | null
/** Kopf über den Füßen */
const KOPF = 1.85, HOCH = 260
/** Decke direkt über dem Kopf? Höhe der Unterseite oder null */
export function decke(x: number, z: number, y: number, ny: number): number | null { const s = groundAt(x, z, ny + KOPF - 0.6, 0); return s > y + 0.75 && s <= ny + KOPF && s > hillH(x, z) + 1.2 ? s : null }
function wand(x: number, z: number, px: number, pz: number, y: number): Stoss {
  const b = buildingAt(x, z)
  if (b) { if (onTop(b, y)) return null; if (y > 3 && !buildingAt(px, pz) && !durchLoch(b, x, y, z)) return cityPush(x, z); return interiorPush(b, x, z, y) }
  const c = cityPush(x, z); if (c && c.top !== undefined && y < c.top - 0.6 && !(c.lo !== undefined && y + 1.9 < c.lo)) return c
  return badPush(x, z, y) ?? stationPush(x, z, y) ?? customPush(x, z, y) ?? portPush(x, z, y) ?? deckPush(x, z, y) ?? (x > 1900 ? inselPush(x, z, y) : null) ?? (x < -990 ? villaPush(x, z, y) : null) ?? bwPush(x, z, y) ?? (z > 880 ? huettePush(x, z, y) : null) ?? (z > 1370 ? minePush(x, z, y) : null) ?? transitPush(x, z, y) ?? parkPush(x, z, y, px, pz) ?? bkPush(x, z, y)
}
/** Weg von a nach b in kleinen Schritten. `seite`/`hoch`: dort ist man angestoßen (Tempo wegnehmen) */
export function anzugFlug(a: P, b: P, ausser?: (x: number, z: number) => boolean): { p: P; seite: boolean; hoch: boolean } {
  if (Math.min(a.y, b.y) > HOCH) return { p: b, seite: false, hoch: false }
  const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.min(90, Math.ceil(L / 0.3))), dx = (b.x - a.x) / n, dy = (b.y - a.y) / n, dz = (b.z - a.z) / n; let x = a.x, y = a.y, z = a.z, seite = false, hoch = false
  for (let i = 0; i < n; i++) {
    let nx = x + dx, nz = z + dz, ny = y + dy; if (ausser?.(nx, nz)) { x = nx; y = ny; z = nz; continue }
    if (dx || dz) { for (let k = 0; k < 3; k++) { const q = wand(nx, nz, x, z, ny); if (!q || q.depth <= 0) break; seite = true; nx += q.nx * (q.depth + 0.01); nz += q.nz * (q.depth + 0.01) } if (Math.hypot(nx - x, nz - z) > 1.5 || wand(nx, nz, x, z, ny)) { nx = x; nz = z; seite = true } }
    // von oben aufsetzen, von unten anstoßen
    const g = groundAt(nx, nz, y, 0); if (ny < g && g <= y + 0.61) { ny = g; hoch = dy < 0 || hoch }
    if (ny > y || nx !== x || nz !== z) { const s = decke(nx, nz, Math.min(y, ny), ny); if (s !== null) { if (dy > 0) { hoch = true; ny = Math.max(Math.min(y, s - KOPF), groundAt(nx, nz, y, 0)) } if (decke(nx, nz, ny, ny) !== null && (nx !== x || nz !== z)) { nx = x; nz = z; seite = true } } }
    x = nx; y = ny; z = nz
  }
  return { p: { x, y, z, h: b.h }, seite, hoch }
}
