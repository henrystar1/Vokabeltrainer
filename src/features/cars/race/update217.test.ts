import { describe, expect, it } from 'vitest'
import { city } from './city'
import { newWalker, stepWalker } from './foot'
import { isHome, styleOf } from './houseFronts'
import { buildingAt } from './interior'
import { panesHit, panesOf } from './panes'
import { clearRoofs, onTop, roofGround, roofPush, roofSurf, setRoof } from './roofs'

const b0 = city().buildings.find((b) => isHome(b) && b.h > 8)!
describe('Update 217: Dächer', () => {
  it('eine Schräge trägt, eine hohe Kante schiebt weg', () => {
    // Rampe von der Dachkante 2 m hoch, dahinter eine 3-m-Platte
    const { x, z, h } = b0, p = [x - 4, h, z - 2, x - 4, h, z + 2, x, h + 2, z - 2, x, h + 2, z + 2, x + 1, h + 5, z - 2, x + 1, h + 5, z + 2, x + 3, h + 5, z - 2, x + 3, h + 5, z + 2]
    setRoof(b0, p, [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7], 0, 12)
    expect(roofSurf(b0, x - 2, z)).toBeCloseTo(h + 1, 3); expect(roofGround(b0, x - 2, z, h + 0.9)).toBeCloseTo(h + 1, 3); expect(roofPush(b0, x - 2, z, h + 0.9)).toBeNull()
    expect(roofPush(b0, x + 1.2, z, h)?.depth).toBeGreaterThan(0); clearRoofs(); expect(roofSurf(b0, x - 2, z)).toBe(h)
  })
  it('auf dem Dach läuft man, ohne ins Haus zu fallen – bei jeder Hausart', () => {
    for (const st of ['altbau', 'reihen', 'klinker', 'neubau', 'turm'] as const) {
      const b = city().buildings.find((q) => isHome(q) && styleOf(q) === st); if (!b) continue
      for (let a = 0; a < 16; a++) { let w = newWalker(b.x, b.z, (a * Math.PI) / 8, b.h); for (let k = 0; k < 700; k++) { w = stepWalker(w, { fwd: true, back: false, left: false, right: false, run: k % 200 > 100, jump: k % 120 === 60 }, 1 / 60); if (buildingAt(w.x, w.z) === b) expect(onTop(b, w.y), `${st} ${a} ${k}`).toBe(true); else if (w.y < b.h - 3) break } }
    }
  })
})
describe('Update 217: Fensterscheiben', () => {
  it('ein Schuss trifft genau die Scheibe, auf die man zielt, daneben keine', () => {
    const p = panesOf(b0)[0], a = [p.x + p.nx * 12, p.z + p.nz * 12] as const
    expect(panesHit(a[0], p.y, a[1], p.x, p.y, p.z).map((q) => q.id)).toContain(p.id)
    expect(panesHit(a[0], p.y + p.h, a[1], p.x, p.y + p.h * 0.8, p.z).map((q) => q.id)).not.toContain(p.id)
  })
})
