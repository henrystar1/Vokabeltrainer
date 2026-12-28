import { expect, it } from 'vitest'
import { ANSAGE_PAUSE, ansage, bahnhofNah, makeAnsager, verspaetung } from './bahnansage'
import { LINES, pointOn } from './transit'
it('Am Bahnhof kommt der Zug immer später, woanders ist Ruhe', () => {
  const l = LINES.find((q) => q.kind === 'rail')!, p = pointOn(l, l.stations[0].d), a = makeAnsager(), l1: string[] = []; expect(bahnhofNah(p.x, p.z)!.name).toBe(l.stations[0].name)
  for (let t = 0; t < 120; t += 0.5) { const s = a(p.x, p.z, t); if (s) l1.push(s) } expect(l1).toHaveLength(Math.ceil(120 / ANSAGE_PAUSE)); expect(new Set(l1).size).toBe(l1.length); expect(l1[0]).toContain('5 Minuten')
  expect(a(p.x + 5000, p.z, 200)).toBeNull(); a(p.x + 5000, p.z, 300); a(p.x, p.z, 301); expect(a(p.x, p.z, 303)).toContain('5 Minuten')
  for (let n = 1; n < 30; n++) { expect(verspaetung(n)).toBeGreaterThan(verspaetung(n - 1)); expect(ansage(n, { name: 'A', nach: 'B' })).not.toMatch(/undefined|NaN/) }
})
