import { describe, expect, it } from 'vitest'
import { BLOCK, longCoins, parseCoins, shortBig, shortCoins, totalCoins } from './coins'

describe('parseCoins', () => {
  it('liest Zahlen und Kurzschreibweisen', () => {
    expect(parseCoins('1000')).toBe(1000)
    expect(parseCoins('1.000.000')).toBe(1_000_000)
    expect(parseCoins('1k')).toBe(1000)
    expect(parseCoins('2,5m')).toBe(2_500_000)
    expect(parseCoins('1mrd')).toBe(1_000_000_000)
    expect(parseCoins('1b')).toBe(1_000_000_000_000)
    expect(parseCoins('1bio')).toBe(1_000_000_000_000)
    expect(parseCoins('-3k')).toBe(-3000)
    expect(parseCoins('1 000')).toBe(1000)
  })
  it('lehnt Unsinn ab', () => {
    expect(parseCoins('abc')).toBeNaN()
    expect(parseCoins('1x')).toBeNaN()
    expect(parseCoins('')).toBeNaN()
  })
})

describe('shortCoins', () => {
  it('kürzt große Beträge', () => {
    expect(shortCoins(999)).toBe('999')
    expect(shortCoins(1_500_000_000)).toContain('Mrd.')
    expect(shortCoins(2_000_000_000_000)).toBe('2 Bio.')
  })
})

describe('großes Guthaben (blocks × Block + balance)', () => {
  it('rechnet exakt über 9 Billiarden hinaus', () => {
    expect(totalCoins(1234, 0)).toBe(1234n)
    expect(totalCoins(4_500_000_000_000_001, 3)).toBe(3n * BLOCK + 4_500_000_000_000_001n)
    expect(totalCoins(5_000_000_000_000_000, 1_000_000)).toBe(1_000_000n * BLOCK + 5_000_000_000_000_000n)
  })
  it('formatiert lang und kurz', () => {
    expect(longCoins(1234567n)).toBe('1.234.567')
    expect(shortBig(12_000_000_000n)).toBe('12 Mrd.')
    expect(shortBig(15n * 10n ** 11n)).toBe('1,5 Bio.')
    expect(shortBig(10n ** 15n * 27n)).toBe('27 Brd.')
    expect(shortBig(25n * 10n ** 17n)).toBe('2,5 Trill.')
    expect(shortBig(3n * 10n ** 18n)).toBe('3 Trill.')
    expect(shortBig(999n)).toBe('999')
  })
})
