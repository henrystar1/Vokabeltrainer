import { describe, expect, it } from 'vitest'
import { AIRPORT } from './airport'
import { anzugFlug } from './anzugFlug'
import { city, roofH } from './city'
import { groundAt } from './foot'
import { buildingAt, layoutOf } from './interior'
import { VILLA, V_FLAECHEN } from './villa'
import { FELD, VORLAGEN, autoKabel, dauer, kurz, leererPlan, liesPlan, ohne, schlange, verbinde, zeiten, zuVorrat, type Plan } from './feuerPlan'
import { LANDSTRASSEN, landWege, landstrasseAn } from './landstrassen'
import { hillH } from './mountains'
import { trees } from './forest'

type P = { x: number; y: number; z: number; h: number }
const flieg = (a: P, d: [number, number, number], n: number) => { let p = a; for (let i = 0; i < n; i++) p = anzugFlug(p, { ...p, x: p.x + d[0], y: p.y + d[1], z: p.z + d[2] }).p; return p }
describe('Fluganzug: Dächer und Decken', () => {
  const haeuser = city().buildings.filter((b) => b.h > 7 && !b.hid && buildingAt(b.x, b.z) === b && roofH(b.x, b.z) === b.h).slice(0, 60)
  it('von oben landet man auf dem Dach, auch bei vollem Tempo', () => { for (const b of haeuser) for (const v of [-0.3, -2.5, -9]) { const p = flieg({ x: b.x, y: b.h + 60, z: b.z, h: 0 }, [0.02, v, 0.02], Math.ceil(110 / -v)); expect(p.y, `${b.x}/${b.z}`).toBeGreaterThan(b.h - 0.7) } })
  it('von innen kommt man nicht durch die Decke und nicht durch die Wand', () => {
    for (const b of haeuser.slice(0, 25)) { const L = layoutOf(b), y0 = groundAt(b.x, b.z, 0.5, 0), p = flieg({ x: b.x, y: y0 + 0.2, z: b.z, h: 0 }, [0, 0.6, 0], 200); expect(p.y).toBeLessThan(b.h - 1); void L
      const q = flieg({ x: b.x, y: y0 + 4.2, z: b.z, h: 0 }, [0.4, 0, 0.1], 200); expect(buildingAt(q.x, q.z)).toBe(b) }
  })
  it('über den Dächern und zwischen den Häusern fliegt man frei', () => { let frei = 0; for (let i = 0; i < 40; i++) { const a = { x: -700 + i * 33, y: 130, z: -650, h: 0 }, p = flieg(a, [0.6, 0, 1.7], 700); if (Math.hypot(p.x - a.x - 420, p.z - a.z - 1190) < 1) frei++ } expect(frei).toBeGreaterThan(36) })
  it('Villa: das Dach hält von oben und von unten', () => {
    const dach = V_FLAECHEN.filter((f) => f.y > 4).sort((a, b) => b.y - a.y)[0], x = (dach.x0 + dach.x1) / 2, z = (dach.z0 + dach.z1) / 2
    expect(flieg({ x, y: dach.y + 40, z, h: 0 }, [0, -3, 0], 60).y).toBeGreaterThan(dach.y - 0.1); const g = groundAt(x, z, 1, 0); expect(flieg({ x, y: g + 0.1, z, h: 0 }, [0, 0.5, 0], 120).y).toBeLessThan(dach.y - 1); expect(VILLA.x0).toBeLessThan(x)
  })
  it('am Flughafen steht man auch wieder auf', () => { const r = AIRPORT.runway, p = flieg({ x: r.x0 + 50, y: 0, z: r.z, h: 0 }, [0, 0.5, 0], 100); expect(p.y).toBeCloseTo(50, 0) })
})
describe('Landstraßen im Hügelland', () => {
  it('über zehn Kilometer, kurvig, mit echten Steigungen, aber fahrbar und quer eben', () => {
    let lang = 0, kurven = 0, hoch = 0
    for (const w of landWege()) for (let i = 1; i < w.length - 1; i++) {
      const [a, b, c] = [w[i - 1], w[i], w[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = hillH(...b), e = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = -(c[1] - a[1]) / e, nz = (c[0] - a[0]) / e; lang += l; hoch = Math.max(hoch, h)
      kurven += Math.abs(Math.asin(Math.max(-1, Math.min(1, ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l * Math.hypot(c[0] - b[0], c[1] - b[1]))))))
      expect(Math.abs(h - hillH(...a)) / l, `${b}`).toBeLessThan(0.26); expect(Math.abs(hillH(b[0] + nx * 6, b[1] + nz * 6) - hillH(b[0] - nx * 6, b[1] - nz * 6)) / 12, `${b}`).toBeLessThan(0.2)
    }
    expect(lang).toBeGreaterThan(10000); expect(hoch).toBeGreaterThan(20); expect(kurven).toBeGreaterThan(40); expect(landstrasseAn(...landWege()[0][200])).toBe(LANDSTRASSEN[0].name); expect(landstrasseAn(0, 0)).toBeNull()
  })
  it('kein Baum steht auf der Straße', () => { const p = landWege().flat(); for (const t of trees()) for (let i = 0; i < p.length; i += 1) if (Math.abs(p[i][0] - t.x) < 8 && Math.abs(p[i][1] - t.z) < 8) expect(Math.hypot(p[i][0] - t.x, p[i][1] - t.z)).toBeGreaterThan(7.5) })
})
describe('Feuerwerk-Editor', () => {
  const p: Plan = { z: [0, 1], t: [{ a: 'vulkan', x: 0, y: 5, r: 0, n: 0 }, { a: 'bat16', x: 3, y: 5, r: 0, n: 0 }, { a: 'rgold', x: -3, y: 9, r: 45, n: 20 }], k: [] }
  it('die Schnurlänge bestimmt, wann es zündet; der kürzeste Weg gewinnt', () => {
    let q = verbinde(p, -1, 0, 2); q = verbinde(q, 0, 1, 7.5); expect(zeiten(q).t).toEqual([2, 9.5, null]); q = verbinde(q, 2, 1, 1); expect(zeiten(q).t[2]).toBe(10.5); q = verbinde(q, -1, 2, 3); expect(zeiten(q).t).toEqual([2, 4, 3]); expect(verbinde(q, 0, -1)).toBe(q); expect(dauer(q)).toBeGreaterThan(17)
    const o = ohne(q, 0); expect(o.t).toHaveLength(2); expect(zeiten(o).t).toEqual([4, 3])
  })
  it('automatisch verkabeln schließt alles an, auch 500 Teile, und geht unverändert durchs Netz', () => {
    const viele: Plan = { ...leererPlan(), t: Array.from({ length: 500 }, (_, i) => ({ a: 'rbunt' as const, x: -12 + (i % 25), y: 3 + Math.floor(i / 25), r: 0, n: i % 30 })) }, q = autoKabel(viele, 0.3); expect(zeiten(q).t.every((v) => v !== null)).toBe(true); const n = liesPlan(JSON.parse(JSON.stringify(kurz(q))))!; expect(zeiten(n)).toEqual(zeiten(q)); expect(JSON.stringify(kurz(q)).length).toBeLessThan(30000)
    for (const v of VORLAGEN) { const b = v.bau(); expect(zeiten(b).t.every((t) => t !== null), v.name).toBe(true); for (const t of b.t) { expect(Math.abs(t.x)).toBeLessThan(FELD / 2); expect(t.y).toBeGreaterThan(1); expect(t.y).toBeLessThan(FELD) } }
  })
  it('nur Gültiges wird gelesen, und ohne Vorrat fällt weg, was fehlt', () => { expect(liesPlan(null)).toBeNull(); expect(liesPlan({ z: [0, 0], t: [[99, 0, 0, 0, 0]], k: [] })).toBeNull(); const q = liesPlan({ z: [999, -5], t: [[5, 999, 2, 0, 99]], k: [[0, 0, 1], [-1, 7, 1], [-1, 0, 1e9]] })!; expect(q.k).toHaveLength(1); expect(q.k[0].s).toBe(60); expect(q.t[0].x).toBe(FELD / 2); expect(zuVorrat(p, { vulkan: 1 }).t.map((t) => t.a)).toEqual(['vulkan']) })
  it('eine längere Schnur liegt in Schlangen', () => { const L = (q: Array<[number, number]>) => q.reduce((s, w, i) => (i ? s + Math.hypot(w[0] - q[i - 1][0], w[1] - q[i - 1][1]) : 0), 0); expect(L(schlange([0, 0], [4, 0], 1))).toBeCloseTo(4, 1); expect(L(schlange([0, 0], [4, 0], 7))).toBeCloseTo(7, 0) })
})
