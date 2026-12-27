import type { LootKind } from './shopPlan'
import { kindStats } from '../stats'

/** Wert der Beute in Coins. Die Zahlen passen zu den Obergrenzen in der Migration 0138. */
export const MAX_PAY = { bank: 2500, konvoi: 500, hehler: 600, casino: 3000, museum: 2000 } as const
/** Tresor der Bank: alle elf Stücke zusammen ergeben 2500 */
export const BANK_VALUE: Record<LootKind, number> = { diamant: 400, krone: 400, kette: 300, uhr: 300, ring: 200, gold: 200, geld: 140 }
/** Tresor im Casino */
export const CASINO_VALUE: Record<LootKind, number> = { diamant: 500, krone: 500, kette: 300, uhr: 300, ring: 300, gold: 300, geld: 200 }
/** Eine Geldtasche aus dem Transporter */
export const BAG_VALUE = 250
/** Bank: Was einer bekommt, wenn `crew` Räuber dabei sind */
export const bankShare = (sum: number, crew: number): number => Math.min(sum, Math.floor(MAX_PAY.bank / Math.max(1, crew)))
/** Was der Hehler für ein geklautes Auto zahlt: schnelle Autos sind mehr wert, Schaden drückt den Preis (0–100) */
export function fencePrice(kind: string, dmg = 0): number {
  const k = kindStats(kind).kmh, p = 100 + ((Math.min(300, Math.max(120, k)) - 120) / 180) * 500
  return Math.max(100, Math.round((p * (1 - 0.5 * Math.min(1, Math.max(0, dmg / 100)))) / 10) * 10)
}
