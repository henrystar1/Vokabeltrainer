import { describe, expect, it } from 'vitest'
import { crashDmgOn, setDmgConfig, shotDmgOn, shotTough, toughOf } from '../stats'
import sql from '../../../../supabase/migrations/0128_car_damage_switch.sql?raw'

describe('Schaden-Schalter je Autotyp (Update 178)', () => {
  it('Bits schalten Aufprall- und Schussschaden getrennt', () => {
    setDmgConfig({ roadster: 1, supercar: 2, swat: 3 })
    expect(crashDmgOn('roadster')).toBe(false); expect(shotDmgOn('roadster')).toBe(true)
    expect(crashDmgOn('supercar')).toBe(true); expect(shotDmgOn('supercar')).toBe(false)
    expect(shotTough('supercar')).toBe(0); expect(shotTough('roadster')).toBe(1)
    expect(crashDmgOn('swat')).toBe(false); expect(shotTough('swat')).toBe(0)
    expect(crashDmgOn('kleinwagen')).toBe(true); expect(shotTough('swat')).not.toBe(toughOf('swat'))
    setDmgConfig(null); expect(crashDmgOn('roadster')).toBe(true); expect(shotTough('swat')).toBe(toughOf('swat'))
  })
  it('SQL: nur Admin, liefert dmg in race_super_info', () => {
    expect(sql).toContain('_require_admin')
    expect(sql).toContain("'dmg'")
    expect(sql).toContain('admin_car_dmg_set')
  })
})
