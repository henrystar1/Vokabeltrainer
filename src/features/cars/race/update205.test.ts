import { describe, expect, it } from 'vitest'
import { HALLE, city, update205, update211, update218 } from './city'
import { COP_GAP, COP_PACE, keepGap, rankOf } from './cops'
import { MAX_GUNS, syncCarry, toggleCarry } from './carry'
import { goldCoins } from './goldCoins'
import { POI_COLOR, pois } from './poi'
import { GUN_ORDER } from './guns'

describe('Update 205', () => {
  it('die Halle steht vor dem Klamottenladen hinten in der Liste, frei von Münzen und Parks', () => {
    const l = city().buildings; expect([l[l.length - 2 - (update211().length + update218().length)].x, l[l.length - 2 - (update211().length + update218().length)].z, l[l.length - 2 - (update211().length + update218().length)].kind]).toEqual([HALLE.x, HALLE.z, 'paintball']); expect(update205()).toHaveLength(1); expect(city().parks.some((p) => p.x === HALLE.cx && p.z === HALLE.cz)).toBe(false)
    for (const c of goldCoins()) if (c.on !== 'dach') expect(Math.abs(c.x - HALLE.x) < HALLE.w / 2 + 0.5 && Math.abs(c.z - HALLE.z) < HALLE.d / 2 + 0.5).toBe(false)
  })
  it('beide Spiele haben eine Stelle in der Halle, und dort steht nichts im Weg', () => {
    const p = pois().find((q) => q.kind === 'paintball')!; expect(p && POI_COLOR.paintball).toBeTruthy(); expect(p.spots.filter((s) => s.kind === 'hub').map((s) => s.to)).toEqual(['/paintball', '/lasertag'])
    for (const s of p.spots) expect(p.solids.some((q) => s.x > q.x0 && s.x < q.x1 && s.z > q.z0 && s.z < q.z1)).toBe(false)
  })
  it('Wache: alle Stellen sind frei, auch „Akte löschen“', () => {
    const p = pois().find((q) => q.kind === 'police')!; expect(p.spots.some((s) => s.kind === 'file')).toBe(true)
    for (const s of p.spots) expect(p.solids.filter((q) => !q.deco && Math.abs((q.y0 ?? 0) - (s.fl ?? 0) * 5) < 1.5 && q.h > 0.6 && s.x > q.x0 && s.x < q.x1 && s.z > q.z0 && s.z < q.z1), s.label).toEqual([])
  })
  it('Polizisten sind zu Fuß langsamer und halten Abstand', () => {
    expect(COP_PACE).toBeLessThan(0.8); expect(COP_GAP).toBeGreaterThanOrEqual(2); const free = () => true, tg = { x: 0, z: 0 }
    const all = [{ x: 0.2, z: 0 }, { x: 0, z: 0.3 }, { x: 9, z: 0 }]; let l = all.map((q) => ({ ...q })); for (let i = 0; i < 200; i++) l = l.map((q) => keepGap(q, l, tg, 0.05, free))
    for (const q of l) expect(Math.hypot(q.x, q.z)).toBeGreaterThan(COP_GAP - 0.15); expect(Math.hypot(l[0].x - l[1].x, l[0].z - l[1].z)).toBeGreaterThan(COP_GAP - 0.3)
    expect(rankOf(all[2], all, tg)).toBe(2); expect(keepGap(all[0], [], tg, 0.05, () => false)).toBe(all[0])
  })
  it('höchstens drei Waffen am Mann, der Rest liegt unter dem Bett', () => {
    expect(MAX_GUNS).toBe(3); const c = syncCarry({ on: [], known: [] }, () => true); expect(c.known).toEqual([...GUN_ORDER]); expect(c.on).toHaveLength(3)
    const lies = c.known.find((k) => !c.on.includes(k))!; expect(toggleCarry(c, lies)).toBeNull(); const d = toggleCarry(c, c.on[0])!; expect(d.on).toHaveLength(2); expect(toggleCarry(d, lies)!.on).toContain(lies); expect(syncCarry(d, () => true).on).toEqual(d.on); expect(syncCarry(c, () => false).on).toEqual([])
  })
})
