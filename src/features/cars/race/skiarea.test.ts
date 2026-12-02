import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MTB_TRAIL, SKI, SKI_PISTE, cabinState, cablePoint, dockedCabin, groundKind, skiSpotNear, skiSpots } from './skiarea'
import { MOUNTAINS, baseHillH, hillH, spiral } from './mountains'
import { KICKERS, MOGULS, PISTE_W, alongLine, bumpH, distLine, lineLen } from './skislope'
import { buildSkier } from './skiMesh'
import { BIKE_KINDS, isBike, kindStats } from '../stats'

describe('Skigebiet', () => {
  it('Talstation unten, Bergstation oben auf dem westlichen Berg', () => {
    expect(hillH(SKI.tal.x, SKI.tal.z)).toBeLessThan(2)
    expect(hillH(SKI.berg.x, SKI.berg.z)).toBeGreaterThan(150)
    expect(cablePoint(0.5).y).toBeGreaterThan(hillH(cablePoint(0.5).x, cablePoint(0.5).z) + SKI.cableH - 0.01)
  })
  it('Gondeln fahren gegengleich, halten abwechselnd und sind für alle zur gleichen Zeit gleich', () => {
    const P = 2 * (SKI.ride + SKI.wait) * 1000
    for (let t = 0; t < P; t += 1000) {
      const a = cabinState(t, 0), b = cabinState(t, 1)
      expect(a.s).toBeGreaterThanOrEqual(0); expect(a.s).toBeLessThanOrEqual(1)
      expect(a.docked === 'tal' && b.docked === 'tal').toBe(false)
      expect(cabinState(t + P, 0).s).toBeCloseTo(a.s, 6)
    }
    expect(cabinState(0, 0)).toEqual({ s: 0, docked: 'tal' })
    expect(cabinState(0, 1).docked).toBe('berg')
  })
  it('Wartezeit: steht eine Gondel in der Station, kann man einsteigen, sonst kommt eine Wartezeit', () => {
    expect(dockedCabin(0, 'tal')).toEqual({ k: 0 })
    const mid = (SKI.wait + SKI.ride / 2) * 1000
    const d = dockedCabin(mid, 'tal'); expect('wait' in d || 'k' in d).toBe(true)
  })
  it('Piste weiß, Trail braun, daneben nichts', () => {
    const [px, pz] = SKI_PISTE[2]
    expect(groundKind(px, pz)).toBe('snow')
    let found = false
    for (let s = 0; s < lineLen(MTB_TRAIL); s += 5) { const p = alongLine(MTB_TRAIL, s); if (distLine(p.x, p.z, SKI_PISTE) > PISTE_W + 1) { expect(groundKind(p.x, p.z)).toBe('trail'); found = true } }
    expect(found).toBe(true)
    expect(groundKind(0, 0)).toBeNull(); expect(groundKind(-650, 1405)).toBeNull()
  })
  it('Bedienstellen an beiden Stationen: Seilbahn, Ski, Mountainbike', () => {
    const sp = skiSpots(); expect(sp).toHaveLength(6)
    for (const s of sp) expect(skiSpotNear(s.x, s.z, hillH(s.x, s.z))?.kind).toBe(s.kind)
    expect(skiSpotNear(0, 0, 0)).toBeNull()
  })
  it('Skifahrer: Zweirad mit Neigung, schnell bergab, Modell mit Neigungsgruppe', () => {
    expect(isBike('ski')).toBe(true); expect(BIKE_KINDS).toContain('ski'); expect(kindStats('ski').kmh).toBeGreaterThan(60)
    const m = buildSkier(THREE, '#38bdf8'); expect(m.userData.lean).toBeTruthy(); expect(m.userData.wheels).toEqual([])
  })
})

describe('Pisten, Schanzen, Berge', () => {
  it('Berge sind deutlich höher als früher', () => {
    expect(Math.min(...MOUNTAINS.map((m) => m.H))).toBeGreaterThanOrEqual(190)
  })
  it('Piste ist lang (mind. 1,2 km), mit Schanzen und Buckeln; Trail ebenfalls mit Schanzen', () => {
    expect(lineLen(SKI_PISTE)).toBeGreaterThan(1200)
    expect(KICKERS.filter((k) => k.kind === 'piste').length).toBeGreaterThanOrEqual(3)
    expect(KICKERS.filter((k) => k.kind === 'trail').length).toBeGreaterThanOrEqual(3)
    expect(MOGULS.length).toBeGreaterThan(3)
  })
  it('Schanze hebt ab: Rampe steigt in Fahrtrichtung, hinter der Kante fällt das Gelände ab, abseits ist nichts', () => {
    for (const k of KICKERS) {
      const at = (a: number, l = 0) => hillH(k.x + k.dx * a - k.dz * l, k.z + k.dz * a + k.dx * l)
      const base = (a: number) => baseHillH(k.x + k.dx * a, k.z + k.dz * a)
      expect(at(k.len - 0.3) - base(k.len - 0.3)).toBeGreaterThan(k.ht * 0.8)
      expect(at(k.len + 0.6) - base(k.len + 0.6)).toBeLessThan(0.01)
      expect(at(k.len * 0.5) - base(k.len * 0.5)).toBeLessThan(at(k.len - 0.3) - base(k.len - 0.3))
      expect(bumpH(k.x + k.dx * k.len * 0.9 - k.dz * (k.w / 2 + 1), k.z + k.dz * k.len * 0.9 + k.dx * (k.w / 2 + 1))).toBeLessThan(0.01)
    }
    expect(bumpH(0, 0)).toBe(0)
  })
  it('Keine Schanze und kein Buckel auf der Bergstraße', () => {
    const sp = spiral(MOUNTAINS[0])
    for (let i = 0; i < sp.length; i++) expect(bumpH(sp[i][0], sp[i][1])).toBe(0)
  })
  it('Pistenmitte ist nicht steiler als 80 % (befahrbar)', () => {
    const L = lineLen(SKI_PISTE); let steepest = 0
    for (let s = 0; s < L - 3; s += 3) { const a = alongLine(SKI_PISTE, s), b = alongLine(SKI_PISTE, s + 3); steepest = Math.max(steepest, Math.abs(baseHillH(b.x, b.z) - baseHillH(a.x, a.z)) / 3) }
    expect(steepest).toBeLessThan(0.8)
  })
})
