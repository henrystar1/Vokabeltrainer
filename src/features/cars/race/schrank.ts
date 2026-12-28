import { GUN_ORDER, type GunKind } from './guns'
/** Waffenschrank in der Villa: merkt sich auf diesem Gerät, welche geliehenen Waffen darin liegen (eigene Waffen verwaltet carry.ts). */
export type Ding = GunKind | 'baton'
const KEY = 'vt-schrank-'
export const ladeSchrank = (u: string): GunKind[] => { try { const j: unknown = JSON.parse(localStorage.getItem(KEY + u) ?? '[]'); return Array.isArray(j) ? GUN_ORDER.filter((k) => j.includes(k)) : [] } catch { return [] } }
export const merkSchrank = (u: string, l: GunKind[]): void => { try { localStorage.setItem(KEY + u, JSON.stringify(l)) } catch { /* egal */ } }
/** Was liegt im Schrank? Abgelegte geliehene und alle eigenen Waffen, die man nicht trägt */
export const imSchrank = (o: { traegt: (k: GunKind) => boolean; eigen: readonly GunKind[]; weg: readonly GunKind[]; abgelegt: readonly GunKind[] }): GunKind[] => GUN_ORDER.filter((k) => !o.traegt(k) && !o.weg.includes(k) && (o.eigen.includes(k) || o.abgelegt.includes(k)))
