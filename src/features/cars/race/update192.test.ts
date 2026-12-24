import { describe, expect, it } from 'vitest'
import { BootMeter, Settle, worldPart } from './boot'
import { cityLift } from './gfx/lift'

describe('Prozent-Anzeige beim Start', () => {
  it('steigt über alle Abschnitte und endet genau bei 100', () => {
    const m = new BootMeter(), seen: number[] = []
    for (const p of ['load', 'build', 'setup', 'shader', 'world', 'settle'] as const) for (const k of [0, 0.5, 1]) { m.set(p, k); seen.push(m.value) }
    expect([...seen].sort((a, b) => a - b)).toEqual(seen); expect(m.value).toBe(100)
  })
  it('läuft nie rückwärts, auch wenn unterwegs Arbeit dazukommt', () => { const m = new BootMeter(); m.set('world', 0.5); const v = m.value; expect(m.set('world', 0.3)).toBe(false); expect(m.set('shader', 1)).toBe(false); expect(m.value).toBe(v) })
  it('Umgebung ist erst fertig, wenn alles gebaut und die Sichtweite da ist', () => { expect(worldPart(1, false, 1200)).toBeLessThan(1); expect(worldPart(1, true, 800)).toBeLessThan(1); expect(worldPart(1, true, 1200)).toBe(1) })
})
describe('Warten, bis es ruhig läuft', () => {
  const run = (f: (i: number) => number, s = new Settle()) => { let t = 0, i = 0; while (!s.done && i < 5000) { const d = f(i++); s.tick(d); t += d } return t }
  it('gleichmäßig: nach gut einer Sekunde', () => { const t = run(() => 1 / 60); expect(t).toBeGreaterThan(1.1); expect(t).toBeLessThan(1.4) })
  it('ein Ruckler verlängert das Warten', () => { expect(run((i) => (i === 50 ? 0.3 : 1 / 60))).toBeGreaterThan(2) })
  it('langsame Geräte und hängende Shader kommen trotzdem hinein', () => { expect(run(() => 1 / 12)).toBeLessThan(6.2); const s = new Settle(); s.hold = true; expect(run(() => 1 / 60, s)).toBeLessThan(6.2) })
})
describe('Straßen wieder gerade', () => {
  it('Blöcke liegen eben, nur die kleinen Wellen der Fahrbahn bleiben', () => { for (const [x, z] of [[60, 60], [-300, 300], [300, 60], [-300, -300]]) expect(cityLift(x, z)).toBe(0) })
})
