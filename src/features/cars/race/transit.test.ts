import { describe, expect, it } from 'vitest'
import { CAR_LEN, LINES, abfahrt, carPose, cycleTime, fahrplan, imWagen, lineLen, seiten, trainAt, trainBoxes, transitSpotNear, stationSpot, transitPush, wracke, zuegeHeil, zugBruch } from './transit'

describe('Bahnen', () => {
  it('Züge bleiben auf der Strecke und halten an Haltestellen', () => {
    for (const l of LINES) {
      const T = cycleTime(l)
      let stops = 0
      for (let t = 0; t < T * 1000; t += 500) {
        const s = trainAt(l, 0, t)
        expect(s.d).toBeGreaterThanOrEqual(-0.01); expect(s.d).toBeLessThanOrEqual(lineLen(l) + 0.01)
        if (s.stop !== null) { stops++; expect(Math.abs(s.d - l.stations[s.stop].d)).toBeLessThan(0.01) }
      }
      expect(stops).toBeGreaterThan(0)
    }
  })
  it('man kann am Bahnsteig einsteigen, wenn der Zug hält', () => {
    const l = LINES[0]
    let t = 0
    while (!(trainAt(l, 0, t).stop === 3 && trainAt(l, 0, t).auf === 1)) t += 500
    const p = stationSpot(l, 3, abfahrt(l, 3, 1, t)!.in === 0 ? 1 : -1)
    const sp = transitSpotNear(p.x, p.z, 0, t)
    expect(sp?.kind).toBe('board')
  })
  it('fahren stetig: kein Sprung, auch nicht beim Wenden und in der Weiche', () => {
    for (const l of LINES) { let p = carPose(l, trainAt(l, 0, 0), 0), q = carPose(l, trainAt(l, 0, 0), l.cars - 1); for (let t = 50; t < cycleTime(l) * 1000; t += 50) { const s = trainAt(l, 0, t), a = carPose(l, s, 0), b = carPose(l, s, l.cars - 1), e = Math.min(Math.hypot(a.x - p.x, a.z - p.z), Math.hypot(a.x - q.x, a.z - q.z)); expect(e).toBeLessThan(l.speed * 0.05 * 1.6 + 0.02); p = a; q = b } }
  })
  it('Züge fahren nie ineinander', () => { for (const l of LINES) for (let t = 0; t < cycleTime(l) * 1000; t += 700) { const w = Array.from({ length: l.trains }, (_, k) => { const s = trainAt(l, k, t); return Array.from({ length: l.cars }, (_x, j) => carPose(l, s, j)) }); for (let a = 0; a < w.length; a++) for (let b = a + 1; b < w.length; b++) for (const p of w[a]) for (const q of w[b]) if (Math.abs(p.d - q.d) < CAR_LEN) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(3) } })
  it('der Fahrplan stimmt mit der Fahrt überein', () => {
    for (const l of LINES) for (let k = 0; k < l.trains; k++) for (const t of [3000, 47000, 120500]) for (const h of fahrplan(l, k, t, 9).slice(1)) { const s = trainAt(l, k, t + h.in * 1000 + 50); expect(s.stop).toBe(h.station); expect(seiten(l, h.station)).toContain(h.g); if (l.lift >= 0) { const m = carPose(l, s, 0), p = stationSpot(l, h.station, h.g); const quer = Math.abs((m.x - p.x) * Math.cos(p.h) - (m.z - p.z) * Math.sin(p.h)); expect(quer).toBeCloseTo(4.25, 1) } }
  })
  it('abgeschossen: entgleist, bleibt fest liegen und fährt später wieder', () => {
    const l = LINES[0]; let t = Math.floor(Date.now() / 16) * 16; while (trainAt(l, 1, t).v < 20) t += 160
    expect(zugBruch('rail', 1, t)).toBe(true); expect(zugBruch('rail', 1, t + 10)).toBe(false); expect(zugBruch('metro', 0, t)).toBe(false); const a = trainAt(l, 1, t + 5000), b = trainAt(l, 1, t + 40000); expect(a.v).toBe(0); expect(b.d).toBeCloseTo(a.d); expect(Math.abs(carPose(l, b, 1).roll!)).toBeGreaterThan(1); expect(wracke(t + 100)).toHaveLength(1); expect(trainBoxes(t + 5000).filter((q) => q.wrack)).toHaveLength(4); expect(fahrplan(l, 1, t + 100)).toEqual([])
    expect(trainAt(l, 1, t + 95000).wrack).toBeUndefined(); zuegeHeil(); void transitPush
  })
  it('im Zug kann man durch die Wagen gehen', () => { const l = LINES[0]; let p = { car: 3, al: 0, la: 0 }; for (let i = 0; i < 900; i++) p = imWagen(l, p.car, p.al + 0.1, p.la); expect(p.car).toBe(0); expect(p.al).toBeLessThan(CAR_LEN / 2 - 2); for (let i = 0; i < 900; i++) p = imWagen(l, p.car, p.al - 0.1, p.la); expect(p.car).toBe(3) })
})
