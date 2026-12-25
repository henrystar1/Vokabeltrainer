import { describe, expect, it } from 'vitest'
import postcss from 'postcss'
// @ts-expect-error Reine JS-Datei ohne Typen
import config from '../../../postcss.config.js'
import { PLACES, itemsAt, searchApps } from './places'

const flat = PLACES.flatMap((p) => itemsAt(p.id, new Set(), 'en', true).map((i) => ({ i, p })))
describe('Handy', () => {
  it('Suche zeigt den passendsten Bereich zuerst', () => {
    expect(searchApps(flat, 'aktie')[0].i.to).toBe('/boerse')
    expect(searchApps(flat, 'test')[0].i.to).toBe('/test')
    expect(searchApps(flat, 'xyzxyz')).toHaveLength(0)
  })
  it('breite Ansichten gelten nicht auf dem Handy-Bildschirm', () => {
    const narrow = (config.plugins as unknown[]).at(-1) as postcss.Plugin
    const css = postcss([narrow]).process('@media (min-width: 640px) { .sm\\:hover\\:p-4:hover { padding: 1rem } .x { color: red } } @media (max-width: 639px) { .max-sm\\:hidden { display: none } }', { from: undefined }).css
    expect(css).toContain('.sm\\:hover\\:p-4:where(:not(.handy *)):hover'); const grid = postcss([narrow]).process('@media (min-width: 768px) { .md\\:grid-cols-\\[1fr\\2c 2fr\\] { gap: 1rem } }', { from: undefined }).css; expect(grid).toContain('\\2c 2fr\\]:where(')
    expect(css).toContain(' .x {'); expect(css).toContain('.max-sm\\:hidden {')
  })
})
