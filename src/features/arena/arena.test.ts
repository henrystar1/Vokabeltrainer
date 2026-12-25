import { describe, expect, it } from 'vitest'
import { GEAR, HX, HZ, MAPS, floorY, gridOf, newBrain, path, push, ray, rayBody, revive, scoreOf, sees, spawnAt, stepBot, tag, teamsFor, type Level, type Mode, type Team } from './arena'

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
/** Bots gegen Bots: Punkte nach `t` Sekunden */
function play(mode: Mode, lv: [Level, Level], t: number, seed: number) {
  const rnd = seeded(seed), us = teamsFor([], 3, mode), br = us.map(newBrain), dt = 1 / 30; let shots = 0
  for (let i = 0; i < t * 30; i++) us.forEach((u, k) => {
    revive(u, dt, k, mode); const s = stepBot(u, br[k], us, mode, lv[u.team], dt, rnd); if (!s) return; shots++
    const y = u.y + (u.low ? 1.05 : 1.62), w = ray(MAPS[mode], u.x, y, u.z, s.dx, s.dy, s.dz, 90)?.t ?? 90; let b: (typeof us)[number] | null = null, bt = w
    for (const o of us) if (o.team !== u.team && o.life > 0) { const d = rayBody(u.x, y, u.z, s.dx, s.dy, s.dz, o.x, o.y, o.z, o.low); if (d > 0 && d < bt) { b = o; bt = d } }
    if (b) tag(u, b, mode)
  })
  return { us, shots, score: scoreOf(us) }
}
describe('Arena', () => {
  for (const mode of ['paintball', 'lasertag'] as const) {
    it(`${mode}: Feld ist fair, Startplätze frei, alles erreichbar`, () => {
      for (const o of MAPS[mode]) expect(MAPS[mode].some((q) => Math.abs(q.x + o.x) < 1e-9 && Math.abs(q.z + o.z) < 1e-9 && q.k === o.k)).toBe(true)
      for (const t of [0, 1] as Team[]) for (let i = 0; i < 7; i++) { const s = spawnAt(t, i), p = push(MAPS[mode], s.x, s.z); expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeLessThan(0.01) }
      for (let i = 0; i < 7; i++) { const a = spawnAt(0, 0), b = spawnAt(1, i), w = path(mode, a.x, a.z, b.x, b.z); expect(w.length).toBeGreaterThan(20) }
      const g = gridOf(mode), seen = new Set<number>([0]); const q = [0]; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % (HX * 2); for (const n of [x > 0 ? c - 1 : -1, x < HX * 2 - 1 ? c + 1 : -1, c - HX * 2, c + HX * 2]) if (n >= 0 && n < g.length && !g[n] && !seen.has(n)) { seen.add(n); q.push(n) } }
      expect(seen.size).toBe([...g].filter((v) => !v).length)
    })
    it(`${mode}: Bots laufen, treffen und bleiben im Feld; schwere Bots gewinnen`, () => {
      const r = play(mode, ['mittel', 'mittel'], 60, 7); expect(r.shots).toBeGreaterThan(30); expect(r.score[0] + r.score[1]).toBeGreaterThan(3)
      for (const u of r.us) { expect(Math.abs(u.x)).toBeLessThan(HX); expect(Math.abs(u.z)).toBeLessThan(HZ) }
      let d = 0; for (const s of [3, 11, 29]) { const q = play(mode, ['schwer', 'leicht'], 90, s).score; d += q[0] - q[1] } expect(d).toBeGreaterThan(0)
    })
  }
  it('Hindernisse halten Strahlen auf, man kann auf niedrige springen', () => {
    const m = MAPS.paintball, w = m.find((o) => o.k === 'wurst')!
    expect(sees(m, -6, 1.5, 0, 6, 1.5, 0)).toBe(false); expect(sees(m, w.x, 0.5, w.z - 3, w.x, 0.5, w.z + 3)).toBe(false); expect(sees(m, w.x, 1.6, w.z - 2, w.x, 1.6, w.z + 2)).toBe(true)
    expect(floorY(m, w.x, w.z, w.h + 0.2)).toBe(w.h); expect(ray(m, 0, 1, 14, 0, 0, 1, 50)!.nz).toBe(-1)
  })
  it('Paintball: ein Treffer, Lasertag: drei; eigene Leute zählen nicht', () => {
    for (const mode of ['paintball', 'lasertag'] as const) {
      const us = teamsFor([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 2, mode), a = us.find((u) => u.id === 'a')!, b = us.find((u) => u.id === 'b')!; expect(a.team).not.toBe(b.team); expect(us).toHaveLength(4)
      expect(tag(a, b, mode)).toBe(false); b.safe = 0; const mate = us.find((u) => u.bot && u.team === a.team)!; mate.safe = 0; expect(tag(a, mate, mode)).toBe(false); expect(mate.life).toBe(GEAR[mode].lives)
      for (let i = 1; i < GEAR[mode].lives; i++) expect(tag(a, b, mode)).toBe(false)
      expect(tag(a, b, mode)).toBe(true); expect(scoreOf(us)[a.team]).toBe(1); expect(revive(b, 1, 0, mode)).toBe(false); expect(revive(b, 9, 0, mode)).toBe(true); expect(b.life).toBe(GEAR[mode].lives)
    }
  })
})
