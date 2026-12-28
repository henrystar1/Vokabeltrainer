import { describe, expect, it } from 'vitest'
import { NAV_ITEMS, STAFF_NAV_ITEM } from '../../lib/navigation'
import { PLACES, itemsAt, placeOfPath } from './places'
import routes from '../../pageRoutes.tsx?raw'

describe('Orte im Spielmodus', () => {
  it('jeder Menüpunkt der Website ist an genau einem Ort zu finden', () => {
    const all = PLACES.flatMap((p) => p.paths); expect(new Set(all).size).toBe(all.length)
    for (const i of [...NAV_ITEMS, STAFF_NAV_ITEM]) if (!['/spielen', '/anrufen', '/laden'].includes(i.to)) expect(all, i.to).toContain(i.to)
  })
  it('alle Orte zeigen auf echte Seiten mit Name und Symbol', () => {
    for (const p of PLACES) for (const i of itemsAt(p.id, new Set(), 'fr', true)) { expect(i.label && i.emoji).toBeTruthy(); if (!['/', '/boss', '/boutique', '/paintball', '/lasertag'].includes(i.to)) expect(routes).toContain(`path="${i.to.slice(1)}"`) }
    expect(PLACES.reduce((n, p) => n + itemsAt(p.id, new Set(), 'fr', true).length, 0)).toBe(PLACES.flatMap((p) => p.paths).length)
  })
  it('Sperren, Sprache und Rechte gelten auch hier', () => {
    expect(itemsAt('bank', new Set(['stocks']), 'en', false)).toEqual([]); expect(itemsAt('wache', new Set(), 'en', false)).toEqual([]); expect(itemsAt('schule', new Set(['learn']), 'en', false).some((i) => i.to === '/boss' || i.to === '/genus')).toBe(false)
  })
  it('Unterseiten gehören zum richtigen Ort', () => { expect([placeOfPath('/duell/abc'), placeOfPath('/live-duell/x'), placeOfPath('/buecher/1/eingabe'), placeOfPath('/'), placeOfPath('/boerse'), placeOfPath('/team/3')]).toEqual(['arena', 'arena', 'schule', 'handy', 'bank', 'spielhalle']) })
})
