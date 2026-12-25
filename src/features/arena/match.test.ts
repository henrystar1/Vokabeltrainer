import { describe, expect, it } from 'vitest'
import { GOAL, teamsFor, type Mode } from './arena'
import { Match, cfgOf, readCfg, type Ctl, type Fx } from './match'

const fx = (): Fx => { const n = () => undefined; return { shot: n, splat: n, body: n, out: n, back: n, hurt: n, tagged: n, dry: n, load: n } }
const idle: Ctl = { f: 0, s: 0, run: false, jump: false, low: false, fire: false, load: false, h: 0, p: 0 }
/** Zwei Geräte über eine gedachte Leitung */
function pair(mode: Mode) {
  const cfg = cfgOf(teamsFor([{ id: 'a', name: 'Anna' }, { id: 'b', name: 'Ben' }], 3, mode), mode, 'mittel', 'a'), q: Array<() => void> = []
  const a: Match = new Match(cfg, 'a', fx(), (e, p) => { const c = JSON.parse(JSON.stringify(p)); q.push(() => b.recv(e, c, 'a')) }), b: Match = new Match(readCfg(JSON.parse(JSON.stringify(cfg)))!, 'b', fx(), (e, p) => { const c = JSON.parse(JSON.stringify(p)); q.push(() => a.recv(e, c, 'b')) })
  return { a, b, run: (s: number, ca = idle, cb = idle) => { for (let i = 0; i < s * 30; i++) { a.step(1 / 30, ca); b.step(1 / 30, cb); for (const f of q.splice(0)) f() } } }
}
describe('Runde mit zwei Geräten', () => {
  for (const mode of ['paintball', 'lasertag'] as const) it(`${mode}: Punkte, Zeit und Ende sind auf beiden Seiten gleich`, () => {
    const { a, b, run } = pair(mode); expect(a.self!.team).not.toBe(b.self!.team); expect(a.units).toHaveLength(6)
    run(20); expect(b.score).toEqual(a.score); expect(a.score[0] + a.score[1]).toBeGreaterThan(0)
    for (const u of a.units) { const v = b.unit(u.id)!; expect(Math.hypot(u.x - v.x, u.z - v.z)).toBeLessThan(2.5) }
    for (let i = 0; i < 30 && !a.over; i++) run(12); expect(a.over && b.over).toBe(true); expect(b.score).toEqual(a.score); expect(Math.max(...a.score) >= GOAL || a.time <= 0).toBe(true)
  })
  it('geht der Gastgeber, läuft die Runde beim anderen weiter', () => {
    const { a, b, run } = pair('lasertag'); run(25); const s0 = a.score; expect(b.score).toEqual(s0); b.leave('a'); b.step(1 / 30, idle); expect(b.host).toBe('b'); expect(b.score).toEqual(s0); expect(b.units).toHaveLength(6); b.join('a', 'Anna'); expect(b.score).toEqual(s0); expect(b.units).toHaveLength(6); b.leave('a'); expect(b.units.filter((u) => !u.bot).map((u) => u.id)).toEqual(['b']); const t = b.time; for (let i = 0; i < 300; i++) b.step(1 / 30, idle); expect(b.time).toBeLessThan(t - 8); expect(b.units.some((u) => u.bot && u.v > 0 || u.tags > 0)).toBe(true); expect(a.over).toBe(false)
  })
  it('falsche Nachrichten ändern nichts', () => {
    const { a } = pair('paintball'), s = JSON.stringify(a.score); a.recv('k', { i: 'x', b: 5 }, 'zz'); a.recv('h', {}, 'zz'); a.recv('p', { x: 'nein' }, 'zz'); a.recv('w', { c: 3 }, 'zz'); expect(JSON.stringify(a.score)).toBe(s); expect(readCfg({ mode: 'echt' })).toBeNull()
  })
})
