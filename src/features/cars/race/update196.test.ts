import { describe, expect, it } from 'vitest'
import { update200, update201, update202, update205, update207, update211, update218, ARMY_PROPS, FACTORY, city } from './city'
import { PRODUCTS, STATIONS, STATION_NAME, WORK, newJob, stationNow, tickJob, workJob, yieldOf, type Job } from './factory'
import { interiorPush } from './interior'
import { GUARD, guardState, jailTime, newJail, pickLock, tickJail, type Jail } from './jail'
import { pois } from './poi'
import { inZone, needleAt, newNeedle } from './timing'

describe('Treffer-Leiste', () => {
  it('Zeiger läuft hin und her, grünes Feld liegt immer im Bild', () => {
    for (let i = 0; i <= 10; i++) { const n = newNeedle(0.2, 1, i / 10); expect(n.a).toBeGreaterThan(0.1); expect(n.b).toBeLessThan(0.9); expect(inZone({ ...n, t: (n.a + n.b) / 2 })).toBe(true); expect(inZone({ ...n, t: 0 })).toBe(false) }
    expect(needleAt({ t: 1.5, spd: 1, a: 0, b: 1 })).toBeCloseTo(0.5)
  })
})
/** wartet, bis der Zeiger im Feld und der Wärter weg ist */
const wait = (j: Jail): Jail => { for (let i = 0; i < 4000; i++) { j = tickJail(j, 0.01).j; if (inZone(j.needle) && guardState(j.t) === 'weg' && j.t - j.last > 0.4) return j } throw new Error('nie im Feld') }
describe('Ausbruch', () => {
  it('drei Stifte, mit Dietrich zwei – viel schneller als absitzen', () => {
    for (const [tool, need] of [[false, 3], [true, 2]] as const) { let j = newJail(0, 2, tool, 0.4), n = 0, ev = ''; while (ev !== 'offen' && n++ < 9) { const q = pickLock(wait(j), 0.4); j = q.j; ev = q.ev } expect(n).toBe(need); expect(j.t).toBeLessThan(jailTime(2) / 3) }
  })
  it('daneben kostet nur Zeit, beim Wärter fällt genau ein Stift zurück', () => {
    let j = pickLock(wait(newJail(0, 1, false, 0.5)), 0.5).j; expect(j.pins).toBe(1); j = { ...j, t: GUARD.every - 0.5, last: 0 }; expect(guardState(j.t)).toBe('schaut')
    const e = pickLock(j); expect(e.ev).toBe('erwischt'); expect(e.j).toMatchObject({ pins: 0, caught: 1 }); expect(e.j.left).toBeCloseTo(j.left + 5)
    const m = pickLock({ ...j, t: 1, last: 0, needle: { ...j.needle, t: 0 } }); expect(m.ev).toBe('daneben'); expect(m.j.pins).toBe(1); expect(jailTime(9)).toBe(90)
  })
  it('Tasche liegt erreichbar in der Wache', () => { const p = pois().find((q) => q.kind === 'police')!, s = p.spots.find((q) => q.kind === 'bag')!; expect(interiorPush(p.b, s.x, s.z, 0.35)).toBeNull(); expect(Math.min(...p.cells!.map((c) => Math.hypot(c.x - s.x, c.z - s.z)))).toBeLessThan(14) })
})
describe('Fabrik', () => {
  const p = pois().find((q) => q.kind === 'factory')!
  it('steht ganz hinten in der Hausliste, der Park ist weg, alle Bedienstellen sind frei', () => {
    const l = city().buildings; expect(l[l.length - 1 - ARMY_PROPS.length - update200().length - update201().length - (update202().length + update205().length + update207().length + update211().length + update218().length)]).toBe(p.b); expect(city().parks.some((q) => q.x === FACTORY.cx && q.z === FACTORY.cz)).toBe(false)
    expect(p.spots.filter((s) => s.kind === 'fab').map((s) => s.label)).toEqual(STATIONS.map((s) => STATION_NAME[s])); for (const s of p.spots) expect(interiorPush(p.b, s.x, s.z, 0.35), s.label).toBeNull()
    for (const a of p.spots) for (const b of p.spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r)
  })
  it('jedes Teil lässt sich fertig bauen; ohne Fehler gibt es zwei', () => {
    for (const pr of PRODUCTS) for (const bad of [0, 1]) {
      let j: Job = newJob(pr.id), ev = '', n = 0, miss = bad; const seen = new Set<string>()
      while (ev !== 'fertig' && n++ < 60) { seen.add(stationNow(j)); if (j.needle) { if (miss) { miss = 0; j = { ...j, needle: { ...j.needle, t: 0 } } } else for (let i = 0; i < 900 && !inZone(j.needle!); i++) j = tickJob(j, 0.01) } const q = workJob(j, 0.5); if (q.ev !== 'fertig') j = q.j; ev = q.ev }
      expect(ev).toBe('fertig'); expect([...seen]).toEqual(pr.steps); expect(yieldOf(j)).toBe(bad ? 1 : 2)
    }
    for (const w of Object.values(WORK)) expect(w!.hits).toBeLessThan(5)
  })
})
