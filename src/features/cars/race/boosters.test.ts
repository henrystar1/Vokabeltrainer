import { describe, expect, it } from 'vitest'
import { FERTIG, FANG, PLATZ, STUFE, stufe } from './boosters'
import { FLIGHT, TARGETS, flightTotal, rocketPose } from './space'
describe('Raketenstufen', () => {
  const tg = TARGETS[0]
  it('hängen erst an der Rakete, lösen sich und landen auf ihrem Platz, ohne zu springen oder im Boden zu stecken', () => {
    for (let i = 0; i < 3; i++) { let p = stufe(i, 0, tg), top = 0; for (let t = 0; t < FERTIG + 2; t += 0.05) { const q = stufe(i, t, tg); expect(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), `${i} ${t}`).toBeLessThan(26); expect(q.y).toBeGreaterThan(0.5); top = Math.max(top, q.y); if (q.phase === 'dran') expect(Math.abs(q.y - rocketPose(t, tg).y)).toBeLessThan(8); p = q } expect(top).toBeGreaterThan(150); expect(p.phase).toBe('steht'); expect(p.x).toBe(PLATZ[i].x); expect(p.y).toBe(i === 2 ? FANG : 1.2) }
    expect(FERTIG).toBeLessThan(flightTotal() - 4); expect(STUFE.ab.every((a) => a < FLIGHT.liftoff + 2)).toBe(true)
  })
})
