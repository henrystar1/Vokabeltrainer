/** Ein „Block“ im Guthaben: Gesamt = blocks × BLOCK + balance (so passen auch Beträge über 9 Billiarden exakt). */
export const BLOCK = 4_500_000_000_000_000n

/** Gesamtguthaben aus den beiden gespeicherten Zahlen. */
export const totalCoins = (balance: number, blocks = 0): bigint => BigInt(Math.max(0, Math.round(blocks))) * BLOCK + BigInt(Math.max(0, Math.round(balance)))

const BIG_UNITS: Array<[bigint, string]> = [[10n ** 24n, 'Quadr.'], [10n ** 21n, 'Trd.'], [10n ** 18n, 'Trill.'], [10n ** 15n, 'Brd.'], [10n ** 12n, 'Bio.'], [10n ** 9n, 'Mrd.']]

/** Ausgeschrieben mit Tausenderpunkten, auch für sehr große Beträge. */
export function longCoins(t: bigint): string {
  return t.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Kurz: ab 1 Milliarde „5,2 Mrd.“, bis „Quadr.“ (10^24); darunter ausgeschrieben. */
export function shortBig(t: bigint): string {
  for (const [v, l] of BIG_UNITS) {
    if (t >= v) {
      const hundredths = (t * 100n) / v
      const whole = hundredths / 100n, frac = Number(hundredths % 100n)
      return `${whole.toLocaleString('de-DE')}${frac ? ',' + String(frac).padStart(2, '0').replace(/0$/, '') : ''} ${l}`
    }
  }
  return Number(t).toLocaleString('de-DE')
}

/** Größte Menge, die ein Admin auf einmal buchen darf (4,5 Billiarden). */
export const MAX_GRANT = 4_500_000_000_000_000

const MULT: Record<string, number> = { k: 1e3, m: 1e6, mio: 1e6, mrd: 1e9, b: 1e12, bio: 1e12 }

/** Liest "1000", "1k", "2,5m", "3mrd", "1b" (b/bio = Billion = 10^12), auch mit Minus. NaN, wenn ungültig. */
export function parseCoins(text: string): number {
  let t = text.toLowerCase().replace(/[\s_]/g, '')
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '') // 1.000.000 = Tausenderpunkte
  const m = /^(-?)(\d{1,16}(?:[.,]\d{1,6})?)(k|mio|mrd|bio|m|b)?$/.exec(t.replace(',', '.'))
  if (!m) return Number.NaN
  const base = Number(m[2])
  const v = Math.round(base * (m[3] ? MULT[m[3]] : 1))
  return m[1] ? -v : v
}

/** Kurz anzeigen: ab 1 Milliarde als "5,2 Mrd.", "1,5 Bio.", "2 Brd." (Billiarde); darunter ausgeschrieben. */
export function shortCoins(n: number): string {
  const units: Array<[number, string]> = [[1e15, 'Brd.'], [1e12, 'Bio.'], [1e9, 'Mrd.']]
  for (const [v, l] of units) {
    if (Math.abs(n) >= v) return `${(n / v).toLocaleString('de-DE', { maximumFractionDigits: 2 })} ${l}`
  }
  return n.toLocaleString('de-DE')
}
