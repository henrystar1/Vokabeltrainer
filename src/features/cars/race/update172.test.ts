import { describe, expect, it } from 'vitest'
import src from './RaceView.tsx?raw'
import { ANIMALS, animalAt, farmSpotNear } from './farm'
import { IRON, stepIron } from './ironman'
import { newWalker } from './foot'

describe('Update 172', () => {
  it('beim Tier gibt es eine Tätigkeit, weit weg nicht', () => {
    const a = ANIMALS[0], p = animalAt(a, 5)
    expect(farmSpotNear(p.x, p.z, 0, 5)?.label).toMatch(/\(G\)/)
    expect(farmSpotNear(0, 0, 0, 5)).toBeNull()
  })
  it('Flugzeug fährt am Boden voll, Raumschiffe sind schneller', () => {
    const w = newWalker(0, 0, 0)
    const g = () => 0, r = () => 0
    const jet = stepIron(w, { fwd: true, back: false, left: false, right: false, up: false, down: false, plane: true, mult: 1 }, 1, g, r)
    const ship = stepIron(w, { fwd: true, back: false, left: false, right: false, up: false, down: false, plane: true, mult: 2.2 }, 1, g, r)
    expect(jet.sp).toBeCloseTo(IRON.boost)
    expect(ship.sp).toBeGreaterThan(jet.sp * 2)
  })
  it('Verdrahtung: Schlafen/Baden füllt bis hpCfg.max, X steigt ins Flugzeug, Loch-Kill ist robust, FPS-Anzeige', () => {
    expect(src).toContain('Math.min(hpCfg.max, (foot.hp ?? 1) + dt * hpCfg.max')
    expect(src).not.toContain('Math.min(1, (foot.hp ?? 1)')
    expect(src).toContain('if (!ride && !seat && planeBoard()) return')
    expect(src).toContain('if (planeOn) { planeOffRef.current(); return }')
    expect(src).toContain('const sendHk = ')
    expect(src).toContain('pendingHk')
    expect(src).toContain('gameClientFor(slotForKey(online.gameId)) !== client')
    expect(src).toContain('aria-label="FPS-Anzeige"')
  })
})
