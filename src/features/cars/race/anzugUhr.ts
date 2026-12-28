import type * as T from 'three'
import { tickSuit } from './ironSuit'
import { tickSpaceSuit } from './spaceSuit'
import { tickFalcon } from './falconSuit'
/** Die Spielfigur wird bei vielem neu gebaut (Waffe, Uniform, Jagd, Verhaftung …). Ein Anzug, den man schon trägt, darf dabei nicht noch einmal herangeflogen kommen: seine Uhr wandert mit. */
export interface Uhr { suit?: number; space?: number; falcon?: number }
const TEILE = ['suit', 'space', 'falcon'] as const
export const uhrVon = (m: T.Object3D | null | undefined): Uhr => { const o: Uhr = {}; for (const k of TEILE) { const s = m?.userData[k] as { t0?: number } | undefined; if (s?.t0 !== undefined) o[k] = s.t0 } return o }
export function anzugUhr(alt: Uhr, neu: T.Group): Uhr {
  for (const k of TEILE) { const s = neu.userData[k] as { t0?: number } | undefined; if (s?.t0 !== undefined && alt[k] !== undefined) s.t0 = Math.min(s.t0, alt[k]!) }
  tickSuit(neu); tickSpaceSuit(neu); tickFalcon(neu); return uhrVon(neu)
}
