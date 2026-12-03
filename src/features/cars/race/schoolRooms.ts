import { city, type Bld } from './city'
import { FLOOR_H, buildingAt, canon, doorSide, layoutOf, setSpecial } from './interior'
import { SCHOOL_BUILDINGS, type SchoolBuilding } from './school'

let inited = false
/** Schulgebäude als Bld (in city() angehängt) und ihre Daten; die Turnhalle wird zur Halle ohne Etagen. */
export const schoolBld = (sb: SchoolBuilding): Bld => city().buildings.find((b) => b.kind === 'school' && Math.abs(b.x - (sb.rect.x0 + sb.rect.x1) / 2) < 0.01 && Math.abs(b.z - (sb.rect.z0 + sb.rect.z1) / 2) < 0.01)!
export function initSchool(): void {
  if (inited) return
  inited = true
  for (const sb of SCHOOL_BUILDINGS) setSpecial(schoolBld(sb), [], sb.hall ? { floors: 1, fh: sb.h, stair: 0 } : { floors: sb.floors, fh: 3.6, stair: 0, rooms: true })
}
export const schoolOf = (b: Bld): SchoolBuilding | null => (b.kind === 'school' ? SCHOOL_BUILDINGS.find((s) => schoolBld(s) === b) ?? null : null)

export interface Classroom { b: Bld; name: string; floor: number; cell: number; /** Raummitte */ x: number; z: number; /** Tafelmitte (Wand) */ bx: number; bz: number; /** Tafel liegt in Richtung +v (kanonisch); rot der Tür-Seite */ rot: number; cw: number; cd: number; y: number }
/** Alle Klassenzimmer (jede Zelle außer dem Treppenhaus) aller Etagen */
let roomsCache: Classroom[] | null = null
export function classrooms(): Classroom[] {
  if (roomsCache) return roomsCache
  initSchool()
  const out: Classroom[] = []
  for (const sb of SCHOOL_BUILDINGS) {
    if (sb.hall) continue
    const b = schoolBld(sb), lay = layoutOf(b), { cw, cd, toW } = canon(b)
    const cwid = cw / lay.nx, cdep = cd / lay.nz
    for (let fl = 0; fl < lay.floors; fl++) {
      let n = 1
      for (let j = 0; j < lay.nz; j++) for (let i = 0; i < lay.nx; i++) {
        if (i === 0 && j === 0 && lay.floors > 1) continue
        const u = -cw / 2 + (i + 0.5) * cwid, v = -cd / 2 + (j + 0.5) * cdep
        const c = toW(u, v), bd = toW(u, v + cdep / 2 - 0.35)
        out.push({ b, name: `Raum ${sb.id === 'main' ? 'H' : sb.id === 'gym' ? 'T' : sb.name[0]}${fl}.${String(n++).padStart(2, '0')}`, floor: fl, cell: j * lay.nx + i, x: c.x, z: c.z, bx: bd.x, bz: bd.z, rot: doorSide(b), cw: cwid, cd: cdep, y: fl * lay.fh })
      }
    }
  }
  roomsCache = out
  return out
}

/** Klassenzimmer, in dem man steht (zum Lernen) */
export function schoolSpotNear(x: number, z: number, y: number): { label: string; name: string } | null {
  const b = buildingAt(x, z)
  if (!b || b.kind !== 'school') return null
  initSchool()
  const lay = layoutOf(b)
  if (lay.floors < 1 || lay.nx * lay.nz < 2) return null
  const fl = Math.max(0, Math.min(lay.floors - 1, Math.floor((y + 0.6) / (lay.fh || FLOOR_H))))
  const cell = lay.cellOf(x, z)
  const r = classrooms().find((c) => c.b === b && c.floor === fl && c.cell === cell)
  if (!r || Math.hypot(r.x - x, r.z - z) > Math.min(r.cw, r.cd) * 0.45) return null
  return { label: `${r.name}: Vokabeln lernen (G)`, name: r.name }
}
