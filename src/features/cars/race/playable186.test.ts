import { describe, expect, it, vi } from 'vitest'
import { hillH } from './mountains'
import { rollH } from './terrain'
import { inSea, SEA_Y, waterLevel } from './lake'
import { cityPush } from './city'
import { LINES, pointOn, lineLen, trainBoxes, transitPush } from './transit'
import { CITY } from './city'
import { ALIEN, alienHurt, alienStep, newAlien } from './alien'
import { newHover, stepHover } from './flight'
import { PLANETS } from './space'
import { PLANE_BIT, planeKindOf } from './gear'
import { furnish } from './bauMesh'
import { deriveBau, type BauDoc } from './bau'

describe('Update 186', () => {
  it('Landschaft ist hügelig, die Stadt bleibt eben', () => {
    const hs = Array.from({ length: 40 }, (_, i) => rollH(-1150 + i * 3, 300 + i * 25)); expect(Math.max(...hs) - Math.min(...hs)).toBeGreaterThan(4)
    expect(hillH(0, 0)).toBe(0)
  })
  it('offenes Meer: keine Sperre, eine Wasserhöhe', () => {
    for (const x of [1000, 1600, 2600]) { expect(inSea(x, 0)).toBe(true); expect(cityPush(x, 0)).toBeNull(); expect(waterLevel(x, 0)).toBe(SEA_Y) }
  })
  it('Eisenbahn fährt um die Stadt herum und ist fest', () => {
    const rail = LINES.find((l) => l.id === 'rail')!
    for (let d = 0; d < lineLen(rail); d += 25) { const p = pointOn(rail, d); expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeGreaterThan(CITY.half + 20) }
    // feste Uhrzeiten über eine halbe Stunde, damit der Test nicht von der echten Uhr abhängt
    for (let t = 1.7988e12; t < 1.7988e12 + 1.8e6; t += 1600) { const uhr = vi.spyOn(Date, 'now').mockReturnValue(t); for (const b of trainBoxes(t)) { expect(b.len).toBeGreaterThan(10); expect(transitPush(b.x, b.z, b.y + 1), `${b.x},${b.z}`).not.toBeNull() } uhr.mockRestore() }
  })
  it('Aliens laufen heran, schlagen zu und sterben durch Treffer', () => {
    let a = newAlien(20, 0, 0), hits = 0; for (let i = 0; i < 900; i++) { const r = alienStep(a, 0, 0, 0, 1 / 60); a = r.a; hits += r.hit ? 1 : 0 }
    expect(Math.hypot(a.x, a.z)).toBeLessThan(ALIEN.reach); expect(hits).toBeGreaterThan(1)
    for (let i = 0; i < 3; i++) a = alienHurt(a, 9, 1, 0); expect(a.hp).toBeLessThanOrEqual(0)
  })
  it('Raumschiff prallt am Planeten ab', () => {
    const m = PLANETS[0], body = { x: m.x, y: m.y, z: m.z, r: m.r + 10 }; let p = { x: m.x, y: m.y, z: m.z - 700, h: 0 }, s = newHover(), min = 1e9
    for (let i = 0; i < 1200; i++) { const r = stepHover(p, s, { fwd: 1, turn: 0, lift: 0 }, 1 / 60, { speed: 210, climb: 100, ceil: 5200, ground: () => 0, roof: () => 0, bodies: [body] }); p = r.p; s = r.s; min = Math.min(min, Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z)) }
    expect(min).toBeGreaterThanOrEqual(m.r + 9.9)
  })
  it('jede Flugzeug-Kennung gehört zu genau einem Flugzeug', () => { for (const [k, b] of Object.entries(PLANE_BIT)) expect(planeKindOf(b)).toBe(k) })
  it('Klassenzimmer werden eingerichtet, der Lernplatz bleibt frei', () => {
    const wall = (a: [number, number], b: [number, number]) => ({ t: 'wand' as const, a, b, y0: 0, h: 4.8, dicke: 0.45, mat: '#ffffff', auf: [] })
    const doc: BauDoc = { version: 1, name: 'T', elemente: [wall([-9, -8], [9, -8]), wall([-9, 8], [9, 8]), { t: 'lern', x: 0, z: 0, y: 0, name: 'K' }] }, f = furnish(doc)
    expect(f.elemente.filter((e) => e.t === 'moebel').length).toBeGreaterThan(10); for (const p of deriveBau(f).obbs) if (p.hx < 3) expect(Math.hypot(p.cx, p.cz)).toBeGreaterThan(1.5)
    expect(furnish(f).elemente.length).toBe(f.elemente.length)
  })
})
