import { expect, it } from 'vitest'
import { BIKE_KINDS } from '../stats'
import { seating } from './cabinMates'
import { placesOf } from './cabinSpec'
import { platzVon, wahlVon } from './sitzwahl'
it('Zahl 2 ist der Beifahrersitz, 3 und 4 die Rückbank, im SWAT-Wagen geht es nach hinten', () => {
  expect([wahlVon('limousine'), wahlVon('sportwagen'), wahlVon('swat'), wahlVon('tank'), wahlVon(BIKE_KINDS[0])]).toEqual([2, 2, 3, 0, 0])
  expect([1, 2, 3, 4, 5].map((t) => platzVon('limousine', t))).toEqual([0, 1, 2, 3, 3]); expect(platzVon('swat', 2)).toBe(1); expect(platzVon('swat', 3)).toBe(1); expect(platzVon('tank', 2)).toBe(0)
  expect(placesOf('limousine').length).toBeGreaterThan(3)
})
it('gewählte Plätze gelten, niemand sitzt doppelt, ein Auto kann ohne Fahrer sein', () => {
  const w = new Map([['tom', 1], ['eva', 3], ['max', 3]]), l = seating('tom', ['max', 'zoe', 'eva'], w)
  expect(l).toContainEqual({ id: 'tom', seat: 1 }); expect(l).toContainEqual({ id: 'eva', seat: 3 }); expect(l.some((q) => q.seat === 0)).toBe(false); expect(new Set(l.map((q) => q.seat)).size).toBe(4)
})
