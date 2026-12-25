import { describe, expect, it } from 'vitest'
import { WORLDS, openSides, stepMotion, worldOf, type Motion } from './art'
import { LEVELS } from './levels'

describe('Parkour-Grafik', () => {
  it('jedes Level hat eine Welt, aufeinanderfolgende Level sehen verschieden aus', () => { for (let i = 0; i < 40; i++) { expect(WORLDS).toContain(worldOf(i)); expect(worldOf(i)).not.toBe(worldOf(i + 1)) } })
  it('Blöcke kennen ihre offenen Seiten', () => { const l = LEVELS[0]; expect(openSides(l, 1, 10) & 1).toBe(1); expect(openSides(l, 1, 11)).toBe(0) })
  it('Figur: läuft, landet mit Schwung, springt nach einem Neustart nicht', () => {
    let m: Motion | undefined, y = 0; for (let i = 0; i < 40; i++) { y += i * 0.35; m = stepMotion(m, i * 3, y, i / 60) } expect(m!.air).toBe(true); expect(m!.vx).toBeGreaterThan(120)
    const l = stepMotion(m, 120, y, 41 / 60); expect(l.landed).toBeGreaterThan(0); expect(l.squash).toBeGreaterThan(0); expect(stepMotion(l, 900, y, 42 / 60).vx).toBe(0); expect(stepMotion(l, 120, y, 42 / 60, true).died).toBe(true)
  })
})
