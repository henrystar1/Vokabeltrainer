import { describe, expect, it } from 'vitest'
import sql2 from '../../../../supabase/migrations/0127_race_houses_owner.sql?raw'
import sql from '../../../../supabase/migrations/0125_race_houses_public.sql?raw'
import { parseHouses } from './house'
import { city } from './city'
import { houseEligible } from './house'

describe('Häuser anderer Spieler', () => {
  it('SQL liefert fremde Häuser mit Farbe, Typ und Möbeln, aber ohne Besitzer', () => {
    expect(sql).toContain('user_id <> v_me')
    for (const f of ['furniture', 'wall', 'style']) expect(sql).toContain(`'${f}'`)
    expect(sql).not.toMatch(/'user_id'|'owner'/)
  })
  it('parseHouses liest Farbe und Stil fremder Häuser', () => {
    const b = city().buildings.findIndex(houseEligible)
    const h = parseHouses([{ bld: b, furniture: [], wall: '#aabbcc', style: 'landhaus' }])
    expect(h).toHaveLength(1); expect(h[0].wall).toBe('#aabbcc'); expect(h[0].style).toBe('landhaus')
  })
  it('Besitzer steht im Haus (Minimap) und die SQL liefert ihn nur für fremde Häuser', () => {
    const b = city().buildings.findIndex(houseEligible)
    const h = parseHouses([{ bld: b, furniture: [], wall: null, style: 'standard', owner: 'Anna', owner_id: 'u-1' }])
    expect(h[0].owner).toBe('Anna'); expect(h[0].ownerId).toBe('u-1')
    expect(sql2).toContain("'owner'"); expect(sql2).toContain("'owner_id'"); expect(sql2).toContain('h.user_id <> v_me'); expect(sql2).toContain('to authenticated')
  })
})
