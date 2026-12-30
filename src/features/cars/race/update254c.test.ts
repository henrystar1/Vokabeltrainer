import { describe, expect, it } from 'vitest'
import { ADELE, HAUS_JOBS, KONRAD, angebot, beginne, greifbar, jobVon, laufe, zielVon, type HLauf } from './hausauftrag'
import { villaPush, villaTop } from './villa'
import { landWege } from './landstrassen'
import { hillH } from './mountains'
import { QUESTS, targetOf } from './quests'
const boden = (x: number, z: number, y: number) => (y > 0.05 ? y : hillH(x, z))
describe('Aufträge an Villa und Schloss', () => {
  it('Konrad und Adele stehen frei, Adele außer Schussweite des Schlosses', () => {
    expect(villaPush(KONRAD.x, KONRAD.z, 0.1)).toBeNull(); expect(Math.hypot(ADELE.x + 1024, ADELE.z + 383)).toBeGreaterThan(130)
  })
  it('jede Stelle in der Villa ist erreichbar', () => { for (const j of HAUS_JOBS) if (j.wo === 'villa') for (const s of j.schritte) if (s.a === 'orte') for (const l of s.l) { expect(villaPush(l.x, l.z, l.y || 0.1), `${j.k} ${l.x}`).toBeNull(); if (l.y) expect(villaTop(l.x, l.z, l.y + 0.2)).toBeCloseTo(l.y) } })
  it('die Ringe stehen auf der Straße', () => { const s = jobVon('turnier')!.schritte[0]; if (s.a !== 'ringe') throw new Error('Ringe'); const w = landWege().flat(); for (const l of s.l) expect(Math.min(...w.map((p) => Math.hypot(p[0] - l.x, p[1] - l.z)))).toBeLessThan(6) })
  it('jeder Auftrag lässt sich in der Zeit schaffen', () => {
    for (const j of HAUS_JOBS) {
      let q: HLauf = beginne(j.k), o = { x: j.wo === 'villa' ? KONRAD.x : ADELE.x, z: j.wo === 'villa' ? KONRAD.z : ADELE.z }, ende = ''; const v = j.k === 'turnier' ? 14 : 6.4
      for (let t = 0; t < j.zeit * 20 && !ende; t++) { const z = zielVon(q, o); if (z) { const e = Math.hypot(z.x - o.x, z.z - o.z), m = Math.min(e, v * 0.05); if (e > 0.4) o = { x: o.x + ((z.x - o.x) / e) * m, z: o.z + ((z.z - o.z) / e) * m } } const p = { ...o, y: boden(o.x, o.z, z?.y ?? 0), fuss: true }, i = greifbar(q, p, boden); if (i >= 0) q = { ...q, wen: i }; const r = laufe(q, p, 0.05, boden); q = r.q; if (r.ev && (r.ev.e === 'fertig' || r.ev.e === 'zeit')) ende = r.ev.e }
      expect(ende, j.k).toBe('fertig')
    }
  })
  it('erst neue Aufträge anbieten, alle stehen in der Liste', () => { expect(angebot('villa', { party: 1 }).k).toBe('dieb'); expect(angebot('schloss', {}).k).toBe('geister'); for (const j of HAUS_JOBS) { const q = QUESTS.find((x) => x.id === j.k)!; expect(targetOf(q.steps[1])).toEqual({ place: j.wo }) } })
})
