import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { makeArmyModel } from './armyMesh'
import { SHOT, ShotBox, incoming, readShots, splash, type Launch } from './shotNet'
import { HULL, boardAt, boardRoute, boardSide, obbDist, openOf, walkTime, type BoardKind } from './tankCtl'

const L: Launch = { n: 7, x: 1, y: 2, z: 3, dx: 0, dy: 0, dz: 1, sp: 130, mega: false, shell: true, turn: 0, to: '', at: null }
describe('Einsteigen in Armee-Fahrzeuge', () => {
  const kinds: BoardKind[] = ['tank', 'heli', 'armycar']
  it('läuft außen herum, ohne Sprünge, und endet geschlossen im Sitz', () => {
    for (const k of kinds) for (const from of [{ x: 4, z: 0 }, { x: -4, z: 1 }, { x: 0.2, z: 5 }, { x: -0.3, z: -5 }]) {
      const side = boardSide(from), r = boardRoute(k, from, side), box = { x: 0, z: 0, h: 0, hw: HULL[k].hw, hl: HULL[k].hl }; let t = 0, wide = 0, p = boardAt(k, 0, r, side), q = p
      while (!p.done && t < 6) { t += 1 / 60; p = boardAt(k, t, r, side); expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(0.2); if (p.walk) expect(obbDist(box, p.x, p.z)).toBeGreaterThan(0.15); wide = Math.max(wide, p.hatch); q = p }
      expect(t).toBeLessThan(4.6); expect(wide).toBeGreaterThan(0.95); expect(p.hatch).toBeCloseTo(0); expect(p.sink).toBe(1); expect(walkTime(r)).toBeLessThanOrEqual(1.5)
    }
  })
  it('jedes Modell hat etwas zum Öffnen', () => { for (const k of kinds) { const m = makeArmyModel(THREE, k, '#4d5d3a'), snap = () => { const a: number[] = []; m.traverse((o) => a.push(o.rotation.x, o.rotation.y)); return a.join() }, zu = snap(); openOf(m)!(1, 1); expect(snap()).not.toBe(zu); openOf(m)!(0, 1); expect(snap().replace(/-0\b(?!\.)/g, '0')).toBe(zu.replace(/-0\b(?!\.)/g, '0')) } })
})
describe('Schüsse übertragen', () => {
  it('Granaten gehen sofort raus, Leuchtspuren gebündelt, ohne Mitspieler nichts', () => {
    const b = new ShotBox(); b.launch(L); expect(b.flush(0, false, false)).toBeNull(); expect(b.flush(1, false, true)).toBeNull()
    b.launch(L); b.burst({ n: 7, x: 1, y: 2, z: 90, rad: 1, mega: false }); const m = JSON.parse(JSON.stringify(b.flush(1000, false, true))) as Record<string, unknown>, q = readShots(m)
    expect(q.l[0]).toMatchObject({ n: 7, sp: 130, shell: true, mega: false, turn: 0 }); expect(q.b[0]).toMatchObject({ n: 7, z: 90 })
    for (let i = 0; i < 40; i++) b.trace(0, 1, 0, 9, 1, i, 0); expect(b.flush(1100, false, true)).toBeNull(); expect(readShots(b.flush(1000 + SHOT.gapSb, false, true)!).t).toHaveLength(SHOT.traces)
    b.trace(0, 1, 0, 9, 1, 1, 0); expect(b.flush(1000 + SHOT.gapSb + SHOT.gapPeer, true, true)).not.toBeNull()
  })
  it('Lenkraketen kennen ihr Ziel, Unsinn fällt weg', () => {
    const b = new ShotBox(); b.launch({ ...L, turn: 4, to: 'anna', at: [5, 6, 7] }); expect(readShots(b.flush(0, true, true)!).l[0]).toMatchObject({ turn: 4, to: 'anna', at: [5, 6, 7] })
    expect(readShots({ l: [[1, 2], 'x', [1, 0, 0, 0, 0, 0, 0, 90, 0], [1, NaN, 0, 0, 0, 0, 1, 90, 0], [1, 0, 0, 0, 0, 0, 1, 9999, 0]], b: 5, t: [[1, 2, 3]] })).toEqual({ l: [], b: [], t: [] })
  })
  it('wer zur Seite geht, wird schwächer oder gar nicht getroffen', () => {
    expect(splash(1, true)).toBe(1); expect(splash(4, true)).toBeLessThan(0.75); expect(splash(4, true)).toBeGreaterThan(splash(6, true)); expect(splash(7.1, true)).toBe(0); expect(splash(12, true, 4)).toBeGreaterThan(0)
    const r = { x: 0, y: 1, z: 0, dx: 0, dy: 0, dz: 1, sp: 130 }; expect(incoming(r, { x: 2, y: 1, z: 130 })).toBeCloseTo(1, 1); expect(incoming(r, { x: 20, y: 1, z: 130 })).toBeNull(); expect(incoming(r, { x: 0, y: 1, z: -30 })).toBeNull()
  })
})
