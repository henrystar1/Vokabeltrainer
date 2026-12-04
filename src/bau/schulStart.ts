import { SCHOOL_AREA, SCHOOL_BUILDINGS, SCHOOL_ROAD, SCHOOL_YARD } from '../features/cars/race/school'
import { newDoc, type BauDoc, type Flaeche } from '../features/cars/race/bau'

const rect = (r: { x0: number; x1: number; z0: number; z1: number }, y: number, dicke: number, mat: string): Flaeche => ({ t: 'flaeche', pts: [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]], y, dicke, mat })

/** Startdatei: nur die Fläche der Schule (Wiese, Pausenhof, Zufahrt) – darauf wird gebaut */
export function schulStart(): BauDoc {
  const d = newDoc('Schule')
  d.elemente.push(rect(SCHOOL_AREA, 0, 0.06, '#5f9a45'), rect(SCHOOL_YARD, 0.04, 0.06, '#9aa0a6'), rect(SCHOOL_ROAD, 0.05, 0.06, '#3f4449'))
  return d
}
/** Alte Gebäude als Orientierung (nur im Editor gezeichnet, nicht in der Datei) */
export const ALTE_GEBAEUDE = SCHOOL_BUILDINGS.map((b) => ({ name: b.name, ...b.rect }))
export { SCHOOL_AREA }
