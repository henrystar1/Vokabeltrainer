import { expect, it } from 'vitest'
import { QUESTS } from './quests'
import { Platz, massstab, questOrte } from './questOrte'
it('jeder Auftrag steht genau einmal auf der Karte, gleiche Orte sind zusammengefasst', () => {
  const o = questOrte(QUESTS, { place: (k) => ({ x: k.length, z: 0 }), poi: (k) => ({ x: 1, z: 1, name: k }), ski: { x: 9, z: 9 } }), ids = o.flatMap((q) => q.ids)
  expect([...ids].sort()).toEqual(QUESTS.map((q) => q.id).sort()); expect(o.find((q) => q.name === 'Militärhafen')!.ids.length).toBeGreaterThan(4); expect(o.find((q) => q.name === 'Toni')!.ids).toContain('flucht')
})
it('Beschriftungen überdecken sich nicht, der Maßstab ist rund', () => { const p = new Platz(); expect(p.frei(0, 0, 10, 10)).toBe(true); expect(p.frei(5, 5, 15, 15)).toBe(false); expect(p.frei(11, 0, 20, 10)).toBe(true); expect([130, 260, 70, 999].map(massstab)).toEqual([100, 200, 50, 500]) })
